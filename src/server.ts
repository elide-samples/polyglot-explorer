// Entry point: elide --interop run src/server.ts
import { readFile } from "node:fs/promises";
import { parseFile } from "elide:yaml";
import { applyFilter, compileFilter, FilterError, VARIABLES } from "./filter.ts";
import { type Quake, QuakeStore, type SortKey } from "./ingest.ts";
import { summarize } from "./stats.ts";

const root = new URL("../", import.meta.url);
const MAX_ROWS = 200;

interface Alert {
  name: string;
  description: string;
  rule: string;
}

const started = performance.now();
const store = await QuakeStore.load(new URL("data/earthquakes.csv", root));
console.log(`loaded ${store.size} events in ${Math.round(performance.now() - started)} ms`);

const alerts = parseFile<Alert[]>(new URL("data/alerts.yaml", root));
for (const alert of alerts) compileFilter(alert.rule); // fail at startup, not on the first request

const FIELDS: Record<keyof Quake, string> = {
  id: "string",
  time: "int (epoch ms)",
  date: "string (YYYY-MM-DD, UTC)",
  lat: "double",
  lon: "double",
  depth: "double (km)",
  mag: "double",
  magType: "string",
  place: "string",
  region: "string",
  type: "string",
};

const STATIC: Record<string, string> = {
  "/": "index.html",
  "/app.js": "app.js",
  "/style.css": "style.css",
};
const TYPES: Record<string, string> = {
  html: "text/html; charset=utf-8",
  js: "text/javascript; charset=utf-8",
  css: "text/css; charset=utf-8",
};

function timed<T>(fn: () => T): [T, number] {
  const start = performance.now();
  const value = fn();
  return [value, Math.round((performance.now() - start) * 10) / 10];
}

/** Filters every event, sorted, with the elapsed filter time. */
function select(body: { filter?: string; sort?: SortKey }): [Quake[], number] {
  const program = compileFilter(String(body.filter ?? ""));
  const all = store.all(body.sort);
  return timed(() => applyFilter(program, all));
}

async function readBody(request: Request): Promise<Record<string, any>> {
  try {
    const body = await request.json();
    return typeof body === "object" && body !== null ? body : {};
  } catch {
    throw new FilterError("request body must be a JSON object");
  }
}

const routes: [string, URLPattern, (request: Request) => Promise<Response> | Response][] = [
  ["GET", new URLPattern({ pathname: "/api/fields" }), () =>
    Response.json({ variables: VARIABLES, fields: FIELDS, total: store.size, ...store.summary() })],

  ["POST", new URLPattern({ pathname: "/api/query" }), async (request) => {
    const body = await readBody(request);
    const [matches, filterMs] = select(body);
    const limit = Math.min(Math.max(Number(body.limit) || 50, 1), MAX_ROWS);
    return Response.json({ total: store.size, count: matches.length, filterMs, rows: matches.slice(0, limit) });
  }],

  ["POST", new URLPattern({ pathname: "/api/stats" }), async (request) => {
    const [matches, filterMs] = select(await readBody(request));
    const [stats, statsMs] = timed(() => summarize(matches));
    return Response.json({ filterMs, statsMs, stats });
  }],

  ["POST", new URLPattern({ pathname: "/api/alerts" }), async (request) => {
    const [matches] = select(await readBody(request));
    const counts = alerts.map((alert) => ({ ...alert, count: applyFilter(compileFilter(alert.rule), matches).length }));
    return Response.json({ alerts: counts });
  }],
];

async function serveStatic(pathname: string): Promise<Response> {
  const name = STATIC[pathname];
  if (!name) return Response.json({ error: "not found" }, { status: 404 });
  const body = await readFile(new URL(`public/${name}`, root));
  return new Response(body, { headers: { "content-type": TYPES[name.split(".").pop()!] } });
}

export default {
  port: Number(process.env.PORT ?? 8080),
  async fetch(request: Request): Promise<Response> {
    const { pathname } = new URL(request.url);
    try {
      for (const [method, pattern, handle] of routes) {
        if (pattern.test({ pathname })) {
          if (request.method !== method) return Response.json({ error: "method not allowed" }, { status: 405 });
          return await handle(request);
        }
      }
      if (request.method !== "GET") return Response.json({ error: "not found" }, { status: 404 });
      return await serveStatic(pathname);
    } catch (e) {
      if (e instanceof FilterError) return Response.json({ error: e.message }, { status: 400 });
      // Elide answers an uncaught handler error with a bare 500 and does not log it.
      console.error(e);
      return Response.json({ error: "internal error" }, { status: 500 });
    }
  },
};
