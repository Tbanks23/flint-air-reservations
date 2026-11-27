const { pool, transaction } = require("./db");
const { fail } = require("./bookings");
const summary = `SELECT b.ref,b.status,b.unit_cents,b.owner_id,m.state,m.amount_cents,d.leaves_at,d.arrives_at,f.origin,f.destination,f.number
 FROM booking b JOIN payment m ON m.booking_id=b.id JOIN departure d ON d.id=b.departure_id JOIN flight f ON f.id=d.flight_id`;
async function trips(user, ref) {
  const conditions = [],
    args = [];
  if (user.role !== "admin") {
    conditions.push("b.owner_id=?");
    args.push(user.id);
  }
  if (ref) {
    conditions.push("b.ref=?");
    args.push(ref);
  }
  const [rows] = await pool.execute(
    summary +
      (conditions.length ? " WHERE " + conditions.join(" AND ") : "") +
      " ORDER BY b.id DESC",
    args,
  );
  if (!ref) return rows;
  if (!rows.length) fail("Reservation not found.", 404);
  const [passengers] = await pool.execute(
    "SELECT p.full_name,p.seat_no FROM passenger p JOIN booking b ON b.id=p.booking_id WHERE b.ref=? ORDER BY p.seat_no",
    [ref],
  );
  return { ...rows[0], passengers };
}
async function cancel(user, ref) {
  return transaction(async (c) => {
    const [[b]] = await c.execute(
      "SELECT * FROM booking WHERE ref=? FOR UPDATE",
      [ref],
    );
    if (!b || (user.role !== "admin" && b.owner_id !== user.id))
      fail("Reservation not found.", 404);
    await c.execute("UPDATE booking SET status='cancelled' WHERE id=?", [b.id]);
    await c.execute("UPDATE payment SET state='reversed' WHERE booking_id=?", [
      b.id,
    ]);
    await c.execute("UPDATE passenger SET released=1 WHERE booking_id=?", [
      b.id,
    ]);
    return { ok: true };
  });
}
module.exports = { trips, cancel };
