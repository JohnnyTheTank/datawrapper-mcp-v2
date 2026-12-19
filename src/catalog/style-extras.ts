/**
 * Style fields added in 1.3 from the Datawrapper user docs (datawrapper.de/docs): overlays,
 * totals, grouping, area fills, per-series lines, small-multiple panels, scatter trend lines and
 * reference lines, pie/donut labels, flags and table column features.
 *
 * Key names come from Datawrapper's own defaults and real charts (observed.snapshot.json).
 */
import * as z from "zod/v4";
import type { NormalizedData } from "../data/normalize.js";
import type { PanelGroups } from "../data/panels.js";
import { keyed } from "../metadata/merge.js";
import { annotationId } from "./annotations.js";

const color = z.union([z.string(), z.number().int().min(0)]);
const col = z.string().describe("Column name.");

export const extraStyleFields = {
  // ---------------------------------------------------------------- bars & columns
  overlays: z
    .array(
      z.object({
        type: z
          .enum(["value", "range"])
          .describe("'value' = a marker per bar (target); 'range' = from/to (error range)."),
        column: col.optional().describe("value overlays: column with the value."),
        from: col.optional().describe("range overlays: lower bound column."),
        to: col.optional().describe("range overlays: upper bound column."),
        title: z.string().optional().describe("Name in the color key."),
        color: color.optional(),
        opacity: z.number().min(0).max(1).optional(),
        pattern: z.enum(["solid", "diagonal-up", "diagonal-down"]).optional(),
        label_directly: z.boolean().optional().describe("Label the overlay on the first bar (default true)."),
        in_legend: z.boolean().optional().describe("Show in the color key (default true)."),
      }),
    )
    .max(10)
    .optional()
    .describe("Bars/columns: targets or error ranges drawn on top of the bars (confidence intervals)."),
  totals: z
    .union([z.boolean(), z.enum(["before", "after"])])
    .optional()
    .describe("Stacked bars/columns: show the total per bar ('before'/'after' the bar for stacked bars)."),
  group_by: z
    .string()
    .optional()
    .describe("Bars/dot plots: column whose values group the rows under headings."),
  color_by: z
    .string()
    .optional()
    .describe(
      "Bars/dot plots/scatter: text column whose values color the bars/symbols (colors via series_colors).",
    ),
  value_label_position: z
    .enum(["inside", "outside", "below", "left", "right"])
    .optional()
    .describe("Columns: inside/outside/below; bars: left/right."),
  label_position: z
    .enum(["left", "right", "above", "direct"])
    .optional()
    .describe(
      "Bars: category labels left/right or 'above' the bar (long labels); range/arrow plots: 'direct'.",
    ),
  bar_thickness: z.enum(["normal", "thick"]).optional().describe("Bars: thicker bars."),
  bar_gap: z.number().min(0).max(100).optional().describe("Columns: gap between columns in % (default 60)."),
  mirror: z
    .boolean()
    .optional()
    .describe("Split bars: mirror the first column to the left (population pyramid)."),
  independent_scales: z
    .union([z.boolean(), z.object({ extend_to_zero: z.boolean().optional() })])
    .optional()
    .describe(
      "Split bars and small multiples: one scale per column/panel (default shared; harder to compare). Multiple lines: {extend_to_zero}.",
    ),
  flags: z
    .union([z.boolean(), z.enum(["4x3", "1x1", "circle"])])
    .optional()
    .describe(
      "Replace two-letter ISO codes in colons (:de:, :jp:) anywhere in labels with flags (bars, dot/range/arrow plots; tables: first column unless table.flags). Country names are not replaced.",
    ),
  // ---------------------------------------------------------------- lines
  area_fills: z
    .array(
      z.object({
        from: col,
        to: z.string().describe("Column name or 'zero' for the zero line."),
        color: z.string().optional(),
        opacity: z.number().min(0).max(1).optional().describe("Default 0.3."),
        negative_color: z
          .string()
          .optional()
          .describe("Second color where `from` is above `to` (the difference to − from is negative)."),
        interpolation: z
          .enum(["linear", "curved", "step-after", "step-before"])
          .optional()
          .describe("Match the lines' interpolation (step-after for step lines)."),
      }),
    )
    .max(60)
    .optional()
    .describe("Line charts: fill the area between two lines or a line and zero."),
  band: z
    .object({
      lower: col,
      upper: col,
      color: z.string().optional(),
      opacity: z.number().min(0).max(1).optional(),
    })
    .optional()
    .describe("Line charts: confidence band between two columns (fill + both bound lines hidden)."),
  ridgeline: z
    .object({
      overlap: z
        .number()
        .min(0)
        .max(0.9)
        .optional()
        .describe("How far each series reaches into the one above (0 = none, default 0.5)."),
      color: z.string().optional().describe("Fill color of all ridges (default: the series colors)."),
      opacity: z.number().min(0).max(1).optional().describe("Fill opacity (default 0.85)."),
    })
    .optional()
    .describe(
      "Line charts: ridgeline (joy) plot — each value column becomes a filled ridge stacked from top (first column) to bottom, for distributions over many years or groups. Datawrapper has no native type; the server adds offset base columns.",
    ),
  series_styles: z
    .record(
      z.string(),
      z.object({
        width: z.enum(["thinnest", "thin", "medium", "thick", "invisible"]).optional(),
        dash: z.enum(["solid", "dashed", "dotted"]).optional(),
        symbols: z.enum(["none", "last", "every", "first", "both"]).optional(),
        label: z.enum(["direct", "legend", "none"]).optional(),
        connect_gaps: z
          .boolean()
          .optional()
          .describe("Draw the line across empty cells (series with fewer data points than the others)."),
        symbol_style: z.enum(["filled", "hollow"]).optional().describe("Hollow = ring in the line color."),
        symbol_size: z.number().min(1).max(20).optional().describe("Symbol size in px (default 3)."),
        value_labels: z
          .union([
            z.boolean(),
            z.object({
              max: z
                .number()
                .int()
                .min(0)
                .max(100)
                .optional()
                .describe("How many values between first and last get a label (Datawrapper picks them)."),
              last_outside: z.boolean().optional().describe("Put the last value right of the line end."),
            }),
          ])
          .optional()
          .describe("Label values on this line: true, false or {max, last_outside}."),
      }),
    )
    .optional()
    .describe(
      "Line charts: per-series styling, e.g. {'Forecast': {dash: 'dashed'}, 'Average': {width: 'thin'}}; width 'invisible' + symbols 'every' draws dots only.",
    ),
  connect_gaps: z
    .boolean()
    .optional()
    .describe(
      "Line charts: draw every line across empty cells (yearly next to monthly series). Default false: an empty cell breaks the line.",
    ),
  x_ticks: z
    .array(z.union([z.number(), z.string()]))
    .optional()
    .describe("Explicit x-axis ticks (lines, areas, columns, scatter)."),
  panels: z
    .object({
      per_row: z.number().int().min(1).max(12).optional().describe("Panels per row on desktop."),
      per_row_mobile: z.number().int().min(1).max(6).optional(),
      min_width: z
        .number()
        .int()
        .min(60)
        .max(800)
        .optional()
        .describe("Instead of per_row: minimum panel width in px."),
      sort_by: z.enum(["start", "end", "difference", "change", "range", "title"]).optional(),
      sort_series: col.optional().describe("Grouped data: line to sort by."),
      reverse: z.boolean().optional().describe("Lowest first (default: highest first)."),
      labels_all_panels: z.boolean().optional().describe("Axis labels in every panel."),
      repeat: z
        .array(
          z.object({
            column: col,
            color: z.string().optional().describe("Default '#999999'."),
            dash: z.enum(["solid", "dashed", "dotted"]).optional(),
            width: z.enum(["thinnest", "thin", "medium", "thick"]).optional(),
            in_legend: z.boolean().optional().describe("Explain the line in the legend (default true)."),
            own_panel: z.boolean().optional().describe("Keep the column's own panel too (default false)."),
          }),
        )
        .max(10)
        .optional()
        .describe(
          "multiple-lines: columns drawn as a reference line in every panel (total, average, benchmark).",
        ),
      hide: z.array(z.string()).optional().describe("Panels to drop."),
      titles: z
        .record(z.string(), z.string())
        .optional()
        .describe("Titles per panel, e.g. {'DE': 'Germany<br>−18 %'} (HTML: b, i, br, span)."),
      formats: z
        .record(
          z.string(),
          z.object({
            prepend: z.string().optional(),
            append: z.string().optional(),
            number_format: z.string().optional(),
          }),
        )
        .optional()
        .describe("Grouped data: units, {'Rain': {append: ' mm'}}."),
    })
    .optional()
    .describe(
      "Small multiples (multiple-lines/-columns): layout and order. Panels are value columns, or values of the panel column in grouped multiple-lines data (Date, Panel, A, B).",
    ),
  // ---------------------------------------------------------------- scatter
  trend_line: z
    .union([
      z.enum(["linear", "quadratic", "cubic", "exponential", "logarithmic", "power"]),
      z.object({
        from: z.tuple([z.number(), z.number()]),
        to: z.tuple([z.number(), z.number()]),
        unlimited: z.boolean().optional().describe("Extend beyond the two points."),
      }),
      z.literal(false),
    ])
    .optional()
    .describe("Scatter: regression line (exponential needs y > 0) or a custom line from two points."),
  custom_lines: z
    .array(
      z.object({
        y: z.number().optional().describe("Horizontal line at y."),
        x: z.number().optional().describe("Vertical line at x."),
        points: z
          .array(z.tuple([z.number(), z.number()]))
          .min(2)
          .optional()
          .describe("Line through points; 3+ points that close a shape draw an area."),
        fn: z.string().optional().describe("Function of x, e.g. 'y = 2*x + 1' (not on date axes)."),
        color: z.string().optional(),
        opacity: z.number().min(0).max(1).optional(),
        width: z.number().min(0.5).max(10).optional(),
        style: z.enum(["solid", "dashed", "dotted"]).optional(),
        stroke: z.string().optional().describe("Areas: outline color (default: the fill color)."),
      }),
    )
    .max(30)
    .optional()
    .describe("Scatter: reference lines/areas (diagonal y = x, quadrants, targets)."),
  symbols: z
    .object({
      opacity: z.number().min(0).max(1).optional(),
      outline: z.boolean().optional(),
      size: z.number().min(1).max(50).optional().describe("Fixed symbol size."),
      max_size: z.number().min(2).max(100).optional().describe("Largest symbol when sized by a column."),
      shape: z.enum(["circle", "square", "diamond", "triangle", "cross", "star", "wye"]).optional(),
    })
    .optional()
    .describe("Scatter: symbol look."),
  size_legend: z
    .union([
      z.literal(false),
      z.object({
        title: z.string().optional(),
        position: z.string().optional(),
        layout: z
          .enum(["stacked", "nested"])
          .optional()
          .describe("Circles side by side (default) or inside each other."),
        values: z.array(z.number()).min(1).max(6).optional().describe("Values shown (default: automatic)."),
        format: z.string().optional().describe("Number format of the labels, e.g. '0a'."),
        label_position: z.enum(["right", "below"]).optional(),
      }),
    ])
    .optional()
    .describe("Scatter: size legend (false hides it)."),
  axis_position: z
    .object({
      x: z.enum(["bottom", "top", "zero", "off"]).optional(),
      y: z.enum(["left", "zero", "off"]).optional(),
    })
    .optional()
    .describe("Scatter: where the axes sit ('off' hides one, e.g. for timelines)."),
  labels: z
    .object({
      always: z
        .array(z.string())
        .optional()
        .describe("Points that keep a visible label (values of the label column)."),
      auto: z.boolean().optional().describe("Let Datawrapper label some points automatically."),
    })
    .optional()
    .describe("Scatter: point labels without greying out the other points (unlike highlight)."),
  // ---------------------------------------------------------------- pies & donuts
  group_slices: z
    .object({
      max: z.number().int().min(1).max(50),
      label: z.string().optional().describe("Default 'Other'."),
      color: z.string().optional(),
    })
    .optional()
    .describe(
      "Pies/donuts: at most `max` slices, counting the 'Other' slice that takes the rest. Pies read well with up to 5 slices.",
    ),
  center_label: z
    .union([
      z.literal(false),
      z.object({ type: z.enum(["total", "custom"]).optional(), text: z.string().optional() }),
    ])
    .optional()
    .describe("Donuts: text in the center (the total by default)."),
  slice_labels: z
    .enum(["inside", "outside", "none"])
    .optional()
    .describe("Pies/donuts: where slice labels go."),
  majority_line: z
    .union([z.boolean(), z.object({ label: z.string().optional(), value: z.boolean().optional() })])
    .optional()
    .describe("Election donuts: line at the absolute majority (computed)."),
  semicircle: z.boolean().optional().describe("Election donuts: flat half circle."),
  as_percent: z.boolean().optional().describe("Pies/donuts: convert absolute values to percentages."),
  donut_hole_size: z.number().min(10).max(90).optional().describe("Donuts: inner radius in % (default 50)."),
  pie_size: z
    .number()
    .min(30)
    .max(100)
    .optional()
    .describe("Pies/donuts: size in % of the width (default 75)."),
  // ---------------------------------------------------------------- tables
  table: z
    .object({
      bars: z.array(col).optional().describe("Columns shown as mini bar charts."),
      sparklines: z
        .object({
          columns: z.array(col).min(2),
          type: z.enum(["line", "columns"]).optional(),
          title: z.string().optional(),
        })
        .optional()
        .describe("Columns (e.g. one per year) drawn as a tiny chart in the first of them."),
      flags: z.array(col).optional().describe("Columns with :de:-style codes shown as flags."),
      hide_on_mobile: z.array(col).optional(),
      cell_colors: z
        .record(
          z.string(),
          z.object({
            by: col.describe("Column with the categories."),
            hide_by: z
              .boolean()
              .optional()
              .describe(
                "Hide the category column from readers. (hide_columns would remove it from the data and the colors with it.)",
              ),
            text: z.record(z.string(), z.string()).optional().describe("Text color per category value."),
            background: z
              .record(z.string(), z.string())
              .optional()
              .describe("Cell background per category value."),
          }),
        )
        .optional()
        .describe(
          "Color the cells of a column by the categories of another column, e.g. {'Change': {by: 'Trend', text: {down: '#c71e1d'}, background: {down: '#f9d6d5'}}} (party colors, status cells).",
        ),
      min_width: z
        .record(z.string(), z.number().int().min(10).max(600))
        .optional()
        .describe("Minimum column width in px."),
      heatmap: z
        .object({ hide_values: z.boolean().optional(), value_tooltips: z.boolean().optional() })
        .optional()
        .describe("With style.color_scale: hide cell values (show them in tooltips)."),
      markdown: z
        .boolean()
        .optional()
        .describe("Render **bold**, [links](…), ![images](…) and ^small^ in cells."),
      search: z.boolean().optional(),
      per_page: z.number().int().min(1).max(200).optional().describe("Rows per page (turns pagination on)."),
      sticky_first_column: z.boolean().optional(),
      merge_empty_headers: z
        .boolean()
        .optional()
        .describe("Merge columns with an empty header into the column to their left (double headers)."),
      rows: z
        .array(
          z.object({
            row: z
              .union([z.string(), z.number().int().min(0)])
              .describe("Row to style: its first-column label (HTML ignored) or 0-based index."),
            pin: z
              .enum(["top", "bottom"])
              .optional()
              .describe(
                "Keep the row at the top/bottom when readers sort or page (totals, section headers).",
              ),
            bold: z.boolean().optional(),
            italic: z.boolean().optional(),
            color: z.string().optional().describe("Text color."),
            background: z
              .string()
              .optional()
              .describe("Row background, e.g. '#f1f1f1' for a section header."),
            size: z.number().min(0.5).max(2).optional().describe("Font size factor (1 = normal)."),
            border_top: z.enum(["none", "1px", "2px", "3px"]).optional(),
            border_bottom: z.enum(["none", "1px", "2px", "3px"]).optional(),
          }),
        )
        .max(200)
        .optional()
        .describe("Row styles: pinned rows, section headers, highlighted rows, separators."),
      columns: z
        .record(
          z.string(),
          z.object({
            align: z.enum(["auto", "left", "center", "right"]).optional(),
            width: z
              .number()
              .min(0.05)
              .max(1)
              .optional()
              .describe("Fixed width as a share of the table width."),
            bold: z.boolean().optional(),
            italic: z.boolean().optional(),
            sortable: z.boolean().optional().describe("Readers can sort by this column (default true)."),
            border_left: z.enum(["none", "1px", "2px", "3px"]).optional(),
            border_right: z.enum(["none", "1px", "2px", "3px"]).optional(),
          }),
        )
        .optional()
        .describe("Column styles: alignment, fixed width, bold, sorting, separators."),
    })
    .optional()
    .describe("Tables: mini bars, sparklines, flags, mobile columns, search and pagination."),
  // ---------------------------------------------------------------- all types
  hide_title: z
    .boolean()
    .optional()
    .describe("Hide the title but keep it for search (e.g. when the article has a headline)."),
  share_buttons: z.boolean().optional().describe("Show social share buttons."),
};

