/**
 * Release 1.3.0: fixes and features from comparing the server with every page of
 * datawrapper.de/docs. Behaviour marked "verified live" was checked against the real API.
 */
import { describe, expect, it } from "vitest";
import { applyStyle } from "../../src/catalog/style.js";
import { normalizeData } from "../../src/data/normalize.js";

const series = normalizeData({ csv: "Label,A,B\nX,10,5\nY,3,30\nZ,7,15" });
const single = normalizeData({ csv: "Party,Share\nA,40\nB,35\nC,25" });
const regions = normalizeData({ csv: "State,Rate\nBerlin,9.1\nHamburg,6.4\nBayern,3.4" });

describe("style: sorting", () => {
  it("sorts grouped and stacked bars by a value column (verified live)", () => {
    for (const type of ["d3-bars-grouped", "d3-bars-stacked", "d3-bars-split"]) {
      const w: string[] = [];
      const v = applyStyle(type, { sort: "desc", sort_by: "B" }, series, w).visualize;
      expect(v["sort-bars"], type).toBe(true);
      expect(v["sort-by"], type).toBe("B");
      expect(v["reverse-order"], type).toBe(false);
      expect(w, type).toEqual([]);
    }
    const v = applyStyle("d3-bars-grouped", { sort: "asc" }, series, []).visualize;
    expect(v["sort-by"]).toBe("A");
    expect(v["reverse-order"]).toBe(true);
  });

  it("sorts pie slices ascending when asked (was always descending)", () => {
    expect(applyStyle("d3-pies", { sort: "asc" }, single, []).visualize.slice_order).toBe("ascending");
    expect(applyStyle("d3-pies", { sort: "desc" }, single, []).visualize.slice_order).toBe("descending");
    expect(applyStyle("d3-donuts", { sort: "none" }, single, []).visualize.slice_order).toBe("original");
  });
});

describe("style: legend", () => {
  it("keeps the current map legend when toggling it and switches the size legend of symbol maps", () => {
    const current = { legends: { color: { title: "Rate in %", titleEnabled: true, position: "below" } } };
    const v = applyStyle("d3-maps-symbols", { legend: false }, regions, [], current).visualize;
    const legends = v.legends as Record<string, Record<string, unknown>>;
    expect(legends.color).toMatchObject({ enabled: false, title: "Rate in %", position: "below" });
    expect(legends.size?.enabled).toBe(false);
  });

  it("sets title, position and custom labels of map and table legends", () => {
    const v = applyStyle(
      "d3-maps-choropleth",
      {
        legend: {
          title: "Unemployment in %",
          position: "inside-left-bottom",
          custom_labels: ["low", "high"],
        },
      },
      regions,
      [],
    ).visualize;
    expect((v.legends as Record<string, unknown>).color).toMatchObject({
      enabled: true,
      title: "Unemployment in %",
      titleEnabled: true,
      position: "inside-left-bottom",
      labels: "custom",
      customLabels: ["low", "high"],
    });
    const t = applyStyle("tables", { legend: { title: "Change", position: "below" } }, regions, []).visualize;
    expect(t.legend).toMatchObject({ enabled: true, title: "Change", position: "below" });
  });

  it("formats map legend labels with number_format and keeps the format when the legend changes", () => {
    const v = applyStyle(
      "d3-maps-choropleth",
      { number_format: "0.0", legend: { title: "Rate" } },
      regions,
      [],
    ).visualize;
    expect((v.legends as Record<string, Record<string, unknown>>).color).toMatchObject({
      labelFormat: "0.0",
      title: "Rate",
    });
  });

  it("uses categoryLabels for column and line charts (direct labels when off)", () => {
    const stacked = applyStyle("stacked-column-chart", { legend: false }, series, []).visualize;
    expect(stacked.categoryLabels).toMatchObject({ enabled: true, position: "direct" });
    const grouped = applyStyle("grouped-column-chart", { legend: true }, series, []).visualize;
    expect(grouped.categoryLabels).toMatchObject({ enabled: true, position: "color-key" });
    expect(grouped["color-key"]).toBe(true);
    const lines = applyStyle("d3-lines", { legend: true }, series, []).visualize;
    expect(lines.lines).toMatchObject({ A: { colorKey: true, directLabel: false }, B: { colorKey: true } });
  });

  it("sets the pie color key position", () => {
    const w: string[] = [];
    const v = applyStyle("d3-donuts", { legend: { position: "bottom", title: "x" } }, single, w).visualize;
    expect(v.color_key).toMatchObject({ enabled: true, position: "bottom" });
    expect(w.join()).toMatch(/legend\.title is not supported/);
  });
});

