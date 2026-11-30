import { describe, expect, it } from "vitest";
import { CHART_TYPES } from "../../src/catalog/registry.js";
import {
  styleFieldDocs,
  styleFieldNames,
  styleFieldsFor,
  styleSupportMatrix,
} from "../../src/catalog/style-support.js";

describe("style fields per chart type", () => {
  const matrix = styleSupportMatrix();

  it("finds at least one chart type for every style field", () => {
    const orphans = Object.entries(matrix)
      .filter(([, types]) => types.length === 0)
      .map(([field]) => field);
    // A field no type supports is either dead or needs a sample in style-support.ts.
    expect(orphans).toEqual([]);
    expect(Object.keys(matrix)).toEqual(styleFieldNames());
  });

  it("lists fields for every chart type", () => {
    for (const t of CHART_TYPES) expect(styleFieldsFor(t.id).length, t.id).toBeGreaterThanOrEqual(4);
  });

  it("matches what the chart types are known to support", () => {
    const only = (field: string) => matrix[field];
    expect(only("trend_line")).toEqual(["d3-scatter-plot"]);
    expect(only("mirror")).toEqual(["d3-bars-split"]);
    expect(only("table")).toEqual(["tables"]);
    expect(only("ridgeline")).toEqual(["d3-lines"]);
    expect(only("center_label")).toEqual(["d3-donuts", "d3-multiple-donuts"]);
    expect(only("negative_color")).toEqual(["column-chart", "multiple-columns"]);
    expect(only("panels")).toEqual(["multiple-columns", "multiple-lines"]);
    expect(only("color_scale")).toEqual(["d3-maps-choropleth", "d3-maps-symbols", "tables"]);
    expect(only("line_width")).toEqual(["d3-lines", "multiple-lines", "d3-area"]);
  });

  it("keeps fields of other families out of a type", () => {
    const bars = styleFieldsFor("d3-bars");
    expect(bars).toEqual(
      expect.arrayContaining(["sort", "highlight", "color_by", "label_position", "flags"]),
    );
    for (const f of ["line_width", "trend_line", "table", "group_slices", "panels"])
      expect(bars).not.toContain(f);

    const lines = styleFieldsFor("d3-lines");
    expect(lines).toEqual(expect.arrayContaining(["y_range", "line_symbols", "series_styles", "band"]));
    for (const f of ["sort", "bar_gap", "table", "mirror"]) expect(lines).not.toContain(f);

    // Locator maps are styled through markers and map options.
    expect(styleFieldsFor("locator-map")).toEqual([
      "dark_mode",
      "footer_buttons",
      "hide_title",
      "share_buttons",
    ]);
  });

  it("supports a sub-field warning without dropping the whole field", () => {
    // legend.position does not exist for every color key, the legend itself does.
    expect(styleFieldsFor("d3-bars")).toContain("legend");
    expect(styleFieldsFor("d3-lines")).toContain("legend");
  });

  it("documents each supported field with a short type and its description", () => {
    const docs = styleFieldDocs("d3-bars");
    const sort = docs.find((d) => d.name === "sort");
    expect(sort?.type).toBe('"desc" | "asc" | "none"');
    expect(sort?.description).toContain("Sort");
    expect(docs.find((d) => d.name === "legend")?.type).toMatch(/^boolean \| \{/);
    for (const d of docs) expect(d.description.length, d.name).toBeGreaterThan(0);
  });
});
