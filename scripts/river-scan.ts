/**
 * River scan: analyzes the next public charts of the Datawrapper River (newest not yet scanned)
 * for Datawrapper findings — unknown option keys and chart types, plan-only features, marker
 * fields the server does not write, differences between the API and the published chart — and
 * for data the server would read differently. Candidates are checked by hand and, when
 * confirmed, documented in docs/datawrapper/.
 *
 * Usage:  npx tsx scripts/river-scan.ts [next] [--count 10]  scan the next charts (npm run river-scan)
 *         npx tsx scripts/river-scan.ts status                counts, signals, charts left to review
 *         npx tsx scripts/river-scan.ts recheck               recompute signals of unreviewed charts from the cache
 *         npx tsx scripts/river-scan.ts apply <file>          merge review results [{id, status?, findings?, note?}]
 *
 * Read-only and quota-free: GET /v3/river, /v3/charts/{id}, /v3/themes, /v3/basemaps/{id} and the
 * published chart on the CDN. The ledger (research/river/charts.jsonl: ids, types, signal kinds)
 * is committed; chart content and reports stay in research/river/.cache/ (gitignored).
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { type Chart, dataChecks } from "./lib/chart-checks.js";
import {
  auth,
  cached,
  chartFromEmbed,
  fetchEmbedJson,
  fetchText,
  get,
  pool,
  type RiverItem,
  riverPage,
  sleep,
  token,
  transient,
} from "./lib/dw-read.js";
import { riverSignals, type Signal } from "./lib/river-signals.js";

const DIR = "research/river";
const LEDGER = `${DIR}/charts.jsonl`;
const CACHE = `${DIR}/.cache`;
const API = "https://api.datawrapper.de/v3";
/** Signals documented once (QUIRK-034, PLAN-003, PLAN-006, PLAN-010): no review per chart. */
const ROUTINE = new Set(["other-type-keys", "custom-theme", "attribution", "plan-feature"]);

type Status = "scanned" | "review" | "reviewed" | "unreadable";
interface Entry {
  id: string;
  type: string;
  scanned: string;
  status: Status;
  /** Kinds of the signals found (details are in the cached report only). */
  signals: string[];
  /** docs/datawrapper/ entries this chart is evidence for, set by `apply`. */
  findings: string[];
  note: string;
}

function load(): Map<string, Entry> {
  const map = new Map<string, Entry>();
  if (!existsSync(LEDGER)) return map;
  for (const line of readFileSync(LEDGER, "utf8").split("\n")) {
    if (!line.trim()) continue;
    const e = JSON.parse(line) as Entry;
    map.set(e.id, e);
  }
  return map;
}

function save(map: Map<string, Entry>): void {
  const lines = [...map.values()]
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .map((e) => JSON.stringify(e));
  // Written next to the ledger and renamed: a full disk or a crash leaves the old ledger intact.
  writeFileSync(`${LEDGER}.tmp`, `${lines.join("\n")}\n`);
  renameSync(`${LEDGER}.tmp`, LEDGER);
}

/** The newest River charts not in the ledger. */
async function pick(t: string, ledger: Map<string, Entry>, count: number): Promise<RiverItem[]> {
  const picked: RiverItem[] = [];
  for (let offset = 0; picked.length < count; offset += 100) {
    const { list } = await riverPage(t, offset);
    if (!list.length) break;
    for (const item of list) {
      if (picked.length >= count) break;
      if (!ledger.has(item.id) && !picked.some((p) => p.id === item.id)) picked.push(item);
    }
    await sleep(150);
  }
  return picked;
}

const basemapKeys = new Map<string, Promise<string[] | null>>();
function keysOf(t: string, basemap: string): Promise<string[] | null> {
  let p = basemapKeys.get(basemap);
  if (!p) {
    p = (async () => {
      const raw = await cached(`${CACHE}/basemaps/${basemap}.json`, () =>
        get(`${API}/basemaps/${encodeURIComponent(basemap)}`, auth(t)),
      );
      if (!raw) return null;
      const meta = (JSON.parse(raw) as { meta?: { keys?: { value: string }[] } }).meta;
      return (meta?.keys ?? []).map((k) => k.value);
    })();
    basemapKeys.set(basemap, p);
  }
  return p;
}

interface Result {
  item: RiverItem;
  type: string;
  signals: Signal[];
  server: Signal[];
  /** The chart could not be read for now (rate limit, server error): left out of the ledger. */
  retry?: boolean;
}

