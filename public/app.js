const EXAMPLES = [
  "quake.mag >= 6.0",
  "quake.mag >= 5.0 && quake.depth < 70.0",
  "quake.region == 'Japan'",
  "quake.place.contains('Volcano')",
  "quake.date >= '2025-07-29' && quake.date <= '2025-08-05'",
  "quake.region in ['Alaska', 'CA'] && quake.mag > 4.0",
  "quake.type != 'earthquake'",
  "quake.lat < 0.0 && double(quake.mag) * 10.0 > 55.0",
];

const $ = (id) => document.getElementById(id);
const SVG = "http://www.w3.org/2000/svg";

function el(tag, attrs = {}, text) {
  const node = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (text !== undefined) node.textContent = text;
  return node;
}

function html(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

async function post(path, body) {
  const response = await fetch(path, { method: "POST", body: JSON.stringify(body) });
  const json = await response.json();
  if (!response.ok) throw new Error(json.error ?? response.statusText);
  return json;
}

function histogram(svg, bins) {
  svg.replaceChildren();
  if (!bins?.length) return;
  const max = Math.max(...bins.map((b) => b[1]));
  const w = 380 / bins.length;
  bins.forEach(([lo, n], i) => {
    const h = (n / max) * 160;
    const bar = el("rect", { x: 10 + i * w + 1, y: 175 - h, width: w - 2, height: h, class: "bar" });
    bar.append(el("title", {}, `M${lo.toFixed(1)}–${(lo + 0.5).toFixed(1)}: ${n}`));
    svg.append(bar, el("text", { x: 10 + i * w + w / 2, y: 192, class: "tick" }, lo.toFixed(1)));
  });
}

function gutenbergRichter(svg, fit) {
  svg.replaceChildren();
  if (!fit) {
    svg.append(el("text", { x: 200, y: 100, class: "empty" }, "not enough events to fit"));
    return;
  }
  const xs = fit.points.map((p) => p[0]);
  const ys = fit.points.map((p) => p[1]);
  const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
  const y1 = Math.max(...ys) * 1.05 || 1;
  const px = (x) => 30 + ((x - x0) / (x1 - x0 || 1)) * 355;
  const py = (y) => 175 - (y / y1) * 160;
  svg.append(el("line", { x1: px(x0), y1: py(fit.a - fit.b * x0), x2: px(x1), y2: py(fit.a - fit.b * x1), class: "fit" }));
  for (const [m, logN] of fit.points) {
    const dot = el("circle", { cx: px(m), cy: py(logN), r: 3, class: "dot" });
    dot.append(el("title", {}, `M≥${m}: ${Math.round(10 ** logN)} events`));
    svg.append(dot);
  }
  svg.append(
    el("text", { x: 385, y: 20, class: "label end" }, `b = ${fit.b}  (Mc ${fit.mc})`),
    el("text", { x: 30, y: 192, class: "tick" }, `M${x0}`),
    el("text", { x: 385, y: 192, class: "tick" }, `M${x1}`),
    el("text", { x: 4, y: 20, class: "tick start" }, "log N"),
  );
}

function map(svg, rows) {
  svg.replaceChildren(el("rect", { x: 0, y: 0, width: 720, height: 360, class: "sea" }));
  for (let lat = -60; lat <= 60; lat += 30) {
    svg.append(el("line", { x1: 0, x2: 720, y1: 180 - lat * 2, y2: 180 - lat * 2, class: "grid" }));
  }
  for (let lon = -150; lon <= 150; lon += 30) {
    svg.append(el("line", { y1: 0, y2: 360, x1: 360 + lon * 2, x2: 360 + lon * 2, class: "grid" }));
  }
  for (const q of rows) {
    const dot = el("circle", { cx: 360 + q.lon * 2, cy: 180 - q.lat * 2, r: Math.max(1.5, (q.mag - 2) * 1.3) });
    dot.setAttribute("class", "quake");
    dot.append(el("title", {}, `M${q.mag} ${q.place} (${q.date})`));
    svg.append(dot);
  }
}

function cards(stats, query, timing) {
  const items = [
    [`Matches of ${query.total.toLocaleString()}`, query.count.toLocaleString()],
    ["Median magnitude", stats.mag ? stats.mag.quartiles[1] : "–"],
    ["Largest", stats.mag ? `M${stats.mag.max}` : "–"],
    ["Median depth", stats.depth ? `${stats.depth.median} km` : "–"],
    ["b-value", stats.gutenbergRichter?.b ?? "–"],
  ];
  $("cards").replaceChildren(
    ...items.map(([k, v]) => {
      const card = html("div", undefined, "card");
      card.append(html("span", k), html("strong", String(v)));
      return card;
    }),
  );
  $("status").textContent = `CEL ${timing.filterMs} ms · Python ${timing.statsMs} ms`;
}

function alerts(items) {
  $("alerts").replaceChildren(
    ...items.map((a) => {
      const li = html("li");
      li.title = "Use this rule as the filter";
      li.append(html("b", a.name), html("span", a.count.toLocaleString(), "count"), html("small", a.description));
      li.append(html("code", a.rule));
      li.onclick = () => setFilter(a.rule);
      return li;
    }),
  );
}

function table(rows) {
  $("rows").replaceChildren(
    ...rows.map((q) => {
      const tr = html("tr");
      for (const v of [q.date, q.mag, q.depth, q.place, q.type]) tr.append(html("td", String(v)));
      return tr;
    }),
  );
}

let generation = 0;
async function run() {
  const mine = ++generation;
  const body = { filter: $("filter").value, sort: $("sort").value, limit: 200 };
  const url = new URL(location.href);
  for (const key of ["filter", "sort"]) {
    if (body[key] && !(key === "sort" && body[key] === "time")) url.searchParams.set(key, body[key]);
    else url.searchParams.delete(key);
  }
  history.replaceState(null, "", url);
  try {
    const [query, stats, alertCounts] = await Promise.all([
      post("/api/query", body),
      post("/api/stats", body),
      post("/api/alerts", body),
    ]);
    if (mine !== generation) return;
    $("error").hidden = true;
    cards(stats.stats, query, stats);
    histogram($("histogram"), stats.stats.histogram);
    gutenbergRichter($("gr"), stats.stats.gutenbergRichter);
    map($("map"), query.rows);
    alerts(alertCounts.alerts);
    $("regions").replaceChildren(
      ...(stats.stats.topRegions ?? []).map(([region, n]) => html("li", `${region}: ${n.toLocaleString()}`)),
    );
    table(query.rows);
  } catch (e) {
    if (mine !== generation) return;
    $("error").textContent = e.message;
    $("error").hidden = false;
  }
}

function setFilter(text) {
  $("filter").value = text;
  run();
}

let timer;
$("filter").addEventListener("input", () => {
  clearTimeout(timer);
  timer = setTimeout(run, 300);
});
$("sort").addEventListener("change", run);

$("examples").replaceChildren(
  ...EXAMPLES.map((text) => {
    const b = html("button", text);
    b.type = "button";
    b.onclick = () => setFilter(text);
    return b;
  }),
);

const fields = await (await fetch("/api/fields")).json();
$("fields").replaceChildren(
  ...Object.entries(fields.fields).flatMap(([name, type]) => [html("dt", `quake.${name}`), html("dd", type)]),
);
const params = new URLSearchParams(location.search);
$("filter").value = params.get("filter") ?? "";
if (["time", "mag", "depth"].includes(params.get("sort"))) $("sort").value = params.get("sort");
run();
