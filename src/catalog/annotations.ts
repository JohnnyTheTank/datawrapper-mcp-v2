/**
 * Friendly annotation input → Datawrapper's full text/range annotation objects.
 * Shapes mirror what the Datawrapper editor stores (positions as strings, dates as YYYY/MM/DD,
 * `yAxis: "y"`, complete connectorLine/pattern objects).
 */
import * as z from "zod/v4";
import type { NormalizedData } from "../data/normalize.js";

const pos = z.union([z.number(), z.string()]);
// Like text annotations: 'hide' = desktop only, 'only' = mobile only.
const shownOn = z.enum(["show", "hide", "only"]).optional();

export const annotationSchema = z.discriminatedUnion("type", [
  z
    .object({
      type: z.literal("text"),
      text: z.string().min(1).describe("Annotation text. Supports <b>, <i>, <br>."),
      x: pos
        .optional()
        .describe("X position in data units: a date ('2020-03-15', '2020'), number, or category label."),
      y: pos
        .optional()
        .describe("Y position in data units (number). Bar charts: the category label (row) to attach to."),
      lon: z
        .number()
        .min(-180)
        .max(180)
        .optional()
        .describe("Choropleth/symbol maps: longitude of the anchor point (instead of x)."),
      lat: z
        .number()
        .min(-90)
        .max(90)
        .optional()
        .describe("Choropleth/symbol maps: latitude of the anchor point (instead of y)."),
      align: z
        .enum(["tl", "tc", "tr", "ml", "mc", "mr", "bl", "bc", "br"])
        .optional()
        .describe("Anchor of the text box (default 'mc')."),
      dx: z
        .number()
        .optional()
        .describe("Pixel offset of the text from the anchor point (x; positive = right)."),
      dy: z
        .number()
        .optional()
        .describe(
          "Pixel offset (y; negative = up). Anchor x/y at the true data value and move the text with dx/dy; with an offset, enable `arrow` to point at the data.",
        ),
      arrow: z
        .union([
          z.boolean(),
          z.object({
            curve: z.enum(["straight", "curveRight", "curveLeft"]).optional().describe("Default straight."),
            head: z
              .union([z.enum(["lines", "triangle"]), z.literal(false)])
              .optional()
              .describe("Default 'lines'."),
            stroke: z
              .union([z.literal(1), z.literal(2), z.literal(3)])
              .optional()
              .describe("Line width (default 1)."),
            circle: z.boolean().optional().describe("Circle around the target point."),
            circle_radius: z.number().min(2).max(50).optional().describe("Circle radius in px (default 15)."),
            padding: z
              .number()
              .min(0)
              .max(20)
              .optional()
              .describe("Gap between arrow end and target (default 4)."),
            inherit_color: z.boolean().optional().describe("Arrow in the text color."),
          }),
        ])
        .optional()
        .describe("Connector line/arrow from the text to the data point (true or styling options)."),
      underline: z.boolean().optional(),
      color: z.string().optional(),
      size: z.number().min(8).max(40).optional().describe("Font size in px (default 14)."),
      bold: z.boolean().optional(),
      italic: z.boolean().optional(),
      width: z
        .number()
        .min(5)
        .max(100)
        .optional()
        .describe("Text box width in % of the chart width (default 20)."),
      background: z.boolean().optional().describe("Halo/background behind the text for readability."),
      mobile: z
        .enum(["show", "hide", "fallback", "only"])
        .optional()
        .describe(
          "'fallback' (default) moves the text into a footnote on small screens; 'hide' shows it on desktop only; 'only' on mobile only (pair a long desktop text with a short mobile one).",
        ),
      plot: z.string().optional().describe("Small multiples: name of the panel the annotation belongs to."),
    })
    .describe("A text label on the chart."),
  z
    .object({
      type: z.literal("range"),
      axis: z
        .enum(["x", "y"])
        .describe("'x' = vertical band over a period/range of x; 'y' = horizontal band over a value range."),
      from: pos,
      to: pos,
      color: z.string().optional().describe("Default '#989898'."),
      opacity: z.number().min(0).max(100).optional().describe("0–100 (default 25)."),
      pattern: z
        .enum(["solid", "diagonal-up", "diagonal-down"])
        .optional()
        .describe("Stripes mark forecasts or provisional data (default solid)."),
      label: z
        .string()
        .optional()
        .describe("Optional text; creates a matching text annotation (range annotations have no text)."),
      mobile: shownOn,
      plot: z.string().optional(),
    })
    .describe("A shaded range (e.g. a recession period)."),
  z
    .object({
      type: z.literal("line"),
      axis: z
        .enum(["x", "y"])
        .describe("'y' = horizontal reference line at a value; 'x' = vertical line at a date/number."),
      at: pos,
      color: z.string().optional().describe("Default '#333333'."),
      width: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
      style: z.enum(["solid", "dashed", "dotted"]).optional().describe("Default 'dashed'."),
      label: z.string().optional().describe("Optional text placed next to the line."),
      mobile: shownOn,
      plot: z.string().optional(),
    })
    .describe("A reference line (target, average, event)."),
]);

