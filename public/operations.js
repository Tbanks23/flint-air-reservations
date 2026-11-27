const resources = {
  airport: {
    title: "Airports",
    fields: { code: "Airport code", city: "City" },
  },
  aircraft: {
    title: "Aircraft",
    fields: {
      id: "Aircraft ID",
      tail: "Tail identifier",
      capacity: "Seat capacity",
    },
  },
  flight: {
    title: "Flight routes",
    fields: {
      id: "Flight ID",
      number: "Flight number",
      origin: "Origin",
      destination: "Destination",
    },
  },
  departure: {
    title: "Schedule and fares",
    fields: {
      id: "Departure ID",
      flight_id: "Flight route",
      aircraft_id: "Aircraft",
      leaves_at: "Departs (UTC)",
      arrives_at: "Arrives (UTC)",
      fare_cents: "Fare in cents",
    },
  },
};
async function operations() {
  if (!me || me.role !== "admin") {
    app.textContent = "Administrator access required.";
    return;
  }
  const kind = new URLSearchParams(location.search).get("kind") || "departure",
    spec = resources[kind];
  if (!spec) throw Error("Unknown record type.");
  const data = await api("admin/" + kind),
    fields = Object.keys(spec.fields),
    id = fields[0];
  const ports = await api("airports"),
    flights = await api("admin/flight"),
    planes = await api("admin/aircraft");
  const options = {
    origin: ports.map((p) => [p.code, p.city]),
    destination: ports.map((p) => [p.code, p.city]),
    flight_id: flights.map((f) => [f.id, f.number]),
    aircraft_id: planes.map((p) => [p.id, p.tail]),
  };
  app.innerHTML =
    '<div class="actions">' +
    Object.entries(resources)
      .map(
        ([k, r]) =>
          '<a class="button" href="?kind=' + k + '">' + r.title + "</a>",
      )
      .join("") +
    '<a href="/trips.html">Manage reservations</a></div><h2>' +
    spec.title +
    '</h2><div id="editor"></div><div id="records"></div>';
  const editor = document.querySelector("#editor");
  function edit(row) {
    const columns = row || id === "id" ? fields.slice(1) : fields;
    editor.innerHTML =
      "<form><h3>" +
      (row ? "Edit record " + esc(row[id]) : "Add record") +
      '</h3><div class="row">' +
      columns
        .map((k) => {
          let input;
          if (options[k])
            input =
              '<select name="' +
              k +
              '">' +
              options[k]
                .map(
                  ([v, t]) =>
                    '<option value="' +
                    esc(v) +
                    '" ' +
                    (row && row[k] == v ? "selected" : "") +
                    ">" +
                    esc(t) +
                    "</option>",
                )
                .join("") +
              "</select>";
          else {
            const type = k.endsWith("_at")
              ? "datetime-local"
              : ["capacity", "fare_cents"].includes(k)
                ? "number"
                : "text";
            input =
              '<input required name="' +
              k +
              '" type="' +
              type +
              '" value="' +
              esc(row?.[k] ?? "").replace(" ", "T") +
              '">';
          }
          return "<label>" + spec.fields[k] + input + "</label>";
        })
        .join("") +
      "</div><p><button>" +
      (row ? "Save changes" : "Add record") +
      "</button></p></form>";
    handle(editor.querySelector("form"), async (form) => {
      const payload = Object.fromEntries(form);
      if (row) payload[id] = row[id];
      await api("admin/" + kind + "/" + (row ? "edit" : "add"), payload);
      await operations();
      notice("Record saved.");
    });
  }
  edit(null);
  const records = document.querySelector("#records");
  if (!data.length) records.textContent = "No records yet.";
  for (const row of data) {
    const item = document.createElement("article");
    item.innerHTML =
      "<div>" +
      fields
        .map(
          (k) =>
            "<small>" + spec.fields[k] + "</small> <b>" + esc(row[k]) + "</b>",
        )
        .join(" · ") +
      '</div><div class="actions"><button>Edit</button><button>Remove</button></div>';
    const [update, remove] = item.querySelectorAll("button");
    update.onclick = () => {
      edit(row);
      editor.scrollIntoView();
    };
    remove.onclick = async () => {
      if (!confirm("Remove this record?")) return;
      try {
        await api("admin/" + kind + "/remove", { [id]: row[id] });
        await operations();
      } catch (e) {
        notice(e.message);
      }
    };
    records.append(item);
  }
}
