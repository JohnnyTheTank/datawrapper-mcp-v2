import { describe, expect, it } from "vitest";
import { checkVisualize, optionsFor } from "../../src/catalog/options.js";
import { applyStyle } from "../../src/catalog/style.js";
import { styleFieldsFor } from "../../src/catalog/style-support.js";
import { recommendCharts } from "../../src/data/analyze.js";
import { normalizeData } from "../../src/data/normalize.js";
import { panelGroups } from "../../src/data/panels.js";

const csv = (s: string) => normalizeData({ csv: s });
const grouped = csv(
  "Year,Measure,Lisbon,Berlin\n2020,Rain,40,50\n2021,Rain,42,55\n2022,Rain,38,60\n2020,Sun,8,5\n2021,Sun,9,5\n2022,Sun,9,6",
);
const wide = csv("Year,Spain,Italy,Greece\n2008,11,7,8\n2013,26,12,27\n2016,20,11,23\n2019,14,10,17");
const style = (s: Parameters<typeof applyStyle>[1], data = grouped, current = {}) => {
  const w: string[] = [];
  return { v: applyStyle("multiple-lines", s, data, w, current).visualize, w: w.join("\n") };
};

describe("panelGroups", () => {
  it("finds the date, the panel column and the lines", () => {
    expect(panelGroups(grouped)).toEqual({
      x: "Year",
      group: "Measure",
      panels: ["Rain", "Sun"],
      series: ["Lisbon", "Berlin"],
    });
  });

  it("takes the date as x when the panel column comes first", () => {
    const d = csv("Region,Year,A,B\nN,2020,1,2\nN,2021,2,3\nS,2020,4,5\nS,2021,5,6");
    expect(panelGroups(d)).toMatchObject({ x: "Year", group: "Region", series: ["A", "B"] });
  });

  it("reads two text columns in the documented order: x, then panel", () => {
    const d = csv("Phase,Region,A\nstart,N,1\nmid,N,2\nend,N,3\nstart,S,4\nmid,S,5\nend,S,6");
    expect(panelGroups(d)).toMatchObject({ x: "Phase", group: "Region", series: ["A"] });
  });

  it("leaves wide data alone, also with an extra text column", () => {
    expect(panelGroups(wide)).toBeUndefined();
    expect(panelGroups(csv("Year,Note,A,B\n2020,x,1,2\n2021,x,1,2\n2022,y,1,3"))).toBeUndefined();
    expect(panelGroups(csv("Name,A,B\nx,1,2\ny,1,2\nz,1,2"))).toBeUndefined();
  });

  it("follows explicit axes and an explicit dataset type", () => {
    const events = csv("Day,Team,Goals\n2024-01-01,A,1\n2024-01-02,B,2\n2024-01-03,A,3");
    expect(panelGroups(events)).toBeUndefined();
    expect(panelGroups(events, { groups: "Team" })).toMatchObject({ x: "Day", panels: ["A", "B"] });
    expect(panelGroups(events, {}, "grouped")).toMatchObject({ group: "Team" });
    expect(panelGroups(grouped, {}, "wide")).toBeUndefined();
    expect(panelGroups(grouped, { groups: "Gone" })).toMatchObject({ group: "Measure" });
  });
});

