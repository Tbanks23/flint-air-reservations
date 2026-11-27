const { randomBytes, timingSafeEqual } = require("node:crypto");
const { pool, hash } = require("./db");
const { fail } = require("./bookings");
const sessions = new Map();
function current(req) {
  const token = (req.headers.cookie || "").match(
    /(?:^|; )flint=([a-f0-9]+)/,
  )?.[1];
  const s = sessions.get(token);
  if (s && s.until > Date.now()) return s.user;
  if (token) sessions.delete(token);
  return null;
}
function required(req) {
  return current(req) || fail("Sign in to continue.", 401);
}
async function auth(p, req, res, data) {
  if (p === "logout") {
    const token = (req.headers.cookie || "").match(
      /(?:^|; )flint=([a-f0-9]+)/,
    )?.[1];
    sessions.delete(token);
    res.setHeader(
      "Set-Cookie",
      "flint=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0",
    );
    return { ok: true };
  }
  const email = String(data.email || "")
      .trim()
      .toLowerCase(),
    password = data.password;
  if (
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    email.length > 150 ||
    typeof password !== "string" ||
    password.length < 8 ||
    password.length > 128
  )
    fail("Enter a valid email and a password of 8–128 characters.");
  if (p === "register") {
    try {
      await pool.execute(
        "INSERT INTO account(email,password_hash) VALUES(?,?)",
        [email, hash(password)],
      );
    } catch (e) {
      if (e.code === "ER_DUP_ENTRY")
        fail("This email already has an account.", 409);
      throw e;
    }
  }
  const [[user]] = await pool.execute("SELECT * FROM account WHERE email=?", [
    email,
  ]);
  if (
    !user ||
    !timingSafeEqual(
      Buffer.from(user.password_hash),
      Buffer.from(hash(password, user.password_hash.split(".")[0])),
    )
  )
    fail("Email or password is incorrect.", 401);
  const safe = { id: user.id, email: user.email, role: user.role },
    token = randomBytes(32).toString("hex");
  sessions.set(token, { user: safe, until: Date.now() + 8 * 3600000 });
  res.setHeader(
    "Set-Cookie",
    "flint=" + token + "; Path=/; HttpOnly; SameSite=Strict; Max-Age=28800",
  );
  return safe;
}
module.exports = { current, required, auth };
