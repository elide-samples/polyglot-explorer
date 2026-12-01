## `quakecel`

[![CI](https://github.com/elide-samples/quakecel/actions/workflows/on.push.yml/badge.svg)](https://github.com/elide-samples/quakecel/actions/workflows/on.push.yml)
[![Codecov](https://codecov.io/gh/elide-samples/quakecel/graph/badge.svg)](https://codecov.io/gh/elide-samples/quakecel)
[![TypeScript + Python](https://img.shields.io/badge/languages-TypeScript%20%2B%20Python-3178c6)](src)
[![License: Apache-2.0 OR MIT](https://img.shields.io/badge/license-Apache--2.0%20OR%20MIT-blue)](#license)
[![Made with Elide](https://img.shields.io/badge/made%20with-elide.dev-8b5cf6)](https://elide.dev)
[![Elide 1.6.4](https://img.shields.io/badge/Elide-1.6.4-8b5cf6)](mise.toml)

Explore a year of earthquakes with filters you type as [CEL](https://cel.dev) expressions and statistics computed in
Python. A TypeScript server and a Python module share one [Elide](https://elide.dev) process, and the project has
no dependencies to install.

🗄️ **CSV in, SQLite behind:** `elide:csv` streams the 29,000-event USGS catalog in batches into an in-memory
`elide:sqlite` database at startup.

🔎 **Filters in CEL:** `elide:cel` compiles each filter once, type-checks it before it runs, and evaluates it against
every event. CEL has no side effects and evaluation is bounded, which makes it a safe language for user-written rules.

🐍 **Statistics in Python:** the server imports `src/analytics.py` directly. Python reads the JavaScript event objects
in place and fits the Gutenberg–Richter magnitude–frequency law with `statistics.linear_regression`.

🚨 **Saved alerts in YAML:** `data/alerts.yaml`, read with `elide:yaml`, holds named CEL rules that are counted within
the current filter.

🧪 **Tests and coverage across both languages:** `elide test` writes JUnit XML and one LCOV coverage report covering
the TypeScript and the Python it calls; CI uploads both to Codecov.

| What | Elide feature |
| --- | --- |
| HTTP server, routing, static files | `Elide.serve`, `URLPattern`, `node:fs/promises` |
| CSV parsing with typed columns | `elide:csv` (TruffleData) |
| Embedded database | `elide:sqlite` |
| User-supplied filters and rules | `elide:cel` (TruffleCEL) |
| Config | `elide:yaml` |
| Statistics | Python 3.13 standard library, imported from TypeScript with `--interop` |
| Tests | `elide test` (`node:test`), `elide python -m unittest` |

### 📸 Screenshots

The whole 2025 catalog, with Python's Gutenberg–Richter fit and the saved alerts:

![QuakeCEL showing all 29,323 events](docs/screenshots/overview.png)

M4.5+ events in Japan sorted by magnitude, in dark mode. Filters are kept in the URL, so this view is
`/?filter=quake.region == 'Japan' && quake.mag >= 4.5&sort=mag`:

![QuakeCEL filtered to M4.5+ events in Japan](docs/screenshots/filtered.png)

### Run it

Install Elide (see [elide.help](https://elide.help)), or use [mise](https://mise.jdx.dev) with the pinned version in
`mise.toml`. Then add the Python component:

```bash
mise install
elide setup python
elide run start          # http://127.0.0.1:8080
```

`start` runs `elide --interop serve src/server.ts`, which shows live request statistics in the terminal. `--interop`
lets JavaScript import Python and has no manifest setting. The server prints the address it bound; set `PORT` and
`HOST` to change it, e.g. `PORT=8123 elide run start`, or `HOST=0.0.0.0` to accept connections from other machines.
`elide serve --port` does not apply: the app starts its server with `Elide.serve` so it can report the address.

To run with read access limited to the project's own files (Elide's sandbox):

```bash
elide --interop --allow-read=./data,./public,./src run src/server.ts
```

Leave out `./data` and startup fails with `EACCES` on the CSV.

### Filters

Each event is `quake`, with these fields:

| Field | Type |
| --- | --- |
| `mag`, `depth` (km), `lat`, `lon` | `double` |
| `date` | `string`, `YYYY-MM-DD` (UTC) |
| `time` | `int`, epoch milliseconds |
| `region`, `place`, `type`, `magType`, `id` | `string` |

Some filters to try:

```cel
quake.mag >= 6.0
quake.mag >= 5.0 && quake.depth < 70.0
quake.region == 'Japan'
quake.region in ['Alaska', 'CA'] && quake.mag > 4.0
quake.place.contains('Volcano')
quake.date >= '2025-07-29' && quake.date <= '2025-08-05'
quake.type != 'earthquake'
quake.lat < 0.0 && double(quake.mag) * 10.0 > 55.0
```

CEL sees whole-number values such as a magnitude of `5` as `int`. Comparisons mix `int` and `double` freely, but
arithmetic does not, so wrap a field in `double()` before doing arithmetic on it.

### Test

```bash
elide test --coverage    # TypeScript tests, which also exercise the Python module
elide run test-py        # Python unittest suite; also runs under plain python3
```

### Data

`data/earthquakes.csv` holds every M2.5+ event in the [USGS earthquake catalog](https://earthquake.usgs.gov/) for
2025. The catalog is public domain. Refresh it, or fetch another year, with:

```bash
elide run fetch-data            # 2025
elide run scripts/fetch-data.ts 2024
```

### API

| Route | Body | Returns |
| --- | --- | --- |
| `GET /api/fields` | | Field types, value ranges, event types |
| `POST /api/query` | `{ filter, sort?, limit? }` | Match count, CEL time, first `limit` (≤ 200) events |
| `POST /api/stats` | `{ filter }` | Python summary: quartiles, histogram, Gutenberg–Richter fit, top regions |
| `POST /api/alerts` | `{ filter }` | Each saved alert with its count among matching events |

An invalid filter returns `400` with the CEL diagnostic.

### Issues

Found a problem with this sample or with Elide? Report it through [elide.help](https://elide.help/docs/reporting-issues).
Coding agents can file a report through the docs MCP server at `https://elide.help/mcp`.

### License

Licensed under either of

- Apache License, Version 2.0 ([`LICENSE-APACHE`](LICENSE-APACHE) or https://www.apache.org/licenses/LICENSE-2.0)
- MIT license ([`LICENSE-MIT`](LICENSE-MIT) or https://opensource.org/licenses/MIT)

at your option.

Unless you explicitly state otherwise, any contribution intentionally submitted for inclusion in the work by you, as
defined in the Apache-2.0 license, shall be dual licensed as above, without any additional terms or conditions.
