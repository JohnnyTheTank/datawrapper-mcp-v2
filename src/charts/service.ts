/**
 * Chart orchestration: validate everything locally first (no quota spent on bad input), then
 * create/patch/upload in as few API calls as possible, and report partial failures precisely.
 */
import { type AnnotationInput, buildAnnotations } from "../catalog/annotations.js";
import { checkVisualize } from "../catalog/options.js";
import { type ChartTypeInfo, getChartType, resolveChartType } from "../catalog/registry.js";
import { applyStyle, type Style } from "../catalog/style.js";
import { canonicalizeNumbers, checkDataForType } from "../data/analyze.js";
import {
  DataError,
  type DataInput,
  type NormalizedData,
  normalizeData,
  parseCsv,
  profileColumn,
} from "../data/normalize.js";
import { DatawrapperApiError, type DatawrapperClient, EDITOR_BASE_URL } from "../dw/client.js";
import type { Chart, ChartMetadata } from "../dw/types.js";
import { listBasemaps, matchRegions, searchBasemaps } from "../maps/basemaps.js";
import { buildMarkers, fitView, type MarkerInput } from "../maps/markers.js";
import {
  applyMergePatch,
  type DiffEntry,
  diff,
  isPlainObject,
  mergePatches,
  splitPath,
} from "../metadata/merge.js";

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
  map?: {
    basemap?: string;
    region_column?: string;
    value_column?: string;
    key?: string;
    lat_column?: string;
    lon_column?: string;
    style?: string;
    mini_map?: boolean;
  };
  axes?: Record<string, string | string[]>;
  style?: Style;
  annotations?: AnnotationInput[];
  visualize?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
  theme?: string;
  language?: string;
  folder_id?: number;
}

export interface BuildResult {
  metadata: Record<string, unknown>;
  /** CSV text or marker JSON to upload, if any. */
  upload?: string | Record<string, unknown>;
  externalData?: string;
  warnings: string[];
  notes: string[];
  data?: NormalizedData;
}

export function editorUrl(id: string, step = "visualize"): string {
  return `${EDITOR_BASE_URL}/chart/${id}/${step}`;
}

export function chartUrls(chart: Pick<Chart, "id" | "publicUrl" | "publicVersion" | "type">) {
  const isMap = chart.type?.startsWith("d3-maps") || chart.type === "locator-map";
  return {
    editor_url: isMap ? `${EDITOR_BASE_URL}/edit/${chart.id}` : editorUrl(chart.id),
    public_url: chart.publicUrl
      ? chart.publicUrl.startsWith("//")
        ? `https:${chart.publicUrl}`
        : chart.publicUrl
      : null,
  };
}

