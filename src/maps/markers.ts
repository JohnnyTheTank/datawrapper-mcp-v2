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

const lonLat = z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]);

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
    size: z.number().min(0.3).max(4).optional().describe("Icon scale (default 1)."),
    label: z
      .enum(["right", "left", "top", "bottom", "none"])
      .optional()
      .describe("Label position relative to the icon (default right)."),
    tooltip: z.string().optional().describe("Text shown on hover/tap."),
    bold: z.boolean().optional(),
  }),
  z.object({
    type: z.literal("line"),
    title: z.string().optional(),
    coordinates: z.array(lonLat).min(2).describe("Route as [[lon, lat], …]."),
    color: z.string().optional().describe("Default '#c71e1d'."),
    width: z.number().min(1).max(12).optional().describe("Stroke width px (default 3)."),
    dashed: z
      .union([z.boolean(), z.enum(["dashed", "dotted"])])
      .optional()
      .describe("true/'dashed' for a dashed line, 'dotted' for dots."),
    tooltip: z.string().optional(),
  }),
  z.object({
    type: z.literal("area"),
    title: z.string().optional(),
    coordinates: z
      .array(z.array(lonLat).min(3))
      .min(1)
      .describe(
        "Polygon rings as [[[lon, lat], …]] (first ring outer boundary). Ring is closed automatically.",
      ),
    fill: z.string().optional().describe("Fill color (default '#c71e1d')."),
    opacity: z.number().min(0).max(1).optional().describe("Fill opacity 0–1 (default 0.2)."),
    stroke: z.string().optional(),
    tooltip: z.string().optional(),
  }),
]);

export type MarkerInput = z.infer<typeof markerSchema>;

const DASH = { none: "none", dashed: "1,2", dotted: "1,2.2" } as const;

const ANCHOR = {
  right: "middle-right",
  left: "middle-left",
  top: "top-center",
  bottom: "bottom-center",
  none: "middle-right",
} as const;

export function buildMarkers(inputs: MarkerInput[], warnings: string[]): Record<string, unknown>[] {
  return inputs.map((m) => {
    if (m.type === "point") {
      const iconId = m.icon ?? "circle";
      let icon = ICONS[iconId];
      if (!icon) {
        warnings.push(
          `Unknown icon "${iconId}"; using "circle". Known icons: ${ICON_IDS.slice(0, 20).join(", ")}.`,
        );
        icon = ICONS.circle!;
      }
      const color = m.color ?? "#333333";
      return {
        id: annotationId(),
        type: "point",
        title: m.title,
        name: "",
        coordinates: [m.lon, m.lat],
        orgLatLng: [m.lon, m.lat],
        icon: {
          id: m.icon && ICONS[m.icon] ? m.icon : "circle",
          enabled: true,
          keepTrueStrokeSize: true,
          width: 1000,
          height: 1000,
          "horiz-adv-x": 1000,
          ...icon,
        },
        iconStroke: { enabled: false, opacity: 1, weight: "style0" },
        iconBackground: { enabled: false, style: "circle" },
        iconText: { content: "" },
        // "circle-sm" shares the circle's path; Datawrapper's small variant is a smaller scale.
        scale: m.size ?? (iconId === "circle-sm" ? 0.5 : 1),
        markerColor: color,
        anchor: ANCHOR[m.label ?? "right"],
        offsetX: 0,
        offsetY: 0,
        labelStyle: "plain",
        rotate: 0,
        class: "",
        preset: "-",
        locked: false,
        text: {
          enabled: m.label !== "none",
          bold: m.bold ?? false,
          italic: false,
          uppercase: false,
          space: false,
          color,
          fontSize: 14,
          halo: "#f2f3f0",
        },
        visibility: { enabled: true, viewport: false },
        tooltip: { enabled: !!m.tooltip, text: m.tooltip ?? "" },
        connectorLine: {
          enabled: false,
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
        visibility: { enabled: true },
        exactShape: false,
        properties: {
          stroke: m.color ?? "#c71e1d",
          "stroke-width": m.width ?? 3,
          "stroke-opacity": 1,
          // Only Datawrapper's own dash patterns work: the renderer derives line-cap from them, and
          // any other value breaks the line and every shape drawn after it.
          "stroke-dasharray": DASH[m.dashed === true ? "dashed" : m.dashed || "none"],
        },
        tooltip: { enabled: !!m.tooltip, text: m.tooltip ?? "" },
        feature: {
          type: "Feature",
          properties: {},
          geometry: { type: "LineString", coordinates: m.coordinates },
        },
      };
    }
    const rings = m.coordinates.map((ring) => {
      const first = ring[0]!;
      const last = ring[ring.length - 1]!;
      return first[0] === last[0] && first[1] === last[1] ? ring : [...ring, first];
    });
    const fill = m.fill ?? "#c71e1d";
    return {
      id: annotationId(),
      type: "area",
      title: m.title ?? "",
      visibility: { enabled: true },
      fill: true,
      stroke: true,
      exactShape: false,
      highlight: false,
      properties: {
        fill,
        "fill-opacity": m.opacity ?? 0.2,
        stroke: m.stroke ?? fill,
        "stroke-width": 1,
        "stroke-opacity": 1,
        "stroke-dasharray": "none",
        pattern: "solid",
        "pattern-line-width": 2,
        "pattern-line-gap": 2,
      },
      tooltip: { enabled: !!m.tooltip, text: m.tooltip ?? "" },
      feature: { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: rings } },
    };
  });
}

/** Compute a locator-map view (center/zoom) that fits all markers. */
export function fitView(inputs: MarkerInput[], height = 75): Record<string, unknown> {
  const pts: [number, number][] = [];
  for (const m of inputs) {
    if (m.type === "point") pts.push([m.lon, m.lat]);
    else if (m.type === "line") pts.push(...m.coordinates);
    else for (const ring of m.coordinates) pts.push(...ring);
  }
  if (!pts.length) return { center: [0, 20], zoom: 1, height, pitch: 0, bearing: 0 };
  const lons = pts.map((p) => p[0]);
  const lats = pts.map((p) => p[1]);
  const [minLon, maxLon, minLat, maxLat] = [
    Math.min(...lons),
    Math.max(...lons),
    Math.min(...lats),
    Math.max(...lats),
  ];
  const center = [(minLon + maxLon) / 2, (minLat + maxLat) / 2];
  const latRad = (center[1]! * Math.PI) / 180;
  const lonSpan = Math.max(maxLon - minLon, 0.0001);
  const latSpan = Math.max((maxLat - minLat) / Math.max(Math.cos(latRad), 0.2), 0.0001);
  const span = Math.max(lonSpan, latSpan * (100 / height));
  // ~600px wide map: 360° / 2^zoom ≈ visible span; keep 35% padding.
  let zoom = Math.log2(360 / (span * 1.35)) - 0.3;
  if (pts.length === 1 || !Number.isFinite(zoom)) zoom = 12;
  zoom = Math.max(1, Math.min(16, Math.round(zoom * 10) / 10));
  return { center, zoom, height, pitch: 0, bearing: 0 };
}
