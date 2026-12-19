/**
 * River benchmark: runs the server's local data and option checks against real, complex charts
 * from the Datawrapper River and reports where the server would read the data differently than
 * the chart's author did. Use it before/after changes to the data pipeline or option catalog.
 *
 * Usage:  DATAWRAPPER_API_KEY=… npx tsx scripts/river-benchmark.ts [ids-file]
 *         (default ids file: scripts/river-benchmark.ids.txt; npm run river-benchmark)
 *
 * Read-only and quota-free: the published embed page and dataset on the CDN (GET /v3/charts/{id}
 * answers 404 for other users' charts since 2026-12, API-007; it is still tried first). Downloads are cached in .river-cache/ (gitignored); chart content is never
 * committed, only the ids.
 */
import { readFileSync } from "node:fs";
import { checkVisualize } from "../src/catalog/options.js";
import { getChartType } from "../src/catalog/registry.js";
import { type Chart, dataChecks } from "./lib/chart-checks.js";
import { auth, cached, chartFromEmbed, fetchEmbedJson, get, token } from "./lib/dw-read.js";

const headers = auth(token());
const idsFile = process.argv[2] ?? "scripts/river-benchmark.ids.txt";
const ids = readFileSync(idsFile, "utf8")
  .split("\n")
  .flatMap((line) => line.replace(/#.*/, "").trim().split(/\s+/))
  .filter((s) => /^[A-Za-z0-9]{5}$/.test(s));
const CACHE = ".river-cache";

type Finding = { id: string; kind: string; detail: string };
const findings: Finding[] = [];
const add = (id: string, kind: string, detail: string) => findings.push({ id, kind, detail });

for (const id of ids) {
  const raw = await cached(`${CACHE}/${id}.json`, async () => {
    const api = await get(`https://api.datawrapper.de/v3/charts/${id}`, headers);
    if (api) return api;
    const fromEmbed = chartFromEmbed(await fetchEmbedJson(id).catch(() => undefined));
    return fromEmbed ? JSON.stringify(fromEmbed) : undefined;
  });
  if (!raw) {
    add(id, "unavailable", "chart metadata not readable");
    continue;
  }
  const chart = JSON.parse(raw) as Chart;
  const type = getChartType(chart.type);
  if (!type) add(id, "unknown type", chart.type);
  const vis = checkVisualize(chart.type, chart.metadata?.visualize ?? {});
  for (const e of vis.errors) add(id, "option type error", e);
  if (!type || chart.metadata?.data?.json || !chart.publicUrl) continue;

  const csv = await cached(`${CACHE}/${id}.csv`, () => get(`${chart.publicUrl}dataset.csv`));
  if (!csv) continue;
  for (const f of dataChecks(chart, csv)) add(id, f.kind, f.detail);
}

const byKind = new Map<string, Finding[]>();
for (const f of findings) byKind.set(f.kind, [...(byKind.get(f.kind) ?? []), f]);
console.log(`River benchmark: ${ids.length} charts, ${findings.length} findings\n`);
for (const [kind, list] of [...byKind.entries()].sort((a, b) => b[1].length - a[1].length)) {
  console.log(`## ${kind} (${list.length})`);
  for (const f of list) console.log(`- ${f.id}: ${f.detail.slice(0, 200)}`);
  console.log("");
}
