import assert from "node:assert/strict";
import { describe, it } from "node:test";

// Importing the entry module loads the full catalog; requests go straight to its fetch handler.
const server = (await import("../src/server.ts")).default;

async function call(method: string, path: string, body?: unknown) {
  const init: RequestInit = { method };
  if (body !== undefined) init.body = typeof body === "string" ? body : JSON.stringify(body);
  const response = await server.fetch(new Request(`http://localhost${path}`, init));
  const type = response.headers.get("content-type") ?? "";
  return { status: response.status, type, json: type.includes("json") ? await response.json() : undefined };
}

describe("server", () => {
  it("describes fields", async () => {
    const { status, json } = await call("GET", "/api/fields");
    assert.equal(status, 200);
    assert.deepEqual(json.variables, ["quake"]);
    assert.ok(json.total > 20000);
  });

  it("queries with a limit and sort", async () => {
    const { json } = await call("POST", "/api/query", { filter: "quake.mag >= 7.0", sort: "mag", limit: 3 });
    assert.ok(json.count >= 3);
    assert.equal(json.rows.length, 3);
    assert.ok(json.rows[0].mag >= json.rows[1].mag);
  });

  it("returns filter errors as 400", async () => {
    for (const filter of ["quake.mag >=", "nope > 1", "quake.mag"]) {
      const { status, json } = await call("POST", "/api/query", { filter });
      assert.equal(status, 400, filter);
      assert.equal(typeof json.error, "string");
    }
    assert.equal((await call("POST", "/api/query", "not json")).status, 400);
  });

  it("computes statistics in Python", async () => {
    const { json } = await call("POST", "/api/stats", { filter: "" });
    assert.ok(Math.abs(json.stats.gutenbergRichter.b - 1) < 0.2, `b = ${json.stats.gutenbergRichter.b}`);
  });

  it("counts alerts within the filter", async () => {
    const all = await call("POST", "/api/alerts", {});
    const deep = await call("POST", "/api/alerts", { filter: "quake.depth > 300.0" });
    const count = (r: any, name: string) => r.json.alerts.find((a: any) => a.name === name).count;
    assert.equal(count(deep, "Deep focus"), count(all, "Deep focus"));
    assert.ok(count(deep, "Major") <= count(all, "Major"));
  });

  it("serves only known static files", async () => {
    const page = await call("GET", "/");
    assert.equal(page.status, 200);
    assert.match(page.type, /text\/html/);
    assert.equal((await call("GET", "/../data/earthquakes.csv")).status, 404);
    assert.equal((await call("GET", "/api/query")).status, 405);
  });
});
