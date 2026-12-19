/**
 * Locator-map markers: friendly input → Datawrapper marker JSON (as stored by the editor),
 * plus automatic map view fitting.
 */
import * as z from "zod/v4";
import { annotationId } from "../catalog/annotations.js";
import iconsJson from "./icons.json" with { type: "json" };

type Icon = { path: string; width?: number; height?: number; "horiz-adv-x"?: number };
export const ICONS = iconsJson as Record<string, Icon>;
export const ICON_IDS = Object.keys(ICONS);

/** Toggleable basemap layers of locator maps (`metadata.visualize.visibility`). */
export const LOCATOR_LAYERS = [
  "boundary_country",
  "boundary_state",
  "building",
  "building3d",
  "glaciers",
  "green",
  "mountains",
  "roads",
  "urban",
  "water",
] as const;

export interface LegendItemInput {
  label: string;
  type?: "point" | "line" | "area";
  icon?: string;
  color?: string;
  width?: number;
  dashed?: boolean | "dashed" | "dotted";
  opacity?: number;
  pattern?: (typeof AREA_PATTERNS)[number];
  stroke?: string;
}

export interface LegendInput {
  title?: string;
  items?: LegendItemInput[];
  position?: "top" | "bottom";
  layout?: "list" | "grid";
}

/** Locator-map legend (`metadata.visualize.key`) in the shape the editor stores. */
export function buildLegend(legend: LegendInput | false, warnings: string[]): Record<string, unknown> {
  if (legend === false) return { enabled: false };
  return {
    enabled: true,
    title: legend.title ?? "",
    position: legend.position ?? "bottom",
    style: legend.layout ?? "list",
    items: (legend.items ?? []).map((it) => {
      const color = it.color ?? "#333333";
      // Line and area keys, in the shape the editor stores (from published River maps).
      if (it.type === "line")
        return {
          id: annotationId(),
          type: "line",
          text: it.label,
          markerColor: color,
          strokeWidth: it.width ?? 3,
          strokeDasharray: DASH[it.dashed === true ? "dashed" : it.dashed || "none"],
          stroke: "none",
          highlight: false,
          fillOpacity: it.opacity ?? 1,
          markerSymbol: "",
          markerPattern: false,
        };
      if (it.type === "area")
        return {
          id: annotationId(),
          type: "area",
          text: it.label,
          markerColor: color,
          fillOpacity: it.opacity ?? 0.4,
          markerPattern: it.pattern ?? "solid",
          stroke: it.stroke ?? "none",
          highlight: false,
          markerSymbol: "",
        };
      if (it.width !== undefined || it.dashed !== undefined || it.pattern !== undefined)
        warnings.push(
          `Legend item "${it.label}": width/dashed/pattern apply to type 'line' or 'area'; ignored.`,
        );
      let iconId = it.icon ?? "circle";
      if (!ICONS[iconId]) {
        warnings.push(`Unknown legend icon "${iconId}"; using "circle".`);
        iconId = "circle";
      }
      const icon = ICONS[iconId]!;
      return {
        id: annotationId(),
        type: "point",
        text: it.label,
        icon: {
          id: iconId,
          width: 1000,
          height: 1000,
          "horiz-adv-x": 1000,
          ...icon,
          scale: 1,
          text: { enabled: false },
        },
        markerColor: color,
        stroke: "none",
        iconText: "",
        highlight: false,
        fillOpacity: 1,
        markerPattern: false,
        strokeOpacity: 1,
        backgroundColor: "none",
        markerTextColor: "",
      };
    }),
  };
}

const lonLat = z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]);

/** Fill patterns of locator-map areas (verified live). */
export const AREA_PATTERNS = ["solid", "diagonal-up", "diagonal-down", "horizontal", "vertical"] as const;
const showOn = z
  .enum(["all", "desktop", "mobile"])
  .optional()
  .describe(
    "Show the marker on all screens (default), only on desktop or only on mobile (e.g. a shorter label).",
  );
const pattern = z
  .enum(AREA_PATTERNS)
  .optional()
  .describe("Hatch the fill (e.g. disputed or partially recognized territory). Default solid.");
const patternWidth = z.number().min(1).max(10).optional().describe("Hatch line width in px (default 3).");
const patternGap = z
  .number()
  .min(1)
  .max(20)
  .optional()
  .describe("Space between hatch lines in px (default 3).");

const group = z
  .string()
  .min(1)
  .max(100)
  .optional()
  .describe("Name of a marker group; groups organize the marker list in the Datawrapper editor.");
