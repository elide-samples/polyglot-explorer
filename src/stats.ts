// Calls src/analytics.py in the same process. Needs `elide --interop` when this is reached from an entry module.
import type { Quake } from "./ingest.ts";

// Elide 1.6.4 parses a `.py` imported statically from a non-entry `.ts` module as JavaScript; a dynamic import works.
const analytics = (await import("./analytics.py")).default;

export interface Summary {
  count: number;
  mag?: { min: number; max: number; mean: number; quartiles: [number, number, number] };
  depth?: { median: number; shallowShare: number };
  histogram?: [number, number][];
  gutenbergRichter?: { mc: number; a: number; b: number; points: [number, number][] } | null;
  topRegions?: [string, number][];
}

function isPythonDict(value: any): boolean {
  return typeof value === "object" && value !== null && !Array.isArray(value) && typeof value.items === "function";
}

/** Copies a Python value into plain JavaScript; dicts expose methods rather than keys until converted. */
export function toJs(value: any): unknown {
  if (Array.isArray(value)) return Array.from(value, toJs);
  if (isPythonDict(value)) {
    return Object.fromEntries(Array.from(value.items(), ([k, v]: [string, any]) => [k, toJs(v)]));
  }
  return value;
}

/** Statistics for `quakes`, computed by Python, which reads each JavaScript object in place. */
export function summarize(quakes: readonly Quake[]): Summary {
  return toJs(analytics.summarize(quakes)) as Summary;
}