describe("style: axes", () => {
  it("hides the column grid with false ('hide' is ignored, verified live)", () => {
    expect(applyStyle("column-chart", { grid: "off" }, single, []).visualize["grid-lines"]).toBe(false);
    expect(applyStyle("column-chart", { grid: "on" }, single, []).visualize["grid-lines"]).toBe("show");
  });

  it("sets both scatter axes for grid and log scale", () => {
    const v = applyStyle("d3-scatter-plot", { grid: "lines", log_scale: "x" }, series, []).visualize;
    expect(v["x-grid-lines"]).toBe("no-labels");
    expect(v["y-grid-lines"]).toBe("no-labels");
    expect((v["x-axis"] as { log: boolean }).log).toBe(true);
    expect((v["y-axis"] as { log: boolean }).log).toBe(false);
    const w: string[] = [];
    applyStyle("d3-lines", { log_scale: "x" }, series, w);
    expect(w.join()).toMatch(/only scatter plots have a logarithmic x axis/);
  });

  it("supports a plot height ratio and explains types that size themselves", () => {
    const v = applyStyle("d3-lines", { plot_height: { ratio: 0.5 } }, series, []).visualize;
    expect(v).toMatchObject({ plotHeightMode: "ratio", plotHeightRatio: 0.5 });
    const w: string[] = [];
    const bars = applyStyle("d3-bars", { plot_height: 300 }, single, w);
    expect(bars.publish["embed-height"]).toBeUndefined();
    expect(w.join()).toMatch(/height follows the number of rows/);
    expect(
      applyStyle("d3-maps-choropleth", { plot_height: 500 }, regions, []).visualize["max-map-height"],
    ).toBe(500);
  });
});

