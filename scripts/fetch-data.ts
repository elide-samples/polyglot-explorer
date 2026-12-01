// Refreshes data/earthquakes.csv from the USGS earthquake catalog (public domain).
// Usage: elide run scripts/fetch-data.ts [year]

import { writeFile } from "node:fs/promises";
import { parse, stringify } from "elide:csv";

const COLUMNS = ["time", "latitude", "longitude", "depth", "mag", "magType", "place", "type", "id"] as const;
const ENDPOINT = "https://earthquake.usgs.gov/fdsnws/event/1/query";

const year = Number(process.argv[2] ?? 2025);
// The API returns at most 20,000 events per request, so fetch one quarter at a time.
const quarters = [
  [`${year}-01-01`, `${year}-04-01`],
  [`${year}-04-01`, `${year}-07-01`],
  [`${year}-07-01`, `${year}-10-01`],
  [`${year}-10-01`, `${year + 1}-01-01`],
];

const rows: Record<string, string>[] = [];
for (const [start, end] of quarters) {
  const query = new URLSearchParams({
    format: "csv",
    starttime: start,
    endtime: end,
    minmagnitude: "2.5",
    orderby: "time-asc",
  });
  const response = await fetch(`${ENDPOINT}?${query}`);
  if (!response.ok) throw new Error(`USGS returned ${response.status} for ${start}..${end}`);
  const table = parse(await response.text());
  for (const row of table) {
    rows.push(Object.fromEntries(COLUMNS.map((c) => [c, (row as Record<string, string>)[c] ?? ""])));
  }
  console.log(`${start}..${end}: ${table.length} events`);
}

await writeFile("data/earthquakes.csv", stringify(rows, { columns: [...COLUMNS] }));
console.log(`wrote ${rows.length} events to data/earthquakes.csv`);
