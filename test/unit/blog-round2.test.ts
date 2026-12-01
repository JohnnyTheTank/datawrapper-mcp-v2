/** Second batch of findings from the Datawrapper blog (research/blog/findings.md). */
import { describe, expect, it } from "vitest";
import { applyStyle } from "../../src/catalog/style.js";
import { contrast, fullHex, isNeon, runChecks } from "../../src/charts/checks.js";
import { buildChart, resolveTypeOrThrow } from "../../src/charts/service.js";
import { placeholders, resolveTemplate, tooltipVariables } from "../../src/charts/variables.js";
import { githubRawUrl, normalizeData } from "../../src/data/normalize.js";

const series = normalizeData({ csv: "Year,A,B\n2020,5,4\n2021,6,5\n2022,7,6" });
const points = normalizeData({ csv: "Name,x,y,pop\na,1,2,10\nb,2,3,500" });

describe("F-002 line value labels and symbols", () => {
  it("maps value_labels, symbol_style and symbol_size per series", () => {
    const v = applyStyle(
      "d3-lines",
      {
        series_styles: {
          A: { value_labels: { max: 2, last_outside: true }, symbol_style: "hollow" },
          B: { value_labels: false, symbols: "last", symbol_size: 5 },
        },
      },
      series,
      [],
    ).visualize;
    expect(v.lines).toEqual({
      A: {
        valueLabels: { enabled: true, maxInnerLabels: 2, lastValueOutside: true },
        symbols: { enabled: true, on: "every", style: "hollow", size: 6 },
      },
      B: { valueLabels: { enabled: false }, symbols: { enabled: true, on: "last", size: 5 } },
    });
  });
});

describe("F-005 / F-006 scatter", () => {
  it("sets size legend layout, values, format and label position", () => {
    const v = applyStyle(
      "d3-scatter-plot",
      {
        size_legend: {
          title: "People",
          layout: "nested",
          values: [100, 500],
          format: "0a",
          label_position: "below",
        },
      },
      points,
      [],
    ).visualize;
    expect(v).toMatchObject({
      "show-size-legend": true,
      "size-legend-type": "nested",
      "size-legend-values-setting": "custom",
      "size-legend-values": [100, 500],
      "size-legend-label-format": "0a",
      "size-legend-label-position": "below",
    });
  });

  it("writes the outline color of custom areas", () => {
    const v = applyStyle(
      "d3-scatter-plot",
      {
        custom_lines: [
          {
            points: [
              [1, 1],
              [2, 3],
              [3, 1],
            ],
            color: "#ffcc00",
            stroke: "#c71e1d",
          },
        ],
      },
      points,
      [],
    ).visualize;
    expect(v["custom-lines"]).toBe("1,1,2,3,3,1 @color:#ffcc00 @stroke:#c71e1d");
  });
});

describe("F-008 / F-009 / F-010 maps", () => {
  const build = (type: string, input: Record<string, unknown>) =>
    buildChart({} as never, resolveTypeOrThrow(type), input as never, {});

  it("sets arrow angles and colors by sign", async () => {
    const r = await build("d3-maps-symbols", {
      data: { csv: "City,lat,lon,Change\nA,52,13,5\nB,48,11,-3" },
      map: {
        symbols: {
          shape: "arrow",
          arrows: { angles: "opposite", angle: 35, color: "#15607a", negative_color: "#c71e1d" },
        },
      },
    });
    const v = r.metadata.visualize as Record<string, unknown>;
    expect(v).toMatchObject({
      "symbol-shape": "arrow",
      "arrow-angle-type": "opposite",
      "arrow-opposed-angle": 35,
      "symbol-color": "#15607a",
      "symbol-color-negative": "#c71e1d",
    });
    expect(v["arrow-symmetric-angle"]).toBeUndefined();
  });

  it("passes place label type, alignment and inverted color", async () => {
    const r = await build("d3-maps-symbols", {
      data: { csv: "City,lat,lon,Change\nA,52,13,5" },
      map: {
        labels: {
          places: [
            { text: "Berlin", lat: 52.5, lon: 13.4, type: "capital", align: "bl", inverted: true },
            { text: "Bavaria", lat: 48.8, lon: 11.5 },
          ],
        },
      },
    });
    const places = (r.metadata.visualize as { labels: { places: Record<string, unknown>[] } }).labels.places;
    expect(places[0]).toMatchObject({ type: "capital", align: "bl", inverted: true });
    expect(places[1]).toMatchObject({ type: "point", align: "tr", inverted: false });
  });

  it("uses the requested number of quantile classes", () => {
    const scale = (cs: Record<string, unknown>) =>
      (
        applyStyle("d3-maps-choropleth", { color_scale: cs }, undefined, []).visualize.colorscale as {
          interpolation: string;
        }
      ).interpolation;
    expect(scale({ interpolation: "quantiles", quantile_classes: 4 })).toBe("quantiles-4");
    expect(scale({ interpolation: "quantiles" })).toBe("quantiles-5");
  });
});

