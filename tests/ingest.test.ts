import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { QuakeStore, regionOf } from "../src/ingest.ts";

const FIXTURE = new URL("fixtures/quakes.csv", import.meta.url);

describe("regionOf", () => {
  it("takes the text after the last comma", () => {
    assert.equal(regionOf("127 km WSW of Merizo Village, Guam"), "Guam");
    assert.equal(regionOf("10 km N of Anchorage, Alaska"), "Alaska");
  });

  it("keeps a place without a comma", () => {
    assert.equal(regionOf("Mid-Indian Ridge"), "Mid-Indian Ridge");
  });

  it("drops a named event's suffix", () => {
    assert.equal(regionOf("2025 Kamchatka Peninsula, Russia Earthquake"), "Russia");
  });
});

describe("QuakeStore", async () => {
  const store = await QuakeStore.load(FIXTURE);

  it("loads every CSV row", () => {
    assert.equal(store.size, 59);
    assert.equal(store.all().length, 59);
  });

  it("types and derives fields", () => {
    const [first] = store.all("time").slice(-1);
    assert.equal(first.id, "us6000pjr6");
    assert.equal(first.time, Date.parse("2025-01-01T00:13:22.650Z"));
    assert.equal(first.date, "2025-01-01");
    assert.equal(first.lat, 12.7441);
    assert.equal(first.mag, 4.2);
    assert.equal(first.region, "Guam");
  });

  it("sorts", () => {
    const byMag = store.all("mag").map((q) => q.mag);
    assert.deepEqual(byMag, [...byMag].sort((a, b) => b - a));
    const byTime = store.all("time").map((q) => q.time);
    assert.deepEqual(byTime, [...byTime].sort((a, b) => b - a));
  });

  it("summarizes ranges", () => {
    const s = store.summary();
    assert.equal(s.minMag, 2.5);
    assert.ok(s.maxMag >= 5);
    assert.ok(s.from < s.to);
    assert.equal(s.types[0], "earthquake");
  });
});
