/** Options and checks taken from the Datawrapper blog (research/blog/findings.md, round 1). */
import { describe, expect, it } from "vitest";
import { applyStyle } from "../../src/catalog/style.js";
import { runChecks } from "../../src/charts/checks.js";
import { resolveTypeOrThrow } from "../../src/charts/service.js";
import { normalizeData } from "../../src/data/normalize.js";
import { buildMarkers } from "../../src/maps/markers.js";

const series = normalizeData({ csv: "Year,Total,North,South\n2020,5,4,6\n2021,,5,7\n2022,7,6,8" });

describe("F-001 line charts: connect gaps", () => {
  it("sets connectMissingPoints per series", () => {
    const v = applyStyle(
      "d3-lines",
      { series_styles: { Total: { connect_gaps: true } } },
      series,
      [],
    ).visualize;
    expect(v.lines).toEqual({ Total: { connectMissingPoints: true } });
  });

  it("applies the chart-wide setting to every value column, per-series settings win", () => {
    const w: string[] = [];
    const v = applyStyle(
      "d3-lines",
      { connect_gaps: true, series_styles: { South: { connect_gaps: false } } },
      series,
      w,
    ).visualize as {
      connectMissingPoints: boolean;
      lines: Record<string, { connectMissingPoints: boolean }>;
    };
    expect(v.connectMissingPoints).toBe(true);
    expect(Object.entries(v.lines).map(([k, l]) => [k, l.connectMissingPoints])).toEqual([
      ["South", false],
      ["Total", true],
      ["North", true],
    ]);
    expect(w).toEqual([]);
  });

  it("is refused for other chart types", () => {
    const w: string[] = [];
    applyStyle("d3-bars", { connect_gaps: true }, series, w);
    expect(w.join()).toMatch(/connect_gaps is not supported by d3-bars/);
  });
});

describe("F-003 small multiples: repeated lines, hidden panels, titles", () => {
  it("repeats a column in every panel and drops its own panel", () => {
    const v = applyStyle(
      "multiple-lines",
      { panels: { repeat: [{ column: "Total", dash: "dotted" }], titles: { North: "<b>North</b>" } } },
      series,
      [],
    ).visualize;
    expect(v.lines).toEqual({
      Total: {
        repeat: { enabled: true, color: "#999999", dash: "style1", width: "style1", showInLegend: true },
      },
    });
    expect(v.panels).toEqual({
      Total: { showOnDesktop: false, showOnMobile: false },
      North: { title: "<b>North</b>" },
    });
  });

  it("keeps the own panel on request and hides listed panels", () => {
    const v = applyStyle(
      "multiple-lines",
      { panels: { repeat: [{ column: "Total", own_panel: true }], hide: ["South"] } },
      series,
      [],
    ).visualize;
    expect(v.panels).toEqual({ South: { showOnDesktop: false, showOnMobile: false } });
  });

  it("warns about unknown columns and about repeat on multiple-columns", () => {
    const w: string[] = [];
    const v = applyStyle(
      "multiple-columns",
      { panels: { repeat: [{ column: "Total" }], hide: ["West"] } },
      series,
      w,
    ).visualize;
    expect(w.join("\n")).toMatch(/panels\.repeat needs multiple-lines/);
    expect(w.join("\n")).toMatch(/panels\.hide: "West" not found/);
    expect(v.lines).toBeUndefined();
  });
});