describe("data preparation (docs: data checklist, number and date formats)", () => {
  const canon = async (csv: string) => {
    const { canonicalizeNumbers } = await import("../../src/data/analyze.js");
    return canonicalizeNumbers(normalizeData({ csv }));
  };

  it("parses numbers in every style and moves units into the number format", async () => {
    const d = await canon(
      'Country,Pop,Price,Share,Weight\nA,38 394 105,"$1,200.50",12 %,5 kg\nB,1\'234,$80,7.5 %,12 kg\nC,2 000,$3,0.5 %,1 kg',
    );
    expect(d.columns.map((c) => c.type)).toEqual(["text", "number", "number", "number", "number"]);
    expect(d.rows.map((r) => r.slice(1))).toEqual([
      ["38394105", "1200.5", "12", "5"],
      ["1234", "80", "7.5", "12"],
      ["2000", "3", "0.5", "1"],
    ]);
    expect(d.units).toEqual({
      Price: { prepend: "$" },
      Share: { append: "%" },
      Weight: { append: " kg" },
    });
  });

  it("strips footnote markers and empties the ≤10% non-numeric cells (Datawrapper's 90% rule)", async () => {
    const rows = Array.from(
      { length: 10 },
      (_, i) => `R${i},${i === 3 ? '"1,303[1]"' : i === 7 ? "unknown" : `${i}.5†`}`,
    );
    const d = await canon(`Label,Value\n${rows.join("\n")}`);
    expect(d.columns[1]!.type).toBe("number");
    expect(d.rows[3]![1]).toBe("1303");
    expect(d.rows[7]![1]).toBe("");
    expect(d.warnings.join()).toMatch(
      /footnote marker\(s\) removed.*1 non-numeric cell\(s\) emptied: "unknown"/,
    );
  });

  it("treats n/a, k.A. and .. as empty", () => {
    const d = normalizeData({ csv: "Label,Value\nA,1\nB,n/a\nC,k.A.\nD,..\nE,5" });
    expect(d.columns[1]!.type).toBe("number");
  });

  it("keeps years in value columns as numbers unless the header names a date", () => {
    const d = normalizeData({ csv: "Model,Price,Year\nA,1999,2001\nB,2049,2003\nC,1850,2010" });
    expect(d.columns.map((c) => c.type)).toEqual(["text", "number", "date"]);
    expect(d.columns[1]!.yearLike).toBe(true);
    const first = normalizeData({ csv: "Jahr,Wert\n2001,5\n2002,6" });
    expect(first.columns[0]!.type).toBe("date");
  });

  it("converts unambiguous day dates to ISO and flags ambiguous ones", async () => {
    const eu = await canon("Date,V\n30/11/1999,1\n01/12/1999,2");
    expect(eu.rows.map((r) => r[0])).toEqual(["1999-11-30", "1999-12-01"]);
    const us = await canon("Date,V\n11-30-1999,1\n12-01-1999,2");
    expect(us.rows.map((r) => r[0])).toEqual(["1999-11-30", "1999-12-01"]);
    const de = await canon("Datum,V\n29.11.99,1\n30.11.99,2");
    expect(de.rows.map((r) => r[0])).toEqual(["1999-11-29", "1999-11-30"]);
    const amb = await canon("Date,V\n03/04/2012,1\n05/06/2012,2");
    expect(amb.rows[0]![0]).toBe("03/04/2012");
    expect(amb.warnings.join()).toMatch(/ambiguous/);
  });

  it("recognizes ISO weeks and 'year month' dates", () => {
    expect(normalizeData({ csv: "W,V\n2013-W37,1\n2013-W38,2" }).columns[0]!.datePrecision).toBe("week");
    expect(normalizeData({ csv: "M,V\n2013 3,1\n2013 4,2" }).columns[0]!.datePrecision).toBe("month");
  });

  it("warns about a title row above the header and a second header row", () => {
    const title = normalizeData({ csv: "Unemployment 2024,,\nState,Men,Women\nBerlin,5,6\nHamburg,4,5" });
    expect(title.warnings.join()).toMatch(/looks like a title above the header/);
    const dbl = normalizeData({ csv: "Country,2020,2021\n,in %,in %\nA,5,6\nB,4,5\nC,3,2" });
    expect(dbl.warnings.join()).toMatch(/second header row/);
  });

  it("allows more than 10,000 rows with a warning (Datawrapper has no hard limit)", () => {
    const rows = Array.from({ length: 10_001 }, (_, i) => `${i},${i}`).join("\n");
    const d = normalizeData({ csv: `x,y\n${rows}` });
    expect(d.rowCount).toBe(10_001);
    expect(d.warnings.join()).toMatch(/no hard limit/);
  });

  it("turns Google Sheet links into their CSV export for live data", () => {
    const d = normalizeData({
      external_url:
        "https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789/edit#gid=42",
    });
    expect(d.externalUrl).toBe(
      "https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789/export?format=csv&gid=42",
    );
  });
});

