import { describe, expect, it } from "vitest";
import { buildAnnotations, toDatePosition } from "../../src/catalog/annotations.js";
import { checkVisualize, optionsFor } from "../../src/catalog/options.js";
import { CHART_TYPES, resolveChartType } from "../../src/catalog/registry.js";
import { applyStyle } from "../../src/catalog/style.js";
import { mapFields } from "../../src/charts/spec.js";
import { canonicalizeNumbers, checkDataForType, recommendCharts } from "../../src/data/analyze.js";
import { normalizeData } from "../../src/data/normalize.js";
import { searchBasemaps } from "../../src/maps/basemaps.js";
import { fitView } from "../../src/maps/markers.js";
import { applyMergePatch, diff } from "../../src/metadata/merge.js";

describe("data", () => {
  it("parses German number format with semicolons and canonicalises it", () => {
    const d = canonicalizeNumbers(normalizeData({ csv: "Land;Wert\nBayern;1.234,5\nBerlin;987,3" }));
    expect(d.columns[1]!.type).toBe("number");
    expect(d.csv).toContain("1234.5");
    expect(d.csv).toContain("987.3");
  });

  it("detects dates, numbers and text", () => {
    const d = normalizeData({
      rows: [
        { Month: "2020-01", Rate: "3,4", Country: "DE" },
        { Month: "2020-02", Rate: "3,5", Country: "FR" },
      ],
    });
    expect(d.columns.map((c) => c.type)).toEqual(["date", "number", "text"]);
  });

  it("rejects ambiguous input and too many rows", () => {
    expect(() => normalizeData({ csv: "a\n1", rows: [{ a: 1 }] })).toThrow(/exactly one/);
    expect(() => normalizeData({ columns: { a: [1, 2], b: [1] } })).toThrow(/same length/);
  });

  it("recommends lines for time series and bars for categories", () => {
    expect(
      recommendCharts(
        normalizeData({ csv: "Year,A,B\n2019,1,2\n2020,2,3\n2021,3,4\n2022,4,5\n2023,5,6" }),
      )[0]!.type,
    ).toMatch(/d3-lines|column-chart/);
    expect(
      recommendCharts(normalizeData({ csv: "Country,Value\nA,10\nB,20\nC,5\nD,7\nE,9\nF,11\nG,3" })).map(
        (r) => r.type,
      ),
    ).toContain("d3-bars");
  });

  it("checks column roles per chart type", () => {
    const type = CHART_TYPES.find((t) => t.id === "d3-arrow-plot")!;
    expect(checkDataForType(type, normalizeData({ csv: "a,b\nx,1" })).ok).toBe(false);
    expect(checkDataForType(type, normalizeData({ csv: "a,b,c\nx,1,2" })).ok).toBe(true);
  });
});

