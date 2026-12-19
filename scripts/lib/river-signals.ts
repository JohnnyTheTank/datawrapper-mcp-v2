/**
 * Signals for the River scan: things in a public chart that may point at a Datawrapper finding
 * (docs/datawrapper/) — keys the catalog does not know, plan-only features, marker fields the
 * server's builder does not write, differences between the API and the published chart.
 * Pure: the caller fetches and passes everything in.
 */

import defaults from "../../src/catalog/defaults.snapshot.json" with { type: "json" };
import { checkVisualize, optionsFor } from "../../src/catalog/options.js";
import { getChartType } from "../../src/catalog/registry.js";
import { buildMarkers, type MarkerInput } from "../../src/maps/markers.js";
import { type Chart, unknownVisualizeKeys } from "./chart-checks.js";

export interface Signal {
  kind: string;
  detail: string;
  /** Entries in docs/datawrapper/ this signal is evidence for (or should be checked against). */
  refs?: string[];
}

export interface SignalInput {
  /** HTTP status of GET /v3/charts/{id}; with another status `chart` comes from the embed page. */
  status: number;
  chart?: Chart;
  /** The document of the published embed page (`fetchEmbedJson`). */
  embed?: Record<string, unknown>;
  /** `markers` of the published `dataset.json` (locator maps). */
  markers?: unknown[];
  /** Theme ids GET /v3/themes lists for this account (built-in themes). */
  builtinThemes: Set<string>;
  /** Region keys of the chart's basemap; null when GET /v3/basemaps/{id} did not find it. */
  basemapKeys?: string[] | null;
  /** River `lastUpdatedAt`: when the draft was last changed. */
  lastUpdatedAt?: string;
}

/** Fields GET /v3/charts/{id} returns for charts of other users (2026-12). */
export const KNOWN_CHART_FIELDS = new Set([
  "id",
  "publicId",
  "type",
  "title",
  "metadata",
  "externalData",
  "publicUrl",
  "publishedAt",
  "theme",
  "language",
  "url",
  // Forks: who made the original (HTML link).
  "basedOnByline",
]);
export const KNOWN_METADATA = new Set([
  "data",
  "describe",
  "visualize",
  "axes",
  "publish",
  "annotate",
  "custom",
]);
export const KNOWN_PUBLISH = new Set([
  "embed-width",
  "embed-height",
  "embed-heights",
  "embed-codes",
  "chart-height",
  "blocks",
  "export-pdf",
  "export-svg",
  "autoDarkMode",
  "force-attribution",
  "download-dataset",
  "text",
  "background",
  "show-in-river", // DOC-011
  "is-chart-template", // DOC-011
]);
/** Top-level fields of the published embed document (2026-12). */
export const KNOWN_EMBED = new Set([
  "chart",
  "visualization",
  "theme",
  "themeFonts",
  "chartAfterHeadHTML",
  "translations",
  "assets",
  "externalDataUrl",
  "nextPublicUrl",
  "chartCoreHashes",
  "isIframe",
  "isPreview",
  "isExport",
  "locales",
  "webComponentJsHash",
  "polyfillUri",
  "downloadImageFilename",
  "downloadDataFilename",
  "sourceImageFilenames",
  "downloadDataLocalized",
  "freezeAttribution",
  "disableDatawrapperAttribution",
  "entitlementFileHost",
  "ptStylesheet",
  "allowPrintExport",
  "themeDataDark",
  "themeDataLight",
  "textDirection",
  "published",
  "chartAutoDark",
  "userFeaturePreviews", // QUIRK-035
  // Charts published 2025-03 to 2025-04 (QUIRK-038).
  "blocks",
  "teamPublicSettings",
  "destinationFilename",
  "requiresAttribution", // charts published before 2026-01-29 (PLAN-010)
]);
/**
 * Marker fields the editor stores for its own bookkeeping and that were reviewed as harmless
 * (the server does not need to write them). Extend after a River review.
 */
