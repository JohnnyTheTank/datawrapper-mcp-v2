/**
 * Chart orchestration: validate everything locally first (no quota spent on bad input), then
 * create/patch/upload in as few API calls as possible, and report partial failures precisely.
 */
import { type AnnotationInput, buildAnnotations } from "../catalog/annotations.js";
import { checkVisualize, optionsFor } from "../catalog/options.js";
import { type ChartTypeInfo, getChartType, resolveChartType } from "../catalog/registry.js";
import { applyStyle, type Style } from "../catalog/style.js";
import { styleFieldsFor } from "../catalog/style-support.js";
import {
  type CanonicalResult,
  canonicalizeNumbers,
  checkDataForType,
  GEO_KEY,
  toCsv,
} from "../data/analyze.js";
import {
  type ColumnProfile,
  DataError,
  type DataInput,
  isBareMonthOrWeekdayColumn,
  LONG_FORMAT_HINT,
  type NormalizedData,
  normalizeData,
  parseCsv,
  profileColumn,
} from "../data/normalize.js";
import { type PanelGroups, panelGroups } from "../data/panels.js";
import { type DatawrapperClient, EDITOR_BASE_URL } from "../dw/client.js";
import type { Chart, ChartMetadata } from "../dw/types.js";
import { listBasemaps, matchRegions, searchBasemaps } from "../maps/basemaps.js";
import { BoundaryError, resolveBoundaries } from "../maps/boundaries.js";
import { hemicycleGeoJson, hemicycleSeats } from "../maps/hemicycle.js";
import {
  buildLegend,
  buildMarkers,
  fitBounds,
  fitView,
  type MarkerInput,
  MarkerLimitError,
} from "../maps/markers.js";
import { prepareTopology, TopoJsonError } from "../maps/topojson.js";
import {
  applyMergePatch,
  type DiffEntry,
  diff,
  isPlainObject,
  keyed,
  mergePatches,
  splitPath,
} from "../metadata/merge.js";
import { runChecks } from "./checks.js";
import type { MapInput } from "./spec.js";
import { formulaVariables, resolveFormula, resolveTemplate, tooltipVariables } from "./variables.js";

export class ChartInputError extends Error {
  constructor(
    message: string,
    readonly details: string[] = [],
  ) {
    super(message);
  }
}

export interface ChartContentInput {
  title?: string;
  intro?: string;
  notes?: string;
  byline?: string;
  source_name?: string;
  source_url?: string;
  alt_text?: string;
  data?: DataInput;
  markers?: MarkerInput[];
  map?: MapInput;
  axes?: Record<string, string | string[]>;
  style?: Style;
  annotations?: AnnotationInput[];
  visualize?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
  theme?: string;
  language?: string;
  folder_id?: number;
  transpose?: boolean;
  column_types?: Record<string, "text" | "number" | "date" | "auto">;
  hide_columns?: string[];
  show_columns?: string[];
  computed_columns?: { name: string; formula: string }[];
  custom_fields?: Record<string, string>;
}

export interface BuildResult {
  metadata: Record<string, unknown>;
  /** CSV text or marker JSON to upload, if any. */
  upload?: string | Record<string, unknown>;
  externalData?: string;
  /** Custom basemap TopoJSON to upload as `<chartId>.map.json`. */
  customBasemap?: string;
  warnings: string[];
  notes: string[];
  data?: NormalizedData;
  /** Column name → variable for tooltip templates and formulas (types with tooltips, computed columns). */
  variables?: Record<string, string>;
}

export function editorUrl(id: string, step = "visualize"): string {
  return `${EDITOR_BASE_URL}/chart/${id}/${step}`;
}

export function chartUrls(
  chart: Pick<Chart, "id" | "publicUrl" | "publicVersion" | "type"> & Partial<Pick<Chart, "publishedAt">>,
) {
  const isMap = chart.type?.startsWith("d3-maps") || chart.type === "locator-map";
  // Unpublished charts keep their old publicUrl in the API, but it no longer works.
  const published = !!(chart.publishedAt || chart.publicVersion);
  return {
    editor_url: isMap ? `${EDITOR_BASE_URL}/edit/${chart.id}` : editorUrl(chart.id),
    public_url:
      published && chart.publicUrl
        ? chart.publicUrl.startsWith("//")
          ? `https:${chart.publicUrl}`
          : chart.publicUrl
        : null,
  };
}

/** Chart types Datawrapper offers on Business/Enterprise plans only (not supported by this server). */
export const PLAN_ONLY_TYPES: Record<string, { title: string; alternatives: string }> = {
  "dual-axis": {
    title: "Dual-axis chart",
    alternatives:
      "two charts next to each other or small multiples, a scatter plot, or an indexed line chart (d3-lines, both series as % change from a start value)",
  },
  waterfall: {
    title: "Waterfall chart",
    alternatives:
      "a bar or column chart of the changes (d3-bars / column-chart with negative_color), or a stacked column chart with an invisible base series",
  },
};

/** Chart forms people ask for by name that are built on another type (recipes in the skills). */
const RECIPES = "get_guide('building-charts', 'references/recipes.md')";
const RECIPE_FORMS: [RegExp, string, string][] = [
  [/lollipop/i, "it is a scatter plot (d3-scatter-plot) with one custom line per row", RECIPES],
  [
    /strip|jitter|bee.?swarm/i,
    "the closest form is a strip plot, a scatter plot (d3-scatter-plot) with the group as y plus a small offset",
    RECIPES,
  ],
  [/ridge|joy/i, "it is a line chart (d3-lines) with style.ridgeline", RECIPES],
  [/pyramid/i, "it is a split bar chart (d3-bars-split) with style.mirror", RECIPES],
  [
    /forecast|projection/i,
    "it is a line chart (d3-lines) with a dashed second series (style.series_styles)",
    RECIPES,
  ],
  [/confidence|uncertainty|error.?band/i, "it is a line chart (d3-lines) with style.band", RECIPES],
  [
    /slope|bump/i,
    "it is a line chart (d3-lines): slope = two dates with x ticks at the ends, bump = ranks on a reversed y axis with symbols",
    "get_guide('choosing-a-chart')",
  ],
];

export function resolveTypeOrThrow(input: string): ChartTypeInfo {
  const { type, suggestions } = resolveChartType(input);
  const planOnly = Object.entries(PLAN_ONLY_TYPES).find(([id]) =>
    input
      .toLowerCase()
      .replace(/[\s_]+/g, "-")
      .includes(id === "dual-axis" ? "dual" : id),
  );
  if (!type && planOnly) {
    throw new ChartInputError(
      `${planOnly[1].title}s are only available on Datawrapper Business and Enterprise plans, and this server does not create them. Alternatives: ${planOnly[1].alternatives}.`,
    );
  }
  const form = !type ? RECIPE_FORMS.find(([re]) => re.test(input)) : undefined;
  if (form) {
    throw new ChartInputError(`"${input}" is not a chart type of its own: ${form[1]}. Steps: ${form[2]}.`);
  }
  if (!type) {
    throw new ChartInputError(
      `Unknown chart type "${input}".${suggestions.length ? ` Did you mean: ${suggestions.join(", ")}?` : ""} Call describe_chart_type without arguments for the full list.`,
    );
  }
  return type;
}

/** Load the chart's current data as a NormalizedData profile (no quota). */
export async function loadChartData(
  client: DatawrapperClient,
  id: string,
  signal?: AbortSignal,
): Promise<NormalizedData | undefined> {
  try {
    const raw = await client.getData(id, signal);
    if (typeof raw !== "string" || !raw.trim()) return undefined;
    const { headers, rows } = parseCsv(raw);
    return {
      kind: "inline",
      csv: raw,
      headers,
      rows,
      rowCount: rows.length,
      columns: headers.map((h, i) =>
        profileColumn(
          h,
          rows.map((r) => r[i] ?? ""),
        ),
      ),
      warnings: [],
    };
  } catch {
    return undefined;
  }
}

const TRANSPOSED_TYPES = new Set([
  "grouped-column-chart",
  "stacked-column-chart",
  "d3-multiple-pies",
  "d3-multiple-donuts",
]);
/** Multi-series types whose color key Datawrapper's editor turns on but the API leaves off. */
const LEGEND_TYPES = new Set(["d3-bars-grouped", "d3-bars-stacked", "d3-bars-bullet", "d3-dot-plot"]);
const SYMBOLS_NEED_COORDINATES =
  "Symbol maps place symbols by latitude/longitude. Add lat and lon columns (e.g. the center of each region or city; set map.lat_column/lon_column if they are named differently). Region names or codes alone draw no symbols — for values per region use a choropleth map (d3-maps-choropleth).";
const LAT_COLUMN = /^(lat|latitude|breite|breitengrad)$/i;
const LON_COLUMN = /^(lon|lng|long|longitude|länge|laenge|längengrad)$/i;

/** Whether symbol-map data carries coordinates (detected or given via map.lat_column/lon_column). */
function hasLatLon(data: NormalizedData, m: { lat_column?: string; lon_column?: string }): boolean {
  const has = (name: string | undefined, re: RegExp) =>
    name ? data.headers.includes(name) : data.columns.some((c) => re.test(c.name));
  return has(m.lat_column, LAT_COLUMN) && has(m.lon_column, LON_COLUMN);
}

function defaultAxes(type: ChartTypeInfo, data: NormalizedData): Record<string, string | string[]> {
  // Datawrapper auto-assigns most axes from column order; only maps need explicit mapping.
  const axes: Record<string, string | string[]> = {};
  if (type.id === "d3-maps-symbols") {
    const lat = data.columns.find((c) => LAT_COLUMN.test(c.name));
    const lon = data.columns.find((c) => LON_COLUMN.test(c.name));
    if (lat && lon) {
      axes.lat = lat.name;
      axes.lon = lon.name;
    }
    const value = data.columns.find((c) => c.type === "number" && c !== lat && c !== lon);
    if (value) axes.area = value.name;
    const label = data.columns.find((c) => c.type === "text");
    if (label) axes.labels = label.name;
  }
  if (type.id === "d3-scatter-plot") {
    // labels = first text column, color = second text column, x/y/size = numeric columns in order.
    const texts = data.columns.filter((c) => c.type === "text");
    const nums = data.columns.filter((c) => c.type === "number");
    if (texts[0]) axes.labels = texts[0].name;
    if (texts[1]) axes.color = texts[1].name;
    if (nums[0]) axes.x = nums[0].name;
    if (nums[1]) axes.y = nums[1].name;
    if (nums[2]) axes.size = nums[2].name;
  }
  return axes;
}