export type AnnotationInput = z.infer<typeof annotationSchema>;

export interface BuiltAnnotations {
  text: Record<string, unknown>[];
  range: Record<string, unknown>[];
  warnings: string[];
}

export function annotationId(): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let s = "";
  for (let i = 0; i < 10; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}

/** '2020-03-15' / '2020-03' / 2020 → '2020/03/15' style Datawrapper uses for date axes. */
export function toDatePosition(value: string | number, isDateAxis: boolean): string {
  const s = String(value).trim();
  if (!isDateAxis) return s;
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2}))?/);
  // Times of day are kept ("2025/01/01 06:43"), so annotations on hour axes land on the minute.
  if (m)
    return `${m[1]}/${m[2]!.padStart(2, "0")}/${m[3]!.padStart(2, "0")}${m[4] ? ` ${m[4].padStart(2, "0")}:${m[5]}` : ""}`;
  m = s.match(/^(\d{4})-(\d{1,2})$/);
  if (m) return `${m[1]}/${m[2]!.padStart(2, "0")}/01`;
  m = s.match(/^(\d{4})$/);
  if (m) return `${m[1]}/01/01`;
  m = s.match(/^(\d{4})\s?-?Q([1-4])$/i);
  if (m) return `${m[1]}/${String((Number(m[2]) - 1) * 3 + 1).padStart(2, "0")}/01`;
  return s;
}

interface Context {
  family?: string;
  data?: NormalizedData;
  /** style.y_range of the chart, if set. */
  yRange?: [number | null, number | null];
  /** Values are stacked (stacked columns/areas): the plot top is the largest row sum. */
  stacked?: boolean;
  /** Scatter plots: the columns on the x and y axis (axes.x / axes.y). */
  axes?: { x?: string; y?: string };
  /** Chart type id (maps place text by longitude/latitude). */
  typeId?: string;
}