const pie = z
  .object({
    value: z.number().min(0).max(1).describe("Share of the circle filled with the marker color, 0–1."),
    start: z
      .number()
      .min(-360)
      .max(360)
      .optional()
      .describe("Where the filled wedge begins, in degrees clockwise from 12 o'clock (default 0)."),
    direction: z
      .enum(["clockwise", "counterclockwise"])
      .optional()
      .describe("Direction the filled wedge grows from `start` (default clockwise)."),
    background: z.string().optional().describe("Color of the unfilled part (default '#ffffff')."),
  })
  .optional()
  .describe(
    "Draw the marker as a small pie chart (replaces `icon`); size it per marker with `size`. Pies keep their pixel size at every zoom.",
  );

export const markerSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("point"),
    title: z.string().describe("Label shown next to the marker."),
    lat: z.number().min(-90).max(90),
    lon: z.number().min(-180).max(180),
    icon: z
      .string()
      .optional()
      .describe(`Icon id (default 'circle'). Available: ${ICON_IDS.join(", ")}.`),
    color: z.string().optional().describe("Marker color (hex). Default '#333333'."),
    size: z.number().min(0.3).max(12).optional().describe("Icon scale (default 1)."),
    pie,
    stroke: z.string().optional().describe("Outline color around the icon (default none)."),
    label: z
      .enum([
        "right",
        "left",
        "top",
        "bottom",
        "top-left",
        "top-right",
        "bottom-left",
        "bottom-right",
        "none",
      ])
      .optional()
      .describe("Label position relative to the icon (default right)."),
    offset: z
      .tuple([z.number(), z.number()])
      .optional()
      .describe("Move the label [dx, dy] px away from the icon (a thin line connects them)."),
    icon_text: z
      .string()
      .max(3)
      .optional()
      .describe(
        "A number or letter inside the icon (circle, square, round-square icons), e.g. for a numbered key.",
      ),
    tooltip: z.string().optional().describe("Text shown on hover/tap."),
    bold: z.boolean().optional(),
    italic: z.boolean().optional(),
    uppercase: z.boolean().optional(),
    font_size: z.number().min(8).max(40).optional().describe("Label size in px (default 14)."),
    label_style: z
      .enum(["plain", "box"])
      .optional()
      .describe("plain (default, text with a halo) or box (text on a white box, stands out on busy maps)."),
    rotate: z
      .number()
      .min(-180)
      .max(180)
      .optional()
      .describe("Rotate the label by this many degrees clockwise (along a river, street or coast)."),
    icon_background: z
      .union([z.boolean(), z.string()])
      .optional()
      .describe("Disc behind the icon so it stands out on a busy map: true = white, or a color."),
    show_on: showOn,
    group,
  }),
  z.object({
    type: z.literal("line"),
    title: z.string().optional(),
    coordinates: z
      .union([z.array(lonLat).min(2), z.array(z.array(lonLat).min(2)).min(1)])
      .describe(
        "Route as [[lon, lat], …], or several parts [[[lon, lat], …], …]. Long segments are drawn as great circles.",
      ),
    color: z.string().optional().describe("Default '#c71e1d'."),
    width: z.number().min(1).max(20).optional().describe("Stroke width px (default 3)."),
    opacity: z.number().min(0).max(1).optional(),
    dashed: z
      .union([z.boolean(), z.enum(["dashed", "dotted"])])
      .optional()
      .describe("true/'dashed' for a dashed line, 'dotted' for dots."),
    tooltip: z.string().optional(),
    show_on: showOn,
    group,
  }),
  z.object({
    type: z.literal("area"),
    title: z.string().optional(),
    coordinates: z
      .union([z.array(z.array(lonLat).min(3)).min(1), z.array(z.array(z.array(lonLat).min(3)).min(1)).min(1)])
      .describe(
        "Polygon rings as [[[lon, lat], …]] (first ring outer boundary), or several polygons [[[[lon, lat], …]], …]. Rings are closed automatically.",
      ),
    fill: z.string().optional().describe("Fill color (default '#c71e1d')."),
    opacity: z.number().min(0).max(1).optional().describe("Fill opacity 0–1 (default 0.2)."),
    outline_only: z.boolean().optional().describe("Draw only the border (custom borders, zones)."),
    stroke: z.string().optional(),
    stroke_width: z.number().min(0).max(10).optional().describe("Border width px (default 1)."),
    dashed: z.union([z.boolean(), z.enum(["dashed", "dotted"])]).optional(),
    exact_shape: z
      .boolean()
      .optional()
      .describe("Keep every vertex (Datawrapper simplifies shapes otherwise, so small islands can vanish)."),
    pattern,
    pattern_width: patternWidth,
    pattern_gap: patternGap,
    tooltip: z.string().optional(),
    show_on: showOn,
    group,
  }),
  z.object({
    type: z.literal("circle"),
    title: z.string().optional(),
    lat: z.number().min(-90).max(90),
    lon: z.number().min(-180).max(180),
    radius_km: z.number().positive().max(5000).describe("Radius in kilometres (e.g. an evacuation zone)."),
    fill: z.string().optional(),
    opacity: z.number().min(0).max(1).optional(),
    stroke: z.string().optional(),
    stroke_width: z.number().min(0).max(10).optional().describe("Border width px (default 1)."),
    dashed: z.union([z.boolean(), z.enum(["dashed", "dotted"])]).optional(),
    pattern,
    pattern_width: patternWidth,
    pattern_gap: patternGap,
    tooltip: z.string().optional(),
    show_on: showOn,
    group,
  }),
  z.object({
    type: z.literal("boundary"),
    name: z
      .string()
      .min(2)
      .describe("Region to outline, e.g. 'South Ossetia', 'Bavaria, Germany', 'Kreuzberg, Berlin'."),
    country: z
      .string()
      .length(2)
      .optional()
      .describe("ISO 3166-1 alpha-2 code to disambiguate (e.g. 'us' for Georgia the state)."),
    detail: z
      .enum(["low", "medium", "high"])
      .optional()
      .describe("Outline detail: low for countries, medium (default) for states, high for districts."),
    title: z.string().optional().describe("Name in the editor's marker list (default: name)."),
    fill: z.string().optional().describe("Fill color (default '#c71e1d')."),
    opacity: z.number().min(0).max(1).optional().describe("Fill opacity 0–1 (default 0.2)."),
    outline_only: z.boolean().optional(),
    stroke: z.string().optional(),
    stroke_width: z.number().min(0).max(10).optional(),
    dashed: z.union([z.boolean(), z.enum(["dashed", "dotted"])]).optional(),
    pattern,
    pattern_width: patternWidth,
    pattern_gap: patternGap,
    tooltip: z.string().optional(),
    show_on: showOn,
    group,
  }),
  z.object({
    type: z.literal("geojson"),
    title: z.string().optional(),
    geometry: z
      .record(z.string(), z.unknown())
      .describe(
        "A GeoJSON geometry or Feature (Point, LineString, MultiLineString, Polygon, MultiPolygon) in WGS84.",
      ),
    color: z.string().optional().describe("Line/fill color."),
    opacity: z.number().min(0).max(1).optional(),
    pattern,
    pattern_width: patternWidth,
    pattern_gap: patternGap,
    tooltip: z.string().optional(),
    show_on: showOn,
    group,
  }),
  z.object({
    type: z.literal("arrow"),
    title: z.string().optional().describe("Name shown in the editor's marker list (not on the map)."),
    from: lonLat.describe("Tail as [lon, lat]."),
    to: lonLat.describe("Tip as [lon, lat]."),
    style: z
      .enum(["line", "flow"])
      .optional()
      .describe("line (default): thin arrow. flow: thick tapered band for movements/migration."),
    color: z.string().optional().describe("Default '#333333'."),
    opacity: z.number().min(0).max(1).optional(),
    width: z
      .number()
      .min(1)
      .max(50)
      .optional()
      .describe("line: 2–5 px (default 2). flow: weight 1–50 (default 14)."),
    curve: z
      .number()
      .min(-1)
      .max(1)
      .optional()
      .describe(
        "Bend: 0 straight (default), 0.3 slight, 0.5 gentle, 1 strong. Positive bends to the right of the travel direction, negative to the left.",
      ),
    head: z.enum(["triangle", "lines"]).optional().describe("Arrow head. Flow arrows only have 'triangle'."),
    bidirectional: z.boolean().optional().describe("line style only: heads on both ends."),
    gradient: z.boolean().optional().describe("flow style only: fade from tail to tip."),
    show_on: showOn,
    group,
  }),
]);

