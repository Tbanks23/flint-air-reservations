const http = require("node:http"),
  path = require("node:path"),
  fs = require("node:fs");
const { pool } = require("./db");
const { search, detail, book, fail } = require("./bookings");
const { current, required, auth } = require("./auth");
const { trips, cancel } = require("./trips");
const { manage } = require("./admin");
const types = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "text/javascript",
};
async function body(req) {
  let s = "";
  for await (const chunk of req) {
    s += chunk;
    if (s.length > 30000) fail("Form too large.", 413);
  }
  try {
    return JSON.parse(s);
  } catch {
    fail("Invalid form data.");
  }
}
async function api(req, res, url) {
  const p = url.pathname,
    method = req.method;
  if (p.startsWith("/api/admin/")) {
    if (required(req).role !== "admin")
      fail("Administrator access required.", 403);
    const [, , , kind, action] = p.split("/");
    if (method === "GET" && !action) return manage(kind, "list", {});
    if (method === "POST" && action)
      return manage(kind, action, await body(req));
    fail("Unknown operation.", 404);
  }
  if (p === "/api/me") return current(req);
  if (/^\/api\/(login|logout|register)$/.test(p) && method === "POST")
    return auth(p.slice(5), req, res, await body(req));
  if (p === "/api/trips" && method === "GET") return trips(required(req), null);
  if (/^\/api\/trips\/[a-f0-9]{12}$/i.test(p)) {
    if (method === "GET") return trips(required(req), p.split("/").pop());
    if (method === "POST") return cancel(required(req), p.split("/").pop());
  }
  if (p === "/api/airports" && method === "GET")
    return (await pool.query("SELECT * FROM airport ORDER BY city"))[0];
  if (p === "/api/flights" && method === "GET") return search(url.searchParams);
  if (/^\/api\/flights\/\d+$/.test(p) && method === "GET")
    return detail(p.split("/").pop());
  if (p === "/api/book" && method === "POST")
    return book(required(req), await body(req));
  fail("Page not found.", 404);
}
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    if (url.pathname.startsWith("/api/")) {
      if (
        req.method !== "GET" &&
        req.headers.origin &&
        new URL(req.headers.origin).host !== req.headers.host
      )
        fail("Request origin rejected.", 403);
      const result = await api(req, res, url);
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify(result));
      return;
    }
    const name = url.pathname === "/" ? "index.html" : url.pathname.slice(1);
    if (
      !/^[a-z-]+\.(html|js|css)$/.test(name) ||
      !fs.existsSync(path.join(__dirname, "public", name))
    )
      fail("Page not found.", 404);
    res.setHeader(
      "Content-Type",
      types[path.extname(name)] + "; charset=utf-8",
    );
    res.end(fs.readFileSync(path.join(__dirname, "public", name)));
  } catch (e) {
    if (
      [
        "ER_NO_REFERENCED_ROW_2",
        "ER_ROW_IS_REFERENCED_2",
        "ER_CHECK_CONSTRAINT_VIOLATED",
        "ER_TRUNCATED_WRONG_VALUE",
      ].includes(e.code)
    ) {
      e.status = 409;
      e.message = "Check related records, dates, or allowed values.";
    }
    const duplicate = e.code === "ER_DUP_ENTRY";
    res.statusCode = e.status || (duplicate ? 409 : 500);
    res.setHeader("Content-Type", "application/json");
    if (res.statusCode === 500) console.error(e.code || e.message);
    res.end(
      JSON.stringify({
        error: e.status
          ? e.message
          : duplicate
            ? "That seat or record is already taken. Refresh and try again."
            : "The server could not complete this request.",
      }),
    );
  }
});
server.listen(Number(process.env.PORT || 3000), "127.0.0.1", () =>
  console.log("Flint Air ready on port " + (process.env.PORT || 3000)),
);