async function scanOne(t: string, item: RiverItem, builtinThemes: Set<string>): Promise<Result> {
  const id = item.id;
  const chartFile = `${CACHE}/charts/${id}.json`;
  let status = 200;
  const raw = await cached(chartFile, async () => {
    const res = await fetchText(`${API}/charts/${id}`, auth(t));
    status = res.status;
    return res.text;
  });
  if (!raw && transient(status))
    return { item, type: "", signals: riverSignals({ status, builtinThemes }), server: [], retry: true };

  const embedRaw = await cached(`${CACHE}/embed/${id}.json`, async () => {
    const doc = await fetchEmbedJson(id).catch(() => undefined);
    return doc ? JSON.stringify(doc) : undefined;
  });
  const embed = embedRaw ? (JSON.parse(embedRaw) as Record<string, unknown>) : undefined;
  // Other users' charts: the API answers 404 since 2026-12 (API-007); the embed page has them.
  const chart = raw ? (JSON.parse(raw) as Chart) : (chartFromEmbed(embed) as Chart | undefined);
  if (!chart) return { item, type: "", signals: riverSignals({ status, builtinThemes }), server: [] };

  let markers: unknown[] | undefined;
  const server: Signal[] = [];
  if (chart.publicUrl && chart.metadata?.data?.json) {
    const json = await cached(`${CACHE}/data/${id}.json`, () => get(`${chart.publicUrl}dataset.json`));
    if (json) {
      try {
        const m = (JSON.parse(json) as { markers?: unknown }).markers;
        if (Array.isArray(m)) markers = m;
      } catch {
        server.push({ kind: "server:dataset.json not parseable", detail: id });
      }
    }
  } else if (chart.publicUrl) {
    const csv = await cached(`${CACHE}/data/${id}.csv`, () => get(`${chart.publicUrl}dataset.csv`));
    if (csv)
      // Maps are chosen for their geography; the data recommendation does not apply.
      for (const f of dataChecks(chart, csv))
        if (!(f.kind === "type not recommended" && chart.type.includes("maps")))
          server.push({ kind: `server:${f.kind}`, detail: f.detail });
  }

  const vis = chart.metadata?.visualize ?? {};
  const keys =
    typeof vis.basemap === "string" && /maps-(choropleth|symbols)/.test(chart.type)
      ? await keysOf(t, vis.basemap)
      : undefined;
  const signals = riverSignals({
    status,
    chart,
    embed,
    markers,
    builtinThemes,
    basemapKeys: keys,
    lastUpdatedAt: item.lastUpdatedAt,
  });
  return { item, type: chart.type, signals, server };
}

function report(results: Result[], stamp: string): string {
  const lines = [
    `# River scan ${stamp}`,
    "",
    `${results.length} charts: ${results.map((r) => r.item.id).join(", ")}`,
    "",
  ];
  const byKind = new Map<string, { id: string; s: Signal }[]>();
  for (const r of results)
    for (const s of [...r.signals, ...r.server])
      byKind.set(s.kind, [...(byKind.get(s.kind) ?? []), { id: r.item.id, s }]);
  const kinds = [...byKind.keys()].sort(
    (a, b) => Number(a.startsWith("server:")) - Number(b.startsWith("server:")) || a.localeCompare(b),
  );
  for (const kind of kinds) {
    const list = byKind.get(kind)!;
    lines.push(`## ${kind} (${list.length})`, "");
    for (const { id, s } of list)
      lines.push(
        `- [${id}](https://datawrapper.dwcdn.net/${id}/) ${s.detail}${s.refs?.length ? ` — ${s.refs.join(", ")}` : ""}`,
      );
    lines.push("");
  }
  if (!kinds.length) lines.push("No signals.", "");
  return lines.join("\n");
}

async function next(count: number): Promise<void> {
  const t = token();
  const ledger = load();
  const builtinThemes = await builtinThemesOf(t);
  const items = await pick(t, ledger, count);
  const results: Result[] = [];
  await pool(items, 4, async (item) => {
    results.push(await scanOne(t, item, builtinThemes));
    await sleep(150);
  });
  results.sort((a, b) => items.indexOf(a.item) - items.indexOf(b.item));

  const today = new Date().toISOString().slice(0, 10);
  const later = results.filter((r) => r.retry).map((r) => r.item.id);
  const done = results.filter((r) => !r.retry);
  for (const r of done) ledger.set(r.item.id, entryFor(r, today));
  save(ledger);
  const retry = later.length ? ` · ${later.length} not readable for now (next run): ${later.join(", ")}` : "";
  writeReport(done, `${ledger.size} charts in the ledger${retry}`);
}