export type MarkerInput = z.infer<typeof markerSchema>;

const DASH = { none: "none", dashed: "1,2", dotted: "1,2.2" } as const;

const ANCHOR = {
  right: "middle-right",
  left: "middle-left",
  top: "top-center",
  bottom: "bottom-center",
  "top-left": "top-left",
  "top-right": "top-right",
  "bottom-left": "bottom-left",
  "bottom-right": "bottom-right",
  none: "middle-right",
} as const;

/** Datawrapper limits for locator maps (docs): 500 point markers, 2 MB of marker JSON. */
export const MAX_POINT_MARKERS = 500;
export const MAX_MARKER_BYTES = 2_000_000;

type Basic = Extract<MarkerInput, { type: "point" | "line" | "area" | "arrow" }>;

/** A geodesic circle (radius in km) as a polygon ring. */
export function circleRing(lon: number, lat: number, radiusKm: number, steps = 64): [number, number][] {
  const rad = Math.PI / 180;
  const d = radiusKm / 6371;
  const [l1, p1] = [lon * rad, lat * rad];
  const ring: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const b = (i / steps) * 2 * Math.PI;
    const p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(b));
    const l2 =
      l1 + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2));
    ring.push([Math.round((((l2 / rad + 540) % 360) - 180) * 1e6) / 1e6, Math.round((p2 / rad) * 1e6) / 1e6]);
  }
  return ring;
}