/**
 * Small multiple lines: detect grouped data (several lines per panel) and store the choice. New
 * data, axes or a new type set `axes.x`/`axes.groups` and `datasetType` explicitly, because
 * Datawrapper's "auto" takes the first text column as the panels and needs four rows; wide data
 * on a chart that was grouped resets them.
 */
function applyPanelGroups(
  data: NormalizedData,
  isNew: boolean,
  input: ChartContentInput,
  opts: { current?: ChartMetadata; typeChanged?: boolean },
  meta: Record<string, Record<string, unknown>>,
): PanelGroups | undefined {
  const cur = opts.current;
  const raw = input.visualize?.datasetType;
  const stored = (cur?.visualize as Record<string, unknown> | undefined)?.datasetType;
  const groups = panelGroups(data, { ...cur?.axes, ...input.axes }, raw ?? (isNew ? undefined : stored));
  if (!isNew && !input.axes && !opts.typeChanged) return groups;
  if (groups) {
    meta.axes!.x ??= groups.x;
    meta.axes!.groups ??= groups.group;
    meta.visualize!.datasetType = "grouped";
  } else if (cur?.axes?.groups || stored === "grouped") {
    meta.visualize!.datasetType = "wide";
    meta.axes!.groups = null;
    if (typeof cur?.axes?.x === "string" && !data.headers.includes(cur.axes.x)) meta.axes!.x ??= null;
  }
  return groups;
}

/**
 * Build the metadata patch (and upload payload) for a chart type from friendly input.
 * `current` is the chart's existing metadata when updating (used for annotation merging).
 */
