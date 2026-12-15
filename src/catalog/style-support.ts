/**
 * Which `style` fields a chart type supports — derived from what `applyStyle` does, not from a
 * hand-kept list: every field is applied to the type with sample values, and it counts as
 * supported when that changes the chart's metadata without a "not supported / ignored" warning.
 *
 * `describe_chart_type` and the type references list the result, so an agent can look up the
 * fields of one type instead of reading the whole `style` schema.
 */
import * as z from "zod/v4";
import type { NormalizedData } from "../data/normalize.js";
import { normalizeData } from "../data/normalize.js";
import { CHART_TYPES, getChartType } from "./registry.js";
import { applyStyle, styleSchema } from "./style.js";

type Json = {
  type?: string;
  enum?: unknown[];
  const?: unknown;
  anyOf?: Json[];
  oneOf?: Json[];
  items?: Json;
  prefixItems?: Json[];
  minItems?: number;
  minimum?: number;
  maximum?: number;
  properties?: Record<string, Json>;
  additionalProperties?: Json | boolean;
  description?: string;
};

interface Columns {
  text: string;
  numbers: string[];
}

let styleJson: Json | undefined;
const schemaJson = (): Json => (styleJson ??= z.toJSONSchema(styleSchema, { io: "input" }) as Json);

/** All top-level `style` fields, in schema order. */
export function styleFieldNames(): string[] {
  return Object.keys(schemaJson().properties ?? {});
}

const COLOR_NAME = /color|stroke|fill|background/i;
const COLUMN_NAME = /column|^by$|_by$|^from$|^to$|^x$|^y$|lower|upper|^size$|^value$/i;

/** A value the schema accepts, with every optional part filled in so that it has something to do. */
function sample(s: Json, name: string, cols: Columns, column: string): unknown {
  if (s.enum) return s.enum[0];
  if (s.const !== undefined) return s.const;
  const options = s.anyOf ?? s.oneOf;
  if (options) {
    const pick =
      options.find((o) => o.type === "object") ?? options.find((o) => o.type !== "null") ?? options[0]!;
    return sample(pick, name, cols, column);
  }
  switch (s.type) {
    case "boolean":
      return true;
    case "integer":
    case "number":
      return Math.min(Math.max(s.minimum ?? 1, 1), s.maximum ?? Number.POSITIVE_INFINITY);
    case "string":
      return COLOR_NAME.test(name) ? "#c71e1d" : COLUMN_NAME.test(name) ? column : "x";
    case "array": {
      if (s.prefixItems) return s.prefixItems.map((p) => sample(p, name, cols, column));
      const n = Math.max(s.minItems ?? 1, 1);
      return Array.from({ length: n }, (_, i) =>
        sample(s.items ?? {}, name, cols, cols.numbers[i] ?? cols.numbers[0] ?? column),
      );
    }
    case "object": {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(s.properties ?? {})) out[k] = sample(v, k, cols, column);
      if (!s.properties && s.additionalProperties && typeof s.additionalProperties === "object")
        out[column] = sample(s.additionalProperties, "value", cols, column);
      return out;
    }
    default:
      return "x";
  }
}

/**
 * Sample values the generic sampler cannot guess: fields whose strings are keywords or that only
 * work next to another field. Each entry lists partial `style` objects to try.
 */
const EXTRA_SAMPLES: Record<string, (cols: Columns) => Record<string, unknown>[]> = {
  // sort_by only counts next to sort; it must name something else than the default sort column.
  sort_by: (c) =>
    [c.numbers[1] ?? c.text, "start", "difference", "title"].map((by) => ({ sort: "desc", sort_by: by })),
  color_by: (c) => [{ color_by: c.text }],
  group_by: (c) => [{ group_by: c.text }],
};

/** Fields that `applyStyle` does not handle itself (the chart service does). */
const HANDLED_ELSEWHERE: Record<string, string[]> = {
  ridgeline: ["d3-lines"],
};

/** Fields that narrow another field and work wherever that one does. */
const SAME_AS: Record<string, string> = {
  number_columns: "number_format",
};

