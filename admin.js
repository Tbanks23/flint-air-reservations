const { pool, transaction } = require("./db");
const { fail } = require("./bookings");
const specs = {
  airport: ["code", "city"],
  aircraft: ["id", "tail", "capacity"],
  flight: ["id", "number", "origin", "destination"],
  departure: [
    "id",
    "flight_id",
    "aircraft_id",
    "leaves_at",
    "arrives_at",
    "fare_cents",
  ],
};
const historical = {
  aircraft:
    "SELECT b.id FROM booking b JOIN departure d ON d.id=b.departure_id WHERE d.aircraft_id=? LIMIT 1",
  flight:
    "SELECT b.id FROM booking b JOIN departure d ON d.id=b.departure_id WHERE d.flight_id=? LIMIT 1",
  departure: "SELECT id FROM booking WHERE departure_id=? LIMIT 1",
};
function validate(field, value) {
  if (
    ["id", "capacity", "flight_id", "aircraft_id", "fare_cents"].includes(field)
  ) {
    const n = Number(value),
      limit =
        field === "capacity"
          ? 60
          : field === "fare_cents"
            ? 1000000
            : 2147483647;
    if (!Number.isInteger(n) || n < 1 || n > limit)
      fail("Check the value for " + field + ".");
    return n;
  }
  const v = String(value ?? "").trim();
  const patterns = {
    code: /^[A-Z]{3}$/,
    origin: /^[A-Z]{3}$/,
    destination: /^[A-Z]{3}$/,
    city: /^.{1,60}$/,
    number: /^[A-Z0-9-]{2,8}$/,
    tail: /^[A-Z0-9-]{2,12}$/,
  };
  if (field.endsWith("_at")) {
    const stamp = v
      .replace("T", " ")
      .replace(/^(\d{4}-\d{2}-\d{2} \d{2}:\d{2})$/, "$1:00");
    if (
      !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(stamp) ||
      !(Date.parse(stamp.replace(" ", "T") + "Z") > Date.now())
    )
      fail("Schedule a valid future UTC time.");
    return stamp;
  }
  if (!patterns[field]?.test(v)) fail("Check the value for " + field + ".");
  return v;
}
async function manage(kind, action, data) {
  const fields = specs[kind];
  if (!fields) fail("Unknown record type.", 404);
  const key = fields[0];
  if (action === "list")
    return (await pool.query("SELECT * FROM " + kind + " ORDER BY " + key))[0];
  if (!["add", "edit", "remove"].includes(action)) fail("Unknown operation.");
  return transaction(async (c) => {
    const id = action === "add" ? null : validate(key, data[key]);
    if (id !== null) {
      const [[old]] = await c.execute(
        "SELECT * FROM " + kind + " WHERE " + key + "=? FOR UPDATE",
        [id],
      );
      if (!old) fail("Record not found.", 404);
      if (historical[kind]) {
        const [[past]] = await c.execute(historical[kind], [id]);
        const altersTrip =
          action === "remove" ||
          fields.slice(1).some(
            (f) =>
              f !== "fare_cents" &&
              String(old[f]) !==
                String(data[f] ?? "")
                  .replace("T", " ")
                  .replace(/( \d\d:\d\d)$/, "$1:00"),
          );
        if (past && altersTrip)
          fail(
            "Reservations exist. Keep this itinerary and add a new record for the change.",
            409,
          );
      }
    }
    if (action === "remove") {
      await c.execute("DELETE FROM " + kind + " WHERE " + key + "=?", [id]);
      return { ok: true };
    }
    const columns =
      action === "add" && key === "code" ? fields : fields.slice(1);
    const values = columns.map((f) => validate(f, data[f]));
    if (action === "add")
      await c.execute(
        "INSERT INTO " +
          kind +
          " (" +
          columns.join(",") +
          ") VALUES (" +
          columns.map(() => "?").join(",") +
          ")",
        values,
      );
    else
      await c.execute(
        "UPDATE " +
          kind +
          " SET " +
          columns.map((f) => f + "=?").join(",") +
          " WHERE " +
          key +
          "=?",
        [...values, id],
      );
    return { ok: true };
  });
}
module.exports = { manage };