describe("F-004 tables: cell colors by category", () => {
  const table = normalizeData({ csv: "Country,Trend,Change\nA,up,3\nB,down,-2" });

  it("maps cell_colors to customColor* keys", () => {
    const v = applyStyle(
      "tables",
      {
        table: {
          cell_colors: {
            Change: { by: "Trend", text: { down: "#c71e1d" }, background: { down: "#f9d6d5" } },
          },
        },
      },
      table,
      [],
    ).visualize as { columns: Record<string, unknown> };
    expect(v.columns.Change).toEqual({
      customColor: true,
      customColorBy: "Trend",
      customColorText: { down: "#c71e1d" },
      customColorBackground: { down: "#f9d6d5" },
    });
  });

  it("hides the category column on request without removing it from the data", () => {
    const v = applyStyle(
      "tables",
      { table: { cell_colors: { Change: { by: "Trend", hide_by: true, text: { up: "#15607a" } } } } },
      table,
      [],
    ).visualize as { columns: Record<string, unknown> };
    expect(v.columns.Trend).toEqual({ showOnDesktop: false, showOnMobile: false });
  });

  it("warns without colors or with an unknown category column", () => {
    const w: string[] = [];
    const v = applyStyle(
      "tables",
      {
        table: { cell_colors: { Change: { by: "Trend" }, Country: { by: "Party", text: { x: "#000000" } } } },
      },
      table,
      w,
    ).visualize;
    expect(w.join("\n")).toMatch(/set text and\/or background colors/);
    expect(w.join("\n")).toMatch(/cell_colors\.by: "Party" not found/);
    expect(v.columns).toBeUndefined();
  });
});

describe("F-007 locator maps: label rotation and icon background", () => {
  it("passes rotate and icon_background, defaults stay off", () => {
    const [a, b] = buildMarkers(
      [
        { type: "point", title: "Rhine", lat: 50.9, lon: 6.9, rotate: -30, icon_background: true },
        { type: "point", title: "Plain", lat: 50.9, lon: 7 },
      ],
      [],
    ) as unknown as { rotate: number; iconBackground: { enabled: boolean; style: string } }[];
    expect([a!.rotate, a!.iconBackground]).toEqual([-30, { enabled: true, style: "circle" }]);
    expect([b!.rotate, b!.iconBackground]).toEqual([0, { enabled: false, style: "circle" }]);
  });

  it("takes a color for the icon background (BUG-001 fixed upstream)", () => {
    const [m] = buildMarkers(
      [{ type: "point", title: "Red", lat: 50.9, lon: 6.9, icon_background: "#c71e1d" }],
      [],
    ) as unknown as {
      iconBackground: unknown;
    }[];
    expect(m!.iconBackground).toEqual({ enabled: true, style: "circle", color: "#c71e1d" });
  });
});

describe("C-01 / C-02 checks", () => {
  const check = (type: string, csv: string, style: Record<string, unknown>) =>
    runChecks(resolveTypeOrThrow(type), normalizeData({ csv }), { style }).join("\n");
  const rows = (n: number) => `Cat,V\n${Array.from({ length: n }, (_, i) => `C${i},${i + 1}`).join("\n")}`;

  it("warns for pies with more than five slices unless they are grouped", () => {
    expect(check("d3-pies", rows(7), {})).toMatch(/7 slices: pies and donuts read well with up to 5/);
    expect(check("d3-donuts", rows(5), {})).not.toMatch(/slices:/);
    expect(check("d3-pies", rows(7), { group_slices: { max: 5 } })).not.toMatch(/slices:/);
    expect(check("d3-bars", rows(7), {})).not.toMatch(/slices:/);
  });

  it("warns for more than seven distinct series colors", () => {
    const colors = (n: number) =>
      Object.fromEntries(Array.from({ length: n }, (_, i) => [`C${i}`, `#${String(i).repeat(6)}`]));
    expect(check("d3-bars", rows(8), { series_colors: colors(8) })).toMatch(/8 different colors/);
    expect(check("d3-bars", rows(8), { series_colors: colors(7) })).not.toMatch(/different colors/);
    const twoHues = Object.fromEntries(
      Array.from({ length: 9 }, (_, i) => [`C${i}`, i % 2 ? "#AA0000" : "#aa0000"]),
    );
    expect(check("d3-bars", rows(9), { series_colors: twoHues })).not.toMatch(/different colors/);
  });
});