/** Circles and GeoJSON geometries → the basic point/line/area markers Datawrapper stores. */
export function expandMarkers(inputs: MarkerInput[], warnings: string[]): Basic[] {
  return inputs.flatMap((m): Basic[] => {
    if (m.type === "circle")
      return [
        {
          type: "area",
          title: m.title,
          coordinates: [circleRing(m.lon, m.lat, m.radius_km)],
          fill: m.fill,
          opacity: m.opacity,
          stroke: m.stroke,
          stroke_width: m.stroke_width,
          dashed: m.dashed,
          pattern: m.pattern,
          pattern_width: m.pattern_width,
          pattern_gap: m.pattern_gap,
          tooltip: m.tooltip,
          show_on: m.show_on,
          group: m.group,
        },
      ];
    // Boundaries are looked up (resolveBoundaries) before markers are built.
    if (m.type === "boundary") {
      warnings.push(`boundary "${m.name}" was not looked up; skipped.`);
      return [];
    }
    if (m.type !== "geojson") return [m];
    const g = (m.geometry.type === "Feature" ? m.geometry.geometry : m.geometry) as
      | { type?: string; coordinates?: unknown }
      | undefined;
    const c = g?.coordinates as never;
    const base = { title: m.title, tooltip: m.tooltip, show_on: m.show_on, group: m.group };
    switch (g?.type) {
      case "Point":
        return [
          {
            type: "point",
            ...base,
            title: m.title ?? "",
            lon: (c as number[])[0]!,
            lat: (c as number[])[1]!,
            color: m.color,
          },
        ];
      case "LineString":
      case "MultiLineString":
        return [{ type: "line", ...base, coordinates: c, color: m.color, opacity: m.opacity }];
      case "Polygon":
      case "MultiPolygon":
        return [
          {
            type: "area",
            ...base,
            coordinates: c,
            fill: m.color,
            opacity: m.opacity,
            pattern: m.pattern,
            pattern_width: m.pattern_width,
            pattern_gap: m.pattern_gap,
          },
        ];
      default:
        warnings.push(`geojson marker "${m.title ?? ""}": unsupported geometry type "${g?.type}"; skipped.`);
        return [];
    }
  });
}

const visibility = (m: { show_on?: "all" | "desktop" | "mobile" }) => ({
  enabled: true,
  viewport: m.show_on && m.show_on !== "all" ? m.show_on : false,
});

type PieInput = NonNullable<Extract<MarkerInput, { type: "point" }>["pie"]>;

/**
 * A two-color pie icon in Datawrapper's icon space (1000 × 700, circle of radius 500 around
 * 500/350, y pointing up like a font glyph). Path 0 is the unfilled circle (colorIndex 1), path 1
 * the wedge in the marker color (colorIndex 0) — the shape the editor stores for custom icons.
 */