export function buildAnnotations(inputs: AnnotationInput[], ctx: Context): BuiltAnnotations {
  const text: Record<string, unknown>[] = [];
  const range: Record<string, unknown>[] = [];
  const warnings: string[] = [];
  // Scatter plots: x and y are columns picked by axes (default: the first two numeric columns).
  const scatter = ctx.family === "scatter";
  const numericCols = ctx.data?.columns.filter((c) => c.type === "number" || c.type === "date") ?? [];
  const scatterX = scatter
    ? (ctx.data?.columns.find((c) => c.name === ctx.axes?.x) ?? numericCols[0])
    : undefined;
  const scatterY = scatter
    ? (ctx.data?.columns.find((c) => c.name === ctx.axes?.y) ?? numericCols.find((c) => c !== scatterX))
    : undefined;
  const xCol = scatter ? scatterX : ctx.data?.columns[0];
  const xIsDate = xCol?.type === "date";
  const isBars = ctx.family === "bars" || ctx.family === "dots";
  const labels = ctx.data?.rows.map((r) => r[0] ?? "") ?? [];
  // Column charts with a category x axis position annotations by category index: the i-th
  // category is centred at x = i + 1 (fractions allowed). Category labels are not accepted there.
  const xCategorical = ctx.family === "columns" && !!xCol && !xIsDate;
  const xPosition = (value: string | number, edge: -0.5 | 0 | 0.5 = 0, what = "Annotation"): string => {
    if (!xCategorical) return toDatePosition(value, xIsDate);
    const idx = labels.indexOf(String(value).trim());
    if (idx >= 0) return String(idx + 1 + edge);
    if (typeof value === "number" || /^-?\d+(\.\d+)?$/.test(String(value).trim())) return String(value);
    warnings.push(
      `${what}: category "${value}" not found in the first column (${labels.slice(0, 5).join(", ")}${labels.length > 5 ? ", …" : ""}).`,
    );
    return String(value);
  };

  const isMap = ctx.family === "maps";
  const textObj = (t: Extract<AnnotationInput, { type: "text" }>): Record<string, unknown> => {
    const position: Record<string, unknown> = { yAxis: "y" };
    const name = `Annotation "${t.text.slice(0, 30)}"`;
    if (isMap) {
      // Choropleth/symbol maps store the anchor as {x: longitude, y: latitude} (as the editor does).
      const lon = t.lon ?? (t.x !== undefined ? Number(t.x) : Number.NaN);
      const lat = t.lat ?? (t.y !== undefined ? Number(t.y) : Number.NaN);
      if (!Number.isFinite(lon) || !Number.isFinite(lat) || Math.abs(lon) > 180 || Math.abs(lat) > 90)
        warnings.push(
          `${name}: maps place text by lon/lat (degrees); got x=${t.x ?? t.lon}, y=${t.y ?? t.lat}.`,
        );
      else {
        position.x = lon;
        position.y = lat;
      }
    }
    const arrow = typeof t.arrow === "object" ? t.arrow : {};
    if (t.arrow && Math.hypot(t.dx ?? 0, t.dy ?? 0) < 30)
      warnings.push(
        `${name}: the arrow is hidden under the text with an offset under ~30 px; set dx/dy (e.g. dy: -60) to move the text away from the point.`,
      );
    const y = typeof t.y === "number" && !isMap ? t.y : Number.NaN;
    if (!isBars && Number.isFinite(y) && plotTop !== undefined && y > plotTop)
      warnings.push(
        `${name}: y=${y} is above the plot (top ≈ ${Number(plotTop.toPrecision(6))}), so the text is drawn over the header. Lower y or raise style.y_range.`,
      );
    if (isMap) {
      // placed above
    } else if (isBars) {
      // Bars: x is the value axis, the row is addressed by index.
      if (t.x !== undefined) position.x = String(t.x);
      if (t.y !== undefined) {
        const idx =
          typeof t.y === "number" && !labels.includes(String(t.y)) ? t.y : labels.indexOf(String(t.y));
        if (idx < 0)
          warnings.push(`Annotation "${t.text.slice(0, 30)}": row "${t.y}" not found in the first column.`);
        position.rowIndex = Math.max(0, idx);
        position.rowOffset = 0;
      }
    } else {
      if (t.x !== undefined) position.x = xPosition(t.x, 0, `Annotation "${t.text.slice(0, 30)}"`);
      if (t.y !== undefined) position.y = String(t.y);
    }
    if (t.plot) position.plot = t.plot;
    if (t.x === undefined && t.y === undefined && t.lon === undefined && t.lat === undefined)
      warnings.push(
        `Text annotation "${t.text.slice(0, 30)}" has no x/y position; it will sit at the origin.`,
      );
    return {
      id: annotationId(),
      text: t.text,
      position,
      dx: t.dx ?? 0,
      dy: t.dy ?? 0,
      bg: t.background ?? false,
      width: t.width ?? 20,
      align: t.align ?? "mc",
      bold: t.bold ?? false,
      italic: t.italic ?? false,
      underline: t.underline ?? false,
      size: t.size ?? 14,
      ...(t.color ? { color: t.color } : {}),
      showMobile: t.mobile !== "hide",
      showDesktop: t.mobile !== "only",
      mobileFallback: (t.mobile ?? "fallback") === "fallback",
      connectorLine: {
        enabled: !!t.arrow,
        type: arrow.curve ?? "straight",
        circle: arrow.circle ?? false,
        stroke: arrow.stroke ?? 1,
        arrowHead: arrow.head ?? "lines",
        circleStyle: "solid",
        circleRadius: arrow.circle_radius ?? 15,
        inheritColor: arrow.inherit_color ?? false,
        targetPadding: arrow.padding ?? 4,
      },
    };
  };

  const rangeObj = (
    axis: "x" | "y",
    a: string | number,
    b: string | number,
    display: "range" | "line",
    opts: {
      color?: string;
      opacity?: number;
      pattern?: "solid" | "diagonal-up" | "diagonal-down";
      width?: 1 | 2 | 3;
      style?: "solid" | "dashed" | "dotted";
      plot?: string;
      mobile?: "show" | "hide" | "only";
    },
  ): Record<string, unknown> => {
    const fmt = (val: string | number) => (axis === "x" ? toDatePosition(val, xIsDate) : String(val));
    // Category columns: a range covers the whole bands of its first and last category.
    const band = display === "range" ? 0.5 : 0;
    const position: Record<string, unknown> =
      axis === "x"
        ? xCategorical
          ? {
              x0: xPosition(a, -band as -0.5 | 0),
              x1: xPosition(b, band as 0.5 | 0),
              y0: "",
              y1: "",
              yAxis: "y",
            }
          : { x0: fmt(a), x1: fmt(b), y0: "", y1: "", yAxis: "y" }
        : { x0: "", x1: "", y0: fmt(a), y1: fmt(b), yAxis: "y" };
    if (opts.plot) position.plot = opts.plot;
    return {
      id: annotationId(),
      type: axis,
      display,
      color: opts.color ?? (display === "line" ? "#333333" : "#989898"),
      opacity: opts.opacity ?? (display === "line" ? 100 : 25),
      strokeWidth: opts.width ?? 1,
      strokeType: opts.style ?? (display === "line" ? "dashed" : "solid"),
      pattern: { gap: 3, type: opts.pattern ?? "solid", width: 3 },
      showMobile: opts.mobile !== "hide",
      showDesktop: opts.mobile !== "only",
      position,
    };
  };

  // Anchor points for labels of ranges/lines: the first x value and the highest y value in the data.
  // Category columns: the left edge of the plot (half a band before the first category).
  // Scatter plots: the smallest x value and the y column only.
  const colIdx = (c: { name: string } | undefined) => (c ? (ctx.data?.headers.indexOf(c.name) ?? -1) : -1);
  const scatterXs = scatter
    ? (ctx.data?.rows.map((r) => Number.parseFloat(r[colIdx(scatterX)] ?? "")).filter(Number.isFinite) ?? [])
    : [];
  const xFirst: string | undefined = xCategorical
    ? "0.5"
    : scatter
      ? scatterXs.length
        ? String(Math.min(...scatterXs))
        : undefined
      : ctx.data?.rows[0]?.[0];
  const seriesIdx = scatter
    ? [colIdx(scatterY)].filter((i) => i >= 0)
    : (ctx.data?.columns.map((c, i) => (c.type === "number" && i > 0 ? i : -1)).filter((i) => i >= 0) ?? []);
  const yValues =
    ctx.data?.rows
      .flatMap((r) => seriesIdx.map((i) => Number.parseFloat((r[i] ?? "").replace(",", "."))))
      .filter(Number.isFinite) ?? [];
  const yMax = yValues.length ? Math.max(...yValues) : undefined;
  const rowSums =
    ctx.data?.rows.map((r) =>
      seriesIdx.reduce((sum, i) => sum + (Number.parseFloat((r[i] ?? "").replace(",", ".")) || 0), 0),
    ) ?? [];
  const dataTop = ctx.stacked && rowSums.length ? Math.max(...rowSums) : yMax;
  const plotTop = ctx.yRange?.[1] ?? dataTop;

  const label = (
    txt: string,
    x: string | number | undefined,
    y: string | number | undefined,
    align: "tl" | "bl",
    color: string | undefined,
    plot: string | undefined,
    mobile?: "show" | "hide" | "only",
  ) => {
    if (x === undefined || y === undefined) {
      warnings.push(
        `Could not place the label "${txt}" automatically (no data to anchor it); add it as a text annotation with x and y.`,
      );
      return;
    }
    text.push(
      textObj({
        type: "text",
        text: txt,
        x,
        y,
        align,
        dx: align === "tl" ? 4 : 0,
        dy: align === "bl" ? -2 : 0,
        size: 12,
        color,
        plot,
        ...(mobile ? { mobile } : {}),
      }),
    );
  };

  for (const a of inputs) {
    if (ctx.typeId === "locator-map") {
      warnings.push("Locator maps have no annotations; use markers (points with labels, lines, areas).");
      break;
    }
    if (isMap && a.type !== "text") {
      warnings.push(`Maps only take text annotations (lon/lat); the ${a.type} annotation was skipped.`);
      continue;
    }
    if (a.type === "text") text.push(textObj(a));
    else if (a.type === "range") {
      range.push(
        rangeObj(a.axis, a.from, a.to, "range", {
          color: a.color,
          opacity: a.opacity,
          pattern: a.pattern,
          plot: a.plot,
          mobile: a.mobile,
        }),
      );
      if (a.label) {
        if (a.axis === "x")
          // Top-left corner of the band: inside the plot at the y_range top, else just above the data.
          label(
            a.label,
            xCategorical ? xPosition(a.from, -0.5) : a.from,
            isBars ? labels[0] : (ctx.yRange?.[1] ?? yMax),
            isBars || ctx.yRange?.[1] != null ? "tl" : "bl",
            undefined,
            a.plot,
            a.mobile,
          );
        else label(a.label, xFirst, a.to, "bl", undefined, a.plot, a.mobile);
      }
    } else {
      range.push(
        rangeObj(a.axis, a.at, a.at, "line", {
          color: a.color,
          width: a.width,
          style: a.style,
          plot: a.plot,
          mobile: a.mobile,
        }),
      );
      if (a.label) {
        if (a.axis === "y") label(a.label, xFirst, a.at, "bl", a.color, a.plot, a.mobile);
        else label(a.label, a.at, isBars ? labels[0] : yMax, "tl", a.color, a.plot, a.mobile);
      }
    }
  }
  if (isBars && range.some((r) => r.type === "y")) {
    warnings.push("Bar charts have a horizontal value axis: value lines/ranges use axis 'x'.");
  }
  return { text, range, warnings };
}