describe("F-015 GitHub links as live data", () => {
  it("rewrites file pages to raw URLs and leaves other URLs alone", () => {
    expect(githubRawUrl("https://github.com/o/r/blob/main/data/x.csv?plain=1")).toBe(
      "https://raw.githubusercontent.com/o/r/main/data/x.csv",
    );
    expect(githubRawUrl("https://raw.githubusercontent.com/o/r/main/x.csv")).toBeUndefined();
    expect(githubRawUrl("https://github.com/o/r")).toBeUndefined();
    const d = normalizeData({ external_url: "https://github.com/o/r/blob/main/x.csv" });
    expect(d.kind === "external" && d.externalUrl).toBe("https://raw.githubusercontent.com/o/r/main/x.csv");
    expect(d.warnings.join()).toMatch(/raw GitHub file/);
  });
});

describe("checks", () => {
  const check = (type: string, csv: string, input: Record<string, unknown> = {}) =>
    runChecks(resolveTypeOrThrow(type), normalizeData({ csv }), input).join("\n");

  it("F-011: accepts lambdas and array functions in tooltips", () => {
    const body =
      "{{ JOIN(MAP(f(d) = CONCAT(d[1], ': ', d[0]), SORT([[value, 'a'], [other, 'b']], false, f(d) = d[0])), '<br>') }}";
    const vars = tooltipVariables(["Region", "Value", "Other"]);
    const ok = resolveTemplate(body, vars);
    expect(ok.unknown).toEqual([]);
    expect(ok.text).toBe(body);
    expect(resolveTemplate("{{ nope }}", vars).unknown.join()).toMatch(/"nope" is not a column variable/);
  });

  it("finds tooltip placeholders in one pass", () => {
    const csv = "x,y\n1,2\n3,4";
    const flood = check("d3-scatter-plot", csv, { style: { tooltip: { body: "{".repeat(200_000) } } });
    expect(flood).not.toMatch(/Tooltip:/);
    expect(placeholders("{{ a {{ b }} {{ c } {{ d }} {{{ e }}}")).toEqual([
      "{{ a {{ b }}",
      "{{ d }}",
      "{{{ e }}",
    ]);
    const vars = tooltipVariables(["x", "y"]);
    expect(resolveTemplate("{".repeat(200_000), vars).unknown).toEqual([]);
    const out = resolveTemplate("{{ a {{ b }} {{ c } {{ d }} {{{ e }}}", vars).unknown.join("\n");
    for (const id of ["a", "b", "d", "e"]) expect(out).toMatch(`"${id}" is not a column variable`);
    expect(out).not.toMatch(/"c" is not a column variable/);
  });

  it("C-03: a Total column inside a stacked chart", () => {
    expect(check("stacked-column-chart", "Year,A,B,Total\n2020,1,2,3\n2021,2,2,4")).toMatch(
      /"Total" is stacked/,
    );
    expect(check("column-chart", "Year,A,B,Total\n2020,1,2,3")).not.toMatch(/is stacked/);
    expect(check("d3-bars-stacked", "Cat,A,B\nx,1,2")).not.toMatch(/is stacked/);
  });

  it("C-04: very long titles", () => {
    expect(check("d3-bars", "A,B\nx,1", { title: "x".repeat(101) })).toMatch(/title has 101 characters/);
    expect(check("d3-bars", "A,B\nx,1", { title: "x".repeat(100) })).not.toMatch(/title has/);
  });

  it("C-06: skewed values on an evenly spaced map scale", () => {
    const csv = `Region,Value\n${[1, 2, 2, 3, 3, 4, 4, 5, 900].map((v, i) => `R${i},${v}`).join("\n")}`;
    expect(check("d3-maps-choropleth", csv)).toMatch(/is skewed \(median 3, maximum 900\)/);
    expect(check("d3-maps-choropleth", csv, { style: { color_scale: { breaks: "quantiles" } } })).not.toMatch(
      /skewed/,
    );
    expect(check("d3-maps-choropleth", csv, { style: { color_scale: { max: 10 } } })).not.toMatch(/skewed/);
    const even = `Region,Value\n${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((v, i) => `R${i},${v}`).join("\n")}`;
    expect(check("d3-maps-choropleth", even)).not.toMatch(/skewed/);
  });

  it("C-07: many panels, area charts with few dates", () => {
    const cols = Array.from({ length: 13 }, (_, i) => `S${i}`);
    expect(check("multiple-lines", `Year,${cols.join(",")}\n2020,${cols.map(() => 1).join(",")}`)).toMatch(
      /13 panels/,
    );
    expect(check("d3-area", "Year,A,B\n2020,1,2\n2021,2,3\n2022,3,4")).toMatch(/Only 3 dates/);
    expect(
      check("d3-area", `Year,A\n${Array.from({ length: 6 }, (_, i) => `${2015 + i},${i}`).join("\n")}`),
    ).not.toMatch(/Only/);
  });

  it("C-05: color helpers", () => {
    expect(fullHex("#F00")).toBe("#ff0000");
    expect(fullHex(" #AaBbCc ")).toBe("#aabbcc");
    expect(fullHex("red")).toBeUndefined();
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrast("#777777", "#ffffff")).toBeCloseTo(4.48, 1);
    expect(["#ff0000", "#00ff00", "#ffff00", "#ff00ff"].every(isNeon)).toBe(true);
    expect(["#c71e1d", "#e3000f", "#1d81a2", "#000000", "#ffffff", "#cccccc"].some(isNeon)).toBe(false);
  });

  it("C-05: faint and glaring mark colors", () => {
    const faint = check("d3-lines", "Year,A,B\n2020,1,2", {
      style: { series_colors: { A: "#fffbe0", B: "#15607a" } },
    });
    expect(faint).toMatch(/#fffbe0 \(A\) is almost invisible/);
    expect(faint).not.toMatch(/#15607a \(B\)/);
    expect(check("d3-lines", "Year,A\n2020,1", { style: { series_colors: { A: "#cccccc" } } })).not.toMatch(
      /invisible/,
    );
    expect(check("d3-bars", "Cat,V\nx,1", { style: { base_color: "#f00" } })).toMatch(
      /#ff0000 \(base_color\): fully saturated/,
    );
    expect(
      check("d3-bars", "Cat,V\nx,1", { style: { base_color: "#e3000f", negative_color: 2 } }),
    ).not.toMatch(/saturated|invisible/);
  });

  it("C-05: unreadable table text", () => {
    const table = "Country,Trend,Change\nA,up,3\nB,down,-2";
    const bad = check("tables", table, {
      style: {
        table: {
          cell_colors: {
            Change: { by: "Trend", text: { up: "#ffe680" }, background: { up: "#fff7cc", down: "#1a1a1a" } },
          },
          rows: [{ row: "A", color: "#ffffff", background: "#eeeeee" }],
        },
      },
    });
    expect(bad).toMatch(/Change \/ up \(#ffe680 on #fff7cc, 1\.\d:1\)/);
    expect(bad).toMatch(/Change \/ down \(#333333 on #1a1a1a/);
    expect(bad).toMatch(/row A \(#ffffff on #eeeeee/);
    const good = check("tables", table, {
      style: {
        table: {
          cell_colors: {
            Change: { by: "Trend", text: { down: "#c71e1d" }, background: { down: "#f9d6d5" } },
          },
        },
      },
    });
    expect(good).not.toMatch(/hard to read/);
  });

  it("hints at a colored rest category", () => {
    const csv = "Source,Share\nWind,28\nOther,13";
    expect(
      check("d3-bars", csv, { style: { series_colors: { Wind: "#1d81a2", Other: "#a6761d" } } }),
    ).toMatch(/"Other" has a color of its own \(#a6761d\)/);
    expect(
      check("d3-bars", csv, { style: { series_colors: { Wind: "#1d81a2", Other: "#a0a0a0" } } }),
    ).not.toMatch(/color of its own/);
    expect(
      check("d3-bars", csv, { style: { series_colors: { Wind: "#1d81a2", Sonstige: "#2a9d8f" } } }),
    ).toMatch(/"Sonstige" has a color of its own/);
  });
});

describe("chart forms without a type of their own", () => {
  it("point to the recipe instead of 'unknown chart type'", () => {
    expect(() => resolveTypeOrThrow("lollipop")).toThrow(
      /not a chart type of its own: it is a scatter plot.*recipes\.md/,
    );
    expect(() => resolveTypeOrThrow("beeswarm")).toThrow(/closest form is a strip plot/);
    expect(() => resolveTypeOrThrow("population pyramid")).toThrow(/d3-bars-split/);
    expect(() => resolveTypeOrThrow("slope chart")).toThrow(/get_guide\('choosing-a-chart'\)/);
    expect(() => resolveTypeOrThrow("foo")).toThrow(/Unknown chart type "foo"/);
    expect(resolveTypeOrThrow("pie").id).toBe("d3-pies");
    expect(resolveTypeOrThrow("line").id).toBe("d3-lines");
  });
});
