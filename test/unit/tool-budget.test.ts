import { describe, expect, it } from "vitest";
import { measureTools } from "../../scripts/tool-budget.js";

/**
 * Ceilings for what `tools/list` may cost (JSON characters). Clients without deferred tool loading
 * send the whole list with every conversation, so growth here is a cost for every user.
 * Raise a ceiling only on purpose; `npx tsx scripts/tool-budget.ts` shows where the size goes.
 *
 * 2.5.3 had 155,027 characters (no output schemas). `full` repeats the nested schemas of
 * create_chart in update_chart, `compact` names their fields instead (DW_TOOL_SCHEMA).
 */
// Raised by about 1,500 for the confirmations of the security audit after 2.5.3 (open_in_editor,
// moves and copies into another team).
// compact keeps the markers schema and names the style fields with their values (about 15,000
// more than names alone): agent evals needed both to update maps without extra calls.
const MAX_TOTAL = { full: 168_000, compact: 133_500 };
const MAX_OUTPUT_SCHEMAS = 11_000;
const MAX_INSTRUCTIONS = 2_600;
/** No tool besides the two chart builders may grow large unnoticed. */
const MAX_OTHER_TOOL = 4_500;

describe("tool list budget", () => {
  for (const variant of ["full", "compact"] as const) {
    it(`stays below the ceilings (${variant})`, async () => {
      const budget = await measureTools({ DW_TOOL_SCHEMA: variant });
      expect(budget.total).toBeLessThanOrEqual(MAX_TOTAL[variant]);
      expect(budget.output).toBeLessThanOrEqual(MAX_OUTPUT_SCHEMAS);
      expect(budget.instructions).toBeLessThanOrEqual(MAX_INSTRUCTIONS);
    });
  }

  it("keeps every tool besides create_chart and update_chart small", async () => {
    const { tools } = await measureTools({ DW_TOOL_SCHEMA: "compact" });
    const big = tools.filter((t) => t.total > MAX_OTHER_TOOL).map((t) => t.name);
    expect(big.sort()).toEqual(["create_chart", "update_chart"]);
    // The compact update_chart is less than half of create_chart.
    const size = (name: string) => tools.find((t) => t.name === name)!.total;
    expect(size("update_chart")).toBeLessThan(size("create_chart") / 2);
  });
});