export async function buildChart(
  client: DatawrapperClient,
  type: ChartTypeInfo,
  input: ChartContentInput,
  opts: {
    existingData?: NormalizedData;
    current?: ChartMetadata;
    annotationMode?: "append" | "replace";
    /** update_chart changes the chart type (transpose has to follow the new type). */
    typeChanged?: boolean;
    signal?: AbortSignal;
  },
): Promise<BuildResult> {
  const warnings: string[] = [];
  const notes: string[] = [];
  const meta: Record<string, Record<string, unknown>> = {
    describe: {},
    visualize: {},
    data: {},
    axes: {},
    annotate: {},
    publish: {},
    custom: {},
  };
  let upload: BuildResult["upload"];
  let externalData: string | undefined;
  let data: CanonicalResult | undefined;

  // ---------------------------------------------------------------- describe
  const d = meta.describe!;
  if (input.intro !== undefined) d.intro = input.intro;
  if (input.byline !== undefined) d.byline = input.byline;
  if (input.source_name !== undefined) d["source-name"] = input.source_name;
  if (input.source_url !== undefined) {
    // A link people click in the chart footer: web links only ("example.org/data" stays as given).
    const scheme = input.source_url
      .trim()
      .match(/^([a-z][a-z0-9+.-]*):/i)?.[1]
      ?.toLowerCase();
    if (scheme && scheme !== "http" && scheme !== "https" && !/^[^/]+:\d/.test(input.source_url.trim()))
      throw new ChartInputError("source_url must be an http(s) link.");
    d["source-url"] = input.source_url;
  }
  if (input.alt_text !== undefined) d["aria-description"] = input.alt_text;
  if (input.notes !== undefined) meta.annotate!.notes = input.notes;

  // ---------------------------------------------------------------- data
  if (type.dataFormat === "markers") {
    if (input.data)
      throw new ChartInputError(
        "Locator maps take `markers`, not `data`. Pass points/lines/areas in `markers`.",
      );
    if (input.markers?.some((mk) => mk.type === "boundary")) {
      try {
        input = {
          ...input,
          markers: await resolveBoundaries(input.markers, notes, {
            fetch: client.fetchImpl,
            signal: opts.signal,
          }),
        };
      } catch (e) {
        if (e instanceof BoundaryError) throw new ChartInputError(e.message);
        throw e;
      }
    }
    if (input.markers) {
      try {
        upload = { markers: buildMarkers(input.markers, warnings) };
      } catch (e) {
        if (e instanceof MarkerLimitError) throw new ChartInputError(e.message);
        throw e;
      }
      meta.data!.json = true;
      if (!input.visualize?.view) meta.visualize!.view = fitView(input.markers, input.map?.view?.height);
    }
    if (input.map?.style) meta.visualize!.style = input.map.style;
    const map = input.map ?? {};
    if (map.mini_map !== undefined) {
      const mm = typeof map.mini_map === "object" ? map.mini_map : {};
      meta.visualize!.miniMap = {
        enabled: map.mini_map !== false,
        opt: "globe",
        ...(mm.position ? { position: mm.position } : {}),
        ...(mm.size ? { size: mm.size } : {}),
      };
      if (mm.type === "region")
        warnings.push(
          "map.mini_map.type 'region' is for choropleth/symbol maps; locator maps use a globe inset.",
        );
    }
    if (map.projection === "globe" || map.projection === "mercator")
      meta.visualize!.projection = map.projection;
    else if (map.projection)
      warnings.push(
        `map.projection "${map.projection}" applies to custom TopoJSON maps; locator maps use 'mercator' or 'globe'.`,
      );
    if (map.scale_unit) meta.visualize!.scaleUnit = map.scale_unit;
    if (map.place_labels !== undefined) meta.visualize!.mapLabel = map.place_labels;
    if (map.view) {
      const view = { ...((meta.visualize!.view as Record<string, unknown> | undefined) ?? {}) };
      for (const [k, v] of Object.entries(map.view)) if (v !== undefined) view[k] = v;
      // The editor re-derives center/zoom from view.fit, so a manual center/zoom needs matching
      // bounds; without a known center the stale bounds are dropped instead.
      if (map.view.center || map.view.zoom !== undefined || map.view.height !== undefined)
        view.fit =
          Array.isArray(view.center) && typeof view.zoom === "number"
            ? fitBounds(view.center as [number, number], view.zoom, (view.height as number | undefined) ?? 75)
            : null;
      meta.visualize!.view = view;
    }
    if (map.layers) meta.visualize!.visibility = { ...map.layers };
    if (map.compass !== undefined) meta.visualize!.compass = map.compass;
    if (map.scale_bar !== undefined) meta.visualize!.scale = map.scale_bar;
    if (map.legend !== undefined) meta.visualize!.key = buildLegend(map.legend, warnings);
  } else if (input.markers) {
    throw new ChartInputError(`\`markers\` only work with locator-map; ${type.id} needs \`data\`.`);
  }

  if (input.data) {
    try {
      data = canonicalizeNumbers(normalizeData(input.data));
    } catch (e) {
      if (e instanceof DataError) throw new ChartInputError(e.message);
      throw e;
    }
    // A wide table with years as column headers: lines need the time axis in the first column.
    if (yearsAsHeaders(type, data, input)) {
      const firstValues = data.rows.slice(0, 3).map((r) => r[0]);
      data = canonicalizeNumbers(
        normalizeData({
          csv: toCsv(
            ["Year", ...data.rows.map((r) => r[0] ?? "")],
            data.headers.slice(1).map((h, j) => [h, ...data!.rows.map((r) => r[j + 1] ?? "")]),
          ),
        }),
      );
      notes.push(
        `The column headers were years, so the data was transposed: years are the x axis, the rows (${firstValues.join(", ")}${data.headers.length > 4 ? ", …" : ""}) are the lines. Pass transpose: false to keep the original orientation.`,
      );
    }
    if (input.style?.ridgeline && type.id === "d3-lines" && data.kind === "inline") {
      const r = ridgeline(data, input.style, warnings);
      if (r) {
        data = r.data;
        input = {
          ...input,
          style: r.style,
          annotations: [...r.labels, ...(input.annotations ?? [])],
          visualize: {
            "y-grid-labels": "off",
            "y-grid": "off",
            "show-tooltips": false,
            ...(input.visualize ?? {}),
          },
        };
        notes.push(r.note);
      }
    }
    if (input.map?.hemicycle) {
      if (type.id !== "d3-maps-choropleth")
        throw new ChartInputError("map.hemicycle works with d3-maps-choropleth only.");
      if (data.kind !== "inline")
        throw new ChartInputError("map.hemicycle needs inline data (party, seats).");
      const h = hemicycle(data, input.map.hemicycle, notes);
      data = h.data;
      input = {
        ...input,
        map: {
          ...input.map,
          topojson: h.geojson,
          key_attr: "seat",
          region_column: "Seat",
          value_column: "Party",
          ...(h.patterns ? { patterns: h.patterns } : {}),
        },
        visualize: {
          tooltip: { enabled: true, title: "{{ party }}", body: "", sticky: false },
          ...(input.visualize ?? {}),
        },
      };
    }
    warnings.push(...data.warnings);
    if (data.kind === "inline") {
      upload = data.csv!;
      // Tables merge an empty header cell with the column to its left (double headers, narrow
      // heatmap columns, spacer columns between sparklines), so blank headers stay blank there.
      if (type.id === "tables" && data.blankHeaders?.length) {
        const blank = new Set(data.blankHeaders);
        upload = toCsv(
          data.headers.map((h, i) => (blank.has(i) ? "" : h)),
          data.rows,
        );
      } else if (data.blankHeaders?.length) {
        const names = data.blankHeaders.map((i) => `"${data!.headers[i]}"`).join(", ");
        warnings.push(
          `Empty column header(s) named ${names}; give them meaningful names (they become labels).`,
        );
      }
    } else {
      externalData = data.externalUrl;
      if (data.kind === "google_sheet") {
        meta.data!["upload-method"] = "google-spreadsheet";
        meta.data!["google-spreadsheet-src"] = data.externalUrl;
      } else {
        if (/\.json(\?|$)/i.test(data.externalUrl ?? ""))
          warnings.push(
            "external_url points to JSON; Datawrapper reads live data as CSV only (JSON works for locator-map markers). Publish the data as CSV.",
          );
        meta.data!["upload-method"] = "external-data";
        meta.data!["external-data"] = data.externalUrl;
        meta.data!["use-datawrapper-cdn"] = true;
        if (data.externalMetadataUrl) meta.data!["external-metadata"] = data.externalMetadataUrl;
      }
      notes.push(
        data.kind === "google_sheet"
          ? "Datawrapper reads the Google Sheet when the chart is opened in its editor; the published chart changes on republish. For live updates pass the sheet URL as data.external_url instead."
          : "Live data: Datawrapper fetches the source every minute for 24 h after publishing, then hourly until 30 days after the last publish, then stops (republishing restarts the clock).",
      );
    }
  }
  const effectiveData = data ?? opts.existingData;
  // Grouped/stacked column charts read series from rows and multiple pies/donuts draw one pie per
  // column; transpose so the first column holds the x categories / one pie per row (like every
  // other chart type). Override with metadata.data.transpose.
  const transposed = data?.kind === "inline" && TRANSPOSED_TYPES.has(type.id);
  // New data or a new type: transpose follows the type (also for live data), and turns off again
  // when a grouped/stacked column chart becomes another type.
  if (data || opts.typeChanged) {
    const want = TRANSPOSED_TYPES.has(type.id);
    const had = opts.current?.data?.transpose === true;
    if (want || had) meta.data!.transpose = want;
  }
  // Month/weekday names without a year are dates to Datawrapper ("Jan 2026" on the axis).
  if (
    data?.kind === "inline" &&
    data.columns[0]?.type === "text" &&
    isBareMonthOrWeekdayColumn(data.rows.map((r) => r[0] ?? ""))
  ) {
    meta.data!["column-format"] = { [data.headers[0]!]: { type: "text" } };
  }
  // Codes with leading zeros (FIPS "01001", ZIP "02134") would lose them as numbers in Datawrapper.
  const codes = data?.kind === "inline" ? data.columns.filter((c) => c.code) : [];
  if (codes.length) {
    const cf = { ...((meta.data!["column-format"] as Record<string, unknown>) ?? {}) };
    for (const c of codes) cf[c.name] = { type: "text" };
    meta.data!["column-format"] = cf;
  }

  // ---------------------------------------------------------------- data settings
  applyDataSettings(input, effectiveData, opts.current, meta, warnings, notes);

  // ---------------------------------------------------------------- column variables
  // Tooltip templates and formulas address columns by Datawrapper's variable names; rewrite near
  // misses before upload (tooltips are not part of the PNG preview, so a wrong name goes unseen).
  let variables: Record<string, string> | undefined;
  if (effectiveData?.kind === "inline") {
    const computed = [
      ...((opts.current?.describe?.["computed-columns"] as { name?: string }[] | undefined) ?? []),
      ...(input.computed_columns ?? []),
    ]
      .map((c) => c.name ?? "")
      .filter((n) => n && !effectiveData.headers.includes(n));
    const vars = tooltipVariables([...effectiveData.headers, ...computed]);
    const tooltip = input.style?.tooltip;
    if (tooltip && typeof tooltip === "object") {
      const next = { ...tooltip };
      for (const field of ["title", "body"] as const) {
        const tpl = tooltip[field];
        if (!tpl) continue;
        const r = resolveTemplate(tpl, vars, `Tooltip ${field}`);
        next[field] = r.text;
        if (r.fixes.length) notes.push(`Tooltip ${field}: rewrote ${r.fixes.join(", ")}.`);
        warnings.push(...r.unknown);
      }
      input = { ...input, style: { ...input.style, tooltip: next } };
    }
    // Reported when the call touches what they serve: new data on a type with tooltips, a tooltip
    // template or computed columns.
    if (
      input.computed_columns?.length ||
      (tooltip && typeof tooltip === "object") ||
      (data && styleFieldsFor(type.id).includes("tooltip"))
    )
      variables = Object.fromEntries(vars);
  }

  // ---------------------------------------------------------------- axes & data checks
  if (input.axes) Object.assign(meta.axes!, input.axes);
  const groups =
    type.id === "multiple-lines" && effectiveData
      ? applyPanelGroups(effectiveData, !!data, input, opts, meta)
      : undefined;
  // Grouped data is what this type expects then, not long data that needs a pivot.
  if (groups)
    for (let i = warnings.length - 1; i >= 0; i--)
      if (warnings[i]!.startsWith(LONG_FORMAT_HINT)) warnings.splice(i, 1);
  if (effectiveData && data) {
    const check = checkDataForType(type, effectiveData, { ...input.axes });
    if (!check.ok && !type.id.startsWith("d3-maps")) {
      throw new ChartInputError(`The data does not fit a ${type.title}.`, check.errors);
    }
    warnings.push(...check.warnings);
    if (!input.axes) Object.assign(meta.axes!, defaultAxes(type, effectiveData));
  }

  // ---------------------------------------------------------------- maps
  let customBasemap: string | undefined;
  if (input.map?.topojson) {
    if (type.id !== "d3-maps-choropleth")
      throw new ChartInputError("map.topojson works with d3-maps-choropleth only.");
    if (input.map.basemap) throw new ChartInputError("Pass either map.basemap or map.topojson, not both.");
    customBasemap = applyCustomMap(input, effectiveData, meta, warnings, notes);
  } else if (type.id === "d3-maps-choropleth" || (type.id === "d3-maps-symbols" && input.map?.basemap)) {
    await applyMap(
      client,
      type,
      input,
      effectiveData,
      data,
      meta,
      warnings,
      notes,
      opts.signal,
      (fixedCsv) => {
        upload = fixedCsv;
      },
    );
  } else if (type.id === "d3-maps-symbols" && input.data) {
    meta.visualize!.basemap ??= "world-2019";
    if (!input.map?.basemap)
      notes.push(
        "No basemap given for the symbol map; using 'world-2019'. Set map.basemap (see find_basemap) for a regional map.",
      );
  }
  if (type.id === "d3-maps-symbols" && effectiveData && data) {
    if (input.map?.lat_column) meta.axes!.lat = input.map.lat_column;
    if (input.map?.lon_column) meta.axes!.lon = input.map.lon_column;
    if (!meta.axes!.lat && !hasLatLon(effectiveData, input.map ?? {}))
      throw new ChartInputError(SYMBOLS_NEED_COORDINATES);
  }

  if (type.id === "d3-maps-choropleth" || type.id === "d3-maps-symbols")
    applyMapOptions(type, input.map ?? {}, effectiveData, meta, warnings);
  else if (type.id !== "locator-map") {
    const mapOnly = (
      ["crop_to_data", "hide_empty", "zoomable", "labels", "symbols", "group_symbols"] as const
    ).filter((k) => input.map?.[k] !== undefined);
    if (mapOnly.length)
      warnings.push(`map.${mapOnly.join("/")} only apply to choropleth and symbol maps; ignored.`);
  }

  // ---------------------------------------------------------------- style
  const sp = applyStyle(
    type.id,
    input.style,
    effectiveData,
    warnings,
    (opts.current?.visualize as Record<string, unknown> | undefined) ?? {},
    groups ?? null,
  );
  for (const k of ["visualize", "describe", "data", "publish", "axes"] as const) {
    meta[k] = mergePatches(meta[k], sp[k]);
  }
  // Units stripped from the cells ($, %, kg) come back as number prefix/suffix; integer value
  // columns that look like years stay numbers (Datawrapper would read them as dates).
  if (data?.kind === "inline") {
    const cfNow = { ...((meta.data!["column-format"] as Record<string, Record<string, unknown>>) ?? {}) };
    const explicitUnit =
      input.style?.number_prepend !== undefined || input.style?.number_append !== undefined;
    const unitCols: string[] = [];
    for (const c of data.columns) {
      if (c.type !== "number") continue;
      const unit = data.units[c.name];
      if (c.yearLike || (unit && !explicitUnit)) {
        cfNow[c.name] = {
          type: "number",
          ...(unit && !explicitUnit
            ? { "number-prepend": unit.prepend ?? "", "number-append": unit.append ?? "" }
            : {}),
          ...(cfNow[c.name] ?? {}),
        };
        if (unit && !explicitUnit) unitCols.push(c.name);
      }
    }
    if (Object.keys(cfNow).length) meta.data!["column-format"] = cfNow;
    const numericCols = data.columns.filter((c) => c.type === "number").map((c) => c.name);
    const units = unitCols.map((c) => JSON.stringify(data!.units[c]));
    if (unitCols.length && unitCols.length === numericCols.length && new Set(units).size === 1) {
      const u = data.units[unitCols[0]!]!;
      meta.describe!["number-prepend"] ??= u.prepend ?? "";
      meta.describe!["number-append"] ??= u.append ?? "";
    }
    if (type.id === "tables" && unitCols.length) {
      const columns = keyed(meta.visualize!.columns as Record<string, Record<string, unknown>>);
      for (const c of unitCols) {
        const u = data.units[c]!;
        const col = (columns[c] ??= {});
        if (u.prepend) col.prepend ??= u.prepend;
        if (u.append) col.append ??= u.append;
      }
      meta.visualize!.columns = columns;
    }
  }
  // After transposing, the value columns are the row labels: copy the number format to them too.
  const cf = meta.data!["column-format"] as Record<string, Record<string, unknown>> | undefined;
  if (transposed && data && cf) {
    const template = Object.values(cf).find((f) => f.type === "number");
    if (template) for (const r of data.rows) if (r[0]) cf[r[0]] ??= { ...template };
  }

  // Replacing the data: cell edits made in the editor are stored by row/column index and would
  // land on the wrong cells; formats of columns that no longer exist are dropped.
  if (data?.kind === "inline" && opts.current?.data) {
    const curData = opts.current.data;
    if (Array.isArray(curData.changes) && curData.changes.length) {
      meta.data!.changes = [];
      notes.push(
        `Removed ${curData.changes.length} manual cell edit(s) made in the Datawrapper editor; they referred to the old data.`,
      );
    }
    const curFormats = curData["column-format"];
    if (isPlainObject(curFormats)) {
      const keep = new Set([...data.headers, ...(transposed ? data.rows.map((r) => r[0] ?? "") : [])]);
      const stale = Object.keys(curFormats as object).filter((c) => !keep.has(c));
      if (stale.length) {
        const next = { ...((meta.data!["column-format"] as object) ?? {}) } as Record<string, unknown>;
        for (const c of stale) if (!(c in next)) next[c] = null;
        meta.data!["column-format"] = next;
      }
    }
  }

  // Scatter plots only color by the color column with a category map (verified live: without it
  // every symbol keeps the base color) and only size by the size column with size "dynamic".
  if (type.id === "d3-scatter-plot" && effectiveData) {
    const v = meta.visualize!;
    const axes = { ...(opts.current?.axes ?? {}), ...meta.axes! } as Record<string, unknown>;
    const colorCol = typeof axes.color === "string" ? axes.color : undefined;
    const curVis = (opts.current?.visualize ?? {}) as Record<string, unknown>;
    if (colorCol && (data || meta.axes!.color)) {
      const idx = effectiveData.headers.indexOf(colorCol);
      const cats = [...new Set(effectiveData.rows.map((r) => (r[idx] ?? "").trim()).filter(Boolean))];
      const cc = {
        ...((curVis["color-category"] as object) ?? {}),
        ...((v["color-category"] as object) ?? {}),
      } as {
        map?: Record<string, unknown>;
      };
      const map: Record<string, unknown> = { ...(cc.map ?? {}) };
      let i = 0;
      for (const c of cats) if (!(c in map)) map[c] = i++ % 8;
      if (idx >= 0 && cats.length) {
        v["color-category"] = { ...cc, map };
        v["color-by-column"] = true;
        if (input.visualize?.["show-color-key"] === undefined && v["show-color-key"] === undefined)
          v["show-color-key"] = true;
        if (cats.length > 8)
          warnings.push(
            `The color column "${colorCol}" has ${cats.length} categories; colors repeat after 8. Group them or highlight a few with style.series_colors.`,
          );
      }
    }
    if (typeof axes.size === "string" && (data || meta.axes!.size) && v.size === undefined)
      v.size = "dynamic";
    if (typeof axes.shape === "string" && (data || meta.axes!.shape) && v.shape === undefined)
      v.shape = "dynamic";
  }

  // New charts only: settings Datawrapper's editor applies but API-created charts lack.
  if (!opts.current && data) {
    const numeric = data.columns.filter((c, i) => i > 0 && c.type === "number").length;
    const v = meta.visualize!;
    const explicit = (k: string) => input.visualize?.[k] !== undefined || v[k] !== undefined;
    // Several value columns need a color key to tell them apart.
    if (numeric > 1 && LEGEND_TYPES.has(type.id) && !explicit("show-color-key")) v["show-color-key"] = true;
    if (type.id === "d3-bars-bullet") {
      // Palette indices draw identical swatches in the color key; hex colors keep both visible.
      if (!explicit("base-color")) v["base-color"] = "#cccccc";
      if (!explicit("base-color2")) v["base-color2"] = "#1d81a2";
    }
    // Parliaments show every party in seating order (rows): no "Other" group, no size sorting.
    if (type.id === "election-donut-chart") {
      if (!explicit("group")) v.group = { num_slices: Math.max(data.rowCount, 1), text: null };
      if (!explicit("sort-values")) v["sort-values"] = false;
    }
    // Pies group everything beyond `group.num_slices` (default 5) into "Other".
    const slices = transposed ? numeric : data.rowCount;
    if (type.family === "pies" && type.id !== "election-donut-chart" && slices > 5 && !explicit("group"))
      notes.push(
        `Datawrapper groups the smallest slices beyond 5 into "Other". Show all ${slices} with visualize.group: {num_slices: ${slices}}.`,
      );
  }

  // Line/area charts over a few years label the axis with months ("Jan 2018, Apr …") unless
  // told otherwise (verified live): years get a year format. The ticks stay quarterly, so a
  // year format alone repeats each year ("2020 2020 2020 2020 2021 …"; verified live): place
  // ticks on whole years too.
  const yearCol = data?.columns[0];
  if (!opts.current && yearCol?.datePrecision === "year" && type.family === "lines") {
    if (input.style?.x_format === undefined && input.visualize?.["x-grid-format"] === undefined)
      meta.visualize!["x-grid-format"] = "YYYY";
    if (
      yearCol.min !== undefined &&
      yearCol.max !== undefined &&
      input.style?.x_ticks === undefined &&
      !input.visualize?.["custom-ticks-x"] &&
      !meta.visualize!["custom-ticks-x"] &&
      optionsFor(type.id).has("custom-ticks-x")
    )
      meta.visualize!["custom-ticks-x"] = yearTicks(yearCol.min, yearCol.max).join(",");
  }

  // Scatter axes of years as dates get month or repeated year ticks ("Jan 2023, Apr …", "2022,
  // 2022, …"; verified live): read them as numbers without thousands separator instead.
  if (data?.kind === "inline" && type.family === "scatter") {
    const numericOrDate = data.columns.filter((c) => c.type === "number" || c.type === "date");
    const axes = meta.axes ?? {};
    const pick = (k: "x" | "y", i: number) =>
      data!.columns.find((c) => c.name === axes[k]) ?? (axes[k] === undefined ? numericOrDate[i] : undefined);
    for (const [k, i, styleKey] of [
      ["x", 0, "x_format"],
      ["y", 1, "y_format"],
    ] as const) {
      const col = pick(k, i);
      if (
        col?.datePrecision === "year" &&
        input.style?.[styleKey] === undefined &&
        input.visualize?.[`${k}-format`] === undefined
      ) {
        meta.visualize![`${k}-format`] = "0";
        // Whole years as ticks: few years would otherwise get ticks like 2022.2 shown as "2022".
        const ticksKey = k === "x" ? "x_ticks" : "y_ticks";
        const axisKey = `${k}-axis`;
        const cur = meta.visualize![axisKey] as { ticks?: unknown[] } | undefined;
        if (
          col.min !== undefined &&
          col.max !== undefined &&
          input.style?.[ticksKey as "y_ticks"] === undefined &&
          !cur?.ticks?.length
        ) {
          meta.visualize![axisKey] = {
            log: false,
            range: ["", ""],
            ...(cur ?? {}),
            ticks: yearTicks(col.min, col.max),
          };
        }
        const cf = { ...((meta.data!["column-format"] as Record<string, Record<string, unknown>>) ?? {}) };
        cf[col.name] = { ...(cf[col.name] ?? {}), type: "number" };
        meta.data!["column-format"] = cf;
      }
    }
  }

  // Times within one day ("2025-01-01 02:00" … "07:00") label the axis with the hour.
  if (
    data?.kind === "inline" &&
    type.family === "lines" &&
    isSameDayTimes(data.rows.map((r) => r[0] ?? ""))
  ) {
    if (input.style?.x_format === undefined && input.visualize?.["x-grid-format"] === undefined)
      meta.visualize!["x-grid-format"] = "H:mm";
    if (input.visualize?.["tooltip-x-format"] === undefined) meta.visualize!["tooltip-x-format"] = "H:mm";
  }

  // Durations (h:mm:ss) are uploaded as seconds: show them as h:mm:ss again.
  const durations = data?.kind === "inline" ? data.columns.filter((c) => c.duration).map((c) => c.name) : [];
  if (durations.length) applyDurationFormats(type, durations, input, meta, data!);

  // Tables default every number column to '0,0' (integers). Keep the data's precision instead,
  // unless the column already has a format: on updates the chart's own one stays.
  if (type.id === "tables" && data?.kind === "inline") {
    const columns = keyed(meta.visualize!.columns as Record<string, Record<string, unknown>>);
    const current = keyed(
      opts.current?.visualize?.columns as Record<string, Record<string, unknown>> | undefined,
    );
    data.columns.forEach((c, i) => {
      if (c.type !== "number" || columns[c.name]?.format || current[c.name]?.format) return;
      const decimals = Math.min(
        3,
        Math.max(0, ...data!.rows.map((r) => (r[i] ?? "").split(/[.,]/)[1]?.replace(/\D/g, "").length ?? 0)),
      );
      // Fixed decimals keep values aligned ("4.0", not "4" next to "4.3").
      if (decimals > 0) (columns[c.name] ??= {}).format = `0,0.${"0".repeat(decimals)}`;
    });
    if (Object.keys(columns).length) meta.visualize!.columns = columns;
  }

  // ---------------------------------------------------------------- pitfalls from the docs
  if (
    data ||
    input.style ||
    input.title !== undefined ||
    input.intro !== undefined ||
    input.notes !== undefined ||
    input.language
  )
    warnings.push(...runChecks(type, effectiveData, input, groups));
  // Updated data: the screen-reader description may now describe old numbers.
  if (data && opts.current && input.alt_text === undefined && opts.current.describe?.["aria-description"])
    notes.push(
      "The data changed: check that alt_text still describes the chart's current numbers and finding.",
    );

  // ---------------------------------------------------------------- annotations
  if (input.annotations) {
    const curVis = (opts.current?.visualize ?? {}) as Record<string, unknown>;
    // The value-axis top: style.y_range, else the range already set on the chart (updates).
    const axisRange = curVis["custom-range-y"] ?? curVis["custom-range"];
    const topRaw = input.style?.y_range?.[1] ?? (Array.isArray(axisRange) ? axisRange[1] : undefined);
    const yTop = topRaw === "" || topRaw == null ? Number.NaN : Number(topRaw);
    const allAxes = { ...(opts.current?.axes ?? {}), ...meta.axes! } as Record<string, unknown>;
    const built = buildAnnotations(input.annotations, {
      family: type.family,
      typeId: type.id,
      data: effectiveData,
      axes: {
        x: typeof allAxes.x === "string" ? allAxes.x : undefined,
        y: typeof allAxes.y === "string" ? allAxes.y : undefined,
      },
      yRange: Number.isFinite(yTop) ? [null, yTop] : undefined,
      stacked:
        type.id === "stacked-column-chart" ||
        (type.id === "d3-area" &&
          (input.style?.stacked ?? meta.visualize!["stack-areas"] ?? curVis["stack-areas"]) === true),
    });
    warnings.push(...built.warnings);
    const mode = opts.annotationMode ?? "append";
    const cur = opts.current?.visualize ?? {};
    const curText =
      mode === "append" && Array.isArray(cur["text-annotations"])
        ? (cur["text-annotations"] as unknown[])
        : [];
    const curRange =
      mode === "append" && Array.isArray(cur["range-annotations"])
        ? (cur["range-annotations"] as unknown[])
        : [];
    if (built.text.length || mode === "replace")
      meta.visualize!["text-annotations"] = [...curText, ...built.text];
    if (built.range.length || mode === "replace")
      meta.visualize!["range-annotations"] = [...curRange, ...built.range];
  }

  // ---------------------------------------------------------------- raw escape hatches
  if (input.visualize) meta.visualize = mergePatches(meta.visualize, input.visualize);
  const check = checkVisualize(type.id, meta.visualize!);
  if (check.errors.length) throw new ChartInputError("Invalid visualize options.", check.errors);
  // Only warnings about keys the caller passed; one set lookup per warning keeps this linear.
  const ownKeys = new Set(Object.keys(input.visualize ?? {}));
  warnings.push(...check.warnings.filter((_, i) => ownKeys.has(check.warningKeys[i]!)));

  let metadata: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(meta)) if (Object.keys(v).length) metadata[k] = v;
  if (input.metadata) metadata = mergePatches(metadata, input.metadata);

  return {
    metadata,
    upload,
    externalData,
    customBasemap,
    warnings: dedupe(warnings),
    notes,
    data,
    variables,
  };
}

