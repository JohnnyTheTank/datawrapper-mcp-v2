/**
 * The server's local checks applied to charts made by others (River, blog): which option keys
 * the catalog does not know, and where the server would read the data differently than the
 * chart's author did. Pure functions; the scripts fetch and cache.
 */
import { checkVisualize } from "../../src/catalog/options.js";
import { getChartType } from "../../src/catalog/registry.js";
import { checkDataForType, recommendCharts, toCsv } from "../../src/data/analyze.js";
import { normalizeData, parseCsv } from "../../src/data/normalize.js";

export interface Chart {
  id?: string;
  type: string;
  title?: string;
  theme?: string;
  language?: string;
  publicUrl?: string;
  publishedAt?: string;
  lastModifiedAt?: string;
  metadata?: {
    axes?: Record<string, unknown>;
    data?: {
      json?: boolean;
      "column-format"?: Record<string, { type?: string }>;
      changes?: DataChange[];
    } & Record<string, unknown>;
    describe?: Record<string, unknown>;
    visualize?: Record<string, unknown>;
    publish?: Record<string, unknown>;
  } & Record<string, unknown>;
}

/** A cell typed into the editor's data table (row 0 is the header row). */
export interface DataChange {
  row: number;
  column: number;
  value: unknown;
  previous?: unknown;
  ignored?: boolean;
}

/**
 * The published `dataset.csv` holds the uploaded data; the chart applies the editor's cell edits
 * (`metadata.data.changes`) when it renders. This applies them the way Datawrapper's runtime does
 * (`dw-2.0.min.js`, 2026-12-02): in order, row and column swapped for transposed data, an edit with
 * `previous` only where the cell still holds that value, `ignored` not honoured.
 */
export function applyChanges(csv: string, changes: DataChange[] | undefined, transpose = false): string {
  if (!changes?.length) return csv;
  const { headers, rows } = parseCsv(csv);
  const grid = [headers, ...rows];
  for (const c of changes) {
    const row = transpose ? c.column : c.row;
    const col = transpose ? c.row : c.column;
    if (!(col >= 0 && col < headers.length) || !(row >= 0 && row <= rows.length)) continue;
    const cells = grid[row]!;
    const current = cells[col] ?? "";
    if (c.previous && c.previous !== "undefined" && current !== c.previous) continue;
    cells[col] = c.value === null || c.value === undefined ? "" : String(c.value);
  }
  return toCsv(headers, rows);
}

/** Visualize keys the option catalog does not know for the chart's type. */
export function unknownVisualizeKeys(type: string, visualize: Record<string, unknown>): string[] {
  return checkVisualize(type, visualize)
    .warnings.map((w) => w.match(/^visualize\.(\S+) is not a known option/)?.[1])
    .filter((k) => k !== undefined);
}

/** Per chart: type, option keys the catalog does not know, and techniques worth a closer look. */
export function summarize(id: string, chart: Chart) {
  const vis = chart.metadata?.visualize ?? {};
  const known = getChartType(chart.type);
  const check = known ? checkVisualize(chart.type, vis) : undefined;
  const unknownKeys = (check?.warnings ?? [])
    .map((w) => w.match(/^visualize\.(\S+) is not a known option/)?.[1])
    .filter((k) => k !== undefined);
  const count = (v: unknown) =>
    Array.isArray(v) ? v.length : v && typeof v === "object" ? Object.keys(v).length : 0;
  const json = JSON.stringify(chart.metadata ?? {});
  const tooltip = vis.tooltip as { body?: string; enabled?: boolean } | undefined;
  return {
    id,
    type: chart.type,
    title: chart.title ?? "",
    modified: chart.lastModifiedAt?.slice(0, 10) ?? "",
    knownType: !!known,
    unknownKeys,
    typeErrors: check?.errors ?? [],
    textAnnotations: count(vis["text-annotations"]),
    rangeAnnotations: count(vis["range-annotations"]),
    customTooltip: !!tooltip?.body && /<|\{\{/.test(tooltip.body),
    html: /<(span|b|i|br|img|div|table|a)\b/.test(json),
    computedColumns: count(
      (chart.metadata?.describe as { "computed-columns"?: unknown })?.["computed-columns"],
    ),
    markers: count((chart.metadata?.data as { markers?: unknown })?.markers),
  };
}

export interface DataFinding {
  kind: string;
  detail: string;
}

const LABEL_FAMILIES = new Set(["bars", "pies", "dots", "ranges", "tables"]);

/**
 * Where the server would read the published dataset differently than the author did, and
 * whether the data fits the chart type. `csv` is the published `dataset.csv` (editor cell edits
 * are applied first).
 */
export function dataChecks(chart: Chart, csv: string): DataFinding[] {
  const out: DataFinding[] = [];
  const add = (kind: string, detail: string) => out.push({ kind, detail });
  const type = getChartType(chart.type);
  if (!type) return out;
  let data: ReturnType<typeof normalizeData>;
  try {
    const d = chart.metadata?.data;
    data = normalizeData({ csv: applyChanges(csv, d?.changes, d?.transpose === true) });
  } catch (e) {
    add("data rejected", (e as Error).message);
    return out;
  }
  const formats = chart.metadata?.data?.["column-format"] ?? {};
  const first = data.columns[0];
  if (
    first &&
    first.type === "number" &&
    LABEL_FAMILIES.has(type.family ?? "") &&
    formats[first.name]?.type !== "number"
  )
    add("label column read as number", `"${first.name}" (${first.samples.slice(0, 3).join(", ")})`);
  for (const c of data.columns) {
    const author = formats[c.name]?.type;
    // Map keys are sent as text by the server (numeric keys leave the map grey).
    const mapKey = type.family === "maps" && chart.metadata?.axes?.keys === c.name;
    if (author === "text" && c.type === "number" && !mapKey && !c.duration)
      add("author typed text, server reads number", `"${c.name}" (${c.samples.slice(0, 3).join(", ")})`);
    if (c.type === "text" && c.samples.length && c.samples.every((s) => /^\d{1,3}:\d{2}:\d{2}$/.test(s)))
      add("durations left as text", `"${c.name}"`);
  }
  // Like the server: maps are checked against the basemap instead (codes may be numeric).
  if (type.family !== "maps")
    for (const e of checkDataForType(type, data).errors) add("data does not fit type", e);
  const recs = recommendCharts(data).map((r) => r.type);
  if (recs.length && !recs.includes(chart.type))
    add("type not recommended", `${chart.type} — recommended: ${recs.slice(0, 4).join(", ")}`);
  return out;
}
