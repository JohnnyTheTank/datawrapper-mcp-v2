import { describe, expect, it } from "vitest";
import { buildAnnotations } from "../../src/catalog/annotations.js";
import { applyStyle } from "../../src/catalog/style.js";
import { normalizeData } from "../../src/data/normalize.js";

// Datawrapper changelog, October to December 2026: options the server did not expose yet.
const csv = (s: string) => normalizeData({ csv: s });
const style = (type: string, s: Parameters<typeof applyStyle>[1], data = parliament, current = {}) => {
  const w: string[] = [];
  return {
    v: applyStyle(type, s, data, w, current).visualize,
    w: w.join("\n"),
  };
};
const parliament = csv("Party,Seats\nA,120\nB,90\nC,40\nD,30\nE,19");
const pie = csv("Fruit,Share\nApples,30\nPears,25\nPlums,20\nCherries,10\nFigs,8\nKiwis,7");

describe("election donuts (2026-11-25, 2026-12-09, 2026-12-15)", () => {
  it("draws the majority line, with or without a label", () => {
    expect(style("election-donut-chart", { majority_line: true }).v.majorityLine).toMatchObject({
      enabled: true,
    });
    expect(
      style("election-donut-chart", {
        majority_line: { label: "Majority", value: false },
      }).v.majorityLine,
    ).toMatchObject({
      enabled: true,
      label: "Majority",
      showLabel: true,
      showValue: false,
    });
    expect(style("election-donut-chart", { majority_line: false }).v.majorityLine).toMatchObject({
      enabled: false,
    });
  });

  it("switches to the flat half circle", () => {
    expect(style("election-donut-chart", { semicircle: true }).v["donut-shape"]).toBe("semicircle");
    expect(style("election-donut-chart", { semicircle: false }).v["donut-shape"]).toBe("extended-arc");
  });

  it("turns slice labels and seat values on and off", () => {
    const none = style("election-donut-chart", { slice_labels: "none" }).v;
    expect(none).toMatchObject({
      label_text_slices: false,
      label_values_slices: false,
    });
    const noValues = style("election-donut-chart", { value_labels: false });
    expect(noValues.v.label_values_slices).toBe(false);
    expect(noValues.w).toBe("");
    expect(style("election-donut-chart", { slice_labels: "outside" }).w).toMatch(/inside the slices/);
    expect(style("election-donut-chart", { slice_labels: "inside" }).w).toBe("");
  });

  it("rejects the new fields on other chart types", () => {
    expect(style("d3-pies", { majority_line: true, semicircle: true }, pie).w).toMatch(
      /majority_line[\s\S]*semicircle/,
    );
  });
});

describe("color of the 'Other' slice (2026-12-15)", () => {
  it("sets group.color and the color-by-column switch Datawrapper needs for it", () => {
    const { v } = style("d3-pies", { group_slices: { max: 5, color: "#cccccc" } }, pie);
    expect(v.group).toMatchObject({ num_slices: 5, color: "#cccccc" });
    expect(v["color-by-column"]).toBe(true);
  });

  it("takes 'Other' from series_colors when no row has that name", () => {
    const { v } = style("d3-donuts", { series_colors: { Apples: "#c71e1d", Other: "#cccccc" } }, pie);
    expect(v.group).toMatchObject({ color: "#cccccc" });
    expect((v["color-category"] as { map: Record<string, string> }).map.Apples).toBe("#c71e1d");
    // A real row called "Other" keeps its own color.
    const withRow = csv("Fruit,Share\nApples,30\nOther,25");
    expect(style("d3-pies", { series_colors: { Other: "#cccccc" } }, withRow).v.group).toBeUndefined();
  });
});

describe("independent scales extended to zero (2026-10-30)", () => {
  const wide = csv("Year,Spain,Italy\n2008,11,7\n2013,26,12\n2016,20,11");
  it("writes the object form for multiple lines", () => {
    const { v, w } = style("multiple-lines", { independent_scales: { extend_to_zero: true } }, wide);
    expect(v.independentYScales).toMatchObject({
      enabled: true,
      extendToZero: true,
    });
    expect(w).toMatch(/compared by height/);
    expect(style("multiple-lines", { independent_scales: true }, wide).v.independentYScales).toBe(true);
    // An update keeps extendToZero of the stored object.
    const current = { independentYScales: { enabled: true, rounded: true, extendToZero: true } };
    expect(
      style("multiple-lines", { independent_scales: false }, wide, current).v.independentYScales,
    ).toEqual({
      enabled: false,
      rounded: true,
      extendToZero: true,
    });
  });

  it("warns on multiple columns, which have no such option", () => {
    const { v, w } = style("multiple-columns", { independent_scales: { extend_to_zero: true } }, wide);
    expect(w).toMatch(/only multiple-lines/);
    expect(v.independentYScales).toBe(true);
  });
});

describe("range highlights per device (2026-10-21)", () => {
  const data = csv("Year,A\n2019,1\n2020,2\n2021,3\n2022,4");
  it("hides ranges and lines on mobile or desktop, with their labels", () => {
    const r = buildAnnotations(
      [
        {
          type: "range",
          axis: "x",
          from: 2020,
          to: 2021,
          label: "Pandemic",
          mobile: "hide",
        },
        { type: "line", axis: "y", at: 2, mobile: "only" },
        { type: "range", axis: "y", from: 1, to: 2 },
      ],
      { family: "lines", data },
    );
    expect(r.range.map((x) => [x.showDesktop, x.showMobile])).toEqual([
      [true, false],
      [false, true],
      [true, true],
    ]);
    expect(r.text[0]).toMatchObject({
      text: "Pandemic",
      showDesktop: true,
      showMobile: false,
    });
  });
});