/** Ticks on whole years (every 1, 2, 5, 10, … years) — at most 11, from the first to the last year. */
export function yearTicks(min: number, max: number): number[] {
  const span = max - min;
  const step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500].find((s) => span / s <= 10) ?? 1000;
  const ticks: number[] = [];
  for (let t = Math.ceil(min / step) * step; t <= max; t += step) ticks.push(t);
  return ticks;
}

function yearsAsHeaders(type: ChartTypeInfo, data: NormalizedData, input: ChartContentInput): boolean {
  if (input.transpose !== undefined || data.kind !== "inline" || type.family !== "lines") return false;
  const heads = data.headers.slice(1);
  return (
    data.columns[0]?.type === "text" &&
    heads.length >= 3 &&
    heads.filter((h) => /^(1[5-9]|20)\d{2}$/.test(h.trim())).length >= heads.length * 0.8
  );
}

/** Column types, hidden columns, transposing, computed columns and custom fields. */
function applyDataSettings(
  input: ChartContentInput,
  effectiveData: NormalizedData | undefined,
  current: ChartMetadata | undefined,
  meta: Record<string, Record<string, unknown>>,
  warnings: string[],
  notes: string[],
) {
  const known = effectiveData?.kind === "inline" ? new Set(effectiveData.headers) : undefined;
  const computedNames = new Set(
    [
      ...((current?.describe?.["computed-columns"] as { name?: string }[] | undefined) ?? []),
      ...(input.computed_columns ?? []),
    ].map((c) => c.name ?? ""),
  );
  const check = (field: string, names: string[]) => {
    if (!known) return;
    const missing = names.filter((n) => !known.has(n) && !computedNames.has(n));
    if (missing.length)
      throw new ChartInputError(
        `${field}: ${missing.map((n) => `"${n}"`).join(", ")} ${missing.length > 1 ? "are" : "is"} not a column. Columns: ${[...known].map((h) => `"${h}"`).join(", ")}.`,
      );
  };
  const cf = { ...((meta.data!["column-format"] as Record<string, Record<string, unknown>>) ?? {}) };
  const curCf = (current?.data?.["column-format"] as Record<string, Record<string, unknown>>) ?? {};
  if (input.column_types) {
    check("column_types", Object.keys(input.column_types));
    for (const [c, t] of Object.entries(input.column_types))
      cf[c] = { ...(curCf[c] ?? {}), ...(cf[c] ?? {}), type: t };
  }
  if (input.hide_columns) {
    check("hide_columns", input.hide_columns);
    for (const c of input.hide_columns) cf[c] = { ...(curCf[c] ?? {}), ...(cf[c] ?? {}), ignore: true };
  }
  if (input.show_columns) {
    check("show_columns", input.show_columns);
    for (const c of input.show_columns) cf[c] = { ...(curCf[c] ?? {}), ...(cf[c] ?? {}), ignore: false };
  }
  if (Object.keys(cf).length) meta.data!["column-format"] = cf;
  if (input.transpose !== undefined) meta.data!.transpose = input.transpose;

  if (input.computed_columns) {
    const cur = (
      (current?.describe?.["computed-columns"] as { name: string; formula: string }[]) ?? []
    ).filter((c) => !input.computed_columns!.some((n) => n.name === c.name));
    const vars = known ? formulaVariables([...known, ...computedNames]) : undefined;
    const resolved = input.computed_columns.map((c) => {
      if (known?.has(c.name))
        throw new ChartInputError(
          `computed_columns: "${c.name}" already is a data column; pick another name.`,
        );
      if (!vars) return c;
      const r = resolveFormula(c.formula, vars, `computed_columns "${c.name}"`);
      if (r.fixes.length) notes.push(`computed_columns "${c.name}": ${r.fixes.join(", ")}.`);
      warnings.push(...r.unknown);
      return { ...c, formula: r.text };
    });
    meta.describe!["computed-columns"] = [...cur, ...resolved];
  }
  if (input.custom_fields) meta.custom = { ...(meta.custom ?? {}), ...input.custom_fields };
}