export function pieIcon(p: PieInput): Record<string, unknown> {
  const v = Math.min(1, Math.max(0, p.value));
  const start = p.start ?? 0;
  const ccw = p.direction === "counterclockwise";
  const at = (deg: number) => {
    const r = (deg * Math.PI) / 180;
    return `${(500 + 500 * Math.sin(r)).toFixed(3)} ${(350 + 500 * Math.cos(r)).toFixed(3)}`;
  };
  const circle = "M 500 350 m -500 0 a 500 500 0 1 1 1000 0 a 500 500 0 1 1 -1000 0 Z";
  const end = start + (ccw ? -360 : 360) * v;
  // Clockwise on screen is a counterclockwise sweep (flag 0) in the y-up icon space.
  const wedge =
    v >= 1
      ? circle
      : v <= 0
        ? "M 500 350 Z"
        : `M 500 350 L ${at(start)} A 500 500 0 ${v > 0.5 ? 1 : 0} ${ccw ? 1 : 0} ${at(end)} Z`;
  const key = `${Math.round(v * 1000)}-${Math.round(start)}-${ccw ? "ccw" : "cw"}`;
  return {
    id: `custom:pie-${key}`,
    enabled: true,
    width: 1000,
    height: 700,
    "horiz-adv-x": 1000,
    path: [
      { data: circle, colorIndex: 1, opacity: 1, fillRule: "nonzero" },
      { data: wedge, colorIndex: 0, opacity: 1, fillRule: "nonzero" },
    ],
    useDefaultColors: false,
  };
}

