/**
 * Output schemas: what the tools return in `structuredContent`, declared so that clients which
 * process results in code know the fields.
 *
 * A wrong output schema is worse than none: the SDK and the client both check a result against it,
 * and a mismatch turns a call that already changed something at Datawrapper (and used quota) into
 * an error — the assistant would then try again and create a duplicate. So:
 *  - every field is optional or nullable where Datawrapper's answers can have gaps, and objects are
 *    open for additional fields;
 *  - `conformOutput` runs on every result before the SDK sees it: a success without structured
 *    content gets one (its text as `message`), and structured content that does not fit its schema
 *    is replaced by that minimal form and logged, instead of failing the call.
 */
import type { CallToolResult, StandardSchemaWithJSON } from "@modelcontextprotocol/server";
import * as z from "zod/v4";

const text = z.string().nullish();
const count = z.number().nullish();

/** The chart summary of `chartStructured` (src/tools/format.ts). */
export const chartSummary = z.object({
  id: z.string(),
  title: text,
  type: text,
  type_title: text,
  status: z.enum(["draft", "published"]).optional(),
  public_version: count,
  editor_url: text,
  public_url: text.describe("Set once the chart is published."),
  embed_url: text,
  theme: text,
  language: text,
  folder_id: count,
  embed_height: count,
});
export type ChartSummary = z.infer<typeof chartSummary>;

const message = z.string().optional().describe("The result as text, with notes and next steps.");
const warnings = z.array(z.string()).optional();
const preview = z
  .object({
    mimeType: z.string(),
    width: z.number(),
    zoom: z.number(),
    dark: z.boolean(),
    plain: z.boolean(),
  })
  .partial()
  .optional()
  .describe("Set when a PNG preview is part of the result.");
const embedCode = z.object({ id: z.string(), title: text, code: z.string() }).partial();
const anyObject = z.record(z.string(), z.unknown());

/** Column name → variable in tooltip templates and computed-column formulas. */
const columnVariables = anyObject.optional();
const chartResult = { chart: chartSummary.optional(), message, warnings, preview };

/** Output shapes by tool name. A tool without an entry has no output schema. */
export const OUTPUT_SHAPES = {
  create_chart: { ...chartResult, column_variables: columnVariables },
  update_chart: {
    ...chartResult,
    column_variables: columnVariables,
    changes: z
      .union([
        z.number(),
        z.array(z.object({ path: z.string(), before: z.unknown(), after: z.unknown() }).partial()),
      ])
      .optional()
      .describe("Number of changed metadata paths; with dry_run the changes themselves."),
    dry_run: z.boolean().optional(),
  },
  preview_chart: chartResult,
  get_chart: chartResult,
  copy_chart: {
    chart: chartSummary.optional().describe("The copy (single copy)."),
    copies: z
      .array(chartSummary.extend({ source_id: text }))
      .optional()
      .describe("The copies (bulk copy)."),
    message,
  },
  search_charts: {
    total: count,
    next_offset: count.describe("Offset of the next page; null on the last page."),
    charts: z.array(chartSummary).optional(),
    message,
  },
  publish_chart: { ...chartResult, embed_codes: z.array(embedCode).optional() },
  get_embed_code: {
    chart_id: z.string().optional(),
    public_version: count,
    public_url: text,
    share_url: text,
    static_images: z.unknown().optional(),
    embed_codes: z.array(anyObject).optional(),
    warnings,
    message,
  },
  create_folder: { folder_id: count, name: text, message },
  update_folder: { folder_id: count, name: text, parent_id: count, team_id: text, message },
  copy_folder: { source_folder_id: count, new_folder_id: count, charts: count, message },
  get_comments: { chart_id: z.string().optional(), comments: z.array(anyObject).optional(), message },
  add_comment: { chart_id: z.string().optional(), comment: anyObject.optional(), message },
  analyze_data: {
    rows: count,
    columns: z.array(anyObject).optional(),
    recommendations: z.array(anyObject).optional(),
    message,
  },
  find_basemap: { results: z.array(anyObject).optional(), message },
  match_regions: {
    basemap: text,
    key: text,
    matched: count,
    total: count,
    unmatched: z
      .array(z.object({ value: z.string(), suggestions: z.array(z.string()) }).partial())
      .optional(),
    corrections: z.record(z.string(), z.string()).optional(),
    message,
  },
} satisfies Record<string, z.ZodRawShape>;

