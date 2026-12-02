/**
 * Harvests Datawrapper's own chart-type knowledge from public, forkable charts ("River"):
 *
 *  - `GET /v3/visualizations/{id}` → the official default `metadata.visualize` per chart type, as
 *    Datawrapper has it today; for types the account cannot list (plan-only types such as
 *    dual-axis) the `visualization.defaultMetadata` of a published chart's embed page, which is
 *    frozen at that chart's last publish
 *  - observed `metadata.visualize` keys per type → which options real charts set, their JSON
 *    types, frequency and common enum-like values (only values seen in ≥3 distinct charts,
 *    so no individual chart content is stored).
 *
 * Output: src/catalog/defaults.snapshot.json, src/catalog/observed.snapshot.json
 * Usage:  DATAWRAPPER_API_KEY=… npx tsx scripts/harvest-catalog.ts [maxCharts=2500]
 *
 * Read-only: it uses GET /v3/river and /v3/visualizations (no quota) and the public CDN embed pages.
 */
import { writeFileSync } from "node:fs";
import { auth, fetchEmbedJson, get, riverPage } from "./lib/dw-read.js";

const TOKEN = process.env.DATAWRAPPER_API_KEY ?? "";
if (!TOKEN) throw new Error("DATAWRAPPER_API_KEY is required");
const MAX = Number(process.argv[2] ?? 2500);
const CONCURRENCY = 6;
const TARGET_PER_TYPE = 60;

type KeyStat = { charts: Set<string>; types: Record<string, number>; values: Record<string, Set<string>> };
const defaults: Record<string, { visualize: unknown; axes: unknown; title: unknown; samples: number }> = {};
const observed: Record<string, Record<string, KeyStat>> = {};
const perType: Record<string, number> = {};

function jsonType(v: unknown): string {
  if (v === null) return "null";
  if (Array.isArray(v)) return "array";
  return typeof v;
}

/**
 * Maps keyed by user content (column names, row indices, series) are recorded with `*` as the
 * key (`columns.*.heatmap.enabled`), array items as `[]` (`text-annotations[].connectorLine.type`),
 * so nested option shapes are known without storing chart content. Paths with a dot are ignored
 * by optionsFor(); they document sub-fields only.
 */
const USER_KEYED =
  /^(lines|columns|rows|series|custom-colors|category-labels|labels\.places)$|(\.map|\.columns|\.rows|\.lines)$/;
const MAX_DEPTH = 5;

function record(type: string, path: string, value: unknown, chartId: string, depth = 0) {
  const stats = (observed[type] ??= {});
  const s = (stats[path] ??= { charts: new Set(), types: {}, values: {} });
  s.charts.add(chartId);
  const t = jsonType(value);
  s.types[t] = (s.types[t] ?? 0) + 1;
  if ((t === "string" && (value as string).length <= 32) || t === "number" || t === "boolean") {
    const key = String(value);
    (s.values[key] ??= new Set()).add(chartId);
  }
  if (depth >= MAX_DEPTH) return;
  if (t === "object") {
    const entries = Object.entries(value as Record<string, unknown>);
    const keyed = USER_KEYED.test(path) || entries.length > 40;
    for (const [k, v] of entries) record(type, `${path}.${keyed ? "*" : k}`, v, chartId, depth + 1);
  } else if (t === "array") {
    for (const item of (value as unknown[]).slice(0, 100)) {
      if (item && typeof item === "object" && !Array.isArray(item))
        record(type, `${path}[]`, item, chartId, depth + 1);
    }
  }
}