export function buildMarkers(raw: MarkerInput[], warnings: string[]): Record<string, unknown>[] {
  const inputs = expandMarkers(raw, warnings);
  const points = inputs.filter((m) => m.type === "point").length;
  if (points > MAX_POINT_MARKERS)
    throw new MarkerLimitError(
      `${points} point markers; Datawrapper locator maps show at most ${MAX_POINT_MARKERS}. Use a symbol map (d3-maps-symbols) for many points.`,
    );
  const built = inputs.map((m) => {
    if (m.type === "arrow") return buildArrow(m, warnings);
    if (m.type === "point") {
      if (m.pie && m.icon) warnings.push(`Point "${m.title}": \`pie\` replaces \`icon\`; icon ignored.`);
      const iconId = m.icon ?? "circle";
      let icon = m.pie ? ICONS.circle : ICONS[iconId];
      if (!icon) {
        warnings.push(
          `Unknown icon "${iconId}"; using "circle". Known icons: ${ICON_IDS.slice(0, 20).join(", ")}.`,
        );
        icon = ICONS.circle!;
      }
      const color = m.color ?? "#333333";
      const pieColors = m.pie ? [color, m.pie.background ?? "#ffffff"] : undefined;
      return {
        id: annotationId(),
        type: "point",
        title: m.title,
        name: "",
        coordinates: [m.lon, m.lat],
        orgLatLng: [m.lon, m.lat],
        icon: m.pie
          ? { ...pieIcon(m.pie), defaultColors: pieColors }
          : {
              id: m.icon && ICONS[m.icon] ? m.icon : "circle",
              enabled: true,
              keepTrueStrokeSize: true,
              width: 1000,
              height: 1000,
              "horiz-adv-x": 1000,
              ...icon,
            },
        iconStroke: m.stroke
          ? { enabled: true, color: m.stroke, opacity: 1, weight: "style0" }
          : { enabled: false, opacity: 1, weight: "style0" },
        // A colored disc broke the export until December 2026 (BUG-001, fixed upstream).
        iconBackground: {
          enabled: !!m.icon_background,
          style: "circle",
          ...(typeof m.icon_background === "string" ? { color: m.icon_background } : {}),
        },
        iconText: { content: m.icon_text ?? "" },
        // "circle-sm" shares the circle's path; Datawrapper's small variant is a smaller scale.
        scale: m.size ?? (iconId === "circle-sm" ? 0.5 : 1),
        markerColor: pieColors ?? color,
        anchor: ANCHOR[m.label ?? "right"],
        offsetX: m.offset?.[0] ?? 0,
        offsetY: m.offset?.[1] ?? 0,
        labelStyle: m.label_style ?? "plain",
        rotate: m.rotate ?? 0,
        class: "",
        preset: "-",
        locked: false,
        text: {
          enabled: m.label !== "none",
          bold: m.bold ?? false,
          italic: m.italic ?? false,
          uppercase: m.uppercase ?? false,
          space: false,
          color,
          fontSize: m.font_size ?? 14,
          halo: "#f2f3f0",
        },
        visibility: visibility(m),
        tooltip: { enabled: !!m.tooltip, text: m.tooltip ?? "" },
        connectorLine: {
          enabled: !!m.offset && Math.hypot(m.offset[0], m.offset[1]) > 15,
          arrowHead: "lines",
          type: "curveRight",
          targetPadding: 3,
          stroke: 1,
          lineLength: 0,
        },
      };
    }
    if (m.type === "line") {
      return {
        id: annotationId(),
        type: "line",
        title: m.title ?? "",
        visibility: visibility(m),
        exactShape: false,
        properties: {
          stroke: m.color ?? "#c71e1d",
          "stroke-width": m.width ?? 3,
          "stroke-opacity": m.opacity ?? 1,
          // Only Datawrapper's own dash patterns work: the renderer derives line-cap from them, and
          // any other value breaks the line and every shape drawn after it.
          "stroke-dasharray": DASH[m.dashed === true ? "dashed" : m.dashed || "none"],
        },
        tooltip: { enabled: !!m.tooltip, text: m.tooltip ?? "" },
        feature: {
          type: "Feature",
          properties: {},
          geometry: isMultiLine(m.coordinates)
            ? { type: "MultiLineString", coordinates: m.coordinates }
            : { type: "LineString", coordinates: m.coordinates },
        },
      };
    }
    const close = (ring: [number, number][]) => {
      const first = ring[0]!;
      const last = ring[ring.length - 1]!;
      return first[0] === last[0] && first[1] === last[1] ? ring : [...ring, first];
    };
    const multi = isMultiPolygon(m.coordinates);
    const coordinates = multi
      ? (m.coordinates as [number, number][][][]).map((poly) => poly.map(close))
      : (m.coordinates as [number, number][][]).map(close);
    const fill = m.fill ?? "#c71e1d";
    return {
      id: annotationId(),
      type: "area",
      title: m.title ?? "",
      visibility: visibility(m),
      fill: !m.outline_only,
      stroke: true,
      exactShape: m.exact_shape ?? false,
      highlight: false,
      properties: {
        fill,
        "fill-opacity": m.outline_only ? 0 : (m.opacity ?? 0.2),
        stroke: m.stroke ?? fill,
        "stroke-width": m.stroke_width ?? (m.outline_only ? 2 : 1),
        "stroke-opacity": 1,
        "stroke-dasharray": DASH[m.dashed === true ? "dashed" : m.dashed || "none"],
        pattern: m.pattern ?? "solid",
        "pattern-line-width": m.pattern_width ?? 3,
        "pattern-line-gap": m.pattern_gap ?? 3,
      },
      tooltip: { enabled: !!m.tooltip, text: m.tooltip ?? "" },
      feature: {
        type: "Feature",
        properties: {},
        geometry: { type: multi ? "MultiPolygon" : "Polygon", coordinates },
      },
    };
  });
  const groupIds = new Map<string, string>();
  inputs.forEach((m, i) => {
    if (!m.group) return;
    if (!groupIds.has(m.group)) groupIds.set(m.group, annotationId());
    (built[i] as Record<string, unknown>).groupId = groupIds.get(m.group);
  });
  if (groupIds.size)
    built.unshift(
      ...[...groupIds].map(([title, id]) => ({
        id,
        type: "group",
        title,
        visibility: { enabled: true, viewport: false },
        locked: false,
      })),
    );
  const bytes = JSON.stringify(built).length;
  if (bytes > MAX_MARKER_BYTES)
    throw new MarkerLimitError(
      `The markers are ${(bytes / 1e6).toFixed(1)} MB; Datawrapper locator maps accept at most 2 MB. Simplify the shapes (mapshaper) or use fewer markers.`,
    );
  if (inputs.filter((m) => m.type === "area").length > 50)
    warnings.push(
      "Many area markers slow the map down and can break image export; merge them into multi-polygons.",
    );
  return built;
}

export class MarkerLimitError extends Error {}

function isMultiPolygon(c: unknown): boolean {
  return Array.isArray(c) && Array.isArray(c[0]) && Array.isArray(c[0][0]) && Array.isArray(c[0][0][0]);
}

function isMultiLine(c: unknown): boolean {
  return Array.isArray(c) && Array.isArray(c[0]) && Array.isArray(c[0][0]);
}

/**
 * Datawrapper's `curve.angle` is the apex angle at the Bézier control point: ±180 is straight,
 * smaller magnitudes bend more (90 ≈ strong, below ~60 the arrow loops off the map); 0 means
 * straight. The sign picks the side. Map a friendly bend -1…1 onto ±180…±90.
 */
function curveAngle(bend = 0): number {
  if (!bend) return 0;
  return Math.sign(bend) * Math.round(180 - Math.min(1, Math.abs(bend)) * 90);
}