const UNSUPPORTED = /not supported|ignored|needs |don't draw|always /i;

/** A warning that rejects the field as a whole (not one of its sub-fields, `style.legend.title`). */
function rejects(warning: string, field: string): boolean {
  return new RegExp(`style\\.${field}(?![.\\w])`).test(warning) && UNSUPPORTED.test(warning);
}

/** One sample per alternative of the field's type (`true` and the object form of `legend`, …). */
function samples(s: Json, field: string, cols: Columns, column: string): unknown[] {
  const options = s.anyOf ?? s.oneOf;
  return (options ?? [s]).filter((o) => o.type !== "null").map((o) => sample(o, field, cols, column));
}

/** Second data format of a type that unlocks more fields (several lines per panel). */
const GROUPED_EXAMPLE: Record<string, string> = {
  "multiple-lines": "Year,Panel,A,B\n2020,North,1,2\n2021,North,2,3\n2020,South,4,5\n2021,South,5,7",
};

/** The type's example table(s); a field counts as supported when one of them supports it. */
function exampleData(typeId: string): NormalizedData[] {
  const type = getChartType(typeId);
  if (type?.dataFormat !== "csv") return [];
  return [type.example, GROUPED_EXAMPLE[typeId]].flatMap((csv) => {
    if (!csv) return [];
    try {
      return [normalizeData({ csv })];
    } catch {
      return [];
    }
  });
}

function hasEffect(
  typeId: string,
  style: Record<string, unknown>,
  data: NormalizedData | undefined,
  field: string,
) {
  const parsed = styleSchema.safeParse(style);
  if (!parsed.success) return false;
  const warnings: string[] = [];
  let patch: Record<string, Record<string, unknown>>;
  try {
    patch = applyStyle(typeId, parsed.data, data, warnings) as unknown as Record<
      string,
      Record<string, unknown>
    >;
  } catch {
    return false;
  }
  if (warnings.some((w) => rejects(w, field))) return false;
  return Object.values(patch).some((section) => Object.keys(section).length > 0);
}

const cache = new Map<string, string[]>();

/** The `style` fields that do something for this chart type, in schema order. */
export function styleFieldsFor(typeId: string): string[] {
  const hit = cache.get(typeId);
  if (hit) return hit;
  const examples = exampleData(typeId);
  const props = schemaJson().properties ?? {};
  const out: string[] = [];
  for (const field of Object.keys(props)) {
    if (HANDLED_ELSEWHERE[field]) {
      if (HANDLED_ELSEWHERE[field]!.includes(typeId)) out.push(field);
      continue;
    }
    if (SAME_AS[field]) continue; // resolved below, once its partner is known
    const supports = (data: NormalizedData | undefined) => {
      const cols: Columns = {
        text: data?.headers[0] ?? "x",
        numbers: data?.columns.filter((c) => c.type === "number").map((c) => c.name) ?? [],
      };
      const column = cols.numbers[0] ?? cols.text;
      const candidates: Record<string, unknown>[] = [
        ...samples(props[field]!, field, cols, column).map((value) => ({ [field]: value })),
        ...(EXTRA_SAMPLES[field]?.(cols) ?? []),
      ];
      // A field tried next to another one counts only when it adds something to that other field.
      return candidates.some((style) => {
        const others = Object.fromEntries(Object.entries(style).filter(([k]) => k !== field));
        if (!Object.keys(others).length) return hasEffect(typeId, style, data, field);
        return (
          hasEffect(typeId, style, data, field) &&
          JSON.stringify(applyStyle(typeId, styleSchema.parse(style), data, [])) !==
            JSON.stringify(applyStyle(typeId, styleSchema.parse(others), data, []))
        );
      });
    };
    if (examples.length ? examples.some(supports) : supports(undefined)) out.push(field);
  }
  const order = Object.keys(props);
  // A type without a data table (locator maps) has no columns, series or value axis to style.
  if (!examples.length) {
    const general = new Set(["dark_mode", "footer_buttons", "hide_title", "share_buttons"]);
    for (let i = out.length - 1; i >= 0; i--) if (!general.has(out[i]!)) out.splice(i, 1);
  }
  for (const [field, partner] of Object.entries(SAME_AS)) if (out.includes(partner)) out.push(field);
  out.sort((a, b) => order.indexOf(a) - order.indexOf(b));
  cache.set(typeId, out);
  return out;
}

