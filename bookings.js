const { totalFare } = require("./fare");
const crypto = require("node:crypto");
const { pool, transaction } = require("./db");
function fail(message, status = 400) {
  throw Object.assign(new Error(message), { status });
}
const flightList = `SELECT d.*,f.number,f.origin,f.destination,a.capacity,
 (a.capacity-(SELECT COUNT(*) FROM passenger p WHERE p.departure_id=d.id AND p.released=0)) AS available
 FROM departure d JOIN flight f ON f.id=d.flight_id JOIN aircraft a ON a.id=d.aircraft_id`;
async function search(params) {
  const where = ["d.leaves_at>UTC_TIMESTAMP()"],
    values = [];
  for (const key of ["origin", "destination", "date"]) {
    const v = params.get(key);
    if (!v) continue;
    if (key === "date") {
      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(v) ||
        !Number.isFinite(Date.parse(v)) ||
        new Date(v).toISOString().slice(0, 10) !== v
      )
        fail("Enter a valid travel date.");
      where.push("DATE(d.leaves_at)=?");
    } else {
      where.push("f." + key + "=?");
    }
    values.push(v);
  }
  return (
    await pool.execute(
      flightList + " WHERE " + where.join(" AND ") + " ORDER BY d.leaves_at",
      values,
    )
  )[0];
}
async function detail(id) {
  const [[row]] = await pool.execute(flightList + " WHERE d.id=?", [id]);
  if (!row) fail("Departure not found.", 404);
  const [taken] = await pool.execute(
    "SELECT seat_no FROM passenger WHERE departure_id=? AND released=0",
    [id],
  );
  return { ...row, taken: taken.map((p) => p.seat_no) };
}
async function book(user, b) {
  if (
    !Number.isInteger(b.departure) ||
    !Array.isArray(b.passengers) ||
    !b.passengers.length ||
    b.passengers.length > 60
  )
    fail("Choose a departure and at least one passenger.");
  return transaction(async (c) => {
    const [[d]] = await c.execute(
      "SELECT d.*,a.capacity FROM departure d JOIN aircraft a ON a.id=d.aircraft_id WHERE d.id=? AND d.leaves_at>UTC_TIMESTAMP() FOR UPDATE",
      [b.departure],
    );
    if (!d) fail("Departure unavailable.", 409);
    const ref = crypto.randomBytes(6).toString("hex").toUpperCase();
    const [row] = await c.execute(
      "INSERT INTO booking(ref,owner_id,departure_id,unit_cents) VALUES(?,?,?,?)",
      [ref, user.id, d.id, d.fare_cents],
    );
    for (const p of b.passengers) {
      if (
        typeof p.name !== "string" ||
        !p.name.trim() ||
        p.name.trim().length > 80 ||
        !Number.isInteger(p.seat) ||
        p.seat < 1 ||
        p.seat > d.capacity
      )
        fail("Enter a name and valid seat for every passenger.");
      await c.execute(
        "INSERT INTO passenger(booking_id,departure_id,full_name,seat_no) VALUES(?,?,?,?)",
        [row.insertId, d.id, p.name.trim(), p.seat],
      );
    }
    await c.execute(
      "INSERT INTO payment(booking_id,amount_cents) VALUES(?,?)",
      [row.insertId, totalFare(d.fare_cents, b.passengers.length)],
    );
    return { ref };
  });
}
module.exports = { search, detail, book, fail };