/** Point the curved arrow passes at its middle (quadratic Bézier: half the control offset). */
function arrowBulge(from: [number, number], to: [number, number], bend = 0): [number, number] | undefined {
  const apex = Math.abs(curveAngle(bend));
  if (!apex || apex >= 180) return undefined;
  const k = Math.cos((((from[1] + to[1]) / 2) * Math.PI) / 180) || 1;
  const dx = (to[0] - from[0]) * k;
  const dy = to[1] - from[1];
  const chord = Math.hypot(dx, dy);
  if (!chord) return undefined;
  const h = chord / 2 / Math.tan(((apex / 2) * Math.PI) / 180) / 2;
  const s = Math.sign(bend);
  // Positive bends to the right of the travel direction (clockwise normal).
  const nx = (dy / chord) * s;
  const ny = (-dx / chord) * s;
  return [(from[0] + to[0]) / 2 + (nx * h) / k, (from[1] + to[1]) / 2 + ny * h];
}

const LINE_WEIGHTS = ["style0", "style1", "style2", "style3"] as const; // 2, 3, 4, 5 px

function buildArrow(m: Extract<MarkerInput, { type: "arrow" }>, warnings: string[]): Record<string, unknown> {
  const flow = m.style === "flow";
  const base = {
    id: annotationId(),
    type: "arrow",
    title: m.title ?? "",
    // Datawrapper bends exactly north–south arrows to the opposite side; a tiny offset keeps
    // the side rule (positive = right of travel direction) consistent.
    coordinates: { tail: m.from, tip: m.from[0] === m.to[0] ? [m.to[0] + 1e-6, m.to[1]] : m.to },
    color: m.color ?? "#333333",
    opacity: m.opacity ?? 1,
    curve: { angle: curveAngle(m.curve), offset: 0.5 },
    visibility: visibility(m),
  };
  if (flow) {
    if (m.head === "lines") warnings.push("Flow arrows only have a 'triangle' head; used triangle.");
    if (m.bidirectional)
      warnings.push("`bidirectional` only applies to line arrows; ignored for the flow arrow.");
    return {
      ...base,
      arrowType: "flow",
      head: "triangle",
      flowWeight: Math.round(m.width ?? 14),
      gradient: m.gradient ?? false,
      taper: { direction: "tail", headStrength: 1.5, tailStrength: 0.9 },
    };
  }
  if (m.gradient) warnings.push("`gradient` only applies to flow arrows; ignored for the line arrow.");
  if (m.width !== undefined && (m.width < 2 || m.width > 5))
    warnings.push(`Line arrows are 2–5 px wide; used ${Math.min(5, Math.max(2, Math.round(m.width)))} px.`);
  const px = Math.min(5, Math.max(2, Math.round(m.width ?? 2)));
  return {
    ...base,
    arrowType: "line",
    head: m.head ?? "lines",
    bidirectional: m.bidirectional ?? false,
    lineWeight: LINE_WEIGHTS[px - 2],
  };
}

/** Points along the great circle from a to b (lines longer than ~100 km curve on the map). */
function greatCircle(a: [number, number], b: [number, number], steps = 16): [number, number][] {
  const rad = Math.PI / 180;
  const [l1, p1] = [a[0] * rad, a[1] * rad];
  const [l2, p2] = [b[0] * rad, b[1] * rad];
  const d =
    2 *
    Math.asin(
      Math.sqrt(Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin((l2 - l1) / 2) ** 2),
    );
  if (!Number.isFinite(d) || d < 0.01) return [a, b];
  const out: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const A = Math.sin((1 - f) * d) / Math.sin(d);
    const B = Math.sin(f * d) / Math.sin(d);
    const x = A * Math.cos(p1) * Math.cos(l1) + B * Math.cos(p2) * Math.cos(l2);
    const y = A * Math.cos(p1) * Math.sin(l1) + B * Math.cos(p2) * Math.sin(l2);
    const z = A * Math.sin(p1) + B * Math.sin(p2);
    out.push([Math.atan2(y, x) / rad, Math.atan2(z, Math.sqrt(x * x + y * y)) / rad]);
  }
  return out;
}

/**
 * The narrowest longitude interval covering all points, which may cross the antimeridian
 * (a Tokyo–San Francisco route spans the Pacific, not the whole world). Returns [west, east]
 * with east possibly > 180.
 */
