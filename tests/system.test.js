// Run against a freshly seeded, disposable database whose name ends in _test.
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const { pool } = require("../db");
const base = "http://127.0.0.1:3097/api/";
let child, alice, bob, admin, ref, other, planeId, flightId, depId;
async function start() {
  child = spawn(process.execPath, ["server.js"], {
    env: { ...process.env, PORT: "3097" },
    stdio: ["ignore", "pipe", "inherit"],
  });
  await Promise.race([
    once(child.stdout, "data"),
    once(child, "exit").then(() => {
      throw Error("Application failed to start.");
    }),
  ]);
}
async function stop() {
  if (child && child.exitCode === null) {
    const done = once(child, "exit");
    child.kill();
    await done;
  }
}
async function req(route, body, cookie, expected = 200) {
  const r = await fetch(base + route, {
    method: body === null ? "GET" : "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie || "" },
    body: body === null ? undefined : JSON.stringify(body),
  });
  const data = await r.json();
  if (expected !== null) assert.equal(r.status, expected, JSON.stringify(data));
  return {
    data,
    code: r.status,
    cookie: (r.headers.get("set-cookie") || "").split(";")[0],
  };
}
const creds = (email) => ({ email, password: "Fictional2026!" });
const party = (seat, name = "Aspen Demo") => ({
  departure: 1,
  passengers: [{ name, seat }],
});
const sql = async (q, args = []) => (await pool.execute(q, args))[0];
before(async () => {
  assert.ok(
    process.env.DB_NAME?.endsWith("_test"),
    "Set DB_NAME to a fresh disposable database ending in _test.",
  );
  assert.equal(
    (await sql("SELECT COUNT(*) n FROM booking"))[0].n,
    0,
    "Use a fresh test database.",
  );
  await start();
});
after(async () => {
  await stop();
  await pool.end();
});
test("T01 registration, duplicate email and required credentials", async () => {
  await req("register", {}, null, 400);
  await req("register", creds("no-address"), null, 400);
  alice = (await req("register", creds("alice@flint.example"))).cookie;
  bob = (await req("register", creds("bob@flint.example"))).cookie;
  await req("register", creds("alice@flint.example"), null, 409);
});
test("T02 valid login, incorrect password, logout and access checks", async () => {
  const a = { email: "admin@flint.example", password: "FlintDemo2026!" };
  admin = (await req("login", a)).cookie;
  await req("login", { ...a, password: "WrongPassword" }, null, 401);
  const session = (await req("login", creds("alice@flint.example"))).cookie;
  await req("logout", {}, session);
  await req("trips", null, session, 401);
  await req("admin/airport", null, alice, 403);
  await req("admin/airport", null, null, 401);
});
test("T03 search route, invalid date, empty results and departure details", async () => {
  assert.equal((await req("flights?origin=ABY", null)).data?.length, 2);
  assert.deepEqual((await req("flights?origin=ZZZ", null)).data, []);
  await req("flights?date=2027-02-30", null, null, 400);
  assert.equal((await req("flights/1", null)).data.available, 12);
});
test("T04 multiple passengers, exact fare and owner-only lookup", async () => {
  ref = (
    await req(
      "book",
      {
        departure: 1,
        passengers: [
          { name: "Aspen Demo", seat: 1 },
          { name: "River Demo", seat: 2 },
        ],
      },
      alice,
    )
  ).data.ref;
  const b = (await req("trips/" + ref, null, alice)).data;
  assert.equal(b.passengers.length, 2);
  assert.equal(b.amount_cents, 15900);
  assert.equal(b.status, "confirmed");
  assert.match(ref, /^[A-F\d]{12}$/);
  await req("trips/" + ref, null, bob, 404);
  await req("trips/" + ref, {}, bob, 404);
});
test("T05 simultaneous requests produce exactly one seat assignment", async () => {
  const attempts = await Promise.all([
    req("book", party(3), alice, null),
    req("book", party(3), bob, null),
  ]);
  assert.deepEqual(attempts.map((a) => a.code).sort(), [200, 409]);
  assert.equal(
    (
      await sql(
        "SELECT COUNT(*) n FROM passenger WHERE departure_id=1 AND active_seat=3",
      )
    )[0].n,
    1,
  );
});
test("T06 failed group booking rolls back all writes", async () => {
  const counts = async () =>
    Promise.all(
      ["booking", "payment", "passenger"].map(
        async (t) => (await sql("SELECT COUNT(*) n FROM " + t))[0].n,
      ),
    );
  const before = await counts();
  await req(
    "book",
    {
      departure: 1,
      passengers: [
        { name: "First Demo", seat: 4 },
        { name: "Conflict Demo", seat: 3 },
      ],
    },
    alice,
    409,
  );
  await req("book", party(25), alice, 400);
  await req("book", party(4, ""), alice, 400);
  assert.deepEqual(await counts(), before);
});
test("T07 cancellation releases seats and reverses payment once", async () => {
  await req("trips/" + ref, {}, alice);
  await req("trips/" + ref, {}, alice);
  assert.equal((await req("trips/" + ref, null, alice)).data.state, "reversed");
  assert.ok(!(await req("flights/1", null)).data.taken.includes(1));
  other = (await req("book", party(1), bob)).data.ref;
});
test("T08 admin CRUD, foreign keys and schedule validation", async () => {
  const change = (k, a, d, status = 200) =>
    req("admin/" + k + "/" + a, d, admin, status);
  await change("airport", "add", { code: "VLD", city: "Valdosta" });
  await change("airport", "edit", { code: "VLD", city: "Valdosta Demo" });
  await change("airport", "remove", { code: "ABY" }, 409);
  await change("aircraft", "add", { tail: "TEST-1", capacity: 1 });
  planeId = (await sql("SELECT id FROM aircraft WHERE tail='TEST-1'"))[0].id;
  await change("flight", "add", {
    number: "FL999",
    origin: "VLD",
    destination: "SAV",
  });
  flightId = (await sql("SELECT id FROM flight WHERE number='FL999'"))[0].id;
  const d = {
    flight_id: flightId,
    aircraft_id: planeId,
    leaves_at: "2099-03-05 10:00:00",
    arrives_at: "2099-03-05 11:00:00",
    fare_cents: 4500,
  };
  await change("departure", "add", { ...d, arrives_at: d.leaves_at }, 409);
  await change("departure", "add", d);
  depId = (
    await sql("SELECT id FROM departure WHERE flight_id=?", [flightId])
  )[0].id;
  await change("departure", "edit", { ...d, id: depId, fare_cents: 4700 });
  assert.equal((await req("flights/" + depId, null)).data.fare_cents, 4700);
  await change("airport", "add", { code: "TMP", city: "Temporary" });
  await change("airport", "remove", { code: "TMP" });
});
test("T09 full departure, integrity constraints and fare history", async () => {
  await req(
    "book",
    { departure: depId, passengers: [{ name: "One Seat", seat: 1 }] },
    bob,
  );
  assert.equal((await req("flights/" + depId, null)).data.available, 0);
  await req(
    "book",
    { departure: depId, passengers: [{ name: "Two Seat", seat: 1 }] },
    alice,
    409,
  );
  const [d] = await sql("SELECT * FROM departure WHERE id=1");
  await req("admin/departure/edit", { ...d, fare_cents: 9200 }, admin);
  assert.equal(
    (await req("trips/" + other, null, bob)).data.amount_cents,
    7950,
  );
  await assert.rejects(
    sql(
      "INSERT INTO flight(number,origin,destination) VALUES('BAD','ZZZ','ABY')",
    ),
  );
  await assert.rejects(
    sql(
      "INSERT INTO passenger(booking_id,departure_id,full_name,seat_no) SELECT id,departure_id,'Duplicate',1 FROM booking WHERE ref=?",
      [other],
    ),
  );
});
test("T10 real Node restart preserves bookings and requires fresh login", async () => {
  await stop();
  await start();
  await req("trips", null, bob, 401);
  bob = (await req("login", creds("bob@flint.example"))).cookie;
  assert.equal(
    (await req("trips/" + other, null, bob)).data.status,
    "confirmed",
  );
});
