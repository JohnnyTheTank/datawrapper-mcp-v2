/**
 * Collects the anonymous daily usage counts from the public instance's GET /stats and keeps them in
 * an AES-256-GCM encrypted JSON file (the `stats` branch of this public repository), so they survive
 * deploys and restarts of the server, which keeps its counts only in memory.
 *
 *   node scripts/collect-stats.ts collect [--file stats.json.enc]   (STATS_TOKEN, STATS_ENC_KEY)
 *   node scripts/collect-stats.ts show [--file stats.json.enc] [--days 30] [--json]   (STATS_ENC_KEY)
 *
 * The server reports per-day counts for its own process only; after a restart they start again from
 * zero under a new `instance` id. The file therefore keeps one snapshot per day and instance
 * (replaced on every fetch), and a day's total is the sum of its instances. Distinct users who
 * used the server both before and after a restart on the same day are counted in both segments.
 *
 * Runs on plain Node ≥ 23.6 (type stripping), no dependencies. Reads `.env` when present.
 * STATS_ENC_KEY: 32 random bytes, base64 (`openssl rand -base64 32`).
 */
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

interface DayStats {
  requests: number;
  toolCalls: number;
  users: number;
  tools: Record<string, number>;
  clients: Record<string, number>;
  countries: Record<string, number>;
}
interface Segment {
  startedAt?: string;
  fetchedAt: string;
  stats: DayStats;
}
interface Store {
  version: 1;
  days: Record<string, { segments: Record<string, Segment> }>;
}
interface Envelope {
  version: 1;
  alg: "aes-256-gcm";
  iv: string;
  tag: string;
  data: string;
}

const AAD = Buffer.from("datawrapper-mcp-stats/v1");
const DEFAULT_URL = "https://datawrapper-mcp.alpacatools.org/stats";

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : undefined;
}

function fail(message: string): never {
  console.error(process.env.GITHUB_ACTIONS ? `::error::${message}` : message);
  process.exit(1);
}

function key(): Buffer {
  const raw = process.env.STATS_ENC_KEY?.trim();
  if (!raw) fail("STATS_ENC_KEY is not set (32 random bytes, base64: openssl rand -base64 32).");
  const k = Buffer.from(raw, "base64");
  if (k.length !== 32) fail(`STATS_ENC_KEY must decode to 32 bytes, got ${k.length}.`);
  return k;
}

function decrypt(file: string, k: Buffer): Store {
  if (!existsSync(file)) return { version: 1, days: {} };
  const env = JSON.parse(readFileSync(file, "utf8")) as Envelope;
  if (env.version !== 1 || env.alg !== "aes-256-gcm") fail(`${file}: unknown format.`);
  const d = createDecipheriv("aes-256-gcm", k, Buffer.from(env.iv, "base64"));
  d.setAAD(AAD);
  d.setAuthTag(Buffer.from(env.tag, "base64"));
  try {
    const plain = Buffer.concat([d.update(Buffer.from(env.data, "base64")), d.final()]);
    return JSON.parse(plain.toString("utf8")) as Store;
  } catch {
    fail(`${file}: cannot decrypt (wrong STATS_ENC_KEY?).`);
  }
}

function encrypt(file: string, k: Buffer, store: Store) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", k, iv);
  c.setAAD(AAD);
  const data = Buffer.concat([c.update(JSON.stringify(store), "utf8"), c.final()]);
  const env: Envelope = {
    version: 1,
    alg: "aes-256-gcm",
    iv: iv.toString("base64"),
    tag: c.getAuthTag().toString("base64"),
    data: data.toString("base64"),
  };
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(env, null, 2)}\n`);
}

function sortKeys<T>(o: Record<string, T>): Record<string, T> {
  return Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));
}

async function collect(file: string) {
  const k = key();
  const token = process.env.STATS_TOKEN?.trim();
  if (!token) fail("STATS_TOKEN is not set.");
  const url = new URL(process.env.STATS_URL || DEFAULT_URL);
  url.searchParams.set("days", "7");

  let res: Response;
  try {
    res = await fetch(url, {
      headers: { authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(20_000),
    });
  } catch (e) {
    // The server being down must not block a deploy that may be the fix.
    console.error(`::warning::Could not reach ${url.origin}: ${(e as Error).message}. Nothing collected.`);
    return;
  }
  if (res.status === 401 || res.status === 404)
    fail(`GET ${url.pathname}: ${res.status} (check STATS_TOKEN).`);
  if (!res.ok) {
    console.error(`::warning::GET ${url.pathname}: HTTP ${res.status}. Nothing collected.`);
    return;
  }
  const body = (await res.json()) as {
    instance?: string;
    startedAt?: string;
    days: (DayStats & { date: string })[];
  };
  // Servers before 2.1.2 report no instance id; their snapshots share one key.
  const instance = body.instance ?? "unknown";
  const now = new Date().toISOString();

  const store = decrypt(file, k);
  let changed = 0;
  for (const { date, ...stats } of body.days) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    const day = (store.days[date] ??= { segments: {} });
    const prev = day.segments[instance];
    if (prev && JSON.stringify(prev.stats) === JSON.stringify(stats)) continue;
    day.segments[instance] = { startedAt: body.startedAt, fetchedAt: now, stats };
    day.segments = sortKeys(day.segments);
    changed++;
  }
  if (!changed) {
    console.log("No new counts.");
    return;
  }
  store.days = sortKeys(store.days);
  encrypt(file, k, store);
  console.log(`Updated ${changed} day(s) from instance ${instance.slice(0, 8)}.`);
}

function total(segments: Record<string, Segment>): DayStats & { segments: number } {
  const t: DayStats & { segments: number } = {
    requests: 0,
    toolCalls: 0,
    users: 0,
    tools: {},
    clients: {},
    countries: {},
    segments: 0,
  };
  for (const { stats: s } of Object.values(segments)) {
    t.segments++;
    t.requests += s.requests;
    t.toolCalls += s.toolCalls;
    t.users += s.users;
    for (const f of ["tools", "clients", "countries"] as const)
      for (const [name, n] of Object.entries(s[f])) t[f][name] = (t[f][name] ?? 0) + n;
  }
  return t;
}

function show(file: string) {
  if (!existsSync(file))
    fail(`${file} not found (git fetch origin stats && git show origin/stats:stats.json.enc > ${file}).`);
  const store = decrypt(file, key());
  const days = Number(arg("days") ?? 30);
  const rows = Object.entries(store.days)
    .sort(([a], [b]) => b.localeCompare(a))
    .slice(0, days)
    .map(([date, d]) => ({ date, ...total(d.segments) }));
  if (process.argv.includes("--json")) {
    console.log(JSON.stringify(rows, null, 2));
    return;
  }
  const top = (m: Record<string, number>) =>
    Object.entries(m)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([k, v]) => `${k} ${v}`)
      .join(", ");
  console.log("date        users  calls  requests  restarts  top countries");
  for (const r of rows)
    console.log(
      `${r.date}  ${String(r.users).padStart(5)}  ${String(r.toolCalls).padStart(5)}  ${String(r.requests).padStart(8)}  ${String(r.segments - 1).padStart(8)}  ${top(r.countries)}`,
    );
}

try {
  process.loadEnvFile(".env");
} catch {}
const file = arg("file") ?? "stats.json.enc";
const cmd = process.argv[2];
if (cmd === "collect") await collect(file);
else if (cmd === "show") show(file);
else fail("Usage: node scripts/collect-stats.ts collect|show [--file stats.json.enc] [--days N] [--json]");
