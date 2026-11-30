/**
 * Blog research ledger: keeps track of which Datawrapper blog articles were analyzed for server
 * improvements. The ledger (research/blog/articles.jsonl) is committed; article text and chart
 * metadata are cached in research/blog/.cache/ (gitignored, never committed).
 *
 * Usage:  npx tsx scripts/blog-ledger.ts sync              add new articles as pending (idempotent)
 *         npx tsx scripts/blog-ledger.ts fetch [--tier N]  download article text into the cache
 *         npx tsx scripts/blog-ledger.ts charts            scan charts embedded in tier 2 articles
 *         npx tsx scripts/blog-ledger.ts apply <file>      merge review results (JSON array) by slug
 *         npx tsx scripts/blog-ledger.ts status            counts per tier and status
 *
 * `charts` needs DATAWRAPPER_API_KEY (env or .env); it only reads (GET /v3/charts/{id}), no quota.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { checkVisualize } from "../src/catalog/options.js";
import { getChartType } from "../src/catalog/registry.js";

const DIR = "research/blog";
const LEDGER = `${DIR}/articles.jsonl`;
const CACHE = `${DIR}/.cache`;
const SITE = "https://www.datawrapper.de";
const UA = "Mozilla/5.0 (compatible; blog-research)";

type Status = "pending" | "read" | "scanned" | "skipped";
interface Entry {
  slug: string;
  title: string;
  date: string;
  categories: string[];
  tier: number;
  status: Status;
  /** 0 none · 1 background · 2 guidance for skills/checks · 3 product capability */
  relevance: number | null;
  topics: string[];
  note: string;
  findings: string[];
  charts: string[];
  reviewed: string;
}

/** Lowest tier of an article's categories wins. Unlisted categories are read in full. */
const TIERS: Record<string, number> = {
  "weekly-charts": 2,
  "climate-data-vis": 2,
  "covid-data-vis": 2,
  "how-others-use-us": 3,
  "data-vis-dispatch": 4,
  "team-news": 4,
  "book-club": 4,
};
const SKIP_NOTE = "skipped by rule: link round-up, team news or book club — no product content";
const NO_ARTICLE = new Set(["category", "about-us", "newsletter", "posts"]);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function get(url: string, headers: Record<string, string> = {}): Promise<string | undefined> {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, { headers: { "User-Agent": UA, ...headers } });
      if (res.ok) return await res.text();
      if (res.status < 500 && res.status !== 429) return undefined;
    } catch {
      // network error: retry
    }
    await sleep(1500 * (attempt + 1));
  }
  return undefined;
}

function load(): Map<string, Entry> {
  const map = new Map<string, Entry>();
  if (!existsSync(LEDGER)) return map;
  for (const line of readFileSync(LEDGER, "utf8").split("\n")) {
    if (!line.trim()) continue;
    const e = JSON.parse(line) as Entry;
    map.set(e.slug, e);
  }
  return map;
}

function save(map: Map<string, Entry>): void {
  const lines = [...map.values()]
    .sort((a, b) => (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0))
    .map((e) => JSON.stringify(e));
  writeFileSync(LEDGER, `${lines.join("\n")}\n`);
}

