import { beforeEach, describe, expect, it, vi } from "vitest";
import * as z from "zod/v4";
import { checkVisualize } from "../../src/catalog/options.js";
import { didYouMean, MAX_SUGGEST_INPUT, MAX_SUGGESTION_LOOKUPS } from "../../src/lib/text.js";
import { toolInput, unknownKeyMessage } from "../../src/tools/schema.js";

// Every didYouMean call scans all its candidates: count the calls a request causes.
vi.mock("../../src/lib/text.js", async (importOriginal) => {
  const mod = await importOriginal<typeof import("../../src/lib/text.js")>();
  return { ...mod, didYouMean: vi.fn(mod.didYouMean) };
});

const lookups = vi.mocked(didYouMean);
beforeEach(() => {
  lookups.mockClear();
});

/** `n` distinct short keys, sized like field names. */
const manyKeys = (n: number, prefix: string): Record<string, unknown> =>
  Object.fromEntries(Array.from({ length: n }, (_, i) => [`${prefix}${i.toString(36).padStart(6, "0")}`, 1]));

describe("didYouMean input length", () => {
  it("gives no suggestions for inputs longer than MAX_SUGGEST_INPUT", () => {
    expect(didYouMean("Bayern ".repeat(40), ["Bayern"])).toEqual([]);
    const ids = Array.from({ length: 5_000 }, (_, i) => `basemap-${i}`);
    expect(didYouMean("a".repeat(1_000_000), ids, 5)).toEqual([]);
    expect(didYouMean("b".repeat(MAX_SUGGEST_INPUT), ["b".repeat(MAX_SUGGEST_INPUT - 1)])).toHaveLength(1);
  });

  it("keeps substring hits for candidates far shorter than the input", () => {
    expect(didYouMean("Freistaat Bayern in Deutschland", ["Bayern", "Berlin"])).toEqual(["Bayern"]);
  });
});

describe("suggestion lookups per request", () => {
  const schema = z.object({
    title: z.string(),
    style: z.object({ sort: z.boolean().optional(), legend: z.string().optional() }).optional(),
  });

  it("toolInput suggests fields for the first unknown keys only", async () => {
    const style = manyKeys(20_000, "sortx");
    const res = await toolInput(schema)["~standard"].validate({ title: "t", style });
    const issues = res.issues ?? [];
    expect(issues).toHaveLength(20_000);
    expect(lookups).toHaveBeenCalledTimes(MAX_SUGGESTION_LOOKUPS);
    expect(issues[0]?.message).toContain('Did you mean "sort"?');
    const last = Object.keys(style).at(-1);
    expect(issues.at(-1)?.message).toBe(`unknown field "${last}" (it would be ignored).`);
  });

  it("unknownKeyMessage without suggestions names the key and the hint only", () => {
    expect(unknownKeyMessage({ path: ["style"], key: "sortt", known: ["sort"] }, "See X.", false)).toBe(
      'unknown field "sortt" (it would be ignored). See X.',
    );
    expect(lookups).not.toHaveBeenCalled();
  });

  it("checkVisualize suggests for the first unknown options only", () => {
    const r = checkVisualize("d3-lines", manyKeys(20_000, "y-grid-formatx"));
    expect(r.warnings).toHaveLength(20_000);
    expect(lookups).toHaveBeenCalledTimes(MAX_SUGGESTION_LOOKUPS);
    expect(r.warnings[0]).toContain("did you mean");
    expect(r.warnings.at(-1)).not.toContain("did you mean");
  });

  it("checkVisualize suggests for the first unexpected sub-fields only", () => {
    const r = checkVisualize("d3-lines", { labelMargin: manyKeys(20_000, "custom") });
    expect(lookups).toHaveBeenCalledTimes(MAX_SUGGESTION_LOOKUPS);
    expect(r.warnings).toHaveLength(1);
    expect(r.warnings[0]?.match(/did you mean custom\?/g)).toHaveLength(MAX_SUGGESTION_LOOKUPS);
  });

  it("checkVisualize shares one budget between options and sub-fields", () => {
    checkVisualize("d3-lines", { ...manyKeys(100, "zz"), labelMargin: manyKeys(100, "custom") });
    expect(lookups).toHaveBeenCalledTimes(MAX_SUGGESTION_LOOKUPS);
  });
});
