/**
 * The option catalog per chart type: every `metadata.visualize` key Datawrapper knows,
 * with default, JSON type, observed real-world values and curated docs.
 *
 * Sources (single source of truth for validation, describe_chart_type, resources and skills):
 *  - defaults.snapshot.json  Datawrapper's own `defaultMetadata` per visualization (harvested)
 *  - observed.snapshot.json  keys/values used in ~2,500 public charts (enum-like values only)
 *  - knowledge.ts            curated descriptions, valid values, examples
 */
import { didYouMean, MAX_SUGGESTION_LOOKUPS } from "../lib/text.js";
import defaultsSnapshot from "./defaults.snapshot.json" with { type: "json" };
import { isTypeOnlyKey, keyDoc } from "./knowledge.js";
import observedSnapshot from "./observed.snapshot.json" with { type: "json" };
import { CHART_TYPES, getChartType } from "./registry.js";

export type JsonType = "string" | "number" | "boolean" | "array" | "object" | "null";

export interface OptionInfo {
  key: string;
  types: JsonType[];
  default?: unknown;
  /** Known valid values (curated) or common values (observed). */
  values?: (string | number | boolean)[];
  description?: string;
  example?: unknown;
  /** Share of real charts of this type that set the key (0–1). */
  usage?: number;
  /** Sub-keys of object options (from defaults). */
  fields?: string[];
}

type ObservedKey = { share: number; types: string[]; common?: string[] };
const DEFAULTS = defaultsSnapshot as unknown as Record<string, { visualize?: Record<string, unknown> }>;
const OBSERVED = (observedSnapshot as unknown as { keys: Record<string, Record<string, ObservedKey>> }).keys;
const OBSERVED_COUNT = (observedSnapshot as unknown as { perType?: Record<string, number> }).perType ?? {};
/**
 * Public charts often keep leftover keys from the type they were converted from (an election
 * donut made from a line chart keeps `interpolation`). For types with Datawrapper defaults, extra
 * observed keys are only trusted when enough charts of the type were sampled, or when a sibling
 * type of the same family has them in its defaults (multiple pies use the pie label options).
 */
const MIN_OBSERVED_CHARTS = 20;

/** Object options keyed by user content (column names, row indices) rather than fixed fields. */
const USER_KEYED = new Set(["lines", "columns", "rows", "custom-colors", "labels"]);

/** Keys every chart may carry regardless of type. */
const UNIVERSAL = [
  "dark-mode-invert",
  "highlighted-series",
  "highlighted-values",
  "sharing",
  "text-annotations",
  "range-annotations",
  "custom-colors",
  "overlays",
];

function jsonTypeOf(v: unknown): JsonType {
  if (v === null) return "null";
  if (Array.isArray(v)) return "array";
  return typeof v as JsonType;
}

const cache = new Map<string, Map<string, OptionInfo>>();

export function optionsFor(typeId: string): Map<string, OptionInfo> {
  const hit = cache.get(typeId);
  if (hit) return hit;
  const out = new Map<string, OptionInfo>();
  const defaults = DEFAULTS[typeId]?.visualize ?? {};
  const observed = OBSERVED[typeId] ?? {};

  const add = (key: string) => {
    if (out.has(key)) return;
    const d = defaults[key];
    const o = observed[key];
    const doc = keyDoc(key, typeId);
    const types = new Set<JsonType>();
    if (key in defaults && d !== null) types.add(jsonTypeOf(d));
    for (const t of o?.types ?? []) if (t !== "null") types.add(t as JsonType);
    if (d === null) types.add("null");
    const info: OptionInfo = { key, types: [...types] };
    if (key in defaults) info.default = d;
    if (doc?.description) info.description = doc.description;
    if (doc?.values) info.values = doc.values;
    else if (o?.common?.length && o.types[0] === "string") info.values = o.common.filter((v) => v !== "");
    if (doc?.example !== undefined) info.example = doc.example;
    if (o) info.usage = o.share;
    if (d && typeof d === "object" && !Array.isArray(d)) info.fields = Object.keys(d as object);
    out.set(key, info);
  };

  for (const key of Object.keys(defaults)) add(key);
  const trustAll = Object.keys(defaults).length === 0 || (OBSERVED_COUNT[typeId] ?? 0) >= MIN_OBSERVED_CHARTS;
  const family = getChartType(typeId)?.family;
  const familyKeys = new Set(
    CHART_TYPES.filter((t) => family && t.family === family).flatMap((t) =>
      Object.keys(DEFAULTS[t.id]?.visualize ?? {}).filter((k) => t.id === typeId || !isTypeOnlyKey(k, t.id)),
    ),
  );
  // Keys that only other families define are leftovers even in well-sampled types (split bars
  // converted from line charts keep `custom-area-fills`).
  const foreignKeys = new Set(
    CHART_TYPES.filter((t) => t.family !== family)
      .flatMap((t) => Object.keys(DEFAULTS[t.id]?.visualize ?? {}))
      .filter((k) => !familyKeys.has(k)),
  );
  const hasDefaults = Object.keys(defaults).length > 0;
  for (const [key, o] of Object.entries(observed)) {
    if (key.includes(".") || o.share < 0.15) continue;
    if (familyKeys.has(key) || (trustAll && !(hasDefaults && foreignKeys.has(key)))) add(key);
  }
  for (const key of UNIVERSAL) add(key);
  cache.set(typeId, out);
  return out;
}

