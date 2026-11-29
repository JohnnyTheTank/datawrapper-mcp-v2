/**
 * Regressions found by building all 25 chart types against the live API (release 1.0.2).
 * Each test names the observed failure.
 */
import { describe, expect, it } from "vitest";
import { buildAnnotations } from "../../src/catalog/annotations.js";
import { optionsFor } from "../../src/catalog/options.js";
import { applyStyle } from "../../src/catalog/style.js";
import { chartUrls } from "../../src/charts/service.js";
import { isBareMonthOrWeekdayColumn, normalizeData } from "../../src/data/normalize.js";
import { DatawrapperClient } from "../../src/dw/client.js";
import { didYouMean } from "../../src/lib/text.js";
import { matchRegions } from "../../src/maps/basemaps.js";
import { buildMarkers } from "../../src/maps/markers.js";
import { json } from "../helpers.js";

const split = normalizeData({ csv: "Country,Men,Women\nItaly,76,56.5\nSweden,85.6,80.7\nEU,80.4,70.2" });

describe("style per chart type", () => {
  it("keeps series_colors when highlighting (split bars lost Men/Women colors)", () => {
    const w: string[] = [];
    const v = applyStyle(
      "d3-bars-split",
      { highlight: ["Women"], series_colors: { Men: "#111111" } },
      split,
      w,
    ).visualize;
    const map = (v["color-category"] as { map: Record<string, string> }).map;
    expect(map.Men).toBe("#111111");
    expect(map.Women).not.toBe("#c4c4c4");
    expect(v["color-by-column"]).toBe(true);
  });

  it("explains row highlights on multi-series bars and dot plots", () => {
    // Split/grouped bars bold the highlighted row label (grouped bars also fade the rest).
    for (const type of ["d3-bars-split", "d3-bars-grouped"]) {
      const w: string[] = [];
      const v = applyStyle(
        type,
        { highlight: ["EU"], series_colors: { Men: "#111111" } },
        split,
        w,
      ).visualize;
      expect(v["highlighted-values"], type).toEqual(["EU"]);
      expect(w.join(), type).toMatch(/"EU" get a bold label.*colors stay per series \(Men, Women\)/);
    }
    // Dot plots highlight columns only (verified live: highlighted-values does nothing).
    const w: string[] = [];
    const dot = applyStyle("d3-dot-plot", { highlight: ["EU", "Women"] }, split, w).visualize;
    expect(dot["highlighted-series"]).toEqual(["Women"]);
    expect(dot["highlighted-values"]).toBeUndefined();
    expect(w.join()).toMatch(/dot plots highlight columns \(Men, Women\), not rows/);
  });

  it("explains that range plots and bullet bars only bold highlighted rows", () => {
    const w: string[] = [];
    applyStyle("d3-range-plot", { highlight: ["EU"] }, split, w);
    applyStyle("d3-bars-bullet", { highlight: ["EU"] }, split, w);
    expect(w).toHaveLength(2);
    expect(w[0]).toMatch(/range plots show highlighted rows with a bold label; they have no per-row colors/);
  });

  it("maps x_range of bars and dot plots to their value axis", () => {
    const w: string[] = [];
    expect(applyStyle("d3-bars-grouped", { x_range: [70, 90] }, split, w).visualize["custom-range"]).toEqual([
      70, 90,
    ]);
    const dots = applyStyle("d3-range-plot", { x_range: [-10, null] }, split, w).visualize;
    expect(dots["custom-range"]).toEqual([-10, ""]);
    expect(dots["range-extent"]).toBe("custom");
    expect(w).toEqual([]);
  });

  it("colors bullet and range columns with base-color / base-color2", () => {
    const w: string[] = [];
    const v = applyStyle(
      "d3-bars-bullet",
      { series_colors: { Men: "#cccccc", Women: "#c71e1d", Other: "#000" } },
      split,
      w,
    ).visualize;
    expect(v["base-color"]).toBe("#cccccc");
    expect(v["base-color2"]).toBe("#c71e1d");
    expect(w.join()).toMatch(/"Other" is not one of the two value columns/);
  });

  it("sorts range plots by difference with Datawrapper's 'diff' key", () => {
    const w: string[] = [];
    const v = applyStyle("d3-range-plot", { sort: "desc", sort_by: "difference" }, split, w).visualize;
    expect((v["sort-range"] as { by: string }).by).toBe("diff");
    expect(v["reverse-order"]).toBe(true);
  });

  it("sorts dot plots (descending is reverse-order false)", () => {
    const w: string[] = [];
    const v = applyStyle("d3-dot-plot", { sort: "desc", sort_by: "end" }, split, w).visualize;
    expect(v["sort-range"]).toEqual({ enabled: true, by: "end" });
    expect(v["reverse-order"]).toBe(false);
    expect(w).toEqual([]);
  });

  it("warns that dot plots and multiple line charts draw no value labels", () => {
    const w: string[] = [];
    expect(applyStyle("d3-dot-plot", { value_labels: true }, split, w).visualize).toEqual({});
    applyStyle("multiple-lines", { value_labels: true }, split, w);
    expect(w).toHaveLength(2);
  });

  it("sets symbols globally for multiple line charts", () => {
    const w: string[] = [];
    const v = applyStyle("multiple-lines", { line_symbols: "last" }, split, w).visualize;
    expect(v.symbols).toMatchObject({ enabled: true, on: "last" });
    expect((v.lines as Record<string, { symbols?: unknown }>).Men?.symbols).toBeUndefined();
  });

  it("does not warn about value labels on election donuts (always labelled)", () => {
    const w: string[] = [];
    applyStyle("election-donut-chart", { value_labels: true }, split, w);
    expect(w).toEqual([]);
  });
});