async function main() {
  let processed = 0;
  let offset = 0;
  while (processed < MAX) {
    const page = (await riverPage(TOKEN, offset)).list;
    if (page.length === 0) break;
    offset += page.length;
    const queue = [...page];
    await Promise.all(
      Array.from({ length: CONCURRENCY }, async () => {
        for (let item = queue.shift(); item; item = queue.shift()) {
          const doc = await fetchEmbedJson(item.id).catch(() => undefined);
          processed++;
          const chart = doc?.chart;
          if (!chart?.type) continue;
          const type = chart.type as string;
          perType[type] = (perType[type] ?? 0) + 1;
          const vis = doc.visualization;
          if (vis?.defaultMetadata && !defaults[type]) {
            defaults[type] = { visualize: vis.defaultMetadata, axes: vis.axes, title: vis.title, samples: 0 };
          }
          if (defaults[type]) defaults[type].samples++;
          if (perType[type]! <= TARGET_PER_TYPE * 3) {
            for (const [k, v] of Object.entries(chart.metadata?.visualize ?? {})) record(type, k, v, item.id);
            for (const section of ["describe", "data", "publish", "annotate"]) {
              for (const [k, v] of Object.entries(chart.metadata?.[section] ?? {})) {
                record(`_${section}`, k, v, item.id, 1);
              }
            }
          }
        }
      }),
    );
    process.stderr.write(`processed ${processed}, types: ${JSON.stringify(perType)}\n`);
  }

  // Current defaults from the API win over the frozen ones of embed pages (QUIRK-039). Keys only
  // the embed page has stay: for some types (d3-bars-bullet) the API leaves out inherited keys.
  const API = "https://api.datawrapper.de/v3";
  const list = JSON.parse((await get(`${API}/visualizations`, auth(TOKEN))) ?? "[]") as { id: string }[];
  for (const { id } of list) {
    const raw = await get(`${API}/visualizations/${encodeURIComponent(id)}`, auth(TOKEN));
    const vis = raw ? JSON.parse(raw) : undefined;
    if (!vis?.defaultMetadata) continue;
    const embed = defaults[id];
    defaults[id] = {
      visualize: { ...((embed?.visualize as object) ?? {}), ...vis.defaultMetadata },
      axes: vis.axes ?? embed?.axes,
      title: vis.title ?? embed?.title,
      samples: embed?.samples ?? 0,
    };
  }
  process.stderr.write(`defaults from the API: ${list.length} types\n`);

  // Only keep enum-like values (identifiers, numbers, colors, format strings) — never chart content.
  const ENUM_LIKE =
    /^[a-zA-Z][a-zA-Z0-9_:-]{0,30}$|^$|^#[0-9a-fA-F]{3,8}$|^-?\d+(\.\d+)?$|^[0-9a-z.,[\]$%#]{1,12}$/;
  const CAPITALIZED_WORD = /^[A-Z][a-z]+$/;
  const observedOut: Record<string, Record<string, unknown>> = {};
  for (const [type, stats] of Object.entries(observed)) {
    const sampled = type.startsWith("_") ? processed : Math.min(perType[type]!, TARGET_PER_TYPE * 3);
    observedOut[type] = {};
    for (const [path, s] of Object.entries(stats).sort((a, b) => b[1].charts.size - a[1].charts.size)) {
      const count = s.charts.size;
      const share = Math.round((Math.min(count, sampled) / Math.max(sampled, 1)) * 100) / 100;
      if (count < 2 || share < (type.startsWith("_") ? 0.02 : 0.05)) continue;
      const common = Object.entries(s.values)
        .filter(([v, ids]) => ids.size >= 3 && ENUM_LIKE.test(v) && !CAPITALIZED_WORD.test(v))
        .sort((a, b) => b[1].size - a[1].size)
        .slice(0, 8)
        .map(([v]) => v);
      observedOut[type]![path] = {
        share,
        types: Object.keys(s.types).sort((a, b) => s.types[b]! - s.types[a]!),
        ...(common.length ? { common } : {}),
      };
    }
  }
  // Sorted by type, so a new harvest's diff shows changed defaults only.
  const sortedDefaults = Object.fromEntries(Object.entries(defaults).sort(([a], [b]) => (a < b ? -1 : 1)));
  writeFileSync("src/catalog/defaults.snapshot.json", `${JSON.stringify(sortedDefaults, null, 1)}\n`);
  writeFileSync(
    "src/catalog/observed.snapshot.json",
    JSON.stringify({
      harvestedAt: new Date().toISOString().slice(0, 10),
      charts: processed,
      perType,
      keys: observedOut,
    }),
  );
  process.stderr.write(`done. types with defaults: ${Object.keys(defaults).sort().join(", ")}\n`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
