/**
 * River benchmark: runs the server's local data and option checks against real, complex charts
 * from the Datawrapper River and reports where the server would read the data differently than
 * the chart's author did. Use it before/after changes to the data pipeline or option catalog.
 *
 * Usage:  DATAWRAPPER_API_KEY=… npx tsx scripts/river-benchmark.ts [ids-file]
 *         (default ids file: scripts/river-benchmark.ids.txt; npm run river-benchmark)
 *
 * Read-only and quota-free: GET /v3/charts/{id} (works for River charts) and the published
 * dataset on the CDN. Downloads are cached in .river-cache/ (gitignored); chart content is never
 * committed, only the ids.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { checkVisualize } from "../src/catalog/options.js";
import { getChartType } from "../src/catalog/registry.js";
import { checkDataForType, recommendCharts } from "../src/data/analyze.js";
import { normalizeData } from "../src/data/normalize.js";

const token =
  process.env.DATAWRAPPER_API_KEY ??
  (existsSync(".env")
    ? readFileSync(".env", "utf8")
        .match(/^DATAWRAPPER_API_KEY=(.+)$/m)?.[1]
        ?.trim()
    : undefined);
if (!token) throw new Error("DATAWRAPPER_API_KEY is required (env or .env)");
const idsFile = process.argv[2] ?? "scripts/river-benchmark.ids.txt";
const ids = readFileSync(idsFile, "utf8")
  .split("\n")
  .flatMap((line) => line.replace(/#.*/, "").trim().split(/\s+/))
  .filter((s) => /^[A-Za-z0-9]{5}$/.test(s));
const CACHE = ".river-cache";
mkdirSync(CACHE, { recursive: true });

interface Chart {
  id: string;
  type: string;
  title?: string;
  publicUrl?: string;
  metadata: {
    axes?: Record<string, unknown>;
    data?: { json?: boolean; "column-format"?: Record<string, { type?: string }> };
    visualize?: Record<string, unknown>;
  };
}

async function cached(file: string, load: () => Promise<string | undefined>): Promise<string | undefined> {
  const path = `${CACHE}/${file}`;
  if (existsSync(path)) return readFileSync(path, "utf8");
  const text = await load();
  if (text !== undefined) writeFileSync(path, text);
  return text;
}

async function get(url: string, auth = false): Promise<string | undefined> {
  const res = await fetch(url, auth ? { headers: { Authorization: `Bearer ${token}` } } : undefined);
  return res.ok ? res.text() : undefined;
}

type Finding = { id: string; kind: string; detail: string };
const findings: Finding[] = [];
const add = (id: string, kind: string, detail: string) => findings.push({ id, kind, detail });
const LABEL_FAMILIES = new Set(["bars", "pies", "dots", "ranges", "tables"]);

for (const id of ids) {
  const raw = await cached(`${id}.json`, () => get(`https://api.datawrapper.de/v3/charts/${id}`, true));
  if (!raw) {
    add(id, "unavailable", "chart metadata not readable");
    continue;
  }
  const chart = JSON.parse(raw) as Chart;
  const type = getChartType(chart.type);
  if (!type) add(id, "unknown type", chart.type);
  const vis = checkVisualize(chart.type, chart.metadata.visualize ?? {});
  for (const e of vis.errors) add(id, "option type error", e);
  if (!type || chart.metadata.data?.json || !chart.publicUrl) continue;

  const csv = await cached(`${id}.csv`, () => get(`${chart.publicUrl}dataset.csv`));
  if (!csv) continue;
  let data: ReturnType<typeof normalizeData>;
  try {
    data = normalizeData({ csv });
  } catch (e) {
    add(id, "data rejected", (e as Error).message);
    continue;
  }
  const formats = chart.metadata.data?.["column-format"] ?? {};
  const first = data.columns[0];
  if (
    first &&
    first.type === "number" &&
    LABEL_FAMILIES.has(type.family ?? "") &&
    formats[first.name]?.type !== "number"
  )
    add(id, "label column read as number", `"${first.name}" (${first.samples.slice(0, 3).join(", ")})`);
  for (const c of data.columns) {
    const author = formats[c.name]?.type;
    // Map keys are sent as text by the server (numeric keys leave the map grey).
    const mapKey = type.family === "maps" && chart.metadata.axes?.keys === c.name;
    if (author === "text" && c.type === "number" && !mapKey && !c.duration)
      add(id, "author typed text, server reads number", `"${c.name}" (${c.samples.slice(0, 3).join(", ")})`);
    if (c.type === "text" && c.samples.length && c.samples.every((s) => /^\d{1,3}:\d{2}:\d{2}$/.test(s)))
      add(id, "durations left as text", `"${c.name}"`);
  }
  // Like the server: maps are checked against the basemap instead (codes may be numeric).
  if (type.family !== "maps")
    for (const e of checkDataForType(type, data).errors) add(id, "data does not fit type", e);
  const recs = recommendCharts(data).map((r) => r.type);
  if (recs.length && !recs.includes(chart.type))
    add(id, "type not recommended", `${chart.type} — recommended: ${recs.slice(0, 4).join(", ")}`);
}

const byKind = new Map<string, Finding[]>();
for (const f of findings) byKind.set(f.kind, [...(byKind.get(f.kind) ?? []), f]);
console.log(`River benchmark: ${ids.length} charts, ${findings.length} findings\n`);
for (const [kind, list] of [...byKind.entries()].sort((a, b) => b[1].length - a[1].length)) {
  console.log(`## ${kind} (${list.length})`);
  for (const f of list) console.log(`- ${f.id}: ${f.detail.slice(0, 200)}`);
  console.log("");
}
