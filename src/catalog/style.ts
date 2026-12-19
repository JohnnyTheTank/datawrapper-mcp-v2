/**
 * Semantic, chart-type-independent style options → the concrete Datawrapper metadata keys each
 * chart type actually reads.
 *
 * Datawrapper's option names differ wildly between visualizations (bars: `custom-range`,
 * lines: `custom-range-y`, scatter: `y-axis.range`, columns: `valueLabels.show`, pies:
 * `slice_order`…). Instead of hard-coding families, every semantic field lists candidate keys and
 * the first one that exists in the type's harvested `defaultMetadata` wins.
 */
import * as z from "zod/v4";
import type { NormalizedData } from "../data/normalize.js";
import { type PanelGroups, panelGroups } from "../data/panels.js";
import { keyed } from "../metadata/merge.js";
import { defaultVisualize, optionsFor } from "./options.js";
import { getChartType } from "./registry.js";
import { applyExtraStyle, extraStyleFields, sortSeries } from "./style-extras.js";

const color = z
  .union([z.string(), z.number().int().min(0)])
  .describe("Hex color like '#c71e1d' or theme palette index (0, 1, …).");
const rangeEnd = z.union([z.number(), z.string(), z.null()]);

export const styleSchema = z
  .object({
    base_color: color.optional().describe("Main color for all marks."),
    series_colors: z
      .record(z.string(), z.string())
      .optional()
      .describe(
        "Colors per series/category: {'Germany': '#c71e1d'}. Keys are column names (lines, columns) or category values (bars, pies, scatter color column, categorical maps). Readers tell about 7 colors apart; grey reads as context or as a rest category ('Other', 'No data').",
      ),
    highlight: z
      .array(z.string())
      .optional()
      .describe(
        "Series (column names) or categories (row labels) to highlight; everything else turns grey. One to three highlighted items keep a chart with many series readable.",
      ),
    negative_color: z
      .string()
      .optional()
      .describe("Hex color for negative values (column charts; for bars use color_by)."),
    sort: z
      .enum(["desc", "asc", "none"])
      .optional()
      .describe("Sort bars/columns/ranges/slices/table rows by value."),
    sort_by: z
      .string()
      .optional()
      .describe(
        "Tables and grouped/stacked/split bars: column to sort by. Arrow/range/dot plots: 'start'|'end'|'difference'|'change'. Small multiples: also 'range'|'title'.",
      ),
    value_labels: z
      .union([z.boolean(), z.enum(["always", "hover", "off"])])
      .optional()
      .describe("Show value labels on bars/columns/lines/pies (true = always, 'hover', false = off)."),
    number_format: z
      .string()
      .optional()
      .describe(
        "numeral.js format for values, e.g. '0,0', '0.0', '0.[00]', '0%' (adds a % sign; values are not multiplied — 0–1 shares also need number_divisor: -2), '0.0a' (1.2k).",
      ),
    number_prepend: z.string().optional().describe("Text before numbers, e.g. '$' or '€ '."),
    number_append: z.string().optional().describe("Text after numbers, e.g. ' %' or ' Mio.'."),
    number_divisor: z
      .union([z.literal(0), z.literal(3), z.literal(6), z.literal(9), z.literal(-2), z.literal(2)])
      .optional()
      .describe(
        "Divide values by 10^n before display: 3 = thousands, 6 = millions, 9 = billions, -2 = multiply by 100.",
      ),
    number_columns: z
      .array(z.string())
      .optional()
      .describe("Columns the number format applies to (default: all numeric columns)."),
    y_range: z
      .tuple([rangeEnd, rangeEnd])
      .optional()
      .describe("Value axis range [min, max]; null = automatic, e.g. [0, null] to start at zero."),
    x_range: z
      .tuple([rangeEnd, rangeEnd])
      .optional()
      .describe("X axis range [min, max] (lines, area, scatter, columns)."),
    y_ticks: z
      .array(z.union([z.number(), z.string()]))
      .optional()
      .describe("Explicit value axis ticks / grid lines."),
    y_format: z.string().optional().describe("Value axis label format ('0%', '0,0', '$0a', …)."),
    x_format: z
      .string()
      .optional()
      .describe("X axis label format, e.g. 'YYYY', \"MMM 'YY\" for dates, '0,0' for numbers."),
    log_scale: z
      .union([z.boolean(), z.enum(["x", "y", "both"])])
      .optional()
      .describe("Logarithmic value axis (true = y). Scatter plots: 'x', 'y' or 'both'."),
    grid: z
      .enum(["on", "off", "lines", "labels"])
      .optional()
      .describe(
        "Value-axis grid. Scatter plots (both axes): 'lines' = lines without labels, 'labels' = labels only.",
      ),
    legend: z
      .union([
        z.boolean(),
        z.object({
          enabled: z.boolean().optional().describe("Default true."),
          title: z
            .string()
            .optional()
            .describe("Legend title (maps, tables), e.g. 'Unemployment rate in %'."),
          position: z
            .string()
            .optional()
            .describe(
              "Maps: above | below | inside-left-top | inside-right-top | inside-left-bottom | inside-right-bottom. Tables: above | below. Pies: top | bottom | left | right.",
            ),
          labels: z.enum(["ranges", "ruler", "custom"]).optional().describe("Maps/tables: label style."),
          custom_labels: z.array(z.string()).optional().describe("Maps/tables: one label per step."),
          orientation: z.enum(["horizontal", "vertical"]).optional().describe("Maps: legend direction."),
          reverse: z.boolean().optional(),
          interactive: z
            .boolean()
            .optional()
            .describe("Maps/tables: highlight regions on hover over the legend."),
        }),
      ])
      .optional()
      .describe(
        "Show the color key / legend (true/false), or an object with title, position and labels. Column and line charts: false labels series directly.",
      ),
    line_width: z
      .enum(["thinnest", "thin", "medium", "thick"])
      .optional()
      .describe("Width of all lines (line charts)."),
    line_symbols: z
      .enum(["none", "last", "every", "first", "both"])
      .optional()
      .describe("Dots on line data points ('both' = first and last)."),
    interpolation: z
      .enum(["linear", "curved", "step", "step-after", "step-before"])
      .optional()
      .describe(
        "Line interpolation. With gaps or to show where data points are, prefer 'step-after'/'step-before'.",
      ),
    stacked: z.boolean().optional().describe("Area charts: stack the areas."),
    stack_to_100: z
      .boolean()
      .optional()
      .describe("Area charts: stack to 100%. Stacked bars: show percentages."),
    plot_height: z
      .union([
        z.number().int().min(80).max(2000),
        z.object({ ratio: z.number().min(0.1).max(3).describe("Height as a share of the width, e.g. 0.5.") }),
      ])
      .optional()
      .describe(
        "Plot height in px (lines, areas, columns, scatter, small-multiple panels; maps: maximum height), or {ratio} to keep the aspect ratio. Bars, dot plots and tables grow with their rows.",
      ),
    color_scale: z
      .object({
        palette: z.number().int().min(0).optional().describe("Index of a theme gradient (see list_themes)."),
        colors: z
          .array(z.string())
          .min(2)
          .optional()
          .describe("Custom gradient from low to high, e.g. ['#fee8c8','#e34a33']."),
        mode: z.enum(["continuous", "steps"]).optional(),
        breaks: z
          .union([
            z.enum(["equidistant", "quantiles", "natural", "pretty", "rounded"]),
            z.array(z.number()).min(1),
          ])
          .optional()
          .describe(
            "How step breaks are computed, or your own break values, e.g. [0, 5, 10, 20] (inner boundaries; implies mode 'steps').",
          ),
        interpolation: z
          .enum(["linear", "natural", "quantiles"])
          .optional()
          .describe(
            "Continuous scales: spread colors evenly (linear) or to stress high values (natural/quantiles).",
          ),
        quantile_classes: z
          .number()
          .int()
          .min(2)
          .max(11)
          .optional()
          .describe(
            "With interpolation 'quantiles': 2 = median, 4 = quartiles, 5 = quintiles (default), 10 = deciles.",
          ),
        steps: z.number().int().min(2).max(12).optional(),
        min: z.number().optional(),
        max: z.number().optional(),
        center: z.number().optional().describe("Midpoint for diverging scales."),
      })
      .optional()
      .describe(
        "Choropleth/symbol maps and table heatmaps: color gradient. Steps suit reading off values, a continuous scale shows the overall pattern; breaks 'quantiles' bring out the regional pattern, 'equidistant' the outliers; values around a midpoint (0, an average) take `center` with a diverging palette.",
      ),
    tooltip: z
      .union([
        z.literal(false),
        z.object({
          title: z.string().optional(),
          body: z.string().optional(),
          sticky: z.boolean().optional(),
        }),
      ])
      .optional()
      .describe(
        "Custom tooltip templates (maps, scatter). {{ var }}: column name lower-cased, spaces → '_', other non-[a-z0-9_] removed (see column_variables); quoted names work. Supports FORMAT(x, '0.0'), ROUND(), IF() and HTML.",
      ),
    dark_mode: z
      .enum(["auto", "auto_keep_colors", "light"])
      .optional()
      .describe(
        "'auto' follows the reader's OS dark mode (colors adapted); 'auto_keep_colors' too but keeps your colors; 'light' always light.",
      ),
    footer_buttons: z
      .array(z.enum(["get-the-data", "download-image", "download-pdf", "download-svg", "embed"]))
      .optional()
      .describe("Footer links shown under the chart (others are hidden)."),
    ...extraStyleFields,
  })
  .describe(
    "Intent-level styling. The server maps each field to the right Datawrapper option for the chart type.",
  );