describe("buildChart: data handling and chart defaults", () => {
  const build = async (type: string, input: Record<string, unknown>, opts: Record<string, unknown> = {}) => {
    const { buildChart, resolveTypeOrThrow } = await import("../../src/charts/service.js");
    return buildChart({} as never, resolveTypeOrThrow(type), input as never, opts as never);
  };

  it("pivots long data and hints at the pivot when it is missing", async () => {
    const csv = "Year,Country,Value\n2020,DE,1\n2020,FR,2\n2021,DE,3\n2021,FR,4";
    const r = await build("d3-lines", {
      data: { csv, pivot: { index: "Year", columns: "Country", values: "Value" } },
    });
    expect(r.upload).toBe("Year,DE,FR\n2020,1,2\n2021,3,4");
    const hint = await build("d3-lines", { data: { csv } }).then(
      (x) => x.warnings.join(),
      (e: { details?: string[] }) => (e.details ?? []).join(),
    );
    expect(hint).toMatch(/pivot: \{index: "Year", columns: "Country", values: "Value"\}/);
  });

  it("transposes a table with years as headers for line charts", async () => {
    const r = await build("d3-lines", { data: { csv: "Country,2019,2020,2021\nDE,1,2,3\nFR,2,3,4" } });
    expect(r.upload).toBe("Year,DE,FR\n2019,1,2\n2020,2,3\n2021,3,4");
    const keep = await build("d3-lines", {
      data: { csv: "Country,2019,2020,2021\nDE,1,2,3" },
      transpose: false,
    });
    expect(keep.metadata.data).toMatchObject({ transpose: false });
  });

  it("sets column types, hidden and computed columns and custom fields", async () => {
    const r = await build("d3-bars", {
      data: { csv: "Country,Population,Area,Note\nA,10,2,x\nB,20,4,y" },
      column_types: { Note: "text" },
      hide_columns: ["Note"],
      computed_columns: [{ name: "Density", formula: "population / area" }],
      custom_fields: { slug: "pop-density" },
    });
    expect((r.metadata.data as Record<string, unknown>)["column-format"]).toMatchObject({
      Note: { type: "text", ignore: true },
    });
    expect((r.metadata.describe as Record<string, unknown>)["computed-columns"]).toEqual([
      { name: "Density", formula: "population / area" },
    ]);
    expect(r.metadata.custom).toEqual({ slug: "pop-density" });
    await expect(build("d3-bars", { data: { csv: "A,B\nx,1" }, hide_columns: ["C"] })).rejects.toThrow(
      /hide_columns: "C" is not a column/,
    );
    const w = await build("d3-bars", {
      data: { csv: "Country,Population\nA,10" },
      computed_columns: [{ name: "X", formula: "Population * 2 + populaton" }],
    });
    // Upper case clearly means one column and is rewritten; a typo gets a suggestion.
    expect((w.metadata.describe as Record<string, unknown>)["computed-columns"]).toEqual([
      { name: "X", formula: "population * 2 + populaton" },
    ]);
    expect(w.notes.join()).toMatch(/`Population` → `population`/);
    expect(w.warnings.join()).toMatch(/"populaton" is not a column variable\. Did you mean population/);
  });

  it("colors scatter plots by the color column with a category map (verified live)", async () => {
    const r = await build("d3-scatter-plot", {
      data: { csv: "Country,Region,GDP,Life,Pop\nA,Asia,1,60,10\nB,Europe,5,70,20\nC,Asia,9,80,30" },
    });
    const v = r.metadata.visualize as Record<string, unknown>;
    expect(v["color-by-column"]).toBe(true);
    expect((v["color-category"] as { map: object }).map).toEqual({ Asia: 0, Europe: 1 });
    expect(v.size).toBe("dynamic");
  });

  it("shows every party of an election donut in data order", async () => {
    const parties = Array.from({ length: 9 }, (_, i) => `P${i},${10 + i}`).join("\n");
    const r = await build("election-donut-chart", { data: { csv: `Party,Seats\n${parties}` } });
    expect(r.metadata.visualize).toMatchObject({ group: { num_slices: 9 }, "sort-values": false });
  });

  it("rejects symbol maps without coordinates instead of drawing an empty map (verified live)", async () => {
    await expect(
      build("d3-maps-symbols", { data: { csv: "Country,Value\nGermany,80\nFrance,67" } }),
    ).rejects.toThrow(/place symbols by latitude\/longitude/);
  });

  it("turns transpose off when a grouped column chart becomes a line chart", async () => {
    const r = await build(
      "d3-lines",
      { style: { line_width: "thick" } },
      {
        typeChanged: true,
        current: { data: { transpose: true } },
        existingData: normalizeData({ csv: "x,y\n1,2" }),
      },
    );
    expect(r.metadata.data).toMatchObject({ transpose: false });
  });

  it("keeps a table column's number format when only the data is replaced", async () => {
    const data = { csv: "Step,Tokens,Cost\nA,0.17,1.5\nB,6.24,61.8" };
    const columnsOf = (r: Awaited<ReturnType<typeof build>>) =>
      (r.metadata.visualize as { columns: Record<string, Record<string, unknown>> }).columns;
    const created = await build("tables", { data });
    expect(columnsOf(created)).toMatchObject({
      Tokens: { format: "0,0.00" },
      Cost: { format: "0,0.0" },
    });
    const updated = await build(
      "tables",
      { data },
      { current: { visualize: { columns: { Tokens: { format: "0,0.0", showAsBar: true } } } } },
    );
    const columns = columnsOf(updated);
    expect(columns.Tokens?.format).toBeUndefined();
    expect(columns.Cost).toMatchObject({ format: "0,0.0" });
  });

  it("drops editor cell edits and formats of removed columns when the data is replaced", async () => {
    const r = await build(
      "d3-bars",
      { data: { csv: "Country,Value\nA,1" } },
      {
        current: {
          data: { changes: [{ row: 0, column: 1, value: "9" }], "column-format": { Old: { type: "text" } } },
        },
      },
    );
    expect(r.metadata.data).toMatchObject({ changes: [], "column-format": { Old: null } });
    expect(r.notes.join()).toMatch(/Removed 1 manual cell edit/);
  });
});

