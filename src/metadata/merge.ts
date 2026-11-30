/**
 * Datawrapper's PATCH /charts/{id} is a JSON merge patch (RFC 7396):
 *   objects merge key by key, arrays and primitives replace, `null` deletes a key.
 * These helpers build such patches safely and compute human-readable diffs for dry runs.
 */

export type Json = null | boolean | number | string | Json[] | { [k: string]: Json };
export type JsonObject = { [k: string]: Json };

/** `Object.prototype` itself is not a plain object here: nothing may walk into it and write there. */
export function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v) && v !== Object.prototype;
}

/**
 * A map keyed by names that come from the caller (column and series names). It has no prototype,
 * so "__proto__" or "constructor" are ordinary keys: reading them returns undefined instead of
 * `Object.prototype`, which every request of the process shares.
 */
export function keyed<T>(source?: Record<string, T> | null): Record<string, T> {
  return Object.assign(Object.create(null) as Record<string, T>, source);
}

/** The one key whose assignment changes an object's prototype instead of adding an entry. */
const PROTO = "__proto__";

/** Deep-merge `patch` into `base` with merge-patch semantics (returns a new object). */
export function applyMergePatch<T>(base: T, patch: unknown): T {
  if (!isPlainObject(patch)) return patch as T;
  const out: Record<string, unknown> = isPlainObject(base) ? { ...base } : {};
  for (const [k, v] of Object.entries(patch)) {
    if (k === PROTO) continue;
    if (v === null) delete out[k];
    else if (isPlainObject(v)) out[k] = applyMergePatch(out[k], v);
    else out[k] = v;
  }
  return out as T;
}

/** Deep merge of two patches (later wins); `undefined` values are skipped. */
export function mergePatches(...patches: (Record<string, unknown> | undefined)[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const p of patches) {
    if (!p) continue;
    for (const [k, v] of Object.entries(p)) {
      if (v === undefined || k === PROTO) continue;
      if (isPlainObject(v) && isPlainObject(out[k]))
        out[k] = mergePatches(out[k] as Record<string, unknown>, v);
      else out[k] = v;
    }
  }
  return out;
}

/** Set a value at a dotted path ("visualize.custom-range-y"), creating objects on the way. */
export function setPath(target: Record<string, unknown>, path: string, value: unknown): void {
  const parts = splitPath(path);
  let cur: Record<string, unknown> = target;
  for (let i = 0; i < parts.length - 1; i++) {
    const p = parts[i]!;
    if (!isPlainObject(cur[p])) cur[p] = {};
    cur = cur[p] as Record<string, unknown>;
  }
  cur[parts[parts.length - 1]!] = value;
}

export class PathError extends Error {}

/**
 * Paths use dots; a key that itself contains dots can be written in brackets: visualize.lines["GDP. real"].
 * A "__proto__" segment is refused: following it would leave the object and reach `Object.prototype`.
 */
export function splitPath(path: string): string[] {
  const parts: string[] = [];
  const re = /\[["']([^"']+)["']\]|([^.[\]]+)/g;
  for (let m = re.exec(path); m; m = re.exec(path)) parts.push((m[1] ?? m[2])!);
  if (parts.includes(PROTO)) throw new PathError(`Path "${path}" contains the reserved key "${PROTO}".`);
  return parts;
}

export interface DiffEntry {
  path: string;
  before: unknown;
  after: unknown;
}

/** Leaf-level differences between two JSON values. */
export function diff(before: unknown, after: unknown, path = ""): DiffEntry[] {
  if (isPlainObject(before) && isPlainObject(after)) {
    const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
    return [...keys].sort().flatMap((k) => diff(before[k], after[k], path ? `${path}.${k}` : k));
  }
  if (JSON.stringify(before) === JSON.stringify(after)) return [];
  return [{ path, before, after }];
}

export function formatDiff(entries: DiffEntry[], max = 60): string {
  if (!entries.length) return "No changes.";
  const show = (v: unknown) => {
    if (v === undefined) return "∅";
    const s = JSON.stringify(v);
    return s.length > 120 ? `${s.slice(0, 117)}…` : s;
  };
  const lines = entries.slice(0, max).map((e) => `- ${e.path}: ${show(e.before)} → ${show(e.after)}`);
  if (entries.length > max) lines.push(`… and ${entries.length - max} more changes`);
  return lines.join("\n");
}