export const REVIEWED_MARKER_FIELDS = new Set<string>([
  // 2026-12-02: numbered icons render without it (gallery map berlin-3d); geocoder id of the place.
  "point.icon.text",
  "point.wikidata",
  // 2026-12-02: editor fields listed in API-013 (seen in River maps; what they do was not checked).
  ...["point", "line", "area", "group"].flatMap((t) => [
    `${t}.visible`,
    `${t}.visibility.desktop`,
    `${t}.visibility.mobile`,
  ]),
  "line.size",
  "area.size",
  "point.icon.scale",
  "point.icon.outline",
  "point.icon.textBaseline",
  "point.icon.vCenter",
  "point.icon.oldEmptyIconDimensions",
  "point.markerSymbol",
  "point.markerTextColor",
  "point.text.buffer",
  "point.fill", // always true; maps published 2025-11 to 2026-02
  "line.fill", // true next to properties.stroke*; maps published 2025-09/10
  "point.textPosition", // null; maps published 2024-10
  "line.stroke",
  "area.locked",
  "line.locked",
  "arrow.locked",
  "arrow.anchor",
  "arrow.class",
  "group.groupId",
]);
/**
 * Reviewed marker subtrees (API-013): `data` (boundary search result, imported properties, arrow
 * labels), point `stroke`, arrow `tooltip` and `connectorLine`, line/area `icon`, imported
 * FeatureCollections under `feature`.
 */
export const REVIEWED_MARKER_PREFIXES = [
  "area.data",
  "line.data",
  "point.data",
  "arrow.data",
  "point.stroke",
  "arrow.tooltip",
  "arrow.connectorLine",
  "line.icon",
  "area.icon",
  "area.feature.features",
  "area.feature.geometries",
  "area.feature.crs",
  "area.feature.name",
  "area.feature.coordinates",
  "line.feature.features",
];
/**
 * Visualize keys outside the option catalog that are understood: custom basemap uploads (the
 * server writes `basemapRegions`/`basemapProjection` with `basemap: "custom_upload"`).
 */
export const KNOWN_EXTRA_KEYS = new Set([
  "basemapRegions",
  "basemapProjection",
  "basemapShowExtraOptions",
  "basemapFilename",
]);

const PLAN_TYPES: Record<string, string> = { "dual-axis": "PLAN-001", waterfall: "PLAN-002" };
const MAP_FAMILY = new Set(["d3-maps-choropleth", "d3-maps-symbols"]);

const isObject = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);

/** `type.field` and `type.field.sub` paths of markers; coordinates and geometries are skipped. */
export function markerPaths(markers: unknown[]): Set<string> {
  const out = new Set<string>();
  const walk = (list: unknown[]) => {
    for (const m of list) {
      if (!isObject(m)) continue;
      const type = String(m.type ?? "?");
      for (const [k, v] of Object.entries(m)) {
        out.add(`${type}.${k}`);
        if (Array.isArray(v) && (k === "markers" || k === "children")) walk(v);
        else if (isObject(v) && k !== "coordinates" && k !== "geometry")
          for (const sub of Object.keys(v)) if (sub !== "geometry") out.add(`${type}.${k}.${sub}`);
      }
    }
  };
  walk(markers);
  return out;
}