export function defaultVisualize(typeId: string): Record<string, unknown> {
  return structuredClone(DEFAULTS[typeId]?.visualize ?? {});
}

export interface VisualizeCheck {
  errors: string[];
  warnings: string[];
  /** The top-level visualize key each warning is about (same order as `warnings`). */
  warningKeys: string[];
}

/** Unexpected fields of one object option that get a spelling suggestion (bounds the work). */
const FIELD_TYPO_LIMIT = 25;

/**
 * Validate a (partial) visualize object for a chart type. Unknown keys and suspicious values
 * produce warnings (Datawrapper adds options over time); clear type mismatches are errors.
 */
export function checkVisualize(typeId: string, visualize: Record<string, unknown>): VisualizeCheck {
  const opts = optionsFor(typeId);
  const errors: string[] = [];
  const warnings: string[] = [];
  // Only the first unknown keys and fields get suggestions: each lookup scans every candidate.
  let lookups = 0;
  const suggest = (name: string, candidates: Iterable<string>, max: number) =>
    lookups++ < MAX_SUGGESTION_LOOKUPS ? didYouMean(name, candidates, max) : [];
  const warningKeys: string[] = [];
  for (const [key, value] of Object.entries(visualize)) {
    const info = opts.get(key);
    if (!info) {
      const s = suggest(key, opts.keys(), 3);
      warnings.push(
        `visualize.${key} is not a known option for ${typeId}${s.length ? ` — did you mean ${s.map((x) => `"${x}"`).join(", ")}?` : ""}. It is passed through unchanged.`,
      );
      warningKeys.push(key);
      continue;
    }
    if (value === null) continue; // null deletes the key (merge patch)
    const t = jsonTypeOf(value);
    // A key whose only known type is null (default null, never observed with a value) has an
    // unknown type: Datawrapper uses null as "unset" for strings, numbers and objects alike.
    const knownTypes = info.types.filter((x) => x !== "null");
    if (knownTypes.length && !info.types.includes(t)) {
      // Numbers and numeric strings are interchangeable in many Datawrapper options.
      const lenient =
        (t === "string" && info.types.includes("number") && !Number.isNaN(Number(value))) ||
        (t === "number" && info.types.includes("string"));
      if (!lenient) {
        errors.push(
          `visualize.${key} must be ${info.types.join(" or ")}, got ${t}${info.example !== undefined ? ` (example: ${JSON.stringify(info.example)})` : info.default !== undefined ? ` (default: ${JSON.stringify(info.default)})` : ""}.`,
        );
        continue;
      }
    }
    if (
      info.values &&
      typeof value === "string" &&
      keyDoc(key, typeId)?.values &&
      !info.values.includes(value)
    ) {
      warnings.push(`visualize.${key} = "${value}" is unusual; known values: ${info.values.join(", ")}.`);
      warningKeys.push(key);
    }
    if (info.fields?.length && t === "object" && !USER_KEYED.has(key)) {
      const typos = Object.keys(value as object)
        .filter((k) => !info.fields!.includes(k))
        .slice(0, FIELD_TYPO_LIMIT)
        .map((k) => [k, suggest(k, info.fields!, 1)[0]] as const)
        .filter(([, s]) => s);
      if (typos.length) {
        warnings.push(
          `visualize.${key} has unexpected fields: ${typos.map(([k, s]) => `${k} (did you mean ${s}?)`).join(", ")}. Known fields: ${info.fields.join(", ")}.`,
        );
        warningKeys.push(key);
      }
    }
  }
  return { errors, warnings, warningKeys };
}

/** Options sorted by importance (documented first, then by real-world usage). */
export function rankedOptions(typeId: string): OptionInfo[] {
  return [...optionsFor(typeId).values()]
    .filter((o) => o.key !== "sharing")
    .sort(
      (a, b) =>
        Number(!!b.description) - Number(!!a.description) ||
        (b.usage ?? 0) - (a.usage ?? 0) ||
        a.key.localeCompare(b.key),
    );
}

/** JSON Schema (2020-12) describing metadata.visualize for a type. Unknown keys are allowed. */
export function visualizeJsonSchema(typeId: string): Record<string, unknown> {
  const properties: Record<string, unknown> = {};
  for (const o of rankedOptions(typeId)) {
    const types = o.types.filter((t) => t !== "null");
    const prop: Record<string, unknown> = {};
    if (types.length === 1) prop.type = types[0];
    else if (types.length > 1) prop.type = types;
    if (o.description) prop.description = o.description;
    if (o.values && keyDoc(o.key)?.values) prop.enum = o.values;
    else if (o.values?.length) prop.examples = o.values;
    if (o.default !== undefined) prop.default = o.default;
    properties[o.key] = prop;
  }
  return {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    title: `metadata.visualize for ${typeId}`,
    type: "object",
    properties,
    additionalProperties: true,
  };
}

export const OBSERVED_META = {
  harvestedAt: (observedSnapshot as { harvestedAt?: string }).harvestedAt,
  charts: (observedSnapshot as { charts?: number }).charts,
};