describe("style of multiple-lines with several lines per panel", () => {
  it("fills between lines and hides the bounds of a band", () => {
    const { v, w } = style({
      area_fills: [{ from: "Berlin", to: "zero" }],
      band: { lower: "Berlin", upper: "Lisbon", color: "#fa8c00" },
    });
    expect(w).toBe("");
    expect(v["custom-area-fills"]).toMatchObject([
      { from: "Berlin", to: "--zero-baseline--" },
      { from: "Berlin", to: "Lisbon", color: "#fa8c00", opacity: 0.2 },
    ]);
    expect(v.lines).toMatchObject({ Lisbon: { width: "invisible", colorKey: false } });
  });

  it("replaces a fill between the same lines and keeps the others", () => {
    const current = {
      "custom-area-fills": [
        { id: "a", from: "Berlin", to: "Lisbon" },
        { id: "b", from: "Berlin", to: "--zero-baseline--" },
      ],
    };
    const { v } = style({ area_fills: [{ from: "Berlin", to: "Lisbon", opacity: 0.5 }] }, grouped, current);
    expect(v["custom-area-fills"]).toMatchObject([{ id: "b" }, { to: "Lisbon", opacity: 0.5 }]);
    expect(v["custom-area-fills"]).toHaveLength(2);
  });

  it("draws no symbols on the bounds of a band", () => {
    const { v } = style({ line_symbols: "every", band: { lower: "Berlin", upper: "Lisbon" } });
    expect(v.lines).toMatchObject({ Berlin: { symbols: { enabled: false } } });
  });

  it("explains the needed format when there is one line per panel", () => {
    const { v, w } = style({ area_fills: [{ from: "Spain", to: "Italy" }] }, wide);
    expect(v["custom-area-fills"]).toBeUndefined();
    expect(w).toMatch(/area_fills is not supported by multiple-lines with one line per panel.*grouped data/);
  });

  it("names panels by the values of the panel column", () => {
    const { v, w } = style({
      panels: {
        titles: { Rain: "Rainfall", Lisbon: "x" },
        hide: ["Sun"],
        formats: { Rain: { append: " mm" } },
      },
      number_format: "0.0",
    });
    expect(v.panels).toEqual({
      Rain: { title: "Rainfall", overrideFormat: true, append: " mm", numberFormat: "0.0" },
      Sun: { showOnDesktop: false, showOnMobile: false },
    });
    expect(w).toMatch(/panels\.titles: "Lisbon" is not a panel \(values of "Measure": Rain, Sun\)/);
  });

  it("always names the line to sort by: without it Datawrapper does not sort", () => {
    expect(style({ sort: "desc" }).v.sort).toMatchObject({ by: "end", reverse: false, series: "Lisbon" });
    expect(style({ panels: { sort_by: "range" } }).v.sort).toMatchObject({ by: "range", series: "Lisbon" });
    expect(style({ panels: { sort_series: "Berlin" } }).v.sort).toMatchObject({
      enabled: true,
      series: "Berlin",
    });
    const kept = style({ panels: { reverse: true } }, grouped, { sort: { by: "start", series: "Berlin" } });
    expect(kept.v.sort).toMatchObject({ by: "start", reverse: true, series: "Berlin" });
    expect(style({ sort: "desc" }, wide).v.sort).not.toHaveProperty("series");
  });

  it("sets symbols and the legend per line", () => {
    const { v } = style({ line_symbols: "last", legend: false });
    expect(v.symbols).toBeUndefined();
    expect(v.lines).toMatchObject({
      Lisbon: { symbols: { enabled: true, on: "last" }, colorKey: false },
      Berlin: { symbols: { enabled: true, on: "last" }, colorKey: false },
    });
  });

  it("warns about options that only fit the other format", () => {
    expect(style({ panels: { repeat: [{ column: "Berlin" }] } }).w).toMatch(/repeat: with grouped data/);
    const w = style({ panels: { formats: { Spain: { append: " %" } }, sort_series: "Spain" } }, wide).w;
    expect(w).toMatch(/panels\.formats needs grouped data/);
    expect(w).toMatch(/panels\.sort_series needs grouped data/);
  });

  it("is listed among the fields of the type", () => {
    expect(styleFieldsFor("multiple-lines")).toEqual(expect.arrayContaining(["area_fills", "band"]));
    expect(styleFieldsFor("multiple-columns")).not.toContain("area_fills");
  });
});

describe("recommendations", () => {
  it("suggests small multiples for grouped data instead of one line chart", () => {
    const types = recommendCharts(grouped).map((r) => r.type);
    expect(types[0]).toBe("multiple-lines");
    expect(types).not.toContain("d3-lines");
    expect(recommendCharts(wide).map((r) => r.type)).toContain("d3-lines");
  });
});

describe("catalog refresh of 2026-12-15", () => {
  it("keeps the election donut's shape apart from the scatter option of the same name", () => {
    // Renamed to donut-shape on 2026-12-09; Datawrapper's migration still reads the old key.
    expect(optionsFor("election-donut-chart").get("donut-shape")?.description).toMatch(/semicircle/);
    expect(checkVisualize("election-donut-chart", { "donut-shape": "semicircle" }).warnings).toEqual([]);
    expect(optionsFor("election-donut-chart").get("majorityLine")?.description).toMatch(/absolute majority/);
    expect(optionsFor("d3-pies").has("shape")).toBe(false);
    expect(optionsFor("d3-scatter-plot").get("shape")?.values).toEqual(["fixed", "dynamic"]);
  });
});