describe("catalog", () => {
  it("has options for all 25 chart types", () => {
    expect(CHART_TYPES).toHaveLength(25);
    for (const t of CHART_TYPES) expect(optionsFor(t.id).size, t.id).toBeGreaterThan(3);
  });

  it("resolves aliases in several languages", () => {
    expect(resolveChartType("Balkendiagramm").type?.id).toBe("d3-bars");
    expect(resolveChartType("choropleth").type?.id).toBe("d3-maps-choropleth");
    expect(resolveChartType("stacked bar").type?.id).toBe("d3-bars-stacked");
    expect(resolveChartType("lnie").suggestions.length).toBeGreaterThan(0);
  });

  it("validates visualize types and suggests typos", () => {
    const r = checkVisualize("d3-bars", { "sort-bar": true, "sort-bars": "yes" });
    expect(r.warnings.join()).toMatch(/did you mean "sort-bars"/);
    expect(r.errors.join()).toMatch(/sort-bars must be boolean/);
  });

  it("accepts values for options whose default is null", () => {
    // d3-lines value-labels-format defaults to null; style.number_format sets it to a string.
    expect(checkVisualize("d3-lines", { "value-labels-format": "0.0" }).errors).toEqual([]);
  });

  it("accepts independentYScales as Datawrapper's current object and as the old boolean (QUIRK-039)", () => {
    for (const type of ["multiple-lines", "multiple-columns"]) {
      expect(checkVisualize(type, { independentYScales: { enabled: true, rounded: true } }).errors).toEqual(
        [],
      );
      expect(checkVisualize(type, { independentYScales: true }).errors).toEqual([]);
    }
  });

  it("ignores leftover keys from rarely sampled chart types", () => {
    const donut = optionsFor("election-donut-chart");
    expect(donut.has("group")).toBe(true);
    expect(donut.has("interpolation")).toBe(false);
    expect(donut.has("custom-area-fills")).toBe(false);
  });

  it("maps semantic style to the keys each type really uses", () => {
    const w: string[] = [];
    expect(applyStyle("d3-bars", { y_range: [0, null] }, undefined, w).visualize["custom-range"]).toEqual([
      0,
      "",
    ]);
    expect(applyStyle("d3-lines", { y_range: [0, null] }, undefined, w).visualize["custom-range-y"]).toEqual([
      0,
      "",
    ]);
    expect(
      (
        applyStyle("d3-scatter-plot", { y_range: [0, 10] }, undefined, w).visualize["y-axis"] as {
          range: unknown;
        }
      ).range,
    ).toEqual([0, 10]);
    expect(applyStyle("d3-pies", { sort: "desc" }, undefined, w).visualize.slice_order).toBe("descending");
    expect(
      applyStyle("column-chart", { negative_color: "#f00" }, undefined, w).visualize.negativeColor,
    ).toEqual({ enabled: true, value: "#f00" });
    const data = normalizeData({ csv: "Country,Pop\nIndia,1428\nChina,1425" });
    const bars = applyStyle("d3-bars", { highlight: ["India"] }, data, w).visualize;
    expect(bars["color-by-column"]).toBe(true);
    expect((bars["color-category"] as { map: Record<string, string> }).map.China).toBe("#c4c4c4");
  });

  it("keeps the current fields of object options on update", () => {
    const current = { valueLabels: { enabled: true, show: "always", format: null } };
    const v = applyStyle("grouped-column-chart", { number_format: "0.0" }, undefined, [], current).visualize;
    expect(v.valueLabels).toMatchObject({ enabled: true, format: "0.0" });
  });

  it("colors scatter plots by category with color-by-column", () => {
    const v = applyStyle("d3-scatter-plot", { series_colors: { Asia: "#f00" } }, undefined, []).visualize;
    expect(v["color-by-column"]).toBe(true);
  });

  it("highlights table rows and arrow plot categories", () => {
    const data = normalizeData({ csv: "Land,2023\nUSA,2.9\nDeutschland,-0.3" });
    const w: string[] = [];
    const t = applyStyle("tables", { highlight: ["Deutschland", "Mars"] }, data, w).visualize;
    expect((t.rows as Record<string, { style: { bold: boolean } }>)["row-1"]!.style.bold).toBe(true);
    expect(w.join()).toMatch(/"Mars" not found/);
    const arrows = normalizeData({ csv: "Country,2013,2024\nSpain,26.1,11.4\nSweden,8.0,8.4" });
    const a = applyStyle(
      "d3-arrow-plot",
      { highlight: ["Sweden"], y_range: [0, 30], value_labels: true },
      arrows,
      [],
    ).visualize;
    expect(a["color-by-column"]).toBe(true);
    expect((a["color-category"] as { map: Record<string, string> }).map.Spain).toBe("#c4c4c4");
    expect(a["range-extent"]).toBe("custom");
    expect(a["range-value-labels"]).toBe("both");
  });
});

describe("annotations", () => {
  it("converts dates to Datawrapper positions", () => {
    expect(toDatePosition("2020-03", true)).toBe("2020/03/01");
    expect(toDatePosition("2020", true)).toBe("2020/01/01");
    expect(toDatePosition("2021 Q2", true)).toBe("2021/04/01");
    expect(toDatePosition(5, false)).toBe("5");
  });

  it("anchors range labels inside the data", () => {
    const data = normalizeData({ csv: "Month,A\n2020-01,3\n2020-06,9" });
    const b = buildAnnotations(
      [{ type: "range", axis: "x", from: "2020-03", to: "2020-05", label: "Lockdown" }],
      { family: "lines", data },
    );
    expect(b.range).toHaveLength(1);
    expect(b.text[0]!.position).toMatchObject({ x: "2020/03/01", y: "9" });
  });

  it("positions column chart annotations by category index", () => {
    const data = normalizeData({ csv: "Party,2021,2025\nCDU/CSU,24.1,28.5\nAfD,10.3,20.8\nBSW,,5.0" });
    const b = buildAnnotations(
      [
        { type: "line", axis: "y", at: 5, label: "5% threshold" },
        { type: "text", text: "new", x: "BSW", y: 9 },
        { type: "range", axis: "x", from: "AfD", to: "BSW" },
        { type: "text", text: "?", x: "Nope", y: 1 },
      ],
      { family: "columns", data },
    );
    // Line label at the plot's left edge, "BSW" = 3rd category, unknown labels pass through.
    expect(b.text.map((t) => (t.position as { x: string }).x)).toEqual(["0.5", "3", "Nope"]);
    expect(b.range[1]!.position).toMatchObject({ x0: "1.5", x1: "3.5" });
    expect(b.warnings.join()).toMatch(/"Nope" not found/);
  });
});

