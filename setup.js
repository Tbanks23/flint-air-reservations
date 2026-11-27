const fs = require("node:fs");
const mysql = require("mysql2/promise");
const { config, hash, pool } = require("./db");
(async () => {
  const c = await mysql.createConnection({
    ...config,
    multipleStatements: true,
  });
  try {
    const [tables] = await c.query("SHOW TABLES");
    if (tables.length)
      throw Error(
        "Setup needs an empty database. Existing tables were preserved.",
      );
    for (const file of ["schema.sql", "seed.sql"])
      await c.query(fs.readFileSync(file, "utf8"));
    for (const role of ["customer", "admin"])
      await c.execute(
        "INSERT INTO account(email,password_hash,role) VALUES(?,?,?)",
        [role + "@flint.example", hash("FlintDemo2026!"), role],
      );
    console.log("Demo flights and classroom accounts are ready.");
  } finally {
    await c.end();
    await pool.end();
  }
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