let known: Set<string> | undefined;
/** Every marker path the server's builder writes, from samples that use each input option. */
export function knownMarkerPaths(): Set<string> {
  if (known) return known;
  const samples = [
    {
      type: "point",
      title: "A",
      lat: 50,
      lon: 10,
      icon: "circle",
      color: "#333333",
      size: 1,
      stroke: "#ffffff",
      label: "top-left",
      offset: [10, 10],
      icon_text: "1",
      tooltip: "t",
      bold: true,
      italic: true,
      uppercase: true,
      font_size: 14,
      label_style: "box",
      rotate: 10,
      icon_background: true,
      show_on: "mobile",
      group: "g",
    },
    { type: "point", title: "P", lat: 50, lon: 10, pie: { value: 0.5 } },
    {
      type: "line",
      title: "L",
      coordinates: [
        [10, 50],
        [11, 51],
      ],
      color: "#c71e1d",
      width: 3,
      opacity: 0.8,
      dashed: "dotted",
      tooltip: "t",
      show_on: "desktop",
      group: "g",
    },
    {
      type: "area",
      title: "A",
      coordinates: [
        [
          [10, 50],
          [11, 50],
          [11, 51],
        ],
      ],
      fill: "#c71e1d",
      opacity: 0.2,
      stroke: "#000000",
      stroke_width: 1,
      dashed: true,
      exact_shape: true,
      pattern: "diagonal-up",
      pattern_width: 3,
      pattern_gap: 3,
      tooltip: "t",
      group: "g",
    },
    {
      type: "area",
      coordinates: [
        [
          [10, 50],
          [11, 50],
          [11, 51],
        ],
      ],
      outline_only: true,
    },
    { type: "circle", title: "C", lat: 50, lon: 10, radius_km: 10, dashed: "dashed", pattern: "vertical" },
    {
      type: "arrow",
      title: "R",
      from: [10, 50],
      to: [11, 51],
      color: "#333333",
      opacity: 1,
      width: 2,
      curve: 0.5,
      head: "lines",
      bidirectional: true,
      show_on: "all",
      group: "g",
    },
    { type: "arrow", from: [10, 50], to: [11, 51], style: "flow", gradient: true },
  ] as unknown as MarkerInput[];
  const paths = new Set<string>();
  for (const s of samples) for (const p of markerPaths(buildMarkers([s], []))) paths.add(p);
  known = paths;
  return paths;
}

let allKeys: Set<string> | undefined;
/** Visualize keys any chart type of the catalog knows. */
function anyTypeKnows(key: string): boolean {
  allKeys ??= new Set(Object.keys(defaults).flatMap((t) => [...optionsFor(t).keys()]));
  return allKeys.has(key) || KNOWN_EXTRA_KEYS.has(key);
}

/** Publishing adds ids to annotations that have none (QUIRK-036): ids are not compared. */
const withoutIds = (v: unknown): unknown =>
  Array.isArray(v) ? v.map((x) => (isObject(x) ? { ...x, id: undefined } : x)) : v;
const differs = (a: unknown, b: unknown) => JSON.stringify(withoutIds(a)) !== JSON.stringify(withoutIds(b));