describe("style extras (verified live with previews)", () => {
  it("builds overlays, totals, grouping and panels", () => {
    const d = normalizeData({ csv: "Year,Value,Target,Low,High\n2020,10,12,8,12\n2021,14,13,12,16" });
    const v = applyStyle(
      "column-chart",
      {
        overlays: [
          { type: "value", column: "Target" },
          { type: "range", from: "Low", to: "High", title: "95% CI" },
        ],
      },
      d,
      [],
    ).visualize;
    expect(v.overlays).toMatchObject([
      { type: "value", from: "--zero-baseline--", to: "Target", color: "#333333" },
      { type: "range", from: "Low", to: "High", title: "95% CI", opacity: 0.35 },
    ]);
    expect(applyStyle("d3-bars-stacked", { totals: "after" }, series, []).visualize).toMatchObject({
      "totals-labels": true,
      "totals-labels-position": "after",
    });
    expect(applyStyle("stacked-column-chart", { totals: true }, series, []).visualize.totalsLabels).toBe(
      true,
    );
    const g = applyStyle(
      "d3-bars",
      { group_by: "Continent" },
      normalizeData({ csv: "C,Continent,V\nA,EU,1" }),
      [],
    );
    expect(g.axes.groups).toBe("Continent");
    expect(g.visualize["group-by-column"]).toBe(true);
    const ml = applyStyle("multiple-lines", { panels: { per_row: 2 }, sort: "desc" }, series, []).visualize;
    expect(ml).toMatchObject({
      gridLayout: "fixedCount",
      gridColumnCount: 2,
      sort: { enabled: true, by: "end", reverse: false },
    });
  });

  it("builds bands, area fills and per-series line styles", () => {
    const d = normalizeData({ csv: "Year,Actual,Forecast,Low,High\n2020,1,1,1,1\n2021,,2,1,3" });
    const v = applyStyle(
      "d3-lines",
      {
        band: { lower: "Low", upper: "High" },
        series_styles: { Forecast: { dash: "dashed", label: "none" } },
      },
      d,
      [],
    ).visualize;
    expect(v["custom-area-fills"]).toMatchObject([{ from: "Low", to: "High", opacity: 0.2 }]);
    expect(v.lines).toMatchObject({
      Low: { width: "invisible", directLabel: false },
      High: { width: "invisible" },
      Forecast: { dash: "style2", directLabel: false, colorKey: false },
    });
  });

  it("builds scatter trend lines, custom lines and labels", () => {
    const v = applyStyle(
      "d3-scatter-plot",
      {
        trend_line: "quadratic",
        custom_lines: [
          { y: 70, color: "#c71e1d", style: "dashed" },
          {
            points: [
              [0, 0],
              [10, 10],
            ],
          },
        ],
        labels: { always: ["C"] },
      },
      series,
      [],
    ).visualize;
    expect(v).toMatchObject({ regression: true, "regression-method": "polynomial-2", "add-labels": ["C"] });
    expect(v["custom-lines"]).toBe("y=70 @color:#c71e1d @dashed\n0,0,10,10");
  });

  it("builds donut center labels, slice groups and table features", () => {
    const v = applyStyle(
      "d3-donuts",
      {
        center_label: { text: "100 seats" },
        group_slices: { max: 3, label: "Rest" },
        slice_labels: "outside",
      },
      single,
      [],
    ).visualize;
    expect(v.donut_center_label).toMatchObject({ enabled: true, type: "custom", custom_text: "100 seats" });
    expect(v.group).toMatchObject({ num_slices: 3, text: "Rest" });
    expect(v.outside_labels).toMatchObject({ enabled: true });
    const t = applyStyle(
      "tables",
      {
        table: {
          bars: ["Score"],
          sparklines: { columns: ["2019", "2020"] },
          flags: ["Country"],
          per_page: 10,
        },
      },
      normalizeData({ csv: "Country,Score,2019,2020\n:de: DE,1,2,3" }),
      [],
    ).visualize;
    expect(t.columns).toMatchObject({
      Score: { showAsBar: true },
      "2019": { sparkline: { enabled: true, type: "line" } },
      "2020": { sparkline: { enabled: true } },
      Country: { replaceFlags: true },
    });
    expect(t).toMatchObject({ perPage: 10, pagination: { enabled: true } });
  });

  it("uses custom color breaks with the data range (verified live)", () => {
    const v = applyStyle("d3-maps-choropleth", { color_scale: { breaks: [5, 8] } }, regions, []).visualize;
    expect(v.colorscale).toMatchObject({
      mode: "discrete",
      stops: "custom",
      customStops: [3.4, 5, 8, 9.1],
      stopCount: 3,
    });
  });

  it("explains that bar charts have no negative color", () => {
    const w: string[] = [];
    applyStyle("d3-bars", { negative_color: "#c71e1d" }, single, w);
    expect(w.join()).toMatch(/use style.color_by/);
  });
});