/** Short type of a field for listings: `boolean`, `"asc" | "desc"`, `{title, position}`, `[…]`. */
function shortType(s: Json): string {
  if (s.enum) return s.enum.map((v) => JSON.stringify(v)).join(" | ");
  const options = s.anyOf ?? s.oneOf;
  if (options) return [...new Set(options.map(shortType))].join(" | ");
  if (s.type === "object") {
    const keys = Object.keys(s.properties ?? {});
    return keys.length ? `{${keys.join(", ")}}` : "{…}";
  }
  if (s.type === "array")
    return s.prefixItems ? `[${s.prefixItems.map(shortType).join(", ")}]` : `${shortType(s.items ?? {})}[]`;
  return s.type === "integer" ? "number" : (s.type ?? "any");
}

export interface StyleFieldDoc {
  name: string;
  type: string;
  description: string;
  /**
   * The fields inside an object-valued field (`color_scale.mode`, the items of `overlays`, the
   * per-series objects of `series_styles`), one level deep, with their types and values.
   */
  fields?: StyleFieldDoc[];
}

/** The object whose fields a field holds: itself, its array items, its record values or a union member. */
function innerProperties(s: Json, depth = 0): Record<string, Json> | undefined {
  if (depth > 3) return undefined;
  if (s.properties) return s.properties;
  for (const option of s.anyOf ?? s.oneOf ?? []) {
    const found = innerProperties(option, depth + 1);
    if (found) return found;
  }
  if (s.type === "array" && s.items) return innerProperties(s.items, depth + 1);
  if (s.type === "object" && s.additionalProperties && typeof s.additionalProperties === "object")
    return innerProperties(s.additionalProperties, depth + 1);
  return undefined;
}

const doc = (name: string, s: Json): StyleFieldDoc => ({
  name,
  type: shortType(s),
  description: s.description ?? "",
});

/**
 * The supported `style` fields of a type with their short type and description; object-valued
 * fields also list their own fields. Without the values an agent has to guess them: evals showed
 * `color_scale: {mode: "discrete"}` (it is "steps") when only the field names were listed.
 */
export function styleFieldDocs(typeId: string): StyleFieldDoc[] {
  const props = schemaJson().properties ?? {};
  return styleFieldsFor(typeId).map((name) => {
    const inner = innerProperties(props[name]!);
    return {
      ...doc(name, props[name]!),
      ...(inner ? { fields: Object.entries(inner).map(([k, v]) => doc(k, v)) } : {}),
    };
  });
}

/**
 * All `style` fields in one line: names, enum values, and for object-valued fields the names (and
 * enum values) of the fields inside them — `color_scale {palette, colors, mode: "continuous" |
 * "steps", …}`. The compact tool schema shows this instead of the nested schema.
 */
export function styleSignature(): string {
  const valued = (s: Json) => !!s.enum || (s.anyOf ?? s.oneOf ?? []).some((o) => !!o.enum);
  const one = (name: string, s: Json) => (valued(s) ? `${name}: ${shortType(s)}` : name);
  return Object.entries(schemaJson().properties ?? {})
    .map(([name, s]) => {
      const inner = innerProperties(s);
      if (!inner) return one(name, s);
      return `${name} {${Object.entries(inner)
        .map(([k, v]) => one(k, v))
        .join(", ")}}`;
    })
    .join("; ");
}

/** Field → chart types, for tests and the references generator. */
export function styleSupportMatrix(): Record<string, string[]> {
  const out: Record<string, string[]> = Object.fromEntries(styleFieldNames().map((f) => [f, [] as string[]]));
  for (const t of CHART_TYPES) for (const f of styleFieldsFor(t.id)) out[f]!.push(t.id);
  return out;
}
