import { describe, expect, it } from "vitest";
import { applyChanges, dataChecks } from "../../scripts/lib/chart-checks.js";

describe("applyChanges (like Datawrapper's runtime)", () => {
  const csv = "Label,Value\nA,1\nB,x";

  it("applies edits in order, row 0 being the header", () => {
    const out = applyChanges(csv, [
      { row: 0, column: 1, value: "Share" },
      { row: 2, column: 1, value: "5" },
      { row: 2, column: 1, value: "2", previous: "5" },
      { row: 1, column: 0, value: "Z", ignored: true },
      { row: 9, column: 0, value: "out of range" },
      { row: 1, column: 5, value: "no such column" },
    ]);
    expect(out).toBe("Label,Share\nZ,1\nB,2");
  });

  it("skips an edit whose previous value no longer matches the cell", () => {
    expect(applyChanges(csv, [{ row: 1, column: 1, value: "9", previous: "7" }])).toBe(csv);
    expect(applyChanges(csv, [{ row: 1, column: 1, value: "9", previous: "undefined" }])).toBe(
      "Label,Value\nA,9\nB,x",
    );
  });

  it("swaps row and column for transposed data", () => {
    expect(applyChanges(csv, [{ row: 1, column: 2, value: "7" }], true)).toBe("Label,Value\nA,1\nB,7");
  });

  it("leaves the data alone without edits", () => {
    expect(applyChanges("a,b\n1,2", undefined)).toBe("a,b\n1,2");
  });

  it("lets the data checks see the edited data", () => {
    const kinds = (changes: { row: number; column: number; value: string }[]) =>
      dataChecks({ type: "d3-bars", metadata: { data: { changes } } }, "Label,Value\nA,n/a\nB,n/a").map(
        (f) => f.kind,
      );
    expect(kinds([])).toContain("data does not fit type");
    expect(
      kinds([
        { row: 1, column: 1, value: "3" },
        { row: 2, column: 1, value: "7" },
      ]),
    ).not.toContain("data does not fit type");
  });
});