export function riverSignals(input: SignalInput): Signal[] {
  const out: Signal[] = [];
  const add = (kind: string, detail: string, refs?: string[]) =>
    out.push({ kind, detail, ...(refs ? { refs } : {}) });
  const { chart } = input;
  if (!chart) {
    add("unreadable", `GET /v3/charts/{id} answered ${input.status}, no embed page`, ["API-007"]);
    return out;
  }
  const meta = chart.metadata ?? {};
  const vis = meta.visualize ?? {};

  for (const k of Object.keys(chart)) if (!KNOWN_CHART_FIELDS.has(k)) add("chart-field", k);
  for (const k of Object.keys(meta)) if (!KNOWN_METADATA.has(k)) add("metadata-section", k);

  // Types and options
  if (!getChartType(chart.type)) {
    const plan = PLAN_TYPES[chart.type];
    add(
      "unknown-type",
      `${chart.type} — visualize keys: ${Object.keys(vis).sort().join(", ")}`,
      plan ? [plan] : undefined,
    );
  } else {
    // The editor keeps the keys of other chart types after a type switch: one signal per chart.
    const unknown = unknownVisualizeKeys(chart.type, vis);
    for (const k of unknown.filter((k) => !anyTypeKnows(k)))
      add("unknown-key", `${chart.type} visualize.${k} = ${JSON.stringify(vis[k]).slice(0, 120)}`, [
        "DOC-009",
      ]);
    const foreign = unknown.filter((k) => anyTypeKnows(k) && !KNOWN_EXTRA_KEYS.has(k));
    if (foreign.length)
      add(
        "other-type-keys",
        `${chart.type}: ${foreign.length} keys of other types (${foreign.slice(0, 6).join(", ")}${foreign.length > 6 ? ", …" : ""})`,
      );
    for (const e of checkVisualize(chart.type, vis).errors) add("type-error", e);
  }

  // Plan features and publish settings
  const publish = meta.publish ?? {};
  for (const k of Object.keys(publish)) if (!KNOWN_PUBLISH.has(k)) add("publish-key", k, ["PLAN-010"]);
  const blocks = isObject(publish.blocks) ? publish.blocks : {};
  for (const b of ["download-pdf", "download-svg"])
    if (blocks[b] === true) add("plan-feature", `footer ${b}`, ["PLAN-010"]);
  const logo = isObject(blocks.logo) ? blocks.logo : {};
  if (logo.enabled === true || logo.id)
    add("plan-feature", `logo ${String(logo.id ?? "")} enabled=${logo.enabled}`, ["PLAN-006"]);
  if ("force-attribution" in publish)
    add("plan-feature", `force-attribution = ${JSON.stringify(publish["force-attribution"])}`, ["PLAN-010"]);
  for (const f of ["export-pdf", "export-svg"])
    if (isObject(publish[f]) && Object.keys(publish[f] as object).length)
      add(
        "plan-feature",
        `${f} settings: ${Object.keys(publish[f] as object)
          .sort()
          .join(", ")}`,
        ["PLAN-003"],
      );
  if (chart.theme && !input.builtinThemes.has(chart.theme)) add("custom-theme", chart.theme, ["PLAN-006"]);

  // Maps
  // custom_upload: the geometry is inline (`src/charts/service.ts` writes it the same way).
  if (MAP_FAMILY.has(chart.type) && typeof vis.basemap === "string" && vis.basemap !== "custom_upload") {
    if (input.basemapKeys === null)
      add("basemap", `basemap "${vis.basemap}" not in GET /v3/basemaps`, ["PLAN-009"]);
    else if (
      input.basemapKeys &&
      typeof vis["map-key-attr"] === "string" &&
      !input.basemapKeys.includes(vis["map-key-attr"])
    )
      add("basemap", `map-key-attr "${vis["map-key-attr"]}" is not a key of ${vis.basemap}`);
  }
  if (input.markers) {
    const knownPaths = knownMarkerPaths();
    const unknown = [...markerPaths(input.markers)].filter(
      (p) =>
        !knownPaths.has(p) &&
        !REVIEWED_MARKER_FIELDS.has(p) &&
        !REVIEWED_MARKER_PREFIXES.some((x) => p === x || p.startsWith(`${x}.`)),
    );
    if (unknown.length) add("marker-key", unknown.sort().join(", "), ["API-013", "DOC-004"]);
  }

  // Published chart vs. API
  const embed = input.embed;
  if (embed) {
    for (const k of Object.keys(embed)) if (!KNOWN_EMBED.has(k)) add("embed-field", k);
    for (const f of ["disableDatawrapperAttribution", "freezeAttribution"])
      if (embed[f] === true) add("attribution", `embed ${f} = true`, ["PLAN-010"]);
    if (embed.requiresAttribution === false)
      add("attribution", "embed requiresAttribution = false", ["PLAN-010"]);
    const pub = isObject(embed.chart) ? embed.chart : {};
    const pubMeta = isObject(pub.metadata) ? pub.metadata : {};
    const unchanged =
      !!chart.publishedAt &&
      !!input.lastUpdatedAt &&
      Date.parse(input.lastUpdatedAt) <= Date.parse(chart.publishedAt);
    if (unchanged) {
      if (pub.type && pub.type !== chart.type)
        add("published-drift", `type ${chart.type} → published ${String(pub.type)}`);
      const pubVis = isObject(pubMeta.visualize) ? pubMeta.visualize : {};
      const keys = new Set([...Object.keys(vis), ...Object.keys(pubVis)]);
      const changed = [...keys].filter((k) => differs(vis[k], pubVis[k]));
      if (changed.length) add("published-drift", `visualize ${changed.sort().join(", ")}`);
    }
  }
  return out;
}
