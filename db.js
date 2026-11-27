const mysql = require("mysql2/promise");
const crypto = require("node:crypto");
const config = {
  host: process.env.DB_HOST || "127.0.0.1",
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || "flint",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "flint_air",
  dateStrings: true,
  timezone: "Z",
};
const pool = mysql.createPool({ ...config, connectionLimit: 12 });
function hash(password, salt = crypto.randomBytes(16).toString("hex")) {
  return salt + "." + crypto.scryptSync(password, salt, 64).toString("hex");
}
async function transaction(work) {
  const c = await pool.getConnection();
  try {
    await c.beginTransaction();
    const result = await work(c);
    await c.commit();
    return result;
  } catch (e) {
    await c.rollback();
    throw e;
  } finally {
    c.release();
  }
}
module.exports = { pool, config, hash, transaction };
