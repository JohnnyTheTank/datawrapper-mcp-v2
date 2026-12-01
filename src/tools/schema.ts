/**
 * Tool input schemas that tell a caller about fields the server does not know.
 *
 * Zod drops unknown object keys silently: `style: { sortt: true }` used to pass and do nothing, so
 * the chart missed what was asked for and nobody noticed. `toolInput` wraps a Zod schema as a
 * Standard Schema that reports such keys as validation issues (with the closest known fields)
 * before the handler runs — and so before anything is sent to Datawrapper.
 *
 * The wrapper also separates the two jobs of a tool schema: `advertised` is what `tools/list`
 * shows to clients, the wrapped schema is what arguments are validated against.
 */
import type { StandardSchemaWithJSON } from "@modelcontextprotocol/server";
import type * as z from "zod/v4";
import { didYouMean, MAX_SUGGESTION_LOOKUPS } from "../lib/text.js";

export interface UnknownKey {
  /** Path of the object that holds the key. */
  path: (string | number)[];
  key: string;
  /** The fields that object accepts. */
  known: string[];
}

type Def = {
  type: string;
  innerType?: z.ZodType;
  in?: z.ZodType;
  getter?: () => z.ZodType;
  shape?: Record<string, z.ZodType>;
  catchall?: z.ZodType;
  element?: z.ZodType;
  items?: z.ZodType[];
  rest?: z.ZodType | null;
  valueType?: z.ZodType;
  options?: z.ZodType[];
  discriminator?: string;
};

const WRAPPERS = new Set(["optional", "nullable", "default", "prefault", "nonoptional", "readonly", "catch"]);
const defOf = (schema: z.ZodType) => schema._zod.def as unknown as Def;

/** The schema behind optional/nullable/default wrappers, pipes and lazy getters. */
function unwrap(schema: z.ZodType): z.ZodType {
  let s = schema;
  for (let i = 0; i < 20; i++) {
    const def = defOf(s);
    if (WRAPPERS.has(def.type) && def.innerType) s = def.innerType;
    else if (def.type === "pipe" && def.in) s = def.in;
    else if (def.type === "lazy" && def.getter) s = def.getter();
    else break;
  }
  return s;
}

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);

/**
 * Keys in `value` that the schema's objects do not declare, at any depth. Records and loose objects
 * accept any key; a union reports what its best-matching option reports.
 */
export function findUnknownKeys(
  schema: z.ZodType,
  value: unknown,
  path: (string | number)[] = [],
): UnknownKey[] {
  if (value === null || value === undefined) return [];
  const s = unwrap(schema);
  const def = defOf(s);
  switch (def.type) {
    case "object": {
      if (!isPlainObject(value) || !def.shape) return [];
      const out: UnknownKey[] = [];
      for (const [key, v] of Object.entries(value)) {
        // `in` would find inherited names; a shape holds own keys only.
        const field = Object.hasOwn(def.shape, key) ? def.shape[key] : undefined;
        if (field) out.push(...findUnknownKeys(field, v, [...path, key]));
        else if (!def.catchall) out.push({ path, key, known: Object.keys(def.shape) });
      }
      return out;
    }
    case "array":
      if (!Array.isArray(value) || !def.element) return [];
      return value.flatMap((v, i) => findUnknownKeys(def.element!, v, [...path, i]));
    case "tuple":
      if (!Array.isArray(value)) return [];
      return value.flatMap((v, i) => {
        const item = def.items?.[i] ?? def.rest ?? undefined;
        return item ? findUnknownKeys(item, v, [...path, i]) : [];
      });
    case "record":
      if (!isPlainObject(value) || !def.valueType) return [];
      return Object.entries(value).flatMap(([k, v]) => findUnknownKeys(def.valueType!, v, [...path, k]));
    case "union": {
      const options = def.options ?? [];
      const tag = def.discriminator;
      if (tag && isPlainObject(value)) {
        const match = options.find((o) => {
          const field = defOf(unwrap(o)).shape?.[tag];
          return field ? field.safeParse(value[tag]).success : false;
        });
        // No option for this tag value: the schema's own error says so.
        return match ? findUnknownKeys(match, value, path) : [];
      }
      // Only options of the value's kind can be meant; the one with the fewest unknown keys wins.
      const kind = Array.isArray(value)
        ? ["array", "tuple"]
        : isPlainObject(value)
          ? ["object", "record"]
          : [];
      let best: UnknownKey[] | undefined;
      for (const o of options) {
        if (!kind.includes(defOf(unwrap(o)).type)) continue;
        const found = findUnknownKeys(o, value, path);
        if (!best || found.length < best.length) best = found;
      }
      return best ?? [];
    }
    default:
      return [];
  }
}

/**
 * One sentence per unknown key: the closest known fields, or all of them when nothing is close.
 * With `suggest: false` it names the key only (for keys past the first `MAX_SUGGESTION_LOOKUPS`).
 */
export function unknownKeyMessage(u: UnknownKey, hint?: string, suggest = true): string {
  const close = suggest ? didYouMean(u.key, u.known, 3) : [];
  const fields = close.length
    ? ` Did you mean ${close.map((k) => `"${k}"`).join(" or ")}?`
    : suggest
      ? ` Known fields: ${u.known.slice(0, 80).join(", ")}${u.known.length > 80 ? ", …" : ""}.`
      : "";
  return `unknown field "${u.key}" (it would be ignored).${fields}${hint ? ` ${hint}` : ""}`;
}

export interface ToolInputOptions {
  /** Schema shown in `tools/list` instead of the validating one. */
  advertised?: z.ZodType;
  /** Extra sentence for unknown keys below a top-level field, e.g. where its fields are listed. */
  hints?: Record<string, string>;
}

/**
 * A Zod object schema as tool input: validates like the schema and additionally rejects unknown
 * keys; `tools/list` shows `advertised` (default: the schema itself).
 */
export function toolInput<S extends z.ZodType>(
  schema: S,
  opts: ToolInputOptions = {},
): StandardSchemaWithJSON<z.input<S>, z.output<S>> {
  const std = schema["~standard"];
  const shown = (opts.advertised ?? schema)["~standard"];
  return {
    "~standard": {
      version: 1,
      vendor: "datawrapper-mcp",
      jsonSchema: shown.jsonSchema,
      async validate(value: unknown) {
        const result = await std.validate(value);
        const unknown = findUnknownKeys(schema, value).map((u, i) => ({
          path: u.path,
          message: unknownKeyMessage(u, opts.hints?.[String(u.path[0] ?? "")], i < MAX_SUGGESTION_LOOKUPS),
        }));
        if (!unknown.length) return result;
        return { issues: [...unknown, ...(result.issues ?? [])] };
      },
    },
  } as StandardSchemaWithJSON<z.input<S>, z.output<S>>;
}
