import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { applyFilter, compileFilter, FilterError } from "../src/filter.ts";
import type { Quake } from "../src/ingest.ts";

const quake = (fields: Partial<Quake>): Quake => ({
  id: "x",
  time: 0,
  date: "2025-01-01",
  lat: 0,
  lon: 0,
  depth: 10,
  mag: 3,
  magType: "ml",
  place: "somewhere",
  region: "somewhere",
  type: "earthquake",
  ...fields,
});

const QUAKES = [
  quake({ id: "a", mag: 4.5, depth: 12.5, region: "Alaska", date: "2025-03-01" }),
  quake({ id: "b", mag: 6, depth: 400, region: "Fiji", date: "2025-08-01" }),
  quake({ id: "c", mag: 2.7, depth: 0.5, region: "CA", type: "quarry blast" }),
];

const ids = (filter: string) => applyFilter(compileFilter(filter), QUAKES).map((q) => q.id);

describe("compileFilter", () => {
  it("treats an empty filter as match-all", () => {
    assert.deepEqual(ids("  "), ["a", "b", "c"]);
  });

  it("caches compiled programs", () => {
    assert.equal(compileFilter("quake.mag > 1.0"), compileFilter(" quake.mag > 1.0 "));
  });

  it("reports syntax errors without the CEL prefix", () => {
    assert.throws(() => compileFilter("quake.mag >="), (e: Error) => {
      assert.ok(e instanceof FilterError);
      assert.match(e.message, /^expected expression/);
      return true;
    });
  });

  it("rejects unknown variables", () => {
    assert.throws(() => compileFilter("user.mag > 1.0"), /unknown variable user/);
  });

  it("rejects overly long filters", () => {
    assert.throws(() => compileFilter(`quake.mag > 1.0${" ".repeat(600)}&& true`), /longer than/);
  });
});

describe("applyFilter", () => {
  it("compares int and double freely", () => {
    assert.deepEqual(ids("quake.mag >= 6"), ["b"]);
    assert.deepEqual(ids("quake.mag >= 4.5"), ["a", "b"]);
  });

  it("supports strings, lists and macros", () => {
    assert.deepEqual(ids("quake.region in ['Alaska', 'CA']"), ["a", "c"]);
    assert.deepEqual(ids("quake.type.startsWith('quarry')"), ["c"]);
    assert.deepEqual(ids("quake.date >= '2025-07-01'"), ["b"]);
    assert.deepEqual(ids("[1, 2].exists(x, x == 2) && quake.depth > 100.0"), ["b"]);
  });

  it("needs double() for arithmetic on whole-number values", () => {
    // b's magnitude is the JavaScript number 6, which CEL sees as an int.
    assert.throws(() => ids("quake.mag * 2.0 > 9.0"), /no matching overload/);
    assert.deepEqual(ids("double(quake.mag) * 2.0 > 9.0"), ["b"]);
  });

  it("requires a boolean result", () => {
    assert.throws(() => ids("quake.mag"), /true or false/);
  });
});
