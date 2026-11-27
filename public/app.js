const app = document.querySelector("#app"),
  statusLine = document.querySelector("#status");
const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const money = (n) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(
    n / 100,
  );
async function api(url, data) {
  const r = await fetch(
    "/api/" + url,
    data === undefined
      ? {}
      : {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        },
  );
  const result = await r.json();
  if (!r.ok) throw Error(result.error);
  return result;
}
function notice(message) {
  statusLine.textContent = message;
  statusLine.className = "message";
}
function handle(form, fn) {
  form.onsubmit = async (e) => {
    e.preventDefault();
    notice("");
    const btn = e.submitter;
    if (btn) btn.disabled = true;
    try {
      await fn(new FormData(form));
    } catch (e) {
      notice(e.message);
    } finally {
      if (btn) btn.disabled = false;
    }
  };
}
async function desk() {
  const ports = await api("airports"),
    options =
      '<option value="">All airports</option>' +
      ports
        .map(
          (a) =>
            '<option value="' +
            esc(a.code) +
            '">' +
            esc(a.city) +
            " (" +
            esc(a.code) +
            ")</option>",
        )
        .join("");
  app.innerHTML =
    '<form class="filters"><label>From<select name="origin">' +
    options +
    '</select></label><label>To<select name="destination">' +
    options +
    '</select></label><label>Departure date (UTC)<input type="date" name="date"></label><button>Search flights</button></form><h2>Departures</h2><div id="results"></div>';
  async function list(data) {
    const results = document.querySelector("#results");
    results.textContent = "Searching…";
    const flights = await api("flights?" + new URLSearchParams(data));
    results.innerHTML =
      flights
        .map(
          (f) =>
            "<article><div><small>" +
            esc(f.number) +
            " · " +
            esc(f.leaves_at) +
            " UTC</small><h3>" +
            esc(f.origin) +
            " → " +
            esc(f.destination) +
            "</h3><span>" +
            f.available +
            " seats available</span></div><div><b>" +
            money(f.fare_cents) +
            '</b> &nbsp; <a class="button" href="?flight=' +
            f.id +
            '">Flight details</a></div></article>',
        )
        .join("") || "No flights match your search.";
  }
  handle(app.querySelector("form"), list);
  await list({});
}
async function seats(id) {
  const f = await api("flights/" + id);
  app.innerHTML =
    "<h2>" +
    esc(f.number) +
    " · " +
    esc(f.origin) +
    " → " +
    esc(f.destination) +
    "</h2><p>Departs " +
    esc(f.leaves_at) +
    " · Arrives " +
    esc(f.arrives_at) +
    " UTC</p><p>" +
    money(f.fare_cents) +
    " per passenger</p>";
  if (!f.available) {
    app.insertAdjacentText("beforeend", "This departure is full.");
    return;
  }
  app.insertAdjacentHTML(
    "beforeend",
    '<form><div id="party"></div><div class="actions"><button type="button" id="add">Add passenger</button><button>Confirm reservation</button></div><p id="total"></p></form>',
  );
  const party = document.querySelector("#party");
  function add() {
    if (party.children.length >= f.available) return;
    const options = Array.from({ length: f.capacity }, (_, i) => i + 1)
      .filter((n) => !f.taken.includes(n))
      .map((n) => "<option>" + n + "</option>")
      .join("");
    party.insertAdjacentHTML(
      "beforeend",
      "<fieldset><legend>Passenger " +
        (party.children.length + 1) +
        '</legend><div class="row"><label>Full name<input required maxlength="80" name="name"></label><label>Seat<select name="seat">' +
        options +
        "</select></label></div></fieldset>",
    );
    const fields = [...party.querySelectorAll("select")],
      used = fields.slice(0, -1).map((s) => s.value);
    const next = [...fields.at(-1).options].find(
      (o) => !used.includes(o.value),
    );
    if (next) fields.at(-1).value = next.value;
    document.querySelector("#total").textContent =
      "Total fare " + money(f.fare_cents * party.children.length);
  }
  add();
  document.querySelector("#add").onclick = add;
  handle(app.querySelector("form"), async (data) => {
    const names = data.getAll("name"),
      numbers = data.getAll("seat");
    const b = await api("book", {
      departure: f.id,
      passengers: names.map((name, i) => ({ name, seat: Number(numbers[i]) })),
    });
    location.href = "/trips.html?ref=" + b.ref;
  });
}
let me;
function account() {
  app.innerHTML =
    '<form><label>Email<input type="email" required name="email" autocomplete="username"></label><label>Password (8–128 characters)<input type="password" required minlength="8" maxlength="128" name="password"></label><p class="actions"><button value="login">Sign in</button><button value="register">Create account</button></p></form>';
  const form = app.querySelector("form");
  form.onsubmit = async (e) => {
    e.preventDefault();
    try {
      await api(e.submitter.value, Object.fromEntries(new FormData(form)));
      const next = new URLSearchParams(location.search).get("flight");
      location.href = next && /^\d+$/.test(next) ? "/?flight=" + next : "/";
    } catch (err) {
      notice(err.message);
    }
  };
}
function gate() {
  app.innerHTML =
    '<p><a class="button" href="/account.html' +
    (location.search.includes("flight=") ? location.search : "") +
    '">Sign in to continue</a></p>';
}
async function myTrips() {
  if (!me) return gate();
  const ref = new URLSearchParams(location.search).get("ref");
  if (ref) {
    const b = await api("trips/" + encodeURIComponent(ref));
    app.innerHTML =
      "<article><div><small>BOOKING " +
      esc(b.ref) +
      "</small><h2>" +
      esc(b.origin) +
      " → " +
      esc(b.destination) +
      "</h2><p>" +
      esc(b.number) +
      " · " +
      esc(b.leaves_at) +
      " UTC</p><p>Arrival " +
      esc(b.arrives_at) +
      " UTC</p><p>" +
      esc(b.status) +
      " · " +
      esc(b.state) +
      " payment</p>" +
      b.passengers
        .map((p) => "<p>" + esc(p.full_name) + " · seat " + p.seat_no + "</p>")
        .join("") +
      "<b>Total fare " +
      money(b.amount_cents) +
      "</b></div></article>" +
      (b.status === "confirmed"
        ? '<button id="cancel">Cancel reservation</button>'
        : "");
    app.insertAdjacentHTML(
      "beforeend",
      ' <button id="print">Print boarding receipt</button>',
    );
    document.querySelector("#print").onclick = () => print();
    const button = document.querySelector("#cancel");
    if (button)
      button.onclick = async () => {
        if (confirm("Cancel this reservation and release all seats?")) {
          try {
            await api("trips/" + ref, {});
            await myTrips();
          } catch (e) {
            notice(e.message);
          }
        }
      };
    return;
  }
  const list = await api("trips");
  app.innerHTML =
    '<form action="/trips.html"><label>Booking reference<input name="ref" required pattern="[a-fA-F0-9]{12}" minlength="12" maxlength="12"></label><button>Look up booking</button></form>' +
    list
      .map(
        (b) =>
          "<article><div><small>" +
          esc(b.ref) +
          " · " +
          esc(b.status) +
          "</small><h3>" +
          esc(b.origin) +
          " → " +
          esc(b.destination) +
          '</h3></div><a href="/trips.html?ref=' +
          esc(b.ref) +
          '">View confirmation</a></article>',
      )
      .join("") +
    (list.length ? "" : "<p>You have no reservations yet.</p>");
}
async function start() {
  me = await api("me");
  const identity = document.querySelector("#identity");
  if (me) {
    identity.innerHTML =
      (me.role === "admin"
        ? '<a href="/admin.html">Operations</a> &nbsp; '
        : "") + '<button id="out">Sign out</button>';
    document.querySelector("#out").onclick = async () => {
      await api("logout", {});
      location.href = "/";
    };
  } else identity.innerHTML = '<a href="/account.html">Sign in</a>';
  if (location.pathname === "/admin.html") return operations();
  if (location.pathname === "/account.html") return account();
  if (location.pathname === "/trips.html") return myTrips();
  const id = new URLSearchParams(location.search).get("flight");
  if (id) {
    if (!me) return gate();
    await seats(id);
  } else await desk();
}
start().catch((e) => {
  app.textContent = "";
  notice(e.message);
});