describe("maps, annotations and types", () => {
  it("fits a trans-Pacific route over the Pacific, not the whole world", async () => {
    const { fitView } = await import("../../src/maps/markers.js");
    const v = fitView([
      {
        type: "line",
        coordinates: [
          [139.69, 35.68],
          [-122.42, 37.77],
        ],
      } as never,
    ]);
    const lon = (v.center as number[])[0]!;
    expect(Math.abs(lon)).toBeGreaterThan(150);
    expect(v.zoom).toBeGreaterThanOrEqual(1);
  });

  it("anchors scatter range labels on the x/y axes, not the label column", async () => {
    const { buildAnnotations } = await import("../../src/catalog/annotations.js");
    const d = normalizeData({ csv: "Country,GDP,Life,Pop\nA,1000,60,900000\nB,5000,70,10" });
    const b = buildAnnotations([{ type: "line", axis: "y", at: 65, label: "Average" }], {
      family: "scatter",
      data: d,
      axes: { x: "GDP", y: "Life" },
    });
    expect((b.text[0]!.position as Record<string, unknown>).x).toBe("1000");
    expect(b.warnings).toEqual([]);
  });

  it("explains that dual-axis and waterfall charts need a Business plan", async () => {
    const { resolveTypeOrThrow } = await import("../../src/charts/service.js");
    expect(() => resolveTypeOrThrow("dual axis")).toThrow(
      /Business and Enterprise plans.*indexed line chart/,
    );
    expect(() => resolveTypeOrThrow("waterfall")).toThrow(/Business and Enterprise plans/);
  });
});

describe("map options and locator markers (verified live)", () => {
  const build = async (type: string, input: Record<string, unknown>) => {
    const { buildChart, resolveTypeOrThrow } = await import("../../src/charts/service.js");
    return buildChart({} as never, resolveTypeOrThrow(type), input as never, {});
  };

  it("expands circles and GeoJSON into area markers and builds label options", async () => {
    const { buildMarkers } = await import("../../src/maps/markers.js");
    const w: string[] = [];
    const m = buildMarkers(
      [
        { type: "circle", lat: 52.5, lon: 13.4, radius_km: 30 },
        {
          type: "geojson",
          geometry: {
            type: "MultiPolygon",
            coordinates: [
              [
                [
                  [12, 52],
                  [12.5, 52],
                  [12.5, 52.3],
                ],
              ],
            ],
          },
        },
        {
          type: "area",
          coordinates: [
            [
              [13, 53],
              [13.8, 53],
              [13.8, 53.3],
            ],
          ],
          outline_only: true,
          dashed: true,
        },
        {
          type: "point",
          lat: 52.5,
          lon: 13.4,
          title: "Berlin",
          icon_text: "1",
          label: "top-left",
          offset: [-30, -30],
        },
      ] as never,
      w,
    );
    expect(
      (m[0]!.feature as { geometry: { coordinates: unknown[][] } }).geometry.coordinates[0],
    ).toHaveLength(65);
    expect((m[1]!.feature as { geometry: { type: string } }).geometry.type).toBe("MultiPolygon");
    expect(m[2]).toMatchObject({ fill: false, properties: { "stroke-dasharray": "1,2", "stroke-width": 2 } });
    expect(m[3]).toMatchObject({
      iconText: { content: "1" },
      anchor: "top-left",
      offsetX: -30,
      connectorLine: { enabled: true },
    });
  });

  it("limits point markers to 500", async () => {
    const pts = Array.from({ length: 501 }, (_, i) => ({
      type: "point",
      lat: 50,
      lon: i / 100,
      title: `${i}`,
    }));
    await expect(build("locator-map", { markers: pts })).rejects.toThrow(/at most 500/);
  });

  it("crops, labels, insets and groups choropleth/symbol maps", async () => {
    const { buildChart, resolveTypeOrThrow } = await import("../../src/charts/service.js");
    const symbols = await buildChart(
      {} as never,
      resolveTypeOrThrow("d3-maps-symbols"),
      {
        data: { csv: "City,lat,lon,Change\nA,52,13,5\nB,48,11,-3" },
        map: {
          symbols: { shape: "square", outline: false },
          group_symbols: true,
          mini_map: { type: "region" },
        },
      } as never,
      {},
    );
    const v = symbols.metadata.visualize as Record<string, unknown>;
    expect(v).toMatchObject({
      "symbol-shape": "square",
      "symbol-stroke": { enabled: false },
      clustering: { enabled: true, type: "noverlap" },
      miniMap: { enabled: true, type: "region" },
    });
    expect(symbols.warnings.join()).toMatch(/negative; symbols cannot have negative sizes/);
    expect(symbols.warnings.join()).toMatch(/only appears once readers zoom in/);
  });
});

