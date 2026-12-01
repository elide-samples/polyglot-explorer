import { open } from "elide:csv";
import { Database } from "elide:sqlite";

/** One catalog event, as stored in SQLite and seen by CEL filters as `quake`. */
export interface Quake {
  id: string;
  /** Epoch milliseconds. */
  time: number;
  /** UTC calendar date, `YYYY-MM-DD`, so filters can compare dates as strings. */
  date: string;
  lat: number;
  lon: number;
  /** Kilometers. */
  depth: number;
  mag: number;
  magType: string;
  place: string;
  /** The text after the last ", " in `place` (or all of it), without a named event's " Earthquake" suffix. */
  region: string;
  type: string;
}

export type SortKey = "time" | "mag" | "depth";

const ORDER: Record<SortKey, string> = {
  time: "time DESC",
  mag: "mag DESC, time DESC",
  depth: "depth DESC, time DESC",
};

const COLUMNS = {
  time: "string",
  latitude: "number",
  longitude: "number",
  depth: "number",
  mag: "number",
  magType: "string",
  place: "string",
  type: "string",
  id: "string",
} as const;

export function regionOf(place: string): string {
  const name = place.endsWith(" Earthquake") ? place.slice(0, -" Earthquake".length) : place;
  const comma = name.lastIndexOf(", ");
  return comma < 0 ? name : name.slice(comma + 2);
}

/** Catalog events in an in-memory SQLite database. */
export class QuakeStore {
  private constructor(
    private readonly db: Database,
    readonly size: number,
  ) {}

  /** Streams a USGS catalog CSV into a new in-memory database, one transaction per CSV batch. */
  static async load(csv: string | URL): Promise<QuakeStore> {
    const db = new Database(":memory:");
    db.exec(`CREATE TABLE quakes (
      id TEXT PRIMARY KEY, time INTEGER NOT NULL, date TEXT NOT NULL, lat REAL NOT NULL, lon REAL NOT NULL,
      depth REAL NOT NULL, mag REAL NOT NULL, mag_type TEXT NOT NULL, place TEXT NOT NULL, region TEXT NOT NULL,
      type TEXT NOT NULL)`);
    const insert = db.prepare("INSERT INTO quakes VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
    // A transaction body must be synchronous, so each batch is inserted as a whole.
    const insertBatch = db.transaction((rows: Iterable<Record<keyof typeof COLUMNS, any>>) => {
      let n = 0;
      for (const r of rows) {
        const { id, time, latitude, longitude, depth, mag, magType, place, type } = r;
        insert.run(id, Date.parse(time), time.slice(0, 10), latitude, longitude, depth, mag, magType, place,
          regionOf(place), type);
        n++;
      }
      return n;
    });

    let size = 0;
    const reader = open(csv, { columns: COLUMNS });
    try {
      for await (const batch of reader.batches()) size += insertBatch(batch);
    } finally {
      await reader.close();
    }
    return new QuakeStore(db, size);
  }

  /** Every event, ordered by `sort`. */
  all(sort: SortKey = "time"): Quake[] {
    return this.db
      .query(`SELECT id, time, date, lat, lon, depth, mag, mag_type AS magType, place, region, type
              FROM quakes ORDER BY ${ORDER[sort] ?? ORDER.time}`)
      .all() as Quake[];
  }

  /** Value ranges and event types, for the UI's field hints. */
  summary(): { from: number; to: number; minMag: number; maxMag: number; maxDepth: number; types: string[] } {
    const r = this.db
      .query("SELECT min(time) AS f, max(time) AS t, min(mag) AS a, max(mag) AS b, max(depth) AS d FROM quakes")
      .get() as Record<string, number>;
    const types = this.db.query("SELECT type FROM quakes GROUP BY type ORDER BY count(*) DESC").values();
    return { from: r.f, to: r.t, minMag: r.a, maxMag: r.b, maxDepth: r.d, types: types.map((t) => t[0] as string) };
  }
}
