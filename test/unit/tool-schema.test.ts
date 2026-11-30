import { describe, expect, it } from "vitest";
import * as z from "zod/v4";
import { findUnknownKeys, toolInput, unknownKeyMessage } from "../../src/tools/schema.js";

const marker = z.discriminatedUnion("type", [
  z.object({ type: z.literal("point"), lat: z.number(), lon: z.number(), icon: z.string().optional() }),
  z.object({ type: z.enum(["line", "area"]), points: z.array(z.tuple([z.number(), z.number()])) }),
]);
const schema = z.object({
  title: z.string(),
  style: z
    .object({
      sort: z.boolean().optional(),
      y_range: z.tuple([z.number(), z.number()]).optional(),
      legend: z.object({ position: z.string().optional() }).optional(),
      series_colors: z.record(z.string(), z.string()).optional(),
      labels: z.union([z.boolean(), z.object({ size: z.number().optional() })]).optional(),
      free: z.looseObject({ known: z.string().optional() }).optional(),
    })
    .optional(),
  markers: z.array(marker).optional(),
  visualize: z.record(z.string(), z.unknown()).optional(),
});

const keys = (value: unknown) => findUnknownKeys(schema, value).map((u) => `${u.path.join(".")}|${u.key}`);

describe("findUnknownKeys", () => {
  it("finds nothing in valid input", () => {
    expect(
      keys({
        title: "t",
        style: { sort: true, y_range: [0, 1], legend: { position: "top" }, labels: { size: 2 } },
        markers: [{ type: "point", lat: 1, lon: 2 }],
      }),
    ).toEqual([]);
  });

  it("finds keys at the top level and below, through optional wrappers", () => {
    expect(keys({ title: "t", subtitle: "x", style: { sortt: true, legend: { pos: "top" } } })).toEqual([
      "|subtitle",
      "style|sortt",
      "style.legend|pos",
    ]);
  });

  it("accepts any key in records and loose objects", () => {
    expect(
      keys({
        title: "t",
        visualize: { "any-key": { nested: 1 } },
        style: { series_colors: { "Any series": "#fff" }, free: { known: "a", other: 1 } },
      }),
    ).toEqual([]);
  });

  it("checks a discriminated union against the option of its tag", () => {
    expect(keys({ title: "t", markers: [{ type: "point", lat: 1, lon: 2, points: [] }] })).toEqual([
      "markers.0|points",
    ]);
    expect(keys({ title: "t", markers: [{ type: "area", points: [[1, 2]], icon: "x" }] })).toEqual([
      "markers.0|icon",
    ]);
    // An unknown tag is the schema's own error, not an unknown key.
    expect(keys({ title: "t", markers: [{ type: "circle", radius: 3 }] })).toEqual([]);
  });

  it("checks a plain union against its object option only for objects", () => {
    expect(keys({ title: "t", style: { labels: true } })).toEqual([]);
    expect(keys({ title: "t", style: { labels: { sizes: 2 } } })).toEqual(["style.labels|sizes"]);
  });

  it("treats inherited names as unknown keys", () => {
    expect(keys({ title: "t", style: { constructor: 1, toString: 2 } })).toEqual([
      "style|constructor",
      "style|toString",
    ]);
  });

  it("ignores null, undefined and values of another kind", () => {
    expect(keys({ title: "t", style: null, markers: "none" })).toEqual([]);
    expect(findUnknownKeys(schema, undefined)).toEqual([]);
  });
});

describe("unknownKeyMessage", () => {
  it("suggests the closest fields", () => {
    expect(unknownKeyMessage({ path: ["style"], key: "sortt", known: ["sort", "legend"] })).toBe(
      'unknown field "sortt" (it would be ignored). Did you mean "sort"?',
    );
  });

  it("lists the known fields when nothing is close, and appends the hint", () => {
    expect(unknownKeyMessage({ path: ["style"], key: "zzz", known: ["sort", "legend"] }, "See X.")).toBe(
      'unknown field "zzz" (it would be ignored). Known fields: sort, legend. See X.',
    );
  });
});

describe("toolInput", () => {
  it("validates like the schema and returns its output", async () => {
    const input = toolInput(schema);
    const ok = await input["~standard"].validate({ title: "t", style: { sort: true } });
    expect(ok).toEqual({ value: { title: "t", style: { sort: true } } });
  });

  it("reports unknown keys next to the schema's own issues", async () => {
    const input = toolInput(schema, { hints: { style: "See describe_chart_type." } });
    const res = await input["~standard"].validate({ title: 1, style: { sortt: true } });
    const issues = (res.issues ?? []).map((i) => `${(i.path ?? []).join(".")}: ${i.message}`);
    expect(issues[0]).toBe(
      'style: unknown field "sortt" (it would be ignored). Did you mean "sort"? See describe_chart_type.',
    );
    expect(issues.some((i) => i.startsWith("title:"))).toBe(true);
  });

  it("advertises another schema than it validates with", () => {
    const loose = z.object({ title: z.string(), style: z.record(z.string(), z.unknown()).optional() });
    const input = toolInput(schema, { advertised: loose });
    const json = input["~standard"].jsonSchema.input({ target: "draft-2020-12" }) as {
      properties: Record<string, { properties?: unknown }>;
    };
    expect(Object.keys(json.properties)).toEqual(["title", "style"]);
    expect(json.properties.style?.properties).toBeUndefined();
  });
});