export type ToolOutput = StandardSchemaWithJSON<Record<string, unknown>, Record<string, unknown>>;

/**
 * `{anyOf: [{type: T}, {type: "null"}]}` → `{type: [T, "null"]}`: the same schema in the short form
 * JSON Schema has for nullable values. Output schemas are full of them.
 */
export function shortNullable(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(shortNullable);
  if (!node || typeof node !== "object") return node;
  const { anyOf, ...rest } = node as { anyOf?: unknown[] } & Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(rest)) out[k] = shortNullable(v);
  if (!anyOf) return out;
  const simple = (o: unknown): o is { type: string } =>
    !!o &&
    typeof o === "object" &&
    Object.keys(o).length === 1 &&
    typeof (o as { type?: unknown }).type === "string";
  if (anyOf.length === 2 && anyOf.every(simple) && anyOf.some((o) => (o as { type: string }).type === "null"))
    return { ...out, type: anyOf.map((o) => (o as { type: string }).type) };
  return { ...out, anyOf: anyOf.map(shortNullable) };
}

/**
 * A shape as output schema. `tools/list` shows it the way an input schema is shown, without
 * `additionalProperties: false`: results may carry more fields than the schema names.
 */
export function toolOutput(shape: z.ZodRawShape): ToolOutput {
  const schema = z.object(shape);
  const std = schema["~standard"];
  const shown = (options: Parameters<typeof std.jsonSchema.input>[0]) => {
    // MCP reads a schema without `$schema` as JSON Schema 2020-12, which is what this is.
    const { $schema: _dialect, ...json } = std.jsonSchema.input(options) as Record<string, unknown>;
    return shortNullable(json) as Record<string, unknown>;
  };
  return {
    "~standard": {
      version: 1,
      vendor: "datawrapper-mcp",
      jsonSchema: { input: shown, output: shown },
      // Checked for fit only: the result is sent as the tool built it, extra fields included.
      async validate(value: unknown) {
        const result = await std.validate(value);
        return result.issues ? { issues: result.issues } : { value: value as Record<string, unknown> };
      },
    },
  } as ToolOutput;
}

/** The output schema of a tool, if it has one. */
export function outputSchemaFor(tool: string): ToolOutput | undefined {
  // Own keys only: a tool named like an Object.prototype member has no shape.
  if (!Object.hasOwn(OUTPUT_SHAPES, tool)) return undefined;
  return toolOutput((OUTPUT_SHAPES as Record<string, z.ZodRawShape>)[tool]!);
}

function resultText(result: CallToolResult): string {
  return (result.content ?? [])
    .flatMap((c) => (c.type === "text" ? [c.text] : []))
    .join("\n")
    .trim();
}

/**
 * Make a result fit the tool's output schema before the SDK checks it. Errors and results that
 * wait for user input pass unchanged.
 */
export async function conformOutput<R extends object>(
  tool: string,
  schema: ToolOutput,
  result: R,
  log: (line: string) => void = (line) => console.error(line),
): Promise<R> {
  // input_required: no tool result yet
  if (!Array.isArray((result as { content?: unknown })?.content)) return result;
  const res = result as unknown as CallToolResult;
  if (res.isError) return result;
  const minimal = () => ({ ...res, structuredContent: { message: resultText(res) } }) as unknown as R;
  if (res.structuredContent === undefined) return minimal();
  const check = await schema["~standard"].validate(res.structuredContent);
  if (!check.issues) return result;
  const where = check.issues
    .slice(0, 5)
    .map((i) => (i.path ?? []).map((p) => String(typeof p === "object" ? p.key : p)).join("."))
    .join(", ");
  // Field names only: values can be chart content.
  log(`[output] ${tool}: structured content did not fit its schema at ${where || "(root)"}; sent as text.`);
  return minimal();
}