/** Cell text without HTML tags and Markdown emphasis, for matching row labels. */
function plain(cell: string): string {
  return stripTags(cell)
    .replace(/\*\*|__/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Replaces each `<…>` tag with a space, exactly like `cell.replace(/<[^>]*>/g, " ")`, in one
 * linear pass: that regex rescans to the end of the string from every unclosed `<` (quadratic).
 */
function stripTags(cell: string): string {
  let out = "";
  let from = 0;
  for (;;) {
    const open = cell.indexOf("<", from);
    if (open < 0) break;
    const close = cell.indexOf(">", open + 1);
    if (close < 0) break;
    out += `${cell.slice(from, open)} `;
    from = close + 1;
  }
  return out + cell.slice(from);
}

type ExtraStyle = { [K in keyof typeof extraStyleFields]?: z.infer<(typeof extraStyleFields)[K]> };

interface Patch {
  visualize: Record<string, unknown>;
  describe: Record<string, unknown>;
  axes: Record<string, unknown>;
}

const LINE_WIDTH = {
  thin: "style0",
  medium: "style1",
  thick: "style2",
  thinnest: "style3",
  invisible: "invisible",
};
// Rendered and checked 2026-11-30: style1 = dots, style2 = short dashes, style3 = long dashes.
const DASH = { solid: "style0", dashed: "style2", dotted: "style1" };
const SYMBOL = {
  circle: "symbolCircle",
  square: "symbolSquare",
  diamond: "symbolDiamond",
  triangle: "symbolTriangle",
  cross: "symbolCross",
  star: "symbolStar",
  wye: "symbolWye",
};
const REGRESSION = {
  linear: "linear",
  quadratic: "polynomial-2",
  cubic: "polynomial-3",
  exponential: "exponential",
  logarithmic: "logarithmic",
  power: "power",
};
const PANEL_SORT = {
  start: "start",
  end: "end",
  difference: "diff",
  change: "change",
  range: "range",
  title: "title",
};

/** Datawrapper sorts panels with several lines by one of them and not at all without `series`. */
export function sortSeries(groups: PanelGroups, current: Record<string, unknown>): string | undefined {
  const cur = (current.sort as { series?: unknown } | undefined)?.series;
  return typeof cur === "string" && groups.series.includes(cur) ? cur : groups.series[0];
}

export function applyExtraStyle(
  typeId: string,
  style: ExtraStyle,
  data: NormalizedData | undefined,
  warnings: string[],
  current: Record<string, unknown>,
  p: Patch,
  h: {
    has: (k: string) => boolean;
    objectWith: (k: string, patch: Record<string, unknown>) => Record<string, unknown>;
    family: string | undefined;
    groups?: PanelGroups | null;
    /** style.number_format, the chart-wide format. */
    numberFormat?: string;
  },
): void {
  const v = p.visualize;
  const { family, groups } = h;
  const headers = data?.headers ?? [];
  const known = (field: string, cols: string[]) => {
    if (!data) return cols;
    const missing = cols.filter((c) => !headers.includes(c));
    if (missing.length)
      warnings.push(
        `style.${field}: ${missing.map((c) => `"${c}"`).join(", ")} not found in the columns (${headers.join(", ")}).`,
      );
    return cols.filter((c) => headers.includes(c));
  };
  /** Panel names: value columns, or the values of the panel column in grouped data. */
  const knownPanels = (field: string, names: string[]) => {
    if (!groups) return known(field, names);
    const missing = names.filter((n) => !groups.panels.includes(n));
    if (missing.length)
      warnings.push(
        `style.${field}: ${missing.map((n) => `"${n}"`).join(", ")} is not a panel (values of "${groups.group}": ${groups.panels.slice(0, 20).join(", ")}${groups.panels.length > 20 ? ", …" : ""}).`,
      );
    return names.filter((n) => groups.panels.includes(n));
  };
  const unsupported = (field: string) =>
    warnings.push(`style.${field} is not supported by ${typeId}; ignored.`);
  const isBars = family === "bars";
  const isDots = family === "dots";
  const isColumns = family === "columns";
  const lines = () => {
    const cur = keyed(current.lines as Record<string, Record<string, unknown>>);
    const next = keyed(v.lines as Record<string, Record<string, unknown>>);
    v.lines = next;
    return (c: string) => (next[c] ??= { ...(cur[c] ?? {}) });
  };

  // ---------------------------------------------------------------- bars & columns
  if (style.overlays) {
    if (!(isBars || isColumns) || typeId === "d3-bars-bullet") unsupported("overlays");
    else {
      v.overlays = style.overlays.flatMap((o) => {
        const cols = o.type === "value" ? [o.column ?? o.to ?? ""] : [o.from ?? "", o.to ?? ""];
        if (cols.some((c) => !c)) {
          warnings.push(
            `style.overlays: a ${o.type} overlay needs ${o.type === "value" ? "`column`" : "`from` and `to`"}; skipped.`,
          );
          return [];
        }
        if (known("overlays", cols).length !== cols.length) return [];
        return [
          {
            id: annotationId(),
            type: o.type,
            from: o.type === "value" ? "--zero-baseline--" : o.from,
            to: o.type === "value" ? cols[0] : o.to,
            title: o.title ?? (o.type === "value" ? cols[0] : `${o.from}–${o.to}`),
            color: o.color ?? "#333333",
            opacity: o.opacity ?? (o.type === "value" ? 1 : 0.35),
            pattern: o.pattern ?? "solid",
            labelDirectly: o.label_directly ?? true,
            showInColorKey: o.in_legend ?? true,
            invisible: false,
          },
        ];
      });
      // Hidden columns (column_format ignore) are gone for overlays too (verified live).
    }
  }
  if (style.totals !== undefined) {
    const on = style.totals !== false;
    if (typeId === "d3-bars-stacked") {
      v["totals-labels"] = on;
      if (typeof style.totals === "string") v["totals-labels-position"] = style.totals;
    } else if (typeId === "stacked-column-chart") v.totalsLabels = on;
    else unsupported("totals");
  }
  if (style.group_by) {
    if (!(isBars || isDots)) unsupported("group_by");
    else if (known("group_by", [style.group_by]).length) {
      p.axes.groups = style.group_by;
      v["group-by-column"] = true;
      v["show-group-labels"] = true;
    }
  }
  if (style.color_by) {
    if (family === "scatter") {
      if (known("color_by", [style.color_by]).length) p.axes.color = style.color_by;
    } else if (!(isBars || isDots)) unsupported("color_by");
    else if (known("color_by", [style.color_by]).length) {
      p.axes.colors = style.color_by;
      v["color-by-column"] = true;
      v["show-color-key"] = true;
    }
  }
  if (style.value_label_position) {
    const pos = style.value_label_position;
    if (isColumns && ["inside", "outside", "below"].includes(pos))
      v.valueLabels = h.objectWith("valueLabels", { ...((v.valueLabels as object) ?? {}), placement: pos });
    else if (isBars && (pos === "left" || pos === "right")) v["value-label-alignment"] = pos;
    else warnings.push(`style.value_label_position "${pos}" is not supported by ${typeId}; ignored.`);
  }
  if (style.label_position) {
    const pos = style.label_position;
    if (pos === "above" && isBars) v["block-labels"] = true;
    else if ((pos === "left" || pos === "right") && (isBars || isDots)) {
      v["label-alignment"] = pos;
      if (isBars) v["block-labels"] = false;
    } else if (pos === "direct" && (typeId === "d3-range-plot" || typeId === "d3-arrow-plot"))
      v["label-alignment"] = "direct";
    else warnings.push(`style.label_position "${pos}" is not supported by ${typeId}; ignored.`);
  }
  if (style.bar_thickness) {
    if (isBars) v.thick = style.bar_thickness === "thick";
    else if (typeId === "d3-arrow-plot") v["thick-arrows"] = style.bar_thickness === "thick";
    else unsupported("bar_thickness");
  }
  if (style.bar_gap !== undefined) {
    if (isColumns) v["bar-padding"] = style.bar_gap;
    else unsupported("bar_gap");
  }
  if (style.mirror !== undefined) {
    if (typeId === "d3-bars-split") v["mirror-bars"] = style.mirror;
    else unsupported("mirror");
  }
  if (style.independent_scales !== undefined) {
    const is = style.independent_scales;
    if (typeId === "d3-bars-split") v["independent-scales"] = is !== false;
    else if (typeId === "multiple-lines" || typeId === "multiple-columns") {
      // The object form only where it adds something: older multiple-columns runtimes read any
      // object as "on" (QUIRK-039).
      // A chart that already has the object keeps its other fields (extendToZero, rounded).
      if (
        typeId === "multiple-lines" &&
        (typeof is === "object" ||
          (!!current.independentYScales && typeof current.independentYScales === "object"))
      )
        v.independentYScales = h.objectWith("independentYScales", {
          enabled: is !== false,
          ...(typeof is === "object" && is.extend_to_zero !== undefined
            ? { extendToZero: is.extend_to_zero }
            : {}),
        });
      else {
        if (typeof is === "object" && is.extend_to_zero !== undefined)
          warnings.push("style.independent_scales.extend_to_zero: only multiple-lines has it; ignored.");
        v.independentYScales = is !== false;
      }
      if (is !== false)
        warnings.push(
          "style.independent_scales: panels can no longer be compared by height; custom ranges, ticks and log scale are turned off.",
        );
    } else unsupported("independent_scales");
  }
  if (style.flags !== undefined) {
    if (isBars || isDots) {
      const st = typeof style.flags === "string" ? style.flags : "4x3";
      v["replace-flags"] = { enabled: style.flags !== false, style: st };
    } else if (typeId !== "tables") unsupported("flags");
  }

  // ---------------------------------------------------------------- lines
  if (style.ridgeline && typeId !== "d3-lines") unsupported("ridgeline");
  if (style.area_fills || style.band) {
    if (typeId === "multiple-lines" && !groups)
      warnings.push(
        `style.${style.band ? "band" : "area_fills"} is not supported by multiple-lines with one line per panel; ignored. Use grouped data (columns: date, panel, then one column per line).`,
      );
    else if (typeId !== "d3-lines" && !groups) unsupported(style.band ? "band" : "area_fills");
    else {
      const fills = [...(style.area_fills ?? [])];
      if (style.band)
        fills.push({
          from: style.band.lower,
          to: style.band.upper,
          color: style.band.color,
          opacity: style.band.opacity ?? 0.2,
        });
      const ok = fills.filter(
        (f) =>
          known("area_fills", [f.from, ...(f.to === "zero" ? [] : [f.to])]).length ===
          (f.to === "zero" ? 1 : 2),
      );
      // A fill between the same two lines replaces the old one; drawn twice it would be darker.
      const same = (f: { from: string; to: string }, o: { from?: unknown; to?: unknown }) =>
        o.from === f.from && o.to === (f.to === "zero" ? "--zero-baseline--" : f.to);
      const cur = (
        Array.isArray(current["custom-area-fills"])
          ? (current["custom-area-fills"] as { from?: unknown; to?: unknown }[])
          : []
      ).filter((o) => !ok.some((f) => same(f, o)));
      v["custom-area-fills"] = [
        ...cur,
        ...ok.map((f) => ({
          id: annotationId(),
          from: f.from,
          to: f.to === "zero" ? "--zero-baseline--" : f.to,
          color: f.color ?? "#cccccc",
          opacity: f.opacity ?? 0.3,
          colorNegative: f.negative_color ?? f.color ?? "#cccccc",
          useMixedColors: !!f.negative_color,
          interpolation:
            f.interpolation === "curved"
              ? "monotone-x"
              : f.interpolation === "step-after" || f.interpolation === "step-before"
                ? f.interpolation
                : "linear",
        })),
      ];
      if (style.band && ok.length) {
        const line = lines();
        for (const c of [style.band.lower, style.band.upper]) {
          Object.assign(line(c), {
            width: "invisible",
            directLabel: false,
            colorKey: false,
            valueLabels: { enabled: false },
            // An invisible line still draws its symbols (style.line_symbols covers every column).
            ...(line(c).symbols ? { symbols: { ...(line(c).symbols as object), enabled: false } } : {}),
          });
        }
      }
    }
  }
  if (style.series_styles) {
    if (family !== "lines") unsupported("series_styles");
    else {
      const line = lines();
      for (const [c, st] of Object.entries(style.series_styles)) {
        if (!known("series_styles", [c]).length) continue;
        const l = line(c);
        if (st.width) l.width = LINE_WIDTH[st.width];
        if (st.dash) l.dash = st.dash === "solid" ? null : DASH[st.dash];
        if (st.symbols)
          l.symbols = {
            enabled: st.symbols !== "none",
            on: st.symbols === "none" ? "every" : st.symbols,
            size: 3,
          };
        if (st.label) {
          l.directLabel = st.label === "direct";
          l.colorKey = st.label === "legend";
        }
        if (st.connect_gaps !== undefined) l.connectMissingPoints = st.connect_gaps;
        if (st.symbol_style || st.symbol_size !== undefined)
          l.symbols = {
            enabled: true,
            on: "every",
            ...((l.symbols as object) ?? {}),
            ...(st.symbol_style ? { style: st.symbol_style === "hollow" ? "hollow" : "fill" } : {}),
            size: st.symbol_size ?? (st.symbol_style === "hollow" ? 6 : 3),
          };
        if (st.value_labels !== undefined) {
          const vl = st.value_labels;
          l.valueLabels = {
            ...((l.valueLabels as object) ?? {}),
            enabled: vl !== false,
            ...(typeof vl === "object" && vl.max !== undefined ? { maxInnerLabels: vl.max } : {}),
            ...(typeof vl === "object" && vl.last_outside !== undefined
              ? { lastValueOutside: vl.last_outside }
              : {}),
          };
        }
      }
    }
  }
  if (style.connect_gaps !== undefined) {
    if (typeId !== "d3-lines" && typeId !== "multiple-lines") unsupported("connect_gaps");
    else {
      v.connectMissingPoints = style.connect_gaps;
      // The per-line setting wins in Datawrapper, so set it on every known value column as well.
      const line = lines();
      for (const c of (data?.kind === "inline" ? data.columns.slice(1) : []).filter(
        (c) => c.type === "number",
      ))
        if (style.series_styles?.[c.name]?.connect_gaps === undefined)
          line(c.name).connectMissingPoints = style.connect_gaps;
    }
  }
  if (style.x_ticks) {
    if (family === "scatter")
      v["x-axis"] = h.objectWith("x-axis", { ...((v["x-axis"] as object) ?? {}), ticks: style.x_ticks });
    else if (h.has("custom-ticks-x")) v["custom-ticks-x"] = style.x_ticks.join(",");
    else unsupported("x_ticks");
  }
  if (style.panels) {
    if (typeId !== "multiple-lines" && typeId !== "multiple-columns") unsupported("panels");
    else {
      const pn = style.panels;
      if (pn.min_width !== undefined) {
        v.gridLayout = "minimumWidth";
        v.gridColumnMinWidth = pn.min_width;
      } else if (pn.per_row !== undefined) {
        v.gridLayout = "fixedCount";
        v.gridColumnCount = pn.per_row;
      }
      if (pn.per_row_mobile !== undefined) v.gridColumnCountMobile = pn.per_row_mobile;
      if (pn.sort_series && !groups)
        warnings.push("style.panels.sort_series needs grouped data (several lines per panel); ignored.");
      const sortBySeries =
        groups && pn.sort_series && known("panels.sort_series", [pn.sort_series]).length
          ? pn.sort_series
          : undefined;
      if (pn.sort_by || pn.reverse !== undefined || sortBySeries)
        v.sort = {
          ...((current.sort as object) ?? {}),
          ...((v.sort as object) ?? {}),
          enabled: true,
          ...(pn.sort_by ? { by: PANEL_SORT[pn.sort_by] } : {}),
          ...(pn.reverse !== undefined ? { reverse: pn.reverse } : {}),
          ...(groups ? { series: sortBySeries ?? sortSeries(groups, current) } : {}),
        };
      if (pn.labels_all_panels !== undefined) {
        v.xGridLabelAllColumns = pn.labels_all_panels;
        v.yGridLabelAllColumns = pn.labels_all_panels;
      }
      if (pn.formats && !groups)
        warnings.push(
          "style.panels.formats needs grouped data (several lines per panel); ignored. Use style.number_columns for a format per column.",
        );
      if (pn.repeat || pn.hide || pn.titles || pn.formats) {
        const curPanels = keyed(current.panels as Record<string, Record<string, unknown>>);
        const panels = keyed<Record<string, unknown>>();
        const panel = (c: string) => (panels[c] ??= { ...(curPanels[c] ?? {}) });
        const hide = (c: string) => Object.assign(panel(c), { showOnDesktop: false, showOnMobile: false });
        if (pn.repeat && typeId !== "multiple-lines")
          warnings.push("style.panels.repeat needs multiple-lines; ignored.");
        else if (pn.repeat && groups)
          warnings.push(
            "style.panels.repeat: with grouped data every value column is drawn in every panel already; ignored. Style the reference line with series_styles and series_colors.",
          );
        else if (pn.repeat) {
          const line = lines();
          for (const rp of pn.repeat) {
            if (!known("panels.repeat", [rp.column]).length) continue;
            line(rp.column).repeat = {
              enabled: true,
              color: rp.color ?? "#999999",
              dash: DASH[rp.dash ?? "solid"],
              width: LINE_WIDTH[rp.width ?? "medium"],
              showInLegend: rp.in_legend ?? true,
            };
            if (!rp.own_panel) hide(rp.column);
          }
        }
        for (const c of knownPanels("panels.hide", pn.hide ?? [])) hide(c);
        for (const [c, title] of Object.entries(pn.titles ?? {}))
          if (knownPanels("panels.titles", [c]).length) panel(c).title = title;
        for (const [c, f] of groups ? Object.entries(pn.formats ?? {}) : []) {
          if (!knownPanels("panels.formats", [c]).length) continue;
          // The override replaces the chart's format as a whole, so carry the chart's format over.
          const numberFormat = f.number_format ?? h.numberFormat;
          Object.assign(panel(c), {
            overrideFormat: true,
            ...(f.prepend !== undefined ? { prepend: f.prepend } : {}),
            ...(f.append !== undefined ? { append: f.append } : {}),
            ...(numberFormat ? { numberFormat } : {}),
          });
        }
        if (Object.keys(panels).length) v.panels = panels;
      }
    }
  }

  // ---------------------------------------------------------------- scatter
  const scatterOnly = (field: string) => {
    if (family === "scatter") return true;
    unsupported(field);
    return false;
  };
  if (style.trend_line !== undefined && scatterOnly("trend_line")) {
    const tl = style.trend_line;
    if (tl === false) v.regression = false;
    else if (typeof tl === "string") {
      v.regression = true;
      v["regression-method"] = REGRESSION[tl];
    } else {
      v.regression = true;
      v["regression-method"] = "custom";
      v["custom-line"] = { "pt-from": tl.from, "pt-to": tl.to, unlimited: tl.unlimited ?? false };
    }
  }
  if (style.custom_lines && scatterOnly("custom_lines")) {
    v["custom-lines"] = style.custom_lines
      .map((l) => {
        const geo =
          l.y !== undefined
            ? `y=${l.y}`
            : l.x !== undefined
              ? `x=${l.x}`
              : l.points
                ? l.points.flat().join(",")
                : (l.fn ?? "");
        if (!geo) {
          warnings.push("style.custom_lines: each line needs y, x, points or fn; skipped one.");
          return "";
        }
        const flags = [
          l.color ? `@color:${l.color}` : "",
          l.stroke ? `@stroke:${l.stroke}` : "",
          l.opacity !== undefined ? `@opacity:${l.opacity}` : "",
          l.width !== undefined ? `@width:${l.width}` : "",
          l.style === "dashed" ? "@dashed" : l.style === "dotted" ? "@dotted" : "",
        ].filter(Boolean);
        return [geo, ...flags].join(" ");
      })
      .filter(Boolean)
      .join("\n");
  }
  if (style.symbols && scatterOnly("symbols")) {
    const sy = style.symbols;
    if (sy.opacity !== undefined) v.opacity = sy.opacity;
    if (sy.outline !== undefined) v.outlines = sy.outline;
    if (sy.size !== undefined) v["fixed-size"] = sy.size;
    if (sy.max_size !== undefined) v["max-size"] = sy.max_size;
    if (sy.shape) v["fixed-symbol"] = SYMBOL[sy.shape];
  }
  if (style.size_legend !== undefined && scatterOnly("size_legend")) {
    v["show-size-legend"] = style.size_legend !== false;
    if (style.size_legend && style.size_legend.title !== undefined) {
      v["size-legend-title"] = style.size_legend.title;
      v["size-legend-title-enabled"] = style.size_legend.title !== "";
    }
    if (typeof style.size_legend === "object" && style.size_legend.position)
      v["size-legend-position"] = style.size_legend.position;
    if (typeof style.size_legend === "object") {
      const sl = style.size_legend;
      if (sl.layout) v["size-legend-type"] = sl.layout;
      if (sl.values) {
        v["size-legend-values-setting"] = "custom";
        v["size-legend-values"] = sl.values;
      }
      if (sl.format) v["size-legend-label-format"] = sl.format;
      if (sl.label_position) v["size-legend-label-position"] = sl.label_position;
    }
  }
  if (style.axis_position && scatterOnly("axis_position")) {
    if (style.axis_position.x) v["x-pos"] = style.axis_position.x;
    if (style.axis_position.y) v["y-pos"] = style.axis_position.y;
  }
  if (style.labels && scatterOnly("labels")) {
    if (style.labels.always) v["add-labels"] = style.labels.always;
    if (style.labels.auto !== undefined) v["auto-labels"] = style.labels.auto;
  }

  // ---------------------------------------------------------------- pies & donuts
  const piesOnly = (field: string) => {
    if (family === "pies" && typeId !== "election-donut-chart") return true;
    unsupported(field);
    return false;
  };
  if (style.group_slices && piesOnly("group_slices")) {
    v.group = h.objectWith("group", {
      num_slices: style.group_slices.max,
      ...(style.group_slices.label !== undefined ? { text: style.group_slices.label } : {}),
      ...(style.group_slices.color !== undefined ? { color: style.group_slices.color } : {}),
    });
    // Datawrapper applies group.color only with color-by-column, like color-category.map.
    if (style.group_slices.color !== undefined) v["color-by-column"] = true;
  }
  const election = typeId === "election-donut-chart";
  if (style.majority_line !== undefined) {
    if (!election) unsupported("majority_line");
    else {
      const ml = style.majority_line;
      v.majorityLine = h.objectWith("majorityLine", {
        enabled: ml !== false,
        ...(typeof ml === "object" && ml.label !== undefined
          ? { label: ml.label, showLabel: ml.label !== "" }
          : {}),
        ...(typeof ml === "object" && ml.value !== undefined ? { showValue: ml.value } : {}),
      });
    }
  }
  if (style.semicircle !== undefined) {
    if (!election) unsupported("semicircle");
    else v["donut-shape"] = style.semicircle ? "semicircle" : "extended-arc";
  }
  if (style.slice_labels && election) {
    if (style.slice_labels === "outside")
      warnings.push(
        "style.slice_labels: election donuts label inside the slices or not at all; 'outside' ignored.",
      );
    else {
      v.label_text_slices = style.slice_labels === "inside";
      if (style.slice_labels === "none") v.label_values_slices = false;
    }
  }
  if (style.center_label !== undefined) {
    if (!/donut/.test(typeId) || typeId === "election-donut-chart") unsupported("center_label");
    else if (style.center_label === false)
      v.donut_center_label = h.objectWith("donut_center_label", { enabled: false });
    else {
      const cl = style.center_label;
      const type = cl.type ?? (cl.text ? "custom" : "total");
      v.donut_center_label = h.objectWith("donut_center_label", {
        enabled: true,
        type,
        ...(type === "custom" ? { custom_text: cl.text ?? "" } : cl.text ? { total_text: cl.text } : {}),
      });
    }
  }
  if (style.slice_labels && !election && piesOnly("slice_labels")) {
    v.inside_labels = h.objectWith("inside_labels", { enabled: style.slice_labels === "inside" });
    v.outside_labels = h.objectWith("outside_labels", { enabled: style.slice_labels === "outside" });
    if (style.slice_labels === "outside")
      warnings.push("style.slice_labels 'outside' replaces the color key (Datawrapper hides it).");
  }
  if (style.as_percent !== undefined && piesOnly("as_percent")) v.show_percent = style.as_percent;
  if (style.donut_hole_size !== undefined) {
    if (/donut/.test(typeId) && typeId !== "election-donut-chart") v.donut_hole_size = style.donut_hole_size;
    else unsupported("donut_hole_size");
  }
  if (style.pie_size !== undefined && piesOnly("pie_size"))
    v.pie_size = h.objectWith("pie_size", { inside_labels: style.pie_size });

  // ---------------------------------------------------------------- tables
  if (style.table || (style.flags !== undefined && typeId === "tables")) {
    if (typeId !== "tables") unsupported("table");
    else {
      const t = style.table ?? {};
      const columns = keyed(v.columns as Record<string, Record<string, unknown>>);
      const curCols = keyed(current.columns as Record<string, Record<string, unknown>>);
      const column = (c: string) => (columns[c] ??= { ...(curCols[c] ?? {}) });
      for (const c of known("table.bars", t.bars ?? [])) column(c).showAsBar = true;
      if (t.sparklines) {
        const cols = known("table.sparklines", t.sparklines.columns);
        if (cols.length >= 2) {
          // Every column of the tiny chart carries the setting; Datawrapper merges neighbours.
          for (const c of cols) {
            const cc = column(c);
            cc.sparkline = {
              ...((cc.sparkline as object) ?? {}),
              enabled: true,
              type: t.sparklines.type ?? "line",
              ...(t.sparklines.title !== undefined ? { title: t.sparklines.title } : {}),
            };
          }
          warnings.push(
            "style.table.sparklines: tiny charts have no tooltips; put the key values in their own columns. Two sparklines side by side need an empty spacer column (blank header) between them.",
          );
        }
      }
      const flagCols = t.flags ?? (style.flags ? [headers[0] ?? ""] : []);
      const flagStyle = typeof style.flags === "string" ? style.flags : undefined;
      for (const c of known("table.flags", flagCols.filter(Boolean))) {
        column(c).replaceFlags = style.flags !== false;
        if (flagStyle) column(c).flagStyle = flagStyle;
      }
      for (const c of known("table.hide_on_mobile", t.hide_on_mobile ?? [])) column(c).showOnMobile = false;
      for (const [c, cc] of Object.entries(t.cell_colors ?? {})) {
        if (!known("table.cell_colors", [c]).length || !known("table.cell_colors.by", [cc.by]).length)
          continue;
        if (!cc.text && !cc.background) {
          warnings.push(`style.table.cell_colors["${c}"]: set text and/or background colors per category.`);
          continue;
        }
        Object.assign(column(c), {
          customColor: true,
          customColorBy: cc.by,
          ...(cc.text ? { customColorText: cc.text } : {}),
          ...(cc.background ? { customColorBackground: cc.background } : {}),
        });
        if (cc.hide_by) Object.assign(column(cc.by), { showOnDesktop: false, showOnMobile: false });
      }
      for (const [c, w] of Object.entries(t.min_width ?? {}))
        if (known("table.min_width", [c]).length) column(c).minWidth = w;
      if (Object.keys(columns).length) v.columns = columns;
      if (t.heatmap) {
        v.heatmap = h.objectWith("heatmap", {
          ...((v.heatmap as object) ?? {}),
          ...(t.heatmap.hide_values !== undefined ? { hideValues: t.heatmap.hide_values } : {}),
          ...(t.heatmap.value_tooltips !== undefined ? { valueTooltips: t.heatmap.value_tooltips } : {}),
        });
      }
      if (t.markdown !== undefined) v.markdown = t.markdown;
      if (t.search !== undefined) v.searchable = t.search;
      if (t.per_page !== undefined) {
        v.perPage = t.per_page;
        v.pagination = h.objectWith("pagination", { enabled: true });
      }
      if (t.rows?.length) {
        const rows = { ...((current.rows as Record<string, Record<string, unknown>>) ?? {}) };
        const labels = (data?.rows ?? []).map((r) => plain(r[0] ?? ""));
        let lowerLabels: string[] | undefined;
        for (const r of t.rows) {
          let idx = typeof r.row === "number" ? r.row : labels.indexOf(plain(r.row));
          if (idx < 0 && typeof r.row === "string") {
            const needle = plain(r.row).toLowerCase();
            lowerLabels ??= labels.map((l) => l.toLowerCase());
            idx = lowerLabels.findIndex((l) => l.startsWith(needle));
          }
          if (idx < 0 || (data && idx >= labels.length)) {
            warnings.push(
              `style.table.rows: row ${JSON.stringify(r.row)} not found (first column: ${labels
                .slice(0, 5)
                .map((l) => `"${l.slice(0, 30)}"`)
                .join(", ")}${labels.length > 5 ? ", …" : ""}).`,
            );
            continue;
          }
          const key = `row-${idx}`;
          const cur = rows[key] ?? {};
          const curStyle = (cur.style as Record<string, unknown>) ?? {};
          rows[key] = {
            ...cur,
            style: {
              ...curStyle,
              ...(r.bold !== undefined ? { bold: r.bold } : {}),
              ...(r.italic !== undefined ? { italic: r.italic } : {}),
              ...(r.color ? { color: r.color } : {}),
              ...(r.background ? { background: r.background } : {}),
              ...(r.size !== undefined ? { fontSize: r.size } : {}),
            },
            ...(r.pin ? { moveTo: r.pin, moveRow: true } : {}),
            ...(r.border_top ? { borderTop: r.border_top, borderTopColor: "#333333" } : {}),
            ...(r.border_bottom ? { borderBottom: r.border_bottom, borderBottomColor: "#333333" } : {}),
          };
        }
        v.rows = rows;
      }
      for (const [c, o] of Object.entries(t.columns ?? {})) {
        if (!known("table.columns", [c]).length) continue;
        const cc = column(c);
        const st = { ...((cc.style as Record<string, unknown>) ?? {}) };
        if (o.bold !== undefined) st.bold = o.bold;
        if (o.italic !== undefined) st.italic = o.italic;
        if (o.bold !== undefined || o.italic !== undefined) cc.style = st;
        if (o.align) cc.alignment = o.align;
        if (o.width !== undefined) {
          cc.fixedWidth = true;
          cc.width = o.width;
        }
        if (o.sortable !== undefined) cc.sortable = o.sortable;
        if (o.border_left) cc.borderLeft = o.border_left;
        if (o.border_right) cc.borderRight = o.border_right;
      }
      if (Object.keys(columns).length) v.columns = columns;
      if (t.sticky_first_column !== undefined) v.firstColumnIsSticky = t.sticky_first_column;
      if (t.merge_empty_headers !== undefined) v.mergeEmptyCells = t.merge_empty_headers;
    }
  }

  // ---------------------------------------------------------------- all types
  if (style.hide_title !== undefined) p.describe["hide-title"] = style.hide_title;
  if (style.share_buttons !== undefined)
    v.sharing = h.objectWith("sharing", { enabled: style.share_buttons });
}