export function resolveTypeOrThrow(input: string): ChartTypeInfo {
  const { type, suggestions } = resolveChartType(input);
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

function defaultAxes(type: ChartTypeInfo, data: NormalizedData): Record<string, string | string[]> {
  // Datawrapper auto-assigns most axes from column order; only maps need explicit mapping.
  const axes: Record<string, string | string[]> = {};
  if (type.id === "d3-maps-symbols") {
    const lat = data.columns.find((c) => /^(lat|latitude|breite)$/i.test(c.name));
    const lon = data.columns.find((c) => /^(lon|lng|long|longitude|länge|laenge)$/i.test(c.name));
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
  };
  let upload: BuildResult["upload"];
  let externalData: string | undefined;
  let data: NormalizedData | undefined;

  // ---------------------------------------------------------------- describe
  const d = meta.describe!;
  if (input.intro !== undefined) d.intro = input.intro;
  if (input.byline !== undefined) d.byline = input.byline;
  if (input.source_name !== undefined) d["source-name"] = input.source_name;
  if (input.source_url !== undefined) d["source-url"] = input.source_url;
  if (input.alt_text !== undefined) d["aria-description"] = input.alt_text;
  if (input.notes !== undefined) meta.annotate!.notes = input.notes;

  // ---------------------------------------------------------------- data
  if (type.dataFormat === "markers") {
    if (input.data)
      throw new ChartInputError(
        "Locator maps take `markers`, not `data`. Pass points/lines/areas in `markers`.",
      );
    if (input.markers) {
      upload = { markers: buildMarkers(input.markers, warnings) };
      meta.data!.json = true;
      if (!input.visualize?.view) meta.visualize!.view = fitView(input.markers);
    }
    if (input.map?.style) meta.visualize!.style = input.map.style;
    if (input.map?.mini_map !== undefined)
      meta.visualize!.miniMap = { enabled: input.map.mini_map, opt: "globe" };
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
    warnings.push(...data.warnings);
    if (data.kind === "inline") upload = data.csv!;
    else {
      externalData = data.externalUrl;
      if (data.kind === "google_sheet") {
        meta.data!["upload-method"] = "google-spreadsheet";
        meta.data!["google-spreadsheet-src"] = data.externalUrl;
      } else {
        meta.data!["upload-method"] = "external-data";
        meta.data!["external-data"] = data.externalUrl;
        meta.data!["use-datawrapper-cdn"] = true;
      }
      notes.push(
        "Datawrapper fetches the external data itself; the chart updates when the source changes (published charts refresh on republish or via the CDN).",
      );
    }
  }
  const effectiveData = data ?? opts.existingData;
  // Grouped/stacked column charts read series from rows; transpose so the first column is the x axis
  // (like every other chart type). Override with metadata.data.transpose.
  if (data?.kind === "inline" && ["grouped-column-chart", "stacked-column-chart"].includes(type.id)) {
    meta.data!.transpose = true;
  }

  // ---------------------------------------------------------------- axes & data checks
  if (input.axes) Object.assign(meta.axes!, input.axes);
  if (effectiveData && data) {
    const check = checkDataForType(type, effectiveData, { ...input.axes });
    if (!check.ok && !type.id.startsWith("d3-maps")) {
      throw new ChartInputError(`The data does not fit a ${type.title}.`, check.errors);
    }
    warnings.push(...check.warnings);
    if (!input.axes) Object.assign(meta.axes!, defaultAxes(type, effectiveData));
  }

  // ---------------------------------------------------------------- maps
  if (type.id === "d3-maps-choropleth" || (type.id === "d3-maps-symbols" && input.map?.basemap)) {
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
    if (!meta.axes!.lat && !meta.axes!.keys) {
      warnings.push(
        "No lat/lon columns detected for the symbol map; set map.lat_column/lon_column or map.region_column with a basemap.",
      );
    }
  }

  // ---------------------------------------------------------------- style
  const sp = applyStyle(
    type.id,
    input.style,
    effectiveData,
    warnings,
    (opts.current?.visualize as Record<string, unknown> | undefined) ?? {},
  );
  for (const k of ["visualize", "describe", "data", "publish", "axes"] as const) {
    meta[k] = mergePatches(meta[k], sp[k]);
  }

  // Tables default every number column to '0,0' (integers). Keep the data's precision instead.
  if (type.id === "tables" && data?.kind === "inline") {
    const columns = (meta.visualize!.columns as Record<string, Record<string, unknown>>) ?? {};
    data.columns.forEach((c, i) => {
      if (c.type !== "number" || columns[c.name]?.format) return;
      const decimals = Math.min(
        3,
        Math.max(0, ...data!.rows.map((r) => (r[i] ?? "").split(/[.,]/)[1]?.replace(/\D/g, "").length ?? 0)),
      );
      // Fixed decimals keep values aligned ("4.0", not "4" next to "4.3").
      if (decimals > 0) (columns[c.name] ??= {}).format = `0,0.${"0".repeat(decimals)}`;
    });
    if (Object.keys(columns).length) meta.visualize!.columns = columns;
  }

  // ---------------------------------------------------------------- annotations
  if (input.annotations) {
    const built = buildAnnotations(input.annotations, { family: type.family, data: effectiveData });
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
  warnings.push(
    ...check.warnings.filter(
      (w) => input.visualize && Object.keys(input.visualize).some((k) => w.includes(`visualize.${k}`)),
    ),
  );

  let metadata: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(meta)) if (Object.keys(v).length) metadata[k] = v;
  if (input.metadata) metadata = mergePatches(metadata, input.metadata);

  return { metadata, upload, externalData, warnings: dedupe(warnings), notes, data };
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

  const regionCol =
    (m.region_column && effectiveData.columns.find((c) => c.name === m.region_column)) ||
    effectiveData.columns.find((c) => c.type === "text") ||
    effectiveData.columns[0];
  if (!regionCol) return;
  const valueCol =
    (m.value_column && effectiveData.columns.find((c) => c.name === m.value_column)) ||
    effectiveData.columns.find((c) => c.type === "number" && c !== regionCol) ||
    effectiveData.columns.find((c) => c !== regionCol);
  if (m.region_column && regionCol.name !== m.region_column)
    throw new ChartInputError(`map.region_column "${m.region_column}" is not a column.`);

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
    const csv = [newData.headers, ...rows]
      .map((r) => r.map((c) => (/[",\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(","))
      .join("\n");
    setUpload(csv);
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

function dedupe(list: string[]): string[] {
  return [...new Set(list)];
}

// ===================================================================== create

export interface CreateResult {
  chart: Chart;
  warnings: string[];
  notes: string[];
  failedStep?: string;
}

export async function createChart(
  client: DatawrapperClient,
  input: ChartContentInput & { type: string; title?: string },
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
    ...(built.externalData ? { externalData: built.externalData } : {}),
    metadata: built.metadata,
  };
  const chart = await client.createChart(body, signal);
  const warnings = [...built.warnings];
  const notes = [...built.notes];
  try {
    if (built.upload !== undefined) await client.putData(chart.id, built.upload, signal);
    if (built.externalData) await client.refreshData(chart.id, signal).catch(() => undefined);
  } catch (e) {
    return {
      chart,
      warnings,
      notes,
      failedStep: `Chart ${chart.id} was created, but uploading the data failed: ${(e as Error).message}. Fix the data and call update_chart with chart_id "${chart.id}" — do not create a new chart.`,
    };
  }
  const fresh = await client.getChart(chart.id, signal).catch(() => chart);
  return { chart: fresh, warnings, notes };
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
    signal,
  });

  const metadataPatch: Record<string, unknown> = built.metadata;
  for (const path of input.unset ?? []) {
    const parts = splitPath(path);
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
    };
  }
  let chart = current;
  if (Object.keys(patch).length) chart = await client.patchChart(current.id, patch, signal);
  try {
    if (built.upload !== undefined) await client.putData(current.id, built.upload, signal);
    if (built.externalData) await client.refreshData(current.id, signal).catch(() => undefined);
  } catch (e) {
    return {
      chart,
      changes,
      dataChanged: false,
      dryRun: false,
      warnings: built.warnings,
      notes: built.notes,
      failedStep: `Settings were saved, but uploading the new data failed: ${(e as Error).message}`,
    };
  }
  if (dataChanged || !chart.metadata) chart = await client.getChart(current.id, signal).catch(() => chart);
  return { chart, changes, dataChanged, dryRun: false, warnings: built.warnings, notes: built.notes };
}

export function isQuotaOrPlanError(e: unknown): boolean {
  return e instanceof DatawrapperApiError && (e.status === 402 || e.status === 403);
}