const SYMBOL_ONLY = ["symbols", "group_symbols"] as const;

/** Crop, zoom, labels, inset, symbol look and grouping for choropleth and symbol maps. */
function applyMapOptions(
  type: ChartTypeInfo,
  m: MapInput,
  data: NormalizedData | undefined,
  meta: Record<string, Record<string, unknown>>,
  warnings: string[],
) {
  const v = meta.visualize!;
  const symbols = type.id === "d3-maps-symbols";
  if (!symbols)
    for (const k of SYMBOL_ONLY)
      if (m[k] !== undefined) warnings.push(`map.${k} only applies to symbol maps; ignored.`);
  if (m.crop_to_data !== undefined || m.hide_empty)
    v.mapView = m.crop_to_data === false && !m.hide_empty ? "full" : "crop";
  if (m.hide_empty !== undefined) v["hide-empty-regions"] = m.hide_empty;
  if (m.zoomable !== undefined) v.zoomable = m.zoomable;
  if (m.padding !== undefined) v["map-padding"] = m.padding;
  if (m.mini_map !== undefined) {
    const mm = typeof m.mini_map === "object" ? m.mini_map : {};
    v.miniMap = {
      enabled: m.mini_map !== false,
      type: mm.type ?? "globe",
      position: mm.position ?? "bottom-left",
      size: mm.size ?? 120,
      offsetX: 1,
      offsetY: 1,
      innerBorders: false,
    };
    if (mm.type === "region" && !m.zoomable)
      warnings.push(
        "map.mini_map type 'region' only appears once readers zoom in; set map.zoomable: true (or use type 'globe').",
      );
  }
  if (m.labels) {
    const l = m.labels;
    if (l.column) {
      if (symbols)
        warnings.push("map.labels.column works for choropleth maps only; use places for symbol maps.");
      else if (data?.kind === "inline" && !data.headers.includes(l.column))
        throw new ChartInputError(`map.labels.column "${l.column}" is not a column.`);
      else meta.axes!.labels = l.column;
    }
    v.labels = {
      enabled: true,
      type: l.column && !symbols ? "column" : "places",
      places: (l.places ?? []).map((pl) => ({
        text: pl.text,
        x: pl.lon,
        y: pl.lat,
        type: pl.type ?? "point",
        align: pl.align ?? "tr",
        custom: true,
        visible: true,
        inverted: pl.inverted ?? false,
      })),
      max: Math.max(1, l.places?.length ?? 1),
    };
    if (l.allow_overlap !== undefined) v["avoid-label-overlap"] = !l.allow_overlap;
  }
  if (m.patterns) {
    if (symbols) warnings.push("map.patterns only applies to choropleth maps; ignored.");
    else applyPatterns(m.patterns, data, meta, warnings);
  }
  if (symbols && m.symbols) {
    const sy = m.symbols;
    if (sy.shape) v["symbol-shape"] = sy.shape;
    if (sy.arrows) {
      const a = sy.arrows;
      if (a.angles) v["arrow-angle-type"] = a.angles;
      // Without `angles` the chart's current type is unknown here, so the angle goes to both keys.
      if (a.angle !== undefined) {
        if (a.angles !== "symmetric") v["arrow-opposed-angle"] = a.angle;
        if (a.angles !== "opposite") v["arrow-symmetric-angle"] = a.angle;
      }
      if (a.color) v["symbol-color"] = a.color;
      if (a.negative_color) v["symbol-color-negative"] = a.negative_color;
    }
    if (sy.max_size !== undefined) v["max-size"] = sy.max_size;
    if (sy.size !== undefined) v["fixed-size"] = sy.size;
    if (sy.opacity !== undefined) v["symbol-opacity"] = sy.opacity;
    if (sy.outline !== undefined)
      v["symbol-stroke"] = {
        enabled: sy.outline !== false,
        mode: "fixed",
        color: typeof sy.outline === "string" ? sy.outline : "#000000",
        opacity: 0.5,
      };
    if (sy.multiply !== undefined) v["blend-multiply"] = sy.multiply;
    if (sy.responsive !== undefined) v["responsive-symbol-size"] = sy.responsive;
  }
  if (symbols && m.group_symbols !== undefined) {
    const g = typeof m.group_symbols === "object" ? m.group_symbols : {};
    v.clustering = {
      enabled: m.group_symbols !== false,
      type: g.type === "hexbin" ? "hexbin" : "noverlap",
      size: g.size ?? 24,
      aggregation: "none",
      color: 0,
      gridSize: 15,
      iterations: 4,
      tolerance: 0,
      showCount: true,
    };
  }
  // Symbols cannot show negative sizes (only arrows can).
  const area = meta.axes!.area;
  if (symbols && typeof area === "string" && data?.kind === "inline" && v["symbol-shape"] !== "arrow") {
    const i = data.headers.indexOf(area);
    const neg = data.rows.filter((r) => Number.parseFloat(r[i] ?? "") < 0).length;
    if (neg)
      warnings.push(
        `${neg} value(s) in "${area}" are negative; symbols cannot have negative sizes, so they are not drawn. Size by the absolute value (show the sign via color or tooltip) or use map.symbols.shape: "arrow".`,
      );
  }
}