const locs = (xml: string) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]!);
const blogSlug = (url: string) => url.match(/\/blog\/([^/?#]+)\/?$/)?.[1];

async function sync(): Promise<void> {
  const xml = await get(`${SITE}/sitemap-blog.xml`);
  if (!xml) throw new Error("sitemap not readable");
  const urls = locs(xml);
  const slugs = new Set(urls.map(blogSlug).filter((s): s is string => !!s && !NO_ARTICLE.has(s)));
  const categories = urls
    .map((u) => u.match(/\/blog\/category\/([^/]+)$/)?.[1])
    .filter((c) => c !== undefined);
  const byslug = new Map<string, string[]>();
  for (const cat of categories) {
    const html = await get(`${SITE}/blog/category/${cat}`);
    if (!html) throw new Error(`category page not readable: ${cat}`);
    for (const m of new Set([...html.matchAll(/href="\/blog\/([^"/?#]+)"/g)].map((x) => x[1]!))) {
      if (NO_ARTICLE.has(m)) continue;
      slugs.add(m);
      byslug.set(m, [...(byslug.get(m) ?? []), cat]);
    }
  }
  const map = load();
  let added = 0;
  for (const slug of slugs) {
    if (map.has(slug)) continue;
    const cats = (byslug.get(slug) ?? []).sort();
    const tier = cats.length ? Math.min(...cats.map((c) => TIERS[c] ?? 1)) : 1;
    map.set(slug, {
      slug,
      title: "",
      date: "",
      categories: cats,
      tier,
      status: tier === 4 ? "skipped" : "pending",
      relevance: tier === 4 ? 0 : null,
      topics: [],
      note: tier === 4 ? SKIP_NOTE : "",
      findings: [],
      charts: [],
      reviewed: "",
    });
    added++;
  }
  save(map);
  console.log(`${slugs.size} articles on the blog, ${added} new in the ledger`);
}

const MONTHS = "January|February|March|April|May|June|July|August|September|October|November|December";

const ENTITIES: Record<string, string> = { nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

/** Decodes HTML entities in one pass, so "&amp;lt;" becomes "&lt;" and is not decoded twice. */
function decode(s: string): string {
  return s.replace(/&(?:#(\d+)|#x([0-9a-f]+)|(nbsp|amp|lt|gt|quot|apos));/gi, (_, dec, hex, name) =>
    dec
      ? String.fromCodePoint(Number(dec))
      : hex
        ? String.fromCodePoint(Number.parseInt(hex, 16))
        : ENTITIES[name.toLowerCase()]!,
  );
}

function extract(html: string): { title: string; date: string; text: string; charts: string[] } {
  const article =
    html.match(/<article[\s\S]*?<\/article>/)?.[0] ?? html.match(/<main[\s\S]*?<\/main>/)?.[0] ?? "";
  const charts = [...new Set([...article.matchAll(/dwcdn\.net\/([A-Za-z0-9]{5})\//g)].map((m) => m[1]!))];
  const text = decode(
    article
      .replace(/<(script|style|svg|noscript)\b[\s\S]*?<\/\1>/g, " ")
      .replace(/<img[^>]*\balt="([^"]{12,})"[^>]*>/g, "\n[image: $1]\n")
      .replace(/<h([1-4])[^>]*>/g, (_, n) => `\n\n${"#".repeat(Number(n))} `)
      .replace(/<li[^>]*>/g, "\n- ")
      .replace(/<\/(p|div|h[1-4]|ul|ol|figure|figcaption|blockquote|tr|section)>/g, "\n")
      .replace(/<br\s*\/?>/g, "\n")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  const title = decode(html.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? "")
    .replace(/\s*\|\s*Datawrapper Blog\s*$/, "")
    .trim();
  const d = text.match(new RegExp(`(${MONTHS}) (\\d{1,2})(?:st|nd|rd|th)?, (\\d{4})`));
  const date = d
    ? `${d[3]}-${String(MONTHS.split("|").indexOf(d[1]!) + 1).padStart(2, "0")}-${d[2]!.padStart(2, "0")}`
    : "";
  return { title, date, text, charts };
}

async function pool<T>(items: T[], size: number, work: (item: T) => Promise<void>): Promise<void> {
  let next = 0;
  await Promise.all(
    Array.from({ length: size }, async () => {
      while (next < items.length) await work(items[next++]!);
    }),
  );
}

async function fetchArticles(maxTier: number): Promise<void> {
  mkdirSync(CACHE, { recursive: true });
  const map = load();
  const todo = [...map.values()].filter((e) => e.tier <= maxTier && !existsSync(`${CACHE}/${e.slug}.json`));
  let done = 0;
  let failed = 0;
  await pool(todo, 3, async (e) => {
    const html = await get(`${SITE}/blog/${e.slug}`);
    await sleep(300);
    if (!html) {
      failed++;
      console.warn(`not readable: ${e.slug}`);
      return;
    }
    writeFileSync(`${CACHE}/${e.slug}.json`, JSON.stringify({ slug: e.slug, ...extract(html) }));
    if (++done % 50 === 0) console.log(`${done}/${todo.length}`);
  });
  // Title, date and embedded chart ids are facts about the article, not review state.
  for (const e of map.values()) {
    const file = `${CACHE}/${e.slug}.json`;
    if (!existsSync(file)) continue;
    const c = JSON.parse(readFileSync(file, "utf8")) as ReturnType<typeof extract>;
    e.title = c.title;
    e.date = c.date;
    e.charts = c.charts;
  }
  save(map);
  console.log(`${done} fetched, ${failed} failed, ${todo.length - done - failed} left`);
}

function token(): string {
  const t =
    process.env.DATAWRAPPER_API_KEY ??
    (existsSync(".env")
      ? readFileSync(".env", "utf8")
          .match(/^DATAWRAPPER_API_KEY=(.+)$/m)?.[1]
          ?.trim()
      : undefined);
  if (!t) throw new Error("DATAWRAPPER_API_KEY is required (env or .env)");
  return t;
}

interface Chart {
  type: string;
  title?: string;
  lastModifiedAt?: string;
  metadata?: {
    visualize?: Record<string, unknown>;
    describe?: Record<string, unknown>;
    data?: Record<string, unknown>;
  };
}

/** Per chart: type, option keys the catalog does not know, and techniques worth a closer look. */
function summarize(id: string, chart: Chart) {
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

async function scanCharts(): Promise<void> {
  mkdirSync(`${CACHE}/charts`, { recursive: true });
  const auth = { Authorization: `Bearer ${token()}` };
  const map = load();
  const entries = [...map.values()].filter((e) => e.tier === 2 && e.charts.length);
  const out: Record<string, ReturnType<typeof summarize>[]> = {};
  let unreadable = 0;
  await pool(entries, 4, async (e) => {
    out[e.slug] = [];
    for (const id of e.charts) {
      const file = `${CACHE}/charts/${id}.json`;
      let raw = existsSync(file) ? readFileSync(file, "utf8") : undefined;
      if (!raw) {
        raw = await get(`https://api.datawrapper.de/v3/charts/${id}`, auth);
        await sleep(150);
        if (raw) writeFileSync(file, raw);
      }
      if (!raw) {
        unreadable++;
        continue;
      }
      out[e.slug]!.push(summarize(id, JSON.parse(raw) as Chart));
    }
  });
  writeFileSync(`${CACHE}/chart-scan.json`, JSON.stringify(out, null, 1));
  for (const e of entries) if (e.status === "pending") e.status = "scanned";
  save(map);
  const charts = Object.values(out).flat();
  console.log(`${entries.length} articles, ${charts.length} charts scanned, ${unreadable} not readable`);
}

/** Merges review results: [{slug, status?, relevance?, topics?, note?, findings?}] */
function apply(file: string): void {
  const map = load();
  const updates = JSON.parse(readFileSync(file, "utf8")) as (Partial<Entry> & { slug: string })[];
  let n = 0;
  for (const u of updates) {
    const e = map.get(u.slug);
    if (!e) {
      console.warn(`unknown slug: ${u.slug}`);
      continue;
    }
    if (u.status) e.status = u.status;
    if (u.relevance !== undefined) e.relevance = u.relevance;
    if (u.topics) e.topics = u.topics;
    if (u.note !== undefined) e.note = u.note;
    if (u.findings) e.findings = [...new Set([...e.findings, ...u.findings])].sort();
    e.reviewed = u.reviewed ?? new Date().toISOString().slice(0, 10);
    n++;
  }
  save(map);
  console.log(`${n} entries updated`);
}

function status(): void {
  const rows: Record<string, Record<string, number>> = {};
  let total = 0;
  for (const e of load().values()) {
    const row = (rows[`tier ${e.tier}`] ??= { pending: 0, read: 0, scanned: 0, skipped: 0, total: 0 });
    row[e.status] = (row[e.status] ?? 0) + 1;
    row.total = (row.total ?? 0) + 1;
    total++;
  }
  console.table(Object.fromEntries(Object.entries(rows).sort()));
  console.log(`${total} articles`);
}

const [cmd, ...args] = process.argv.slice(2);
mkdirSync(DIR, { recursive: true });
if (cmd === "sync") await sync();
else if (cmd === "fetch") await fetchArticles(args[0] === "--tier" ? Number(args[1]) : 3);
else if (cmd === "charts") await scanCharts();
else if (cmd === "apply" && args[0]) apply(args[0]);
else if (cmd === "status") status();
else {
  console.error("usage: blog-ledger.ts sync | fetch [--tier N] | charts | apply <file> | status");
  process.exit(1);
}