export type Style = z.infer<typeof styleSchema>;

function colValues(data: NormalizedData, name: string): number[] {
  const i = data.headers.indexOf(name);
  return i < 0 ? [] : data.rows.map((r) => Number.parseFloat(r[i] ?? "")).filter(Number.isFinite);
}

export interface MetadataPatch {
  visualize: Record<string, unknown>;
  describe: Record<string, unknown>;
  data: Record<string, unknown>;
  publish: Record<string, unknown>;
  axes: Record<string, unknown>;
}

export const emptyPatch = (): MetadataPatch => ({
  visualize: {},
  describe: {},
  data: {},
  publish: {},
  axes: {},
});

const LINE_WIDTH = { thin: "style0", medium: "style1", thick: "style2", thinnest: "style3" } as const;
/** Datawrapper default palette accents used for highlighted series; others are muted grey. */
const HIGHLIGHT_COLORS = ["#1d81a2", "#c71e1d", "#fa8c00", "#09bb9f", "#15607a"];
const MUTED = "#c4c4c4";
const isPlainObject = (x: unknown) => !!x && typeof x === "object" && !Array.isArray(x);
const r = (v: number | string | null | undefined) => (v === null || v === undefined ? "" : v);

export function applyStyle(
  typeId: string,
  style: Style | undefined,
  data: NormalizedData | undefined,
  warnings: string[],
  /** The chart's current metadata.visualize (updates), so object options keep their other fields. */
  current: Record<string, unknown> = {},
  /** Grouped data of multiple-lines (several lines per panel); null = wide data. */
  groups: PanelGroups | null | undefined = typeId === "multiple-lines" ? panelGroups(data) : null,
): MetadataPatch {
  const p = emptyPatch();
  if (!style) return p;
  const family = getChartType(typeId)?.family;
  const opts = optionsFor(typeId);
  const defaults = defaultVisualize(typeId);
  const v = p.visualize;
  // Datawrapper's own defaults decide which keys a type reads. Real charts also carry leftovers
  // from earlier chart types (a pie converted from bars keeps `sort-bars`), so observed keys are
  // only used for types without defaults (locator maps).
  const hasDefaults = Object.keys(defaults).length > 0;
  const has = (k: string) => (hasDefaults ? k in defaults : opts.has(k));
  const pick = (...keys: string[]) => keys.find(has);
  /** Set the first existing key; warn when the type supports none of them. */
  const set = (field: string, keys: string[], value: unknown) => {
    const k = pick(...keys);
    if (!k) {
      warnings.push(`style.${field} is not supported by ${typeId}; ignored.`);
      return;
    }
    v[k] = typeof value === "function" ? (value as (key: string) => unknown)(k) : value;
  };
  /** Merge into an object option, starting from Datawrapper's default and the chart's current value. */
  const objectWith = (key: string, patch: Record<string, unknown>) => ({
    ...((defaults[key] as Record<string, unknown>) ?? {}),
    ...(isPlainObject(current[key]) ? (current[key] as Record<string, unknown>) : {}),
    ...((v[key] as Record<string, unknown>) ?? {}),
    ...patch,
  });
  const numericCols = data?.columns.filter((c) => c.type === "number").map((c) => c.name) ?? [];
  const seriesCols =
    groups?.series ?? (data ? data.headers.slice(1).filter((h) => numericCols.includes(h)) : []);

  if (style.base_color !== undefined) set("base_color", ["base-color", "symbol-color"], style.base_color);
  // Bullet bars and range plots color their two value columns with base-color / base-color2
  // (bullet: wide background bar / thin front bar; range: start / end dot).
  const twoColor = typeId === "d3-bars-bullet" || typeId === "d3-range-plot";
  if (style.series_colors && twoColor) {
    for (const [name, c] of Object.entries(style.series_colors)) {
      const i = seriesCols.indexOf(name);
      if (i === 0 || i === 1) v[i === 0 ? "base-color" : "base-color2"] = c;
      else
        warnings.push(
          `style.series_colors: "${name}" is not one of the two value columns (${seriesCols.slice(0, 2).join(", ") || "none"}); ignored.`,
        );
    }
  } else if (style.series_colors) {
    set("series_colors", ["color-category", "colorscale"], (k: string) =>
      k === "colorscale"
        ? objectWith(k, { mode: "categorical", map: style.series_colors })
        : objectWith(k, { map: style.series_colors }),
    );
  }
  // Pies: the grouped "Other" slice takes its color from group.color, not color-category.map.
  if (style.series_colors && family === "pies" && has("group")) {
    const cur = isPlainObject(current.group) ? (current.group as Record<string, unknown>) : {};
    const otherLabel = style.group_slices?.label ?? (typeof cur.text === "string" ? cur.text : undefined);
    const rowLabels = new Set(data?.rows.map((row) => (row[0] ?? "").trim()) ?? []);
    for (const [name, c] of Object.entries(style.series_colors)) {
      if (rowLabels.has(name.trim())) continue;
      if (name === otherLabel || /^\(?other\)?$/i.test(name.trim()))
        v.group = objectWith("group", { color: c });
    }
  }
  if (style.highlight && typeId === "tables") {
    // Tables highlight rows (by index in the data) with bold text and a light background.
    const labels = data?.rows.map((row) => (row[0] ?? "").trim()) ?? [];
    const rows = (v.rows as Record<string, Record<string, unknown>>) ?? {};
    for (const h of style.highlight) {
      const idx = labels.indexOf(h.trim());
      if (idx < 0) {
        warnings.push(`style.highlight: row "${h}" not found in the first column.`);
        continue;
      }
      const row = (rows[`row-${idx}`] ??= {});
      row.style = { ...((row.style as object) ?? {}), bold: true, background: "#f1f1f1" };
    }
    v.rows = rows;
  } else if (style.highlight && typeId === "d3-dot-plot") {
    // Dot plots highlight columns natively (others turn grey, highlighted dots get value labels);
    // highlighted-values does nothing there (verified live).
    const seriesHl = style.highlight.filter((h) => seriesCols.includes(h));
    const rowHl = style.highlight.filter((h) => !seriesCols.includes(h));
    if (seriesHl.length) v["highlighted-series"] = seriesHl;
    if (rowHl.length)
      warnings.push(
        `style.highlight: dot plots highlight columns (${seriesCols.join(", ")}), not rows, so ${rowHl.map((h) => `"${h}"`).join(", ")} cannot be highlighted. Add a text annotation, bold the label in the data (<b>…</b>) or use a range/arrow plot.`,
      );
  } else if (style.highlight) {
    if (family === "lines" || family === "scatter") v["highlighted-series"] = style.highlight;
    else v["highlighted-values"] = style.highlight;
    if (family === "scatter") {
      v["add-labels"] = style.highlight;
      v["highlight-labeled"] = true;
    }
    // Charts that color by series (lines, areas, grouped/stacked/split bars and columns, dot
    // plots, multiple pies) keep highlighted series in color and grey out the rest; they have no
    // per-row colors. Single-series bars/columns/slices and arrow plots color the highlighted
    // categories instead. Explicit series_colors win; their other entries are kept.
    const bySeries =
      seriesCols.length > 1 &&
      (family === "lines" ||
        family === "columns" ||
        family === "bars" ||
        typeId === "d3-area" ||
        typeId === "d3-multiple-pies" ||
        typeId === "d3-multiple-donuts");
    const seriesHl = style.highlight.filter((h) => seriesCols.includes(h));
    const rowHl = style.highlight.filter((h) => !seriesCols.includes(h));
    if (twoColor) {
      warnings.push(
        typeId === "d3-range-plot"
          ? "style.highlight: range plots show highlighted rows with a bold label; they have no per-row colors. For color, use an arrow plot or a text annotation."
          : "style.highlight: bullet bars show highlighted rows with a bold label; they have no per-row colors. Sort the rows or add a text annotation.",
      );
    } else if (bySeries && has("color-category")) {
      if (seriesHl.length) {
        const map: Record<string, string> = { ...style.series_colors };
        let i = 0;
        for (const c of seriesCols) {
          map[c] = seriesHl.includes(c)
            ? (style.series_colors?.[c] ?? HIGHLIGHT_COLORS[i++ % HIGHLIGHT_COLORS.length]!)
            : (style.series_colors?.[c] ?? MUTED);
        }
        v["color-category"] = objectWith("color-category", { map });
      }
      if (rowHl.length && family === "bars") {
        // Datawrapper bolds highlighted row labels (grouped bars also fade the other rows).
        warnings.push(
          `style.highlight: ${rowHl.map((h) => `"${h}"`).join(", ")} get a bold label${typeId === "d3-bars-grouped" ? " and the other rows fade" : ""}; bar colors stay per series (${seriesCols.join(", ")}).`,
        );
      } else if (rowHl.length && family !== "lines" && typeId !== "d3-area") {
        warnings.push(
          `style.highlight: ${typeId} colors series (${seriesCols.join(", ")}), not rows, so ${rowHl.map((h) => `"${h}"`).join(", ")} cannot be highlighted by color. Highlight a series, add a text annotation or use a single-series chart.`,
        );
      }
    } else if (
      (family === "bars" || family === "pies" || family === "dots" || typeId === "column-chart") &&
      has("color-category") &&
      data
    ) {
      const labels = data.rows.map((r) => r[0] ?? "");
      const map: Record<string, string> = { ...style.series_colors };
      let i = 0;
      for (const l of labels) {
        map[l] = style.highlight.includes(l)
          ? (style.series_colors?.[l] ?? HIGHLIGHT_COLORS[i++ % HIGHLIGHT_COLORS.length]!)
          : (style.series_colors?.[l] ?? MUTED);
      }
      v["color-category"] = objectWith("color-category", { map });
    }
  }
  // Bars, pies, columns and scatter plots only apply color-category.map with color-by-column
  // enabled (scatter: colors by the axes.color column). Not every type lists color-by-column in
  // its defaults (stacked columns don't), but all of them need it.
  if (
    v["color-category"] &&
    (family === "bars" ||
      family === "columns" ||
      family === "pies" ||
      family === "dots" ||
      family === "scatter")
  ) {
    v["color-by-column"] = true;
  }

  if (style.negative_color !== undefined) {
    // Bar charts have no negative color in Datawrapper (verified live; only columns do).
    if (family === "bars" && !has("negativeColor") && !has("negative-color"))
      warnings.push(
        `style.negative_color is not supported by ${typeId}. Add a column such as "Direction" (gain/loss) and use style.color_by: "Direction" with series_colors {"gain": "#…", "loss": "#…"}, or use a column chart.`,
      );
    else
      set("negative_color", ["negativeColor", "negative-color"], (k: string) =>
        k === "negativeColor" ? { enabled: true, value: style.negative_color } : style.negative_color,
      );
  }

  if (style.sort) {
    const on = style.sort !== "none";
    const desc = style.sort === "desc";
    // Datawrapper's sort-range.by values; "difference" is the documented style alias of "diff".
    const RANGE_SORT: Record<string, string> = {
      start: "start",
      end: "end",
      diff: "diff",
      difference: "diff",
      change: "change",
    };
    const rangeBy = () => {
      const by = RANGE_SORT[(style.sort_by ?? "end").toLowerCase()];
      if (!by)
        warnings.push(
          `style.sort_by "${style.sort_by}" is not valid for ${typeId}; use start, end, difference or change. Sorting by end.`,
        );
      return by ?? "end";
    };
    // Grouped/stacked/split bars read sort-bars + sort-by (a value column) like plain bars, but
    // their defaults omit the keys (verified live: they sort).
    if (has("sort-bars") || (family === "bars" && typeId !== "d3-bars-bullet")) {
      v["sort-bars"] = on;
      if (on) v["reverse-order"] = !desc;
      if (on && typeId !== "d3-bars") {
        const by = style.sort_by ?? seriesCols[0];
        if (style.sort_by && !seriesCols.includes(style.sort_by))
          warnings.push(
            `style.sort_by "${style.sort_by}" is not a value column (${seriesCols.join(", ")}); sorting by it may not work.`,
          );
        if (by) v["sort-by"] = by;
      }
    } else if (typeId === "d3-dot-plot") {
      // Dot plots read sort-range too (not in their defaults); they sort descending by default.
      v["sort-range"] = { enabled: on, by: rangeBy() };
      if (on) v["reverse-order"] = !desc;
    } else if (has("sort-range")) {
      v["sort-range"] = objectWith("sort-range", { enabled: on, by: rangeBy() });
      // Range/arrow plots sort ascending by default (the opposite of sort-bars).
      if (on) v["reverse-order"] = desc;
    } else if (has("slice_order")) v.slice_order = !on ? "original" : desc ? "descending" : "ascending";
    else if (has("sort-values")) {
      v["sort-values"] = on;
      if (on) v["reverse-order"] = !desc;
    } else if (has("sortTable")) {
      v.sortTable = on;
      v.sortDirection = desc ? "desc" : "asc";
      v.sortBy = style.sort_by ?? numericCols[0] ?? "";
    } else if (has("sort-areas")) v["sort-areas"] = on ? style.sort : "keep";
    else if (typeId === "multiple-lines" || typeId === "multiple-columns") {
      // Small multiples sort their panels (by the last value unless sort_by says otherwise).
      const PANEL_BY: Record<string, string> = {
        difference: "diff",
        diff: "diff",
        start: "start",
        end: "end",
        change: "change",
        range: "range",
        title: "title",
      };
      const by = PANEL_BY[(style.sort_by ?? "end").toLowerCase()] ?? "end";
      v.sort = {
        ...((current.sort as object) ?? {}),
        enabled: on,
        by,
        reverse: !desc,
        ...(groups ? { series: sortSeries(groups, current) } : {}),
      };
    } else warnings.push(`style.sort is not supported by ${typeId}; sort the data rows instead.`);
  }

  if (style.value_labels !== undefined) {
    const on = style.value_labels !== false && style.value_labels !== "off";
    const show = style.value_labels === "hover" ? "hover" : "always";
    if (typeId === "d3-dot-plot" || typeId === "multiple-lines") {
      if (on)
        warnings.push(
          typeId === "d3-dot-plot"
            ? "style.value_labels: dot plots have no value-label switch; values show on hover, and style.highlight on a column labels its dots. Range and arrow plots label their values."
            : "style.value_labels: multiple line charts don't draw value labels in Datawrapper (values show in tooltips); ignored. Use line_symbols or a text annotation for key values.",
        );
    } else if (typeId === "election-donut-chart") {
      v.label_values_slices = on;
    } else if (family === "lines") {
      // Line charts: global switch + per-line switch.
      v.valueLabels = { enabled: on, show, placement: "outside", preventOverlap: true };
      const lines = keyed(v.lines as Record<string, Record<string, unknown>>);
      for (const c of seriesCols) (lines[c] ??= {}).valueLabels = { enabled: on };
      v.lines = lines;
    } else if (has("valueLabels")) v.valueLabels = objectWith("valueLabels", { enabled: on, show });
    else if (has("show-value-labels")) {
      v["show-value-labels"] = on;
      // Arrow/range plots label only the start value by default; "on" means both ends.
      if (on && has("range-value-labels")) v["range-value-labels"] = "both";
      if (has("value-label-visibility")) v["value-label-visibility"] = show;
    } else if (has("inside_labels")) {
      v.inside_labels = objectWith("inside_labels", { enabled: on });
      v.label_values_slices = on;
    } else warnings.push(`style.value_labels is not supported by ${typeId}.`);
  }

  // Number formatting: chart-wide (describe), per column (data.column-format) and value labels.
  const fmt: Record<string, unknown> = {};
  if (style.number_format !== undefined) fmt["number-format"] = style.number_format;
  if (style.number_prepend !== undefined) fmt["number-prepend"] = style.number_prepend;
  if (style.number_append !== undefined) fmt["number-append"] = style.number_append;
  if (style.number_divisor !== undefined) fmt["number-divisor"] = style.number_divisor;
  if (Object.keys(fmt).length) {
    Object.assign(p.describe, fmt);
    const cols = style.number_columns ?? numericCols;
    if (cols.length) {
      const cf: Record<string, unknown> = {};
      for (const c of cols) cf[c] = { type: "number", "number-format": "auto", ...fmt };
      p.data["column-format"] = cf;
    }
    if (typeId === "tables") {
      const columns = keyed(v.columns as Record<string, Record<string, unknown>>);
      for (const c of cols) {
        const col = (columns[c] ??= {});
        if (style.number_format) col.format = style.number_format;
        if (style.number_append !== undefined) col.append = style.number_append;
        if (style.number_prepend !== undefined) col.prepend = style.number_prepend;
      }
      v.columns = columns;
    }
    if (style.number_format) {
      const f = style.number_format;
      if (has("valueLabels")) v.valueLabels = objectWith("valueLabels", { format: f });
      for (const k of [
        "value-label-format",
        "value-labels-format",
        "map-label-format",
        "label-format",
        "number-format",
        "tooltip-number-format",
      ]) {
        if (has(k)) v[k] = f;
      }
      // Map and table color legends format their labels separately.
      if (has("legends")) {
        const lgs = (v.legends as Record<string, unknown>) ?? objectWith("legends", {});
        lgs.color = {
          ...legendColorBase(),
          ...((lgs.color as object) ?? {}),
          labelFormat: f,
        };
        v.legends = lgs;
      } else if (typeId === "tables" && style.color_scale) {
        v.legend = {
          ...((defaults.legend as object) ?? {}),
          ...((v.legend as object) ?? {}),
          labelFormat: f,
        };
      }
    }
  }
  function legendColorBase(): Record<string, unknown> {
    const sub = (o: unknown) =>
      isPlainObject(o) && isPlainObject((o as Record<string, unknown>).color)
        ? ((o as Record<string, unknown>).color as Record<string, unknown>)
        : {};
    return { ...sub(defaults.legends), ...sub(current.legends), ...sub(v.legends) };
  }

  if (style.y_range) {
    const range = [r(style.y_range[0]), r(style.y_range[1])];
    if (has("y-axis") && family === "scatter") v["y-axis"] = objectWith("y-axis", { range });
    else {
      set("y_range", ["custom-range-y", "custom-range"], range);
      // Dot/range/arrow plots ignore custom-range unless the extent is "custom".
      if (has("range-extent")) v["range-extent"] = "custom";
    }
  }
  if (style.x_range) {
    const range = [r(style.x_range[0]), r(style.x_range[1])];
    if (has("x-axis") && family === "scatter") v["x-axis"] = objectWith("x-axis", { range });
    else if ((family === "bars" || family === "dots") && !has("custom-range-x")) {
      // Bars and dot/range/arrow plots have a horizontal value axis: x_range is their value range.
      set("x_range", ["custom-range"], range);
      if (has("range-extent")) v["range-extent"] = "custom";
    } else set("x_range", ["custom-range-x"], range);
  }
  if (style.y_ticks) {
    if (family === "scatter") v["y-axis"] = objectWith("y-axis", { ticks: style.y_ticks });
    else set("y_ticks", ["custom-ticks-y", "custom-ticks", "custom-grid-lines"], style.y_ticks.join(","));
  }
  if (style.y_format !== undefined)
    set("y_format", ["y-grid-format", "y-format", "axis-label-format"], style.y_format);
  if (style.x_format !== undefined)
    set("x_format", ["x-grid-format", "x-format", "date-label-format"], style.x_format);
  if (style.log_scale !== undefined) {
    const ls = style.log_scale;
    const yLog = ls === true || ls === "y" || ls === "both";
    const xLog = ls === "x" || ls === "both";
    if (family === "scatter") {
      v["y-axis"] = objectWith("y-axis", { ...((v["y-axis"] as object) ?? {}), log: yLog });
      v["x-axis"] = objectWith("x-axis", { ...((v["x-axis"] as object) ?? {}), log: xLog });
    } else {
      if (xLog) warnings.push(`style.log_scale "${ls}": only scatter plots have a logarithmic x axis.`);
      set("log_scale", ["scale-y"], yLog ? "log" : "linear");
    }
  }
  if (style.grid) {
    const g = style.grid;
    const on = g !== "off";
    if (family === "scatter") {
      // Scatter plots have a grid per axis: on | off | just-labels (no lines) | no-labels (no labels).
      const val = g === "lines" ? "no-labels" : g === "labels" ? "just-labels" : g;
      v["y-grid-lines"] = val;
      v["x-grid-lines"] = val;
    } else {
      if (g === "lines" || g === "labels")
        warnings.push(`style.grid "${g}" only applies to scatter plots; using "on" for ${typeId}.`);
      const k = pick("y-grid", "grid-lines", "y-grid-lines", "force-grid");
      if (!k) warnings.push(`style.grid is not supported by ${typeId}.`);
      // Column charts hide the grid with `false` ("hide" is ignored; verified live).
      else if (k === "grid-lines") v[k] = on ? "show" : false;
      else if (k === "force-grid") v[k] = on;
      else v[k] = on ? "on" : "off";
    }
  }
  if (style.legend !== undefined) applyLegend();
  function applyLegend() {
    const lg = typeof style!.legend === "object" ? style!.legend : { enabled: style!.legend as boolean };
    const enabled = lg.enabled ?? true;
    /** Map/table legend fields (legends.color.* and tables' legend.* share the names). */
    const mapLegend = (base: Record<string, unknown>) => {
      const out: Record<string, unknown> = { ...base, enabled };
      if (lg.title !== undefined) {
        out.title = lg.title;
        out.titleEnabled = lg.title !== "";
      }
      if (lg.position) out.position = lg.position;
      if (lg.labels) out.labels = lg.labels;
      if (lg.custom_labels) {
        out.labels = "custom";
        out.customLabels = lg.custom_labels;
      }
      if (lg.reverse !== undefined) out.reverse = lg.reverse;
      if (lg.interactive !== undefined) out.interactive = lg.interactive;
      if (lg.orientation) out.orientation = lg.orientation;
      return out;
    };
    const sub = (obj: unknown, k: string) =>
      isPlainObject(obj) && isPlainObject((obj as Record<string, unknown>)[k])
        ? ((obj as Record<string, unknown>)[k] as Record<string, unknown>)
        : {};
    if (has("legends")) {
      // Merge into the chart's current legend so title/position survive updates.
      const color = mapLegend(legendColorBase());
      const patch: Record<string, unknown> = { color };
      // Symbol maps also draw a size legend; a plain on/off switches both.
      if (
        typeof style!.legend === "boolean" &&
        isPlainObject((defaults.legends as Record<string, unknown>)?.size)
      )
        patch.size = { ...sub(defaults.legends, "size"), ...sub(current.legends, "size"), enabled };
      v.legends = objectWith("legends", patch);
    } else if (typeId === "tables") {
      v.legend = mapLegend({
        ...((defaults.legend as object) ?? {}),
        ...(isPlainObject(current.legend) ? (current.legend as object) : {}),
        ...((v.legend as object) ?? {}),
      });
    } else if (has("color_key")) {
      const ck: Record<string, unknown> = { enabled };
      if (lg.position) ck.position = lg.position;
      v.color_key = objectWith("color_key", ck);
      warnUnused(["title", "labels", "custom_labels", "reverse", "interactive", "orientation"]);
    } else if (groups) {
      // Several lines per panel: the color key has one switch per line.
      const lines = keyed(v.lines as Record<string, Record<string, unknown>>);
      const cur = keyed(current.lines as Record<string, Record<string, unknown>>);
      for (const c of seriesCols) (lines[c] ??= { ...(cur[c] ?? {}) }).colorKey = enabled;
      v.lines = lines;
      warnUnused(["title", "position", "labels", "custom_labels", "reverse", "interactive", "orientation"]);
    } else if (typeId === "d3-lines") {
      // Line charts label each line directly or in a color key above (per line).
      const lines = keyed(v.lines as Record<string, Record<string, unknown>>);
      const cur = keyed(current.lines as Record<string, Record<string, unknown>>);
      for (const c of seriesCols)
        Object.assign((lines[c] ??= { ...(cur[c] ?? {}) }), { colorKey: enabled, directLabel: !enabled });
      v.lines = lines;
      warnUnused(["title", "position", "labels", "custom_labels", "reverse", "interactive", "orientation"]);
    } else if (has("categoryLabels") || family === "columns" || family === "lines") {
      // Column and line charts label series either directly or in a color key.
      const direct = !enabled && (typeId === "stacked-column-chart" || family === "lines");
      v.categoryLabels = objectWith("categoryLabels", {
        enabled: enabled || direct,
        position: direct ? "direct" : "color-key",
      });
      if (has("show-color-key")) v["show-color-key"] = enabled;
      if (has("color-key")) v["color-key"] = enabled;
      warnUnused(["title", "position", "labels", "custom_labels", "reverse", "interactive", "orientation"]);
    } else {
      set("legend", ["show-color-key"], enabled);
      warnUnused(["title", "position", "labels", "custom_labels", "reverse", "interactive", "orientation"]);
    }
    function warnUnused(fields: string[]) {
      const used = fields.filter((f) => (lg as Record<string, unknown>)[f] !== undefined);
      if (used.length)
        warnings.push(`style.legend.${used.join("/")} is not supported by ${typeId}'s color key; ignored.`);
    }
  }
  if (style.line_width || style.line_symbols) {
    if (family !== "lines") warnings.push("style.line_width/line_symbols only apply to line charts.");
    else {
      // Multiple line charts with one line per panel have one global symbol setting and ignore
      // per-line symbols; with several lines per panel it is the other way round.
      const globalSymbols = typeId === "multiple-lines" && has("symbols") && !groups;
      if (globalSymbols && style.line_symbols) {
        v.symbols = objectWith("symbols", {
          enabled: style.line_symbols !== "none",
          on: style.line_symbols === "none" ? "every" : style.line_symbols,
        });
      }
      const lines = keyed(v.lines as Record<string, Record<string, unknown>>);
      for (const c of seriesCols) {
        const l = (lines[c] ??= {});
        if (style.line_width) l.width = LINE_WIDTH[style.line_width];
        if (style.line_symbols && !globalSymbols) {
          l.symbols = {
            enabled: style.line_symbols !== "none",
            on: style.line_symbols === "none" ? "every" : style.line_symbols,
            size: 3,
          };
        }
      }
      v.lines = lines;
    }
  }
  if (style.interpolation)
    set(
      "interpolation",
      ["interpolation"],
      style.interpolation === "curved" ? "monotone-x" : style.interpolation,
    );
  if (style.stacked !== undefined) set("stacked", ["stack-areas"], style.stacked);
  if (style.stack_to_100 !== undefined) {
    if (has("stack-to-100")) {
      v["stack-to-100"] = style.stack_to_100;
      if (style.stack_to_100) v["stack-areas"] = true;
    } else set("stack_to_100", ["stack-percentages"], style.stack_to_100);
  }
  if (style.plot_height !== undefined) {
    const ph = style.plot_height;
    const ratio = typeof ph === "object" ? ph.ratio : undefined;
    const px = typeof ph === "number" ? ph : undefined;
    if (has("plotHeightMode")) {
      v.plotHeightMode = ratio !== undefined ? "ratio" : "fixed";
      if (ratio !== undefined) v.plotHeightRatio = ratio;
      else v.plotHeightFixed = px;
    } else if (has("gridRowHeightFixed")) {
      v.gridRowHeightMode = ratio !== undefined ? "ratio" : "fixed";
      if (ratio !== undefined) v.gridRowHeightRatio = ratio;
      else v.gridRowHeightFixed = px;
    } else if (has("max-map-height") && px !== undefined) {
      v["max-map-height"] = px;
    } else {
      // Datawrapper sizes these types itself; embed-height would only crop fixed iframes.
      const hint =
        family === "pies"
          ? "pies scale with the width; use style.pie_size"
          : family === "maps"
            ? typeId === "locator-map"
              ? "set the aspect ratio with map.view.height"
              : "maps take a pixel maximum (number), not a ratio"
            : "the height follows the number of rows (fewer rows or thinner bars make it shorter)";
      warnings.push(`style.plot_height is not supported by ${typeId}: ${hint}.`);
    }
  }

  if (style.color_scale) {
    const cs = style.color_scale;
    const scale: Record<string, unknown> = {};
    // Datawrapper calls stepped scales "discrete"; `stops` picks the break method, `stopCount` the steps.
    const discrete = cs.mode === "steps" || (!cs.mode && (cs.steps !== undefined || cs.breaks !== undefined));
    if (cs.mode || discrete) scale.mode = discrete ? "discrete" : "continuous";
    if (Array.isArray(cs.breaks)) {
      // Own breaks: Datawrapper's "custom" stops list the lower and upper end too.
      const inner = [...cs.breaks].sort((a, b) => a - b);
      const vals = numericCols[0] && data ? colValues(data, numericCols[0]) : [];
      const lo = cs.min ?? (vals.length ? Math.min(...vals, inner[0]!) : inner[0]!);
      const hi =
        cs.max ?? (vals.length ? Math.max(...vals, inner[inner.length - 1]!) : inner[inner.length - 1]!);
      scale.stops = "custom";
      scale.customStops = [lo, ...inner, hi];
    } else if (cs.breaks) scale.stops = cs.breaks === "rounded" ? "pretty" : cs.breaks;
    if (discrete) scale.stopCount = Array.isArray(cs.breaks) ? cs.breaks.length + 1 : (cs.steps ?? 5);
    if (cs.interpolation)
      scale.interpolation =
        cs.interpolation === "linear"
          ? "equidistant"
          : cs.interpolation === "natural"
            ? "natural-9"
            : `quantiles-${cs.quantile_classes ?? 5}`;
    if (cs.min !== undefined) scale.rangeMin = cs.min;
    if (cs.max !== undefined) scale.rangeMax = cs.max;
    if (cs.center !== undefined) scale.rangeCenter = cs.center;
    if (cs.colors) {
      // Datawrapper needs palette, gradient and colors together, or it falls back to the theme gradient.
      const n = cs.colors.length;
      scale.colors = cs.colors.map((c, i) => ({ color: c, position: n === 1 ? 0 : i / (n - 1) }));
      scale.gradient = cs.colors;
      scale.palette = cs.palette ?? 0;
    } else if (cs.palette !== undefined) scale.palette = cs.palette;
    set("color_scale", ["colorscale", "heatmap"], (k: string) => objectWith(k, scale));
    if (typeId === "tables") {
      // The table heatmap is switched on per column.
      const columns = keyed(v.columns as Record<string, Record<string, unknown>>);
      for (const c of style.number_columns ?? numericCols) (columns[c] ??= {}).heatmap = { enabled: true };
      v.columns = columns;
    }
  }
  if (style.tooltip === false)
    set("tooltip", ["tooltip", "show-tooltips"], (k: string) =>
      k === "tooltip" ? objectWith(k, { enabled: false }) : false,
    );
  else if (style.tooltip)
    set("tooltip", ["tooltip"], (k: string) =>
      objectWith(k, { enabled: true, ...(style.tooltip as object) }),
    );
  if (style.dark_mode) {
    p.publish.autoDarkMode = style.dark_mode !== "light";
    // Keep the chart's own colors in dark mode (text and backgrounds still adapt).
    if (style.dark_mode === "auto_keep_colors") v["dark-mode-invert"] = false;
    else if (style.dark_mode === "auto") v["dark-mode-invert"] = true;
  }
  if (style.footer_buttons) {
    const blocks: Record<string, boolean> = {
      "get-the-data": false,
      "download-image": false,
      "download-pdf": false,
      "download-svg": false,
      embed: false,
    };
    for (const b of style.footer_buttons) blocks[b] = true;
    p.publish.blocks = blocks;
  }
  applyExtraStyle(typeId, style, data, warnings, current, p, {
    has,
    objectWith,
    family,
    groups,
    numberFormat: style.number_format,
  });
  return p;
}