describe("catalog", () => {
  it("drops leftover options from other chart families in well-sampled types", () => {
    expect(optionsFor("d3-bars-split").has("custom-area-fills")).toBe(false);
    expect(optionsFor("d3-donuts").has("lines")).toBe(false);
    expect(optionsFor("d3-donuts").has("interpolation")).toBe(false);
    expect(optionsFor("d3-lines").has("custom-area-fills")).toBe(true);
    expect(optionsFor("d3-donuts").has("inside_labels")).toBe(true);
  });
});

describe("data", () => {
  it("detects bare month and weekday names (Datawrapper would parse them as dates)", () => {
    expect(isBareMonthOrWeekdayColumn(["Jan", "Feb", "Mar", "Dec"])).toBe(true);
    expect(isBareMonthOrWeekdayColumn(["Januar", "März", "Okt", "Dez"])).toBe(true);
    expect(isBareMonthOrWeekdayColumn(["Mon", "Tue", "Sun"])).toBe(true);
    expect(isBareMonthOrWeekdayColumn(["Jan 2024", "Feb 2024"])).toBe(false);
    expect(isBareMonthOrWeekdayColumn(["Berlin", "Jan"])).toBe(false);
  });
});

describe("annotations", () => {
  const data = normalizeData({ csv: "Year,A,B\n2022,5,6\n2023,10,7.4" });
  it("warns when a text annotation sits above the plot", () => {
    const r = buildAnnotations([{ type: "text", text: "Total", x: "2023", y: 18 }], {
      family: "columns",
      data,
      stacked: true,
    });
    expect(r.warnings.join()).toMatch(/y=18 is above the plot \(top ≈ 17\.4\)/);
    const ok = buildAnnotations([{ type: "text", text: "Total", x: "2023", y: 18 }], {
      family: "columns",
      data,
      yRange: [null, 20],
    });
    expect(ok.warnings).toEqual([]);
  });

  it("warns when an arrow's offset is too small to be visible", () => {
    const r = buildAnnotations([{ type: "text", text: "Peak", x: "2023", y: 10, dy: -10, arrow: true }], {
      family: "lines",
      data,
    });
    expect(r.warnings.join()).toMatch(/arrow is hidden/);
  });
});

describe("maps", () => {
  it("draws dashed locator lines with Datawrapper's own dash patterns", () => {
    const [dashed, dotted, solid] = buildMarkers(
      [
        {
          type: "line",
          coordinates: [
            [13, 52],
            [13.5, 52.4],
          ],
          dashed: true,
        },
        {
          type: "line",
          coordinates: [
            [13, 52],
            [13.5, 52.4],
          ],
          dashed: "dotted",
        },
        {
          type: "line",
          coordinates: [
            [13, 52],
            [13.5, 52.4],
          ],
        },
      ],
      [],
    ) as { properties: Record<string, string> }[];
    // Any other value leaves maplibre's line-cap undefined and nothing after the line renders.
    const valid = ["none", "0.2,1", "1,1", "1,2", "1,2.2"];
    for (const m of [dashed, dotted, solid]) expect(valid).toContain(m!.properties["stroke-dasharray"]);
    expect(solid!.properties["stroke-dasharray"]).toBe("none");
  });

  it("does not suggest Ukraine for UK", () => {
    expect(didYouMean("UK", ["Ukraine", "United Kingdom"])).not.toContain("Ukraine");
  });

  it("matches country aliases, '&' and abbreviated basemap names", async () => {
    const values = ["United Kingdom", "Czech Rep.", "Bosnia and Herz.", "Turkey", "Ukraine", "Germany"];
    const client = new DatawrapperClient({
      token: "test-token-round2",
      baseUrl: "https://round2.test/v3",
      fetch: async (input) => {
        const url = String(input instanceof Request ? input.url : input);
        if (url.endsWith("/basemaps"))
          return json([{ id: "round2-europe", label: "Europe", keys: [{ value: "NAME", label: "Name" }] }]);
        return json({ values });
      },
    });
    const m = await matchRegions(client, "round2-europe", [
      "UK",
      "Czech Republic",
      "Bosnia & Herzegovina",
      "Türkiye",
      "Germany",
    ]);
    expect(m.matched).toBe(5);
    expect(m.corrections).toEqual({
      UK: "United Kingdom",
      "Czech Republic": "Czech Rep.",
      "Bosnia & Herzegovina": "Bosnia and Herz.",
      Türkiye: "Turkey",
    });
  });
});

describe("API errors and URLs", () => {
  it("explains SVG/PDF export refusals as a plan limit, not a bad token", async () => {
    const client = new DatawrapperClient({
      token: "test-token-round2",
      retries: 0,
      fetch: async () => json({ message: "Unauthorized" }, 401),
    });
    const err = await client.exportChart("abc12", "svg", {}).catch((e: Error) => e);
    expect(String(err)).toMatch(/paid Datawrapper plan/);
    expect(String(err)).not.toMatch(/revoked/);
  });

  it("hides the public URL of unpublished charts", () => {
    const chart = { id: "abc12", type: "d3-bars", publicUrl: "https://datawrapper.dwcdn.net/abc12/2/" };
    expect(chartUrls({ ...chart, publicVersion: 0 }).public_url).toBeNull();
    expect(chartUrls({ ...chart, publicVersion: 2 }).public_url).toBe(chart.publicUrl);
  });
});
