/**
 * Payload snapshots: every known-good tool call of the corpus (test/fixtures/calls) runs through
 * the real server against a fake Datawrapper API, and the requests it sends are pinned in one
 * snapshot file per call (__snapshots__/payload-snapshots/<name>.snap, JSON). A change to the tool
 * schemas that is meant to leave the server's behaviour alone must leave these files untouched.
 *
 * What is normalised:
 *  - Generated ids (annotations, markers, legend items) are random; they become `<id:1>`,
 *    `<id:2>`, … in the order they first appear in a call's requests.
 *  - Basemap lists, basemap key values and OpenStreetMap boundary lookups are cached for the whole
 *    process, so whether they are requested depends on the calls that ran before. Those lookups
 *    are left out; what the server makes of them shows in the chart requests.
 *  - update_chart calls record the requests of the update only, not of the create call that
 *    builds their chart (that call has its own snapshot).
 *
 * Update the snapshots on purpose with `npx vitest run test/integration/payload-snapshots.test.ts -u`.
 */
import { existsSync, readdirSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as z from "zod/v4";
import { annotationSchema } from "../../src/catalog/annotations.js";
import { styleSchema } from "../../src/catalog/style.js";
import { chartContentFields, mapFields } from "../../src/charts/spec.js";
import { markerSchema } from "../../src/maps/markers.js";
import { fakeDatawrapper, type RecordedRequest } from "../fixtures/calls/fake-datawrapper.js";
import { CORPUS, type CorpusCall } from "../fixtures/calls/index.js";
import { connect } from "../helpers.js";

const SNAPSHOT_DIR = new URL("./__snapshots__/payload-snapshots/", import.meta.url);
const snapshotFile = (name: string) => new URL(`${name}.snap`, SNAPSHOT_DIR).pathname;

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

// ---------------------------------------------------------------- generated ids

/** The alphabet of the server's generated ids (10 characters, one Math.random() call each). */
const ID_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
const ID_LENGTH = 10;

/** Random numbers handed out during the current test, in order. */
let rolls: number[] = [];

/** A small seeded generator (mulberry32), so a run is repeatable even before ids are replaced. */
function seeded(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Every id the server can have generated from the random numbers of this test. */
function generatedIds(): Set<string> {
  const ids = new Set<string>();
  for (let start = 0; start + ID_LENGTH <= rolls.length; start++) {
    let id = "";
    for (let i = 0; i < ID_LENGTH; i++) id += ID_CHARS[Math.floor(rolls[start + i]! * ID_CHARS.length)];
    ids.add(id);
  }
  return ids;
}

/** Replace generated ids (as values and as object keys) by `<id:n>` in order of appearance. */
function replaceIds(value: unknown, ids: Set<string>, seen: Map<string, string>): unknown {
  const name = (id: string) => {
    if (!seen.has(id)) seen.set(id, `<id:${seen.size + 1}>`);
    return seen.get(id)!;
  };
  if (typeof value === "string") return ids.has(value) ? name(value) : value;
  if (Array.isArray(value)) return value.map((v) => replaceIds(v, ids, seen));
  if (!isObject(value)) return value;
  return Object.fromEntries(
    Object.entries(value).map(([k, v]) => [ids.has(k) ? name(k) : k, replaceIds(v, ids, seen)]),
  );
}

// ---------------------------------------------------------------- snapshot format

/** Lookups answered from process-wide caches (see the file comment). */
const isCachedLookup = (r: RecordedRequest) =>
  r.method === "GET" && (r.path.startsWith("/basemaps") || r.path === "/search");

function parseBody(body: string): { body?: unknown; lines?: string[] } {
  if (!body) return {};
  if (/^\s*[{[]/.test(body)) {
    try {
      return { body: JSON.parse(body) };
    } catch {
      /* not JSON: keep the text */
    }
  }
  return { lines: body.split("\n") };
}

/** JSON with one line per key, CSV line or point; arrays of numbers stay on one line. */
function render(value: unknown, indent = ""): string {
  const inner = `${indent}  `;
  if (Array.isArray(value)) {
    if (!value.length) return "[]";
    if (value.every((v) => v === null || typeof v === "number")) return `[${value.join(", ")}]`;
    return `[\n${value.map((v) => inner + render(v, inner)).join(",\n")}\n${indent}]`;
  }
  if (isObject(value)) {
    const entries = Object.entries(value).filter(([, v]) => v !== undefined);
    if (!entries.length) return "{}";
    return `{\n${entries.map(([k, v]) => `${inner}${JSON.stringify(k)}: ${render(v, inner)}`).join(",\n")}\n${indent}}`;
  }
  return JSON.stringify(value);
}

function snapshotOf(call: CorpusCall, requests: RecordedRequest[]): string {
  const ids = generatedIds();
  const seen = new Map<string, string>();
  const recorded = requests
    .filter((r) => !isCachedLookup(r))
    .map((r) => ({
      method: r.method,
      path: r.query ? `${r.path}?${r.query}` : r.path,
      ...(replaceIds(parseBody(r.body), ids, seen) as object),
    }));
  return `${render({ tool: call.tool, ...(call.on ? { on: call.on } : {}), requests: recorded })}\n`;
}

// ---------------------------------------------------------------- running the corpus

const byName = new Map(CORPUS.map((c) => [c.name, c]));

/** What each call sent, filled as the snapshot tests run (the coverage checks read it). */
const sent = new Map<string, RecordedRequest[]>();

let session: Awaited<ReturnType<typeof connect>> | undefined;

beforeEach(() => {
  rolls = [];
  const next = seeded(20260701);
  vi.spyOn(Math, "random").mockImplementation(() => {
    const r = next();
    rolls.push(r);
    return r;
  });
});

afterEach(async () => {
  vi.restoreAllMocks();
  await session?.close();
  session = undefined;
});

async function run(call: CorpusCall): Promise<RecordedRequest[]> {
  const fake = fakeDatawrapper();
  session = await connect(fake.api, { DATAWRAPPER_API_URL: "" });
  let args = call.args;
  if (call.tool === "update_chart") {
    const base = byName.get(call.on ?? "");
    if (base?.tool !== "create_chart")
      throw new Error(`${call.name}: "on" must name a create_chart call of the corpus.`);
    const created = await session.call("create_chart", base.args);
    expect(created.isError, `${base.name}: ${created.text}`).toBeFalsy();
    const id = (created.structuredContent as { chart?: { id?: string } } | undefined)?.chart?.id;
    expect(id, `${base.name} returned no chart id`).toBeTruthy();
    args = { chart_id: id, ...call.args };
  }
  const before = fake.requests.length;
  const res = await session.call(call.tool, args);
  expect(res.isError, `${call.name}: ${res.text}`).toBeFalsy();
  expect(fake.unhandled, "requests the fake API has no answer for").toEqual([]);
  return fake.requests.slice(before);
}

describe("payload snapshots", () => {
  it("has unique call names", () => {
    expect(byName.size).toBe(CORPUS.length);
  });

  for (const call of CORPUS) {
    it(`${call.tool} · ${call.name}`, async () => {
      const requests = await run(call);
      sent.set(call.name, requests);
      await expect(snapshotOf(call, requests)).toMatchFileSnapshot(snapshotFile(call.name));
    });
  }
});

// ---------------------------------------------------------------- what the corpus covers

/** Top-level property names of a schema; for a union of objects, per value of its `type` field. */
function fieldsOf(schema: z.ZodType): Record<string, string[]> {
  const js = z.toJSONSchema(schema, { io: "input", unrepresentable: "any" }) as {
    properties?: Record<string, unknown>;
    oneOf?: { properties?: Record<string, { const?: string }> }[];
    anyOf?: { properties?: Record<string, { const?: string }> }[];
  };
  if (js.properties) return { "": Object.keys(js.properties) };
  const out: Record<string, string[]> = {};
  for (const variant of js.oneOf ?? js.anyOf ?? []) {
    const type = variant.properties?.type?.const;
    if (type) out[type] = Object.keys(variant.properties ?? {}).filter((k) => k !== "type");
  }
  return out;
}

/** Fields the corpus passes, as "field" or "<type>.field" for lists of typed items. */
function usedFields(field: "style" | "map" | "markers" | "annotations"): Set<string> {
  const used = new Set<string>();
  for (const call of CORPUS) {
    const value = call.args[field];
    if (Array.isArray(value)) {
      for (const item of value)
        if (isObject(item)) for (const k of Object.keys(item)) used.add(`${String(item.type)}.${k}`);
    } else if (isObject(value)) for (const k of Object.keys(value)) used.add(k);
  }
  return used;
}

/** Paths that are in `input` but not in what the schema made of it (keys Zod strips). */
function strippedKeys(input: unknown, parsed: unknown, path: string, out: string[]): void {
  if (Array.isArray(input)) {
    if (Array.isArray(parsed))
      for (const [i, v] of input.entries()) strippedKeys(v, parsed[i], `${path}[${i}]`, out);
    return;
  }
  if (!isObject(input) || !isObject(parsed)) return;
  for (const [k, v] of Object.entries(input)) {
    if (v === undefined) continue;
    if (!(k in parsed)) out.push(path ? `${path}.${k}` : k);
    else strippedKeys(v, parsed[k], path ? `${path}.${k}` : k, out);
  }
}

/** The reporter does not show console output of passing tests, so the reports go to stdout directly. */
const print = (text: string) => void process.stdout.write(text);

const table = (rows: string[][]): string => {
  const widths = rows[0]!.map((_, i) => Math.max(...rows.map((r) => r[i]!.length)));
  return rows
    .map((r) =>
      r
        .map((c, i) => c.padEnd(widths[i]!))
        .join("  ")
        .trimEnd(),
    )
    .join("\n");
};

describe("payload snapshot corpus", () => {
  const creates = CORPUS.filter((c) => c.tool === "create_chart");
  const updates = CORPUS.filter((c) => c.tool === "update_chart");

  /** Chart type id a create call ended up with (from its POST /charts request). */
  const createdType = (name: string): string | undefined => {
    const post = sent.get(name)?.find((r) => r.method === "POST" && r.path === "/charts");
    return post ? (JSON.parse(post.body) as { type?: string }).type : undefined;
  };

  it("creates every chart type at least once", async (ctx) => {
    // Needs the requests of all create calls; skipped when only some tests were selected.
    if (creates.some((c) => !sent.has(c.name))) return ctx.skip();
    session = await connect(fakeDatawrapper().api);
    const res = await session.client.readResource({ uri: "datawrapper://chart-types" });
    const all = (JSON.parse((res.contents[0] as { text: string }).text) as { id: string }[]).map((t) => t.id);
    expect(all).toHaveLength(25);
    const covered = new Set(creates.map((c) => createdType(c.name)));
    expect(all.filter((id) => !covered.has(id))).toEqual([]);
  });

  it("covers the main update_chart paths", (ctx) => {
    if (creates.some((c) => !sent.has(c.name))) return ctx.skip();
    const onType = (c: CorpusCall) => createdType(c.on ?? "");
    const has = (pred: (c: CorpusCall) => boolean) => updates.some(pred);
    const only = (c: CorpusCall, ...keys: string[]) =>
      Object.keys(c.args).every((k) => keys.includes(k)) && keys.every((k) => k in c.args);
    expect({
      "style change": has((c) => only(c, "style")),
      "data replace": has((c) => isObject(c.args.data) && ("csv" in c.args.data || "rows" in c.args.data)),
      "annotations, default mode": has((c) => "annotations" in c.args && !("annotation_mode" in c.args)),
      "annotations, append": has((c) => "annotations" in c.args && c.args.annotation_mode === "append"),
      "annotations, replace": has((c) => "annotations" in c.args && c.args.annotation_mode === "replace"),
      unset: has((c) => Array.isArray(c.args.unset) && !c.args.dry_run),
      "type change": has((c) => typeof c.args.type === "string"),
      "markers on a locator map": has((c) => "markers" in c.args && onType(c) === "locator-map"),
      "map options on a choropleth": has((c) => "map" in c.args && onType(c) === "d3-maps-choropleth"),
      "dry run": has((c) => c.args.dry_run === true),
    }).toEqual({
      "style change": true,
      "data replace": true,
      "annotations, default mode": true,
      "annotations, append": true,
      "annotations, replace": true,
      unset: true,
      "type change": true,
      "markers on a locator map": true,
      "map options on a choropleth": true,
      "dry run": true,
    });
  });

  it("has no snapshot file without a call", (ctx) => {
    if (CORPUS.some((c) => !sent.has(c.name))) return ctx.skip();
    // The directory is missing until the first run has written its snapshots.
    const files = existsSync(SNAPSHOT_DIR)
      ? readdirSync(SNAPSHOT_DIR).map((f) => f.replace(/\.snap$/, ""))
      : [];
    expect(files.filter((f) => !byName.has(f))).toEqual([]);
  });

  // Informational: printed, never failing. Shows where the corpus is thin.
  it("reports the fields the corpus never uses", () => {
    const groups: [label: string, field: "style" | "map" | "markers" | "annotations", schema: z.ZodType][] = [
      ["style", "style", styleSchema],
      ["map", "map", mapFields],
      ["markers", "markers", markerSchema],
      ["annotations", "annotations", annotationSchema],
    ];
    const rows = [["fields", "used", "never used by the corpus"]];
    for (const [label, field, schema] of groups) {
      const used = usedFields(field);
      for (const [type, fields] of Object.entries(fieldsOf(schema))) {
        const unused = fields.filter((f) => !used.has(type ? `${type}.${f}` : f));
        rows.push([
          type ? `${label}: ${type}` : label,
          `${fields.length - unused.length}/${fields.length}`,
          unused.join(", ") || "–",
        ]);
      }
    }
    const types = new Set(creates.map((c) => createdType(c.name)).filter(Boolean));
    print(
      `\nPayload snapshot corpus: ${CORPUS.length} calls (${creates.length} create_chart, ${updates.length} update_chart), ${types.size || "?"} chart types.\n\n${table(rows)}\n`,
    );
  });

  // Informational: keys a call passes that the input schema drops without a word today. A later
  // check that rejects unknown keys would turn these calls into errors.
  it("reports keys of corpus calls that the input schema drops", async () => {
    session = await connect(fakeDatawrapper().api);
    const { tools } = await session.client.listTools();
    const topLevel = (tool: string) =>
      Object.keys((tools.find((t) => t.name === tool)?.inputSchema.properties as object | undefined) ?? {});
    const content = z.object(chartContentFields);
    const rows = [["call", "dropped key"]];
    for (const call of CORPUS) {
      const known = topLevel(call.tool);
      const dropped = Object.keys(call.args).filter((k) => !known.includes(k));
      const parsed = content.safeParse(call.args);
      if (parsed.success) strippedKeys(call.args, { ...call.args, ...parsed.data }, "", dropped);
      for (const key of dropped) rows.push([call.name, key]);
    }
    print(
      rows.length > 1
        ? `\nCorpus keys the input schema drops silently:\n\n${table(rows)}\n`
        : "\nNo corpus call passes a key the input schema drops.\n",
    );
  });
});