/** Hatch patterns from a second column (verified live: only these four types are drawn). */
function applyPatterns(
  p: NonNullable<MapInput["patterns"]>,
  data: NormalizedData | undefined,
  meta: Record<string, Record<string, unknown>>,
  warnings: string[],
) {
  const v = meta.visualize!;
  let present: string[] | undefined;
  if (data?.kind === "inline") {
    const i = data.headers.indexOf(p.column);
    if (i < 0)
      throw new ChartInputError(
        `map.patterns.column "${p.column}" is not a column. Columns: ${data.headers.map((h) => `"${h}"`).join(", ")}.`,
      );
    present = [...new Set(data.rows.map((r) => (r[i] ?? "").trim()).filter(Boolean))];
  }
  const wanted = p.values ? Object.keys(p.values) : (present ?? []);
  if (!wanted.length)
    throw new ChartInputError(
      `map.patterns: no values to hatch. Pass map.patterns.values or fill "${p.column}" for the regions to hatch.`,
    );
  if (present) {
    // A Set keeps the lookup linear: `present` can hold one value per row of a large CSV.
    const seen = new Set(present);
    const missing = wanted.filter((w) => !seen.has(w));
    if (missing.length)
      warnings.push(
        `map.patterns: ${missing.map((x) => `"${x}"`).join(", ")} not found in "${p.column}" (values: ${present
          .slice(0, 8)
          .map((x) => `"${x}"`)
          .join(", ")}).`,
      );
    if (!p.values && present.length > 4)
      warnings.push(
        `map.patterns: "${p.column}" has ${present.length} different values; patterns work best for 1–3. Leave the other cells empty.`,
      );
  }
  const map: Record<string, Record<string, unknown>> = {};
  for (const w of wanted) {
    const o = p.values?.[w] ?? {};
    map[w] = { type: o.type ?? "diagonal-up", label: o.label ?? w, ...(o.gap ? { gap: o.gap } : {}) };
  }
  meta.axes!.pattern = p.column;
  v.patterns = {
    enabled: true,
    map,
    order: wanted,
    opacity: p.opacity ?? 50,
    colorType: p.color ?? "auto-contrast",
  };
  const legends = { ...((v.legends as Record<string, unknown>) ?? {}) };
  legends.pattern = {
    enabled: p.legend !== false,
    title: "",
    titleEnabled: false,
    interactive: false,
    size: 170,
    orientation: "horizontal",
    position: "above",
    useColorLegendPosition: true,
    offsetX: 0,
    offsetY: 0,
    ...((legends.pattern as Record<string, unknown>) ?? {}),
    ...(p.legend !== undefined ? { enabled: p.legend } : {}),
  };
  v.legends = legends;
}

/** Choropleth on an uploaded TopoJSON: validate locally, bind columns, report unmatched regions. */
function applyCustomMap(
  input: ChartContentInput,
  effectiveData: NormalizedData | undefined,
  meta: Record<string, Record<string, unknown>>,
  warnings: string[],
  notes: string[],
): string {
  const m = input.map!;
  if (!m.key_attr)
    throw new ChartInputError("map.topojson needs map.key_attr: the region property that matches your data.");
  let prepared: ReturnType<typeof prepareTopology>;
  try {
    prepared = prepareTopology(m.topojson, m.key_attr, m.label_attr);
  } catch (e) {
    if (e instanceof TopoJsonError) throw new ChartInputError(e.message);
    throw e;
  }
  warnings.push(...prepared.warnings);
  Object.assign(meta.visualize!, {
    basemap: "custom_upload",
    basemapProjection: m.projection ?? "geoAzimuthalEqualArea",
    basemapRegions: prepared.objectName,
    "map-key-attr": m.key_attr,
    ...(m.label_attr ? { "map-label-attr": m.label_attr } : {}),
  });
  if (!effectiveData) return prepared.json;
  const regionCol =
    (m.region_column && effectiveData.columns.find((c) => c.name === m.region_column)) ||
    effectiveData.columns.find((c) => c.type === "text") ||
    effectiveData.columns[0];
  const valueCol =
    (m.value_column && effectiveData.columns.find((c) => c.name === m.value_column)) ||
    effectiveData.columns.find((c) => c.type === "number" && c !== regionCol);
  if (!regionCol || !valueCol)
    throw new ChartInputError("The data needs a region column and a numeric value column.");
  if (!input.axes) Object.assign(meta.axes!, { keys: regionCol.name, values: valueCol.name });
  if (regionCol.type === "number" || regionCol.code) {
    const cf = { ...((meta.data!["column-format"] as Record<string, Record<string, unknown>>) ?? {}) };
    cf[regionCol.name] = { ...(cf[regionCol.name] ?? {}), type: "text" };
    meta.data!["column-format"] = cf;
  }
  const keys = new Set(prepared.keys);
  const idx = effectiveData.headers.indexOf(regionCol.name);
  const values = effectiveData.rows.map((r) => String(r[idx] ?? ""));
  const unmatched = values.filter((v) => !keys.has(v));
  if (unmatched.length === values.length)
    throw new ChartInputError(
      `None of the values in "${regionCol.name}" match the TopoJSON property "${m.key_attr}" (e.g. ${prepared.keys.slice(0, 5).join(", ")}).`,
    );
  if (unmatched.length)
    warnings.push(
      `${unmatched.length} value(s) in "${regionCol.name}" have no region in the TopoJSON and will not be shown: ${unmatched.slice(0, 8).join(", ")}.`,
    );
  notes.push(
    `Custom basemap: ${prepared.keys.length} regions in object "${prepared.objectName}", ${values.length - unmatched.length}/${values.length} data rows matched.`,
  );
  return prepared.json;
}

async function applyMap(
  client: DatawrapperClient,
  type: ChartTypeInfo,
  input: ChartContentInput,
  effectiveData: NormalizedData | undefined,
  newData: NormalizedData | undefined,
  meta: Record<string, Record<string, unknown>>,
  warnings: string[],
  notes: string[],
  signal: AbortSignal | undefined,
  setUpload: (csv: string) => void,
) {
  const m = input.map ?? {};
  let basemapId = m.basemap;
  let candidates: { id: string; label: string }[] = [];
  if (basemapId) {
    const all = await listBasemaps(client, signal);
    if (!all.some((b) => b.id === basemapId)) {
      const hits = searchBasemaps(all, basemapId, 5);
      if (!hits.length)
        throw new ChartInputError(
          `No basemap matches "${basemapId}". Use find_basemap with a different phrase (e.g. 'Germany states', 'world').`,
        );
      candidates = hits;
      basemapId = hits[0]!.id;
    }
    meta.visualize!.basemap = basemapId;
  } else if (newData && type.id === "d3-maps-choropleth") {
    throw new ChartInputError(
      "Choropleth maps need map.basemap (e.g. 'world-2019', 'germany-states'). Use find_basemap to search.",
    );
  }
  if (!effectiveData || !basemapId) return;
  // Symbol maps place symbols by lat/lon only; the basemap is only the background. Region names
  // or codes alone draw nothing (verified live) — Datawrapper's editor geocodes them first.
  if (type.id === "d3-maps-symbols" && newData && !hasLatLon(effectiveData, m)) {
    throw new ChartInputError(SYMBOLS_NEED_COORDINATES);
  }
  if (type.id === "d3-maps-symbols" && hasLatLon(effectiveData, m)) {
    if (candidates.length)
      notes.push(
        `Basemap "${m.basemap}" resolved to ${basemapId}. Alternatives: ${candidates
          .slice(1, 4)
          .map((c) => c.id)
          .join(", ")}.`,
      );
    return;
  }

  let regionCol: ColumnProfile | undefined =
    (m.region_column && effectiveData.columns.find((c) => c.name === m.region_column)) ||
    effectiveData.columns.find((c) => c.type === "text") ||
    effectiveData.columns[0];
  if (!regionCol) return;
  const firstGuess: ColumnProfile = regionCol;
  if (m.region_column && regionCol.name !== m.region_column)
    throw new ChartInputError(`map.region_column "${m.region_column}" is not a column.`);
  // Without map.region_column, try the columns that can hold region names or codes and keep the
  // one that matches the basemap best (the first text column is often a state or party).
  if (!m.region_column) {
    const candidates = effectiveData.columns
      .filter(
        (c) =>
          (c.type === "text" && c.distinct > 1) ||
          c.code ||
          (c.type === "number" && GEO_KEY.test(c.name) && Number.isInteger(c.min) && Number.isInteger(c.max)),
      )
      .filter((c) => !m.value_column || c.name !== m.value_column)
      .slice(0, 4);
    if (candidates.length > 1) {
      let best: { col: ColumnProfile; matched: number } | undefined;
      for (const col of candidates) {
        const i = effectiveData.headers.indexOf(col.name);
        const r = await matchRegions(
          client,
          basemapId,
          effectiveData.rows.map((row) => row[i] ?? ""),
          m.key,
          signal,
        ).catch(() => undefined);
        if (r && (!best || r.matched > best.matched)) best = { col, matched: r.matched };
      }
      if (best && best.matched > 0 && best.col !== firstGuess) {
        notes.push(
          `Region column: "${best.col.name}" matches ${basemapId} best (pass map.region_column to choose another).`,
        );
        regionCol = best.col;
      }
    }
  }
  const valueCol =
    (m.value_column && effectiveData.columns.find((c) => c.name === m.value_column)) ||
    effectiveData.columns.find(
      (c) => c.type === "number" && c !== regionCol && !c.code && !GEO_KEY.test(c.name),
    ) ||
    effectiveData.columns.find((c) => c.type === "number" && c !== regionCol) ||
    effectiveData.columns.find((c) => c !== regionCol);

  const idx = effectiveData.headers.indexOf(regionCol.name);
  const values = effectiveData.rows.map((r) => r[idx] ?? "");
  // A search phrase may match several basemaps: pick the one whose regions fit the data best.
  let match = await matchRegions(client, basemapId, values, m.key, signal);
  if (candidates.length > 1 && match.matched < match.total) {
    for (const cand of candidates.slice(1)) {
      const alt = await matchRegions(client, cand.id, values, undefined, signal).catch(() => undefined);
      if (alt && alt.matched > match.matched) match = alt;
      if (match.matched === match.total) break;
    }
  }
  if (candidates.length) {
    const chosen = candidates.find((c) => c.id === match.basemap);
    basemapId = match.basemap;
    meta.visualize!.basemap = basemapId;
    notes.push(
      `Basemap "${m.basemap}" resolved to ${basemapId}${chosen ? ` (${chosen.label})` : ""}. Alternatives: ${candidates
        .filter((c) => c.id !== basemapId)
        .slice(0, 3)
        .map((c) => c.id)
        .join(", ")}.`,
    );
  }
  const rate = match.total ? match.matched / match.total : 0;
  if (rate < 0.5 && newData) {
    throw new ChartInputError(
      `Only ${match.matched} of ${match.total} values in "${regionCol.name}" match basemap ${basemapId} (best key: ${match.key}).`,
      [
        `Basemap values look like: ${match.sampleValues.slice(0, 6).join(", ")}.`,
        ...match.unmatched
          .slice(0, 8)
          .map(
            (u) =>
              `"${u.value}"${u.suggestions.length ? ` → did you mean ${u.suggestions.map((s) => `"${s}"`).join(", ")}?` : " has no close match"}`,
          ),
        candidates.length ? `Other candidates: ${candidates.map((c) => c.id).join(", ")}.` : "",
        "Pick another key (map.key), another basemap (find_basemap) or fix the region names.",
      ].filter(Boolean),
    );
  }
  meta.visualize!["map-key-attr"] = match.key;
  // Numeric codes (IBGE, FIPS, ZIP) only match the basemap's string keys as text: as numbers the
  // map stays grey (verified live).
  if (regionCol.type === "number" || regionCol.code) {
    const cf = { ...((meta.data!["column-format"] as Record<string, Record<string, unknown>>) ?? {}) };
    cf[regionCol.name] = { ...(cf[regionCol.name] ?? {}), type: "text" };
    meta.data!["column-format"] = cf;
  }
  if (type.id === "d3-maps-choropleth") {
    meta.axes!.keys = regionCol.name;
    if (valueCol) meta.axes!.values = valueCol.name;
  } else {
    meta.axes!.keys = regionCol.name;
    if (valueCol) meta.axes!.area = valueCol.name;
  }
  const corrections = Object.keys(match.corrections).length;
  if (corrections && newData?.kind === "inline") {
    const rows = newData.rows.map((r) =>
      r.map((cell, i) => (i === idx && match.corrections[cell] ? match.corrections[cell]! : cell)),
    );
    setUpload(toCsv(newData.headers, rows));
    notes.push(
      `Normalized ${corrections} region value(s) to the basemap spelling (e.g. ${Object.entries(
        match.corrections,
      )
        .slice(0, 3)
        .map(([a, b]) => `"${a}"→"${b}"`)
        .join(", ")}).`,
    );
  }
  if (match.unmatched.length) {
    warnings.push(
      `${match.unmatched.length} region(s) do not match ${basemapId}/${match.key} and will not be shown: ${match.unmatched
        .slice(0, 6)
        .map((u) => `"${u.value}"${u.suggestions[0] ? ` (→ "${u.suggestions[0]}"?)` : ""}`)
        .join(", ")}.`,
    );
  }
  notes.push(`Map: ${basemapId}, key ${match.key}, ${match.matched}/${match.total} regions matched.`);
}