function entryFor(r: Result, scanned: string): Entry {
  const kinds = [...new Set([...r.signals, ...r.server].map((s) => s.kind))].sort();
  const unreadable = r.signals.some((s) => s.kind === "unreadable");
  const review = r.signals.some((s) => !ROUTINE.has(s.kind));
  const status: Status = unreadable ? "unreadable" : review ? "review" : "scanned";
  return { id: r.item.id, type: r.type, scanned, status, signals: kinds, findings: [], note: "" };
}

async function builtinThemesOf(t: string): Promise<Set<string>> {
  const raw = await cached(`${CACHE}/themes.json`, () => get(`${API}/themes?limit=100`, auth(t)));
  return new Set(
    ((raw ? JSON.parse(raw) : { list: [] }) as { list: { id: string }[] }).list.map((x) => x.id),
  );
}

/** Recomputes the signals of charts not yet reviewed from the cache (after the signal lists changed). */
async function recheck(): Promise<void> {
  const t = token();
  const ledger = load();
  const builtinThemes = await builtinThemesOf(t);
  const todo = [...ledger.values()].filter((e) => e.status === "scanned" || e.status === "review");
  const results: Result[] = [];
  // No River listing here, so `published-drift` (needs lastUpdatedAt) is not recomputed.
  for (const e of todo) results.push(await scanOne(t, { id: e.id }, builtinThemes));
  for (const r of results) if (!r.retry) ledger.set(r.item.id, entryFor(r, ledger.get(r.item.id)!.scanned));
  save(ledger);
  writeReport(results, `recheck of ${results.length} unreviewed charts`);
}

function writeReport(results: Result[], summary: string): void {
  const stamp = new Date().toISOString().slice(0, 19).replace("T", "-").replaceAll(":", "");
  const text = report(results, stamp);
  mkdirSync(`${CACHE}/reports`, { recursive: true });
  const file = `${CACHE}/reports/${stamp}.md`;
  writeFileSync(file, text);
  console.log(
    text
      .split("\n")
      .map((l) => (l.length > 220 ? `${l.slice(0, 217)}…` : l))
      .join("\n"),
  );
  console.log(`Report: ${file} · ${summary}`);
}

async function status(): Promise<void> {
  const map = load();
  const byStatus: Record<string, number> = {};
  const bySignal: Record<string, number> = {};
  for (const e of map.values()) {
    byStatus[e.status] = (byStatus[e.status] ?? 0) + 1;
    for (const s of e.signals) bySignal[s] = (bySignal[s] ?? 0) + 1;
  }
  let total = "?";
  try {
    total = String((await riverPage(token(), 0, 1)).total);
  } catch {
    // offline: the total is optional
  }
  console.log(`${map.size} of ${total} River charts scanned`);
  console.table(byStatus);
  console.table(Object.fromEntries(Object.entries(bySignal).sort((a, b) => b[1] - a[1])));
  const review = [...map.values()].filter((e) => e.status === "review").map((e) => e.id);
  if (review.length) console.log(`to review: ${review.join(" ")}`);
}

/** Merges review results: [{id, status?, findings?, note?}] */
function apply(file: string): void {
  const map = load();
  const updates = JSON.parse(readFileSync(file, "utf8")) as (Partial<Entry> & { id: string })[];
  let n = 0;
  for (const u of updates) {
    const e = map.get(u.id);
    if (!e) {
      console.warn(`unknown id: ${u.id}`);
      continue;
    }
    e.status = u.status ?? "reviewed";
    if (u.findings) e.findings = [...new Set([...e.findings, ...u.findings])].sort();
    if (u.note !== undefined) e.note = u.note;
    n++;
  }
  save(map);
  console.log(`${n} entries updated`);
}

const argv = process.argv.slice(2);
const cmd = argv[0] && !argv[0].startsWith("--") ? argv[0] : "next";
const args = cmd === argv[0] ? argv.slice(1) : argv;
mkdirSync(DIR, { recursive: true });
const countArg = args.indexOf("--count");
if (cmd === "next") await next(countArg >= 0 ? Number(args[countArg + 1]) : 10);
else if (cmd === "status") await status();
else if (cmd === "recheck") await recheck();
else if (cmd === "apply" && args[0]) apply(args[0]);
else {
  console.error("usage: river-scan.ts [next] [--count N] | status | recheck | apply <file>");
  process.exit(1);
}