function lonExtent(lons: number[]): [number, number] {
  const sorted = [...new Set(lons.map((l) => ((((l + 180) % 360) + 360) % 360) - 180))].sort((a, b) => a - b);
  if (sorted.length < 2) return [sorted[0] ?? 0, sorted[0] ?? 0];
  // The largest gap between neighbours (incl. the wrap-around gap) is the part not to show.
  let gap = sorted[0]! + 360 - sorted[sorted.length - 1]!;
  let west = sorted[0]!;
  for (let i = 1; i < sorted.length; i++) {
    const g = sorted[i]! - sorted[i - 1]!;
    if (g > gap) {
      gap = g;
      west = sorted[i]!;
    }
  }
  const east = west + (360 - gap);
  return [west, east];
}

/** Compute a locator-map view (center/zoom) that fits all markers. */
/**
 * The visible bounds Datawrapper's editor keeps in `view.fit`: a 600 px wide map (512 px tiles)
 * that is `height` % as tall, around `center` at `zoom` (verified against editor-saved views).
 * The editor re-derives the view from these bounds, so they must agree with center and zoom.
 */
export function fitBounds(
  center: [number, number],
  zoom: number,
  height = 75,
): Record<string, [number, number]> {
  const world = 512 * 2 ** zoom;
  const toY = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
  const toLat = (y: number) => (Math.atan(Math.exp(y)) * 360) / Math.PI - 90;
  const halfLon = (300 / world) * 360;
  const halfY = ((600 * height) / 100 / 2 / world) * 2 * Math.PI;
  const [lon, lat] = center;
  const y = toY(Math.max(-85, Math.min(85, lat)));
  const r = (v: number) => Math.round(v * 1e6) / 1e6;
  return {
    top: [r(lon), r(toLat(y + halfY))],
    bottom: [r(lon), r(toLat(y - halfY))],
    left: [r(lon - halfLon), r(lat)],
    right: [r(lon + halfLon), r(lat)],
  };
}

export function fitView(raw: MarkerInput[], height = 75): Record<string, unknown> {
  const inputs = expandMarkers(raw, []);
  const pts: [number, number][] = [];
  const line = (coords: [number, number][]) => {
    for (let i = 1; i < coords.length; i++) pts.push(...greatCircle(coords[i - 1]!, coords[i]!));
    if (coords.length === 1) pts.push(coords[0]!);
  };
  for (const m of inputs) {
    if (m.type === "point") pts.push([m.lon, m.lat]);
    else if (m.type === "line") {
      if (isMultiLine(m.coordinates)) for (const part of m.coordinates as [number, number][][]) line(part);
      else line(m.coordinates as [number, number][]);
    } else if (m.type === "arrow") {
      pts.push(m.from, m.to);
      const bulge = arrowBulge(m.from, m.to, m.curve);
      if (bulge) pts.push(bulge);
    } else {
      const polys = (isMultiPolygon(m.coordinates) ? m.coordinates : [m.coordinates]) as [
        number,
        number,
      ][][][];
      for (const poly of polys) for (const ring of poly) pts.push(...ring);
    }
  }
  if (!pts.length) return { center: [0, 20], zoom: 1, height, pitch: 0, bearing: 0 };
  const lats = pts.map((p) => p[1]);
  const [minLon, maxLon] = lonExtent(pts.map((p) => p[0]));
  const [minLat, maxLat] = [Math.min(...lats), Math.max(...lats)];
  let centerLon = (minLon + maxLon) / 2;
  if (centerLon > 180) centerLon -= 360;
  const center = [Math.round(centerLon * 1e6) / 1e6, (minLat + maxLat) / 2];
  const latRad = (center[1]! * Math.PI) / 180;
  const lonSpan = Math.max(maxLon - minLon, 0.0001);
  const latSpan = Math.max((maxLat - minLat) / Math.max(Math.cos(latRad), 0.2), 0.0001);
  const span = Math.max(lonSpan, latSpan * (100 / height));
  // ~600px wide map: 360° / 2^zoom ≈ visible span; keep 35% padding.
  let zoom = Math.log2(360 / (span * 1.35)) - 0.3;
  if (pts.length === 1 || !Number.isFinite(zoom)) zoom = 12;
  zoom = Math.max(1, Math.min(16, Math.round(zoom * 10) / 10));
  return {
    center,
    zoom,
    height,
    pitch: 0,
    bearing: 0,
    fit: fitBounds(center as [number, number], zoom, height),
  };
}