/**
 * Ridgeline plot on a line chart: every value column is lifted onto its own baseline (first
 * column on top) and filled down to a "base <name>" column. Datawrapper has no ridgeline type;
 * this is how River charts build one (YvOHL: step lines + custom area fills).
 */
function ridgeline(
  data: CanonicalResult,
  style: Style,
  warnings: string[],
): { data: CanonicalResult; style: Style; note: string; labels: AnnotationInput[] } | undefined {
  const rl = style.ridgeline!;
  const series = data.columns.map((c, i) => ({ c, i })).filter(({ c, i }) => i > 0 && c.type === "number");
  if (series.length < 2) {
    warnings.push("style.ridgeline needs at least two value columns (one ridge each); ignored.");
    return undefined;
  }
  const values = data.rows
    .flatMap((r) => series.map(({ i }) => Number.parseFloat(r[i] ?? "")))
    .filter(Number.isFinite);
  const max = Math.max(...values, 0);
  if (Math.min(...values) < 0) warnings.push("style.ridgeline: negative values reach into the ridge below.");
  // Datawrapper's area fills hang the renderer with values of 3+ decimals (verified live): scale
  // the ridges to at least 100 and keep two decimals. The y axis and tooltips are off anyway.
  const scale = max > 0 && max < 100 ? 10 ** Math.ceil(Math.log10(100 / max)) : 1;
  const step = max * scale * (1 - (rl.overlap ?? 0.5)) || 1;
  const k = series.length;
  if (k > 15)
    warnings.push(
      `style.ridgeline: ${k} ridges may not render — Datawrapper drew 12 ridges × 300 points but timed out at 25 (verified live). Show fewer ridges (e.g. every second year) or fewer points.`,
    );
  const round = (n: number) => String(Math.round(n * 100) / 100);
  const headers = [data.headers[0]!, ...series.flatMap(({ c }) => [c.name, `base ${c.name}`])];
  const rows = data.rows.map((r) => [
    r[0] ?? "",
    ...series.flatMap(({ i }, j) => {
      const base = (k - 1 - j) * step;
      const v = Number.parseFloat(r[i] ?? "");
      return [round(Number.isFinite(v) ? base + v * scale : base), round(base)];
    }),
  ]);
  const next = canonicalizeNumbers(normalizeData({ csv: toCsv(headers, rows) }));
  const interp = style.interpolation;
  const fillInterp: "step-after" | "step-before" | "curved" | "linear" =
    interp === "step-after" || interp === "step-before" ? interp : interp === "curved" ? "curved" : "linear";
  const color = (name: string) => rl.color ?? style.series_colors?.[name] ?? "#15607a";
  const out: Style = {
    ...style,
    area_fills: [
      ...(style.area_fills ?? []),
      ...series.map(({ c }) => ({
        from: `base ${c.name}`,
        to: c.name,
        color: color(c.name),
        opacity: rl.opacity ?? 0.85,
        interpolation: fillInterp,
      })),
    ],
    series_styles: {
      ...Object.fromEntries(
        series.flatMap(({ c }) => [
          [`base ${c.name}`, { width: "invisible" as const, label: "none" as const }],
          // Direct labels on many lines time out Datawrapper's renderer (verified live): the
          // ridges are named by text annotations instead.
          [c.name, { width: "thin" as const, label: "none" as const }],
        ]),
      ),
      ...(style.series_styles ?? {}),
    },
    series_colors: {
      ...Object.fromEntries(series.map(({ c }) => [c.name, color(c.name)])),
      ...(style.series_colors ?? {}),
    },
  };
  const firstX = data.rows[0]?.[0] ?? "";
  const labels: AnnotationInput[] = series.map(({ c }, j) => ({
    type: "text",
    text: c.name,
    x: firstX,
    y: Math.round((k - 1 - j) * step * 100) / 100,
    align: "bl",
    dx: 2,
    size: 11,
    color: "#888888",
    mobile: "show",
  }));
  return {
    data: {
      ...next,
      warnings: [...data.warnings, ...next.warnings.filter((w) => !data.warnings.includes(w))],
    },
    style: out,
    labels,
    note: `Ridgeline: ${k} ridges, ${round(step)} apart (overlap ${rl.overlap ?? 0.5}); the y axis is hidden because values are shifted. Ridges are named by text annotations; tooltips are off (they would show shifted values).`,
  };
}

/** Party/seat rows → one row per seat plus a generated seat basemap (see maps/hemicycle.ts). */
function hemicycle(
  data: CanonicalResult,
  h: NonNullable<MapInput["hemicycle"]>,
  notes: string[],
): { data: CanonicalResult; geojson: Record<string, unknown>; patterns?: NonNullable<MapInput["patterns"]> } {
  const col = (name: string | undefined, pred: (c: ColumnProfile) => boolean, what: string) => {
    const c = name ? data.columns.find((x) => x.name === name) : data.columns.find(pred);
    if (!c)
      throw new ChartInputError(
        `map.hemicycle: ${name ? `"${name}" is not a column` : `no ${what} column found`}. Columns: ${data.headers.join(", ")}.`,
      );
    return data.headers.indexOf(c.name);
  };
  const pi = col(h.party_column, (c) => c.type === "text", "party (text)");
  const si = col(h.seats_column, (c) => c.type === "number", "seats (numeric)");
  const hi = h.hatch_column ? col(h.hatch_column, () => false, "hatch") : -1;
  const parties = data.rows.map((r) => ({
    party: (r[pi] ?? "").trim(),
    seats: Math.round(Number.parseFloat(r[si] ?? "") || 0),
    hatch: hi >= 0 ? Math.round(Number.parseFloat(r[hi] ?? "") || 0) : 0,
  }));
  const bad = parties.filter((p) => p.seats < 0 || !p.party);
  if (bad.length)
    throw new ChartInputError("map.hemicycle: every row needs a party name and a seat count ≥ 0.");
  const total = parties.reduce((a, p) => a + p.seats, 0);
  if (total < 2 || total > 2000)
    throw new ChartInputError(`map.hemicycle: ${total} seats; between 2 and 2,000 are supported.`);
  const { seats, radius } = hemicycleSeats(total, { rows: h.rows });
  const label = h.hatch_label ?? h.hatch_column ?? "";
  const rows: string[][] = [];
  let n = 0;
  for (const p of parties)
    for (let i = 0; i < p.seats; i++) rows.push([seats[n++]!.id, p.party, i < p.hatch ? label : ""]);
  const headers = ["Seat", "Party", ...(hi >= 0 ? ["Hatch"] : [])];
  const next = canonicalizeNumbers(
    normalizeData({
      csv: toCsv(
        headers,
        rows.map((r) => r.slice(0, headers.length)),
      ),
    }),
  );
  notes.push(
    `Hemicycle: ${total} seats in ${new Set(seats.map((s) => Math.hypot(s.x, s.y).toFixed(3))).size} rows, parties left to right in data order (${parties.map((p) => `${p.party} ${p.seats}`).join(", ")}).`,
  );
  return {
    data: next,
    geojson: hemicycleGeoJson(seats, radius),
    ...(hi >= 0 && label
      ? { patterns: { column: "Hatch", values: { [label]: { type: "diagonal-up" as const } } } }
      : {}),
  };
}

const DAY_TIME = /^(\d{4}-\d{2}-\d{2})[ T]\d{1,2}:\d{2}/;

/** All values are times of one and the same day. */
export function isSameDayTimes(values: string[]): boolean {
  const days = new Set<string>();
  for (const v of values) {
    if (!v.trim()) continue;
    const m = v.trim().match(DAY_TIME);
    if (!m) return false;
    days.add(m[1]!);
  }
  return days.size === 1;
}

const DURATION_FORMAT = "00:00:00";

/** Ticks on whole minutes/hours (Datawrapper picks steps like 100 s → "2:11:40"). */
export function durationTicks(min: number, max: number): number[] {
  const span = max - min;
  const steps = [60, 120, 300, 600, 900, 1800, 3600, 7200, 10800, 21600, 43200, 86400];
  const step = steps.find((st) => span / st <= 8) ?? 86400;
  const ticks: number[] = [];
  for (let t = Math.floor(min / step) * step; t <= Math.ceil(max / step) * step; t += step) ticks.push(t);
  return ticks;
}

