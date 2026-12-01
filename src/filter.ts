import { type CelProgram, compile } from "elide:cel";
import type { Quake } from "./ingest.ts";

/** Variables a filter may reference. */
export const VARIABLES = ["quake"] as const;

const MAX_LENGTH = 500;
const CACHE_SIZE = 128;
const cache = new Map<string, CelProgram>();

/** A filter that does not compile, references unknown variables, or fails while evaluating. */
export class FilterError extends Error {
  override name = "FilterError";
}

function message(e: unknown): string {
  const text = e instanceof Error ? e.message : String(e);
  return text.replace(/^(Invalid CEL expression|CEL evaluation failed): /, "");
}

/** Compiles a CEL filter once; an empty filter matches everything. */
export function compileFilter(source: string): CelProgram {
  const expr = source.trim() || "true";
  const cached = cache.get(expr);
  if (cached) return cached;
  if (expr.length > MAX_LENGTH) throw new FilterError(`filter is longer than ${MAX_LENGTH} characters`);

  let program: CelProgram;
  try {
    program = compile(expr);
  } catch (e) {
    throw new FilterError(message(e));
  }
  const unknown = program.variables.filter((v) => !(VARIABLES as readonly string[]).includes(v));
  if (unknown.length > 0) {
    throw new FilterError(`unknown variable ${unknown.join(", ")}; filters read fields of quake`);
  }

  if (cache.size >= CACHE_SIZE) cache.delete(cache.keys().next().value!);
  cache.set(expr, program);
  return program;
}

/** The events `program` accepts. */
export function applyFilter(program: CelProgram, quakes: readonly Quake[]): Quake[] {
  if (program.source === "true") return [...quakes];
  const out: Quake[] = [];
  for (const quake of quakes) {
    let keep: boolean;
    try {
      keep = program.test({ quake: quake as any });
    } catch (e) {
      if (e instanceof TypeError) throw new FilterError("filter must evaluate to true or false");
      throw new FilterError(`${message(e)} (event ${quake.id})`);
    }
    if (keep) out.push(quake);
  }
  return out;
}