describe("pitfall checks from the docs", () => {
  const check = async (type: string, csv: string | undefined, input: Record<string, unknown>) => {
    const { runChecks } = await import("../../src/charts/checks.js");
    const { resolveTypeOrThrow } = await import("../../src/charts/service.js");
    return runChecks(resolveTypeOrThrow(type), csv ? normalizeData({ csv }) : undefined, input).join("\n");
  };

  it("warns about rows column charts do not draw and truncated bars", async () => {
    const rows = Array.from({ length: 120 }, (_, i) => `C${i},${i}`).join("\n");
    expect(await check("column-chart", `Cat,V\n${rows}`, {})).toMatch(/at most 100 categories; 20 row/);
    expect(await check("d3-bars", "A,B\nx,1", { style: { y_range: [50, null] } })).toMatch(
      /always start at zero/,
    );
  });

  it("checks tooltip templates (variables: test/unit/variables.test.ts)", async () => {
    const w = await check("d3-scatter-plot", "Country Name,GDP,Life\nA,1,2", {
      style: {
        tooltip: { title: "{{ country_name }}", body: "{{ gdp + ' $' }} <a href='x'>more</a>" },
      },
    });
    expect(w).toMatch(/CONCAT/);
    expect(w).toMatch(/sticky: true/);
  });

  it("flags colors that colorblind readers cannot tell apart and diverging data without a center", async () => {
    expect(
      await check("d3-lines", undefined, { style: { series_colors: { A: "#cc0000", B: "#008800" } } }),
    ).toMatch(/look alike for readers with deuteranopia/);
    expect(
      await check("d3-maps-choropleth", "R,V\nA,-2\nB,3", {
        style: { color_scale: { colors: ["#f00", "#00f"] } },
      }),
    ).toMatch(/center: 0/);
  });

  it("checks pies, HTML, locales and table cells", async () => {
    expect(await check("d3-pies", "A,V\nx,60\ny,50\nz,40", {})).toMatch(/add up to 150/);
    expect(await check("d3-bars", undefined, { notes: "CO<sub>2</sub>", language: "en-UK" })).toMatch(
      /Unicode superscripts[\s\S]*en-GB/,
    );
    expect(
      await check("d3-bars", undefined, { language: "de-DE", style: { number_format: "$0,0" } }),
    ).toMatch(/number_prepend/);
    const t = await check("tables", "Country,Note\n:de: Germany,**big**\n:fr: France,x", {});
    expect(t).toMatch(/markdown: true/);
    expect(t).toMatch(/table.flags: \["Country"\]/);
    // Codes count anywhere in a cell, not only at its start.
    expect(await check("tables", "Country,V\nGermany :de:,1", {})).toMatch(/table.flags: \["Country"\]/);
    // Bars and dot plots get the hint too, unless flags are already on.
    const bars = await check("d3-bars", "Land,V\n:jp: Japan,1\n:ch: Schweiz,2", {});
    expect(bars).toMatch(/Column "Land" has country codes[\s\S]*style.flags: true/);
    expect(
      await check("d3-dot-plot", "Land,A,B\n:jp: Japan,1,2", { style: { flags: "circle" } }),
    ).not.toMatch(/country codes/);
    // Times, ratios and URLs are no flag codes.
    expect(await check("d3-bars", "Label,V\n10:30:00,1\nhttp://a.de:80,2\n1:ab:2,3", {})).not.toMatch(
      /country codes/,
    );
  });
});