describe("merge patch", () => {
  it("merges objects, replaces arrays, deletes nulls", () => {
    const out = applyMergePatch({ a: { b: 1, c: [1, 2] }, d: 1 }, { a: { c: [3] }, d: null });
    expect(out).toEqual({ a: { b: 1, c: [3] } });
    expect(diff({ a: 1 }, { a: 2 })).toEqual([{ path: "a", before: 1, after: 2 }]);
  });
});

describe("maps", () => {
  const basemaps = [
    { id: "germany-states", label: "Germany » States", keys: [{ label: "Name", value: "name" }] },
    {
      id: "north-germany-electoral-wahlkreise-2025",
      label: "Germany » Northern States » Electoral Districts (2025)",
      keys: [],
    },
    { id: "berlin-boroughs", label: "Germany » Berlin » Boroughs", keys: [], tags: ["bezirke"] },
    { id: "europe-nuts2-2024", label: "Europe » NUTS2 (2024)", keys: [] },
  ];
  it("searches basemaps across languages", () => {
    expect(searchBasemaps(basemaps, "Deutschland Bundesländer")[0]!.id).toBe("germany-states");
    expect(searchBasemaps(basemaps, "Berlin Bezirke")[0]!.id).toBe("berlin-boroughs");
    expect(searchBasemaps(basemaps, "NUTS 2 Europe")[0]!.id).toBe("europe-nuts2-2024");
    // "Bundesländer" alone implies Germany, but an explicit country wins.
    const more = [
      { id: "mexico-states-2020", label: "Mexico » States (2020)", keys: [] },
      { id: "austria-states", label: "Austria » States", keys: [] },
      ...basemaps,
    ];
    expect(searchBasemaps(more, "Bundesländer")[0]!.id).toBe("germany-states");
    expect(searchBasemaps(more, "Österreich Bundesländer")[0]!.id).toBe("austria-states");
  });

  it("glues a number to the previous word once, so number words cannot multiply the search", () => {
    // Gluing every further number to the glued alternatives doubled them per number word (2^k).
    expect(searchBasemaps(basemaps, `x${" 1".repeat(40)}`)).toEqual([]);
    expect(searchBasemaps(basemaps, `NUTS 2${" 1".repeat(40)}`)).toEqual([]);
    expect(searchBasemaps(basemaps, "Europe NUTS 2")[0]!.id).toBe("europe-nuts2-2024");
    expect(mapFields.safeParse({ basemap: "x".repeat(201) }).success).toBe(false);
    expect(mapFields.safeParse({ basemap: "Germany states" }).success).toBe(true);
  });

  it("fits a locator map view around markers", () => {
    const v = fitView([
      { type: "point", title: "A", lat: 52.5, lon: 13.3 },
      { type: "point", title: "B", lat: 52.52, lon: 13.42 },
    ]) as { center: number[]; zoom: number };
    expect(v.center[0]).toBeCloseTo(13.36, 1);
    expect(v.zoom).toBeGreaterThan(9);
    expect(v.zoom).toBeLessThan(15);
  });
});

describe("http ip tiering", async () => {
  const { isAnthropicEgress } = await import("../../src/http/ip.js");
  it("recognises Anthropic egress ranges", () => {
    expect(isAnthropicEgress("160.79.108.42")).toBe(true);
    expect(isAnthropicEgress("160.79.112.1")).toBe(false);
    expect(isAnthropicEgress("2607:6bc0:0:1::5")).toBe(true);
    expect(isAnthropicEgress("203.0.113.7")).toBe(false);
    expect(isAnthropicEgress("unknown")).toBe(false);
  });
});