function applyDurationFormats(
  type: ChartTypeInfo,
  durations: string[],
  input: ChartContentInput,
  meta: Record<string, Record<string, unknown>>,
  data: NormalizedData,
) {
  const cf = { ...((meta.data!["column-format"] as Record<string, Record<string, unknown>>) ?? {}) };
  for (const c of durations) cf[c] = { type: "number", "number-format": DURATION_FORMAT, ...(cf[c] ?? {}) };
  meta.data!["column-format"] = cf;
  const v = meta.visualize!;
  const free = (k: string) => input.visualize?.[k] === undefined;
  const isDur = (c: unknown) => typeof c === "string" && durations.includes(c);
  const numeric = data.columns.filter((c) => c.type === "number");
  const allValues = numeric.length > 0 && numeric.every((c) => c.duration);
  const range = (cols: string[]) => {
    const ps = data.columns.filter((c) => cols.includes(c.name));
    return [Math.min(...ps.map((c) => c.min ?? 0)), Math.max(...ps.map((c) => c.max ?? 0))] as const;
  };
  if (type.family === "scatter") {
    const axes = meta.axes ?? {};
    const x = axes.x ?? numeric[0]?.name;
    const y = axes.y ?? numeric[1]?.name;
    for (const [k, col, styleKey] of [
      ["x", x, "x_format"],
      ["y", y, "y_format"],
    ] as const) {
      if (!isDur(col) || input.style?.[styleKey] !== undefined || !free(`${k}-format`)) continue;
      v[`${k}-format`] = DURATION_FORMAT;
      const cur = v[`${k}-axis`] as { ticks?: unknown[] } | undefined;
      if (!cur?.ticks?.length && input.style?.[`${k}_ticks` as "y_ticks"] === undefined)
        v[`${k}-axis`] = {
          log: false,
          range: ["", ""],
          ...(cur ?? {}),
          ticks: durationTicks(...range([col as string])),
        };
    }
  } else if (allValues && input.style?.number_format === undefined) {
    if (type.family === "lines" && free("y-grid-format")) {
      v["y-grid-format"] = DURATION_FORMAT;
      if (free("custom-ticks-y") && input.style?.y_ticks === undefined)
        v["custom-ticks-y"] = durationTicks(...range(durations)).join(",");
    }
    if (type.family === "columns" && free("y-grid-format")) v["y-grid-format"] = DURATION_FORMAT;
    if (["bars", "columns", "dots"].includes(type.family ?? "") && free("value-label-format"))
      v["value-label-format"] = DURATION_FORMAT;
    if (type.family === "lines" && free("tooltip-number-format"))
      v["tooltip-number-format"] = DURATION_FORMAT;
  }
  if (type.id === "tables") {
    const columns = keyed(v.columns as Record<string, Record<string, unknown>>);
    for (const c of durations) (columns[c] ??= {}).format ??= DURATION_FORMAT;
    v.columns = columns;
  }
}

function dedupe(list: string[]): string[] {
  return [...new Set(list)];
}

// ===================================================================== create

export interface CreateResult {
  chart: Chart;
  warnings: string[];
  notes: string[];
  failedStep?: string;
  variables?: Record<string, string>;
}

export async function createChart(
  client: DatawrapperClient,
  input: ChartContentInput & { type: string; title?: string; team_id?: string; workspace?: string },
  signal?: AbortSignal,
): Promise<CreateResult> {
  const type = resolveTypeOrThrow(input.type);
  if (!input.data && !input.markers && type.dataFormat === "csv") {
    throw new ChartInputError(
      `A ${type.title} needs data. Pass data.csv, data.rows, data.columns, data.external_url or data.google_sheet.`,
    );
  }
  const built = await buildChart(client, type, input, { signal });
  const body = {
    title: input.title ?? "",
    type: type.id,
    ...(input.theme ? { theme: input.theme } : {}),
    ...(input.language ? { language: input.language } : {}),
    ...(input.folder_id !== undefined ? { folderId: input.folder_id } : {}),
    ...(input.team_id ? { organizationId: input.team_id } : {}),
    ...(input.workspace ? { workspace: input.workspace } : {}),
    ...(built.externalData ? { externalData: built.externalData } : {}),
    metadata: built.metadata,
  };
  const chart = await client.createChart(body, signal);
  const warnings = [...built.warnings];
  const notes = [...built.notes];
  try {
    if (built.customBasemap)
      await client.putAsset(
        chart.id,
        `${chart.id}.map.json`,
        built.customBasemap,
        "application/json",
        signal,
      );
    if (built.upload !== undefined) await client.putData(chart.id, built.upload, signal);
    if (built.externalData) await refreshOrWarn(client, chart.id, warnings, signal);
  } catch (e) {
    return {
      chart,
      warnings,
      notes,
      variables: built.variables,
      failedStep: `Chart ${chart.id} was created, but uploading the data failed: ${(e as Error).message}. Fix the data and call update_chart with chart_id "${chart.id}" — do not create a new chart.`,
    };
  }
  const fresh = await client.getChart(chart.id, signal).catch(() => chart);
  return { chart: fresh, warnings, notes, variables: built.variables };
}

/** Asks Datawrapper to fetch external data now; a failure is reported, not fatal (it retries on its schedule). */
async function refreshOrWarn(
  client: DatawrapperClient,
  chartId: string,
  warnings: string[],
  signal?: AbortSignal,
): Promise<void> {
  try {
    await client.refreshData(chartId, signal);
  } catch (e) {
    warnings.push(
      `Datawrapper could not fetch the external data yet (${(e as Error).message}). It retries on its own schedule; check that the URL is public and returns CSV/JSON.`,
    );
  }
}

// ===================================================================== update

export interface UpdateInput extends ChartContentInput {
  chart_id: string;
  title?: string;
  type?: string;
  unset?: string[];
  annotation_mode?: "append" | "replace";
  dry_run?: boolean;
}

export interface UpdateResult {
  chart: Chart;
  changes: DiffEntry[];
  dataChanged: boolean;
  dryRun: boolean;
  warnings: string[];
  notes: string[];
  failedStep?: string;
  variables?: Record<string, string>;
}

/** Make a merge patch replace `old` with `next`: every field only `old` has becomes null (deep). */
function nullMissing(next: Record<string, unknown>, old: Record<string, unknown>): void {
  for (const [k, v] of Object.entries(old)) {
    if (!(k in next)) next[k] = null;
    else if (isPlainObject(next[k]) && isPlainObject(v))
      nullMissing(next[k] as Record<string, unknown>, v as Record<string, unknown>);
  }
}

export async function updateChart(
  client: DatawrapperClient,
  input: UpdateInput,
  signal?: AbortSignal,
): Promise<UpdateResult> {
  const current = await client.getChart(input.chart_id, signal);
  const type = input.type ? resolveTypeOrThrow(input.type) : getChartType(current.type);
  if (!type)
    throw new ChartInputError(
      `Chart ${current.id} has type "${current.type}", which this server does not know. Pass raw options via visualize/metadata.`,
    );

  const needsData = !!(
    input.style ||
    input.annotations ||
    (type.id === "d3-maps-choropleth" && input.map) ||
    input.type
  );
  const existingData = !input.data && needsData ? await loadChartData(client, current.id, signal) : undefined;
  const built = await buildChart(client, type, input, {
    existingData,
    current: current.metadata,
    annotationMode: input.annotation_mode,
    typeChanged: !!input.type && type.id !== current.type,
    signal,
  });

  const metadataPatch: Record<string, unknown> = built.metadata;
  for (const path of input.unset ?? []) {
    let parts: string[];
    try {
      parts = splitPath(path);
    } catch (e) {
      throw new ChartInputError(`unset: ${(e as Error).message}`);
    }
    if (
      !["describe", "visualize", "data", "axes", "annotate", "publish", "custom"].includes(parts[0] ?? "")
    ) {
      throw new ChartInputError(
        `unset path "${path}" must start with a metadata section (visualize., describe., axes., …).`,
      );
    }
    let cur = metadataPatch;
    let old: unknown = current.metadata;
    for (let i = 0; i < parts.length - 1; i++) {
      const p = parts[i]!;
      if (!isPlainObject(cur[p])) cur[p] = {};
      cur = cur[p] as Record<string, unknown>;
      old = isPlainObject(old) ? (old as Record<string, unknown>)[p] : undefined;
    }
    const last = parts[parts.length - 1]!;
    const oldValue = isPlainObject(old) ? (old as Record<string, unknown>)[last] : undefined;
    const next = cur[last];
    if (next === undefined || next === null) cur[last] = null;
    else if (isPlainObject(next) && isPlainObject(oldValue)) {
      // Unset + new value in one call = replace: drop the old fields the new object doesn't set
      // (a merge patch would otherwise keep them).
      nullMissing(next as Record<string, unknown>, oldValue as Record<string, unknown>);
    }
    // Any other new value simply replaces the old one.
  }

  const top: Record<string, unknown> = {};
  if (input.title !== undefined) top.title = input.title;
  if (input.type && type.id !== current.type) top.type = type.id;
  if (input.theme) top.theme = input.theme;
  if (input.language) top.language = input.language;
  if (input.folder_id !== undefined) top.folderId = input.folder_id;
  if (built.externalData) top.externalData = built.externalData;
  const patch = Object.keys(metadataPatch).length ? { ...top, metadata: metadataPatch } : top;

  const before = {
    title: current.title,
    type: current.type,
    theme: current.theme,
    language: current.language,
    folderId: current.folderId,
    metadata: current.metadata,
  };
  const after = applyMergePatch(before, patch);
  const changes = diff(before, after);
  const dataChanged = built.upload !== undefined;

  if (input.dry_run) {
    return {
      chart: current,
      changes,
      dataChanged,
      dryRun: true,
      warnings: built.warnings,
      notes: built.notes,
      variables: built.variables,
    };
  }
  let chart = current;
  if (Object.keys(patch).length) chart = await client.patchChart(current.id, patch, signal);
  try {
    if (built.customBasemap)
      await client.putAsset(
        current.id,
        `${current.id}.map.json`,
        built.customBasemap,
        "application/json",
        signal,
      );
    if (built.upload !== undefined) await client.putData(current.id, built.upload, signal);
    if (built.externalData) await refreshOrWarn(client, current.id, built.warnings, signal);
  } catch (e) {
    return {
      chart,
      changes,
      dataChanged: false,
      dryRun: false,
      warnings: built.warnings,
      notes: built.notes,
      variables: built.variables,
      failedStep: `Settings were saved, but uploading the new data failed: ${(e as Error).message}`,
    };
  }
  if (dataChanged || !chart.metadata) chart = await client.getChart(current.id, signal).catch(() => chart);
  return {
    chart,
    changes,
    dataChanged,
    dryRun: false,
    warnings: built.warnings,
    notes: built.notes,
    variables: built.variables,
  };
}
