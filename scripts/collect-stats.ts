/**
 * Collects the anonymous daily usage counts from the public instance's GET /stats and keeps them in
 * an AES-256-GCM encrypted JSON file (the `stats` branch of this public repository), so they survive
 * deploys and restarts of the server, which keeps its counts only in memory.
 *
 *   node scripts/collect-stats.ts collect [--file stats.json.enc]   (STATS_TOKEN, STATS_ENC_KEY)
 *   node scripts/collect-stats.ts show [--file stats.json.enc] [--days 30] [--json]   (STATS_ENC_KEY)
 *   node scripts/collect-stats.ts dashboard [--port 4321] [--no-open] [--file F]   (STATS_ENC_KEY, git, gh)
 *   node scripts/collect-stats.ts prune --before YYYY-MM-DD [--file F]   (STATS_ENC_KEY)
 *
 * `dashboard` (npm run stats) serves scripts/stats-dashboard.html on 127.0.0.1. It reads the file
 * from origin/stats; its "Fetch latest" button starts stats.yml with the logged-in `gh`, waits for
 * the run and reloads. With `--file` it shows a local file instead (written by `collect --file`,
 * e.g. from a local server through STATS_URL) and the button re-reads it.
 *
 * The file keeps one segment per day (and month) and server process (`instance`), replaced on
 * every fetch; a day's total is the sum of its segments.
 *
 * Since 2.5 a process that shuts down hands its counts to its successor, which reports them as
 * its own and lists the earlier processes in `includes`. Their segments are then dropped: one
 * segment is left, with every user counted once. Only a process that dies without a handover
 * (a crash, or a server before 2.5) leaves a second segment behind: users active before and after
 * are then counted in both, and what it counted after the last collection is lost.
 *
 * A server whose processes share a store (STATS_DIR) reports all of them at once (`merged: true`);
 * its reports replace each other in one segment named `merged`.
 *
 * `prune --before D` deletes the days before D and the months before D's month and keeps D as
 * `since`: later collections drop what the server still reports from before it.
 *
 * `excludingAdmins` is the same count without the operator's own accounts (STATS_ADMIN_USERS);
 * days collected before 2.5 have no such split and count as "no admins".
 *
 * Runs on plain Node ≥ 23.6 (type stripping), no dependencies. Reads `.env` when present.
 * STATS_ENC_KEY: 32 random bytes, base64 (`openssl rand -base64 32`).
 */
import { execFile, spawn } from "node:child_process";
import { createCipheriv, createDecipheriv, randomBytes, timingSafeEqual } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

interface ClientCounts {
  requests: number;
  toolCalls: number;
  tools: Record<string, number>;
}
interface DayStats {
  requests: number;
  toolCalls: number;
  users: number;
  tools: Record<string, number>;
  clients: Record<string, number>;
  countries: Record<string, number>;
  /** Counters per MCP client; missing in reports of servers before 2.8. */
  byClient?: Record<string, ClientCounts>;
}
/** A day as the server reports it: everyone, and the same without the admins (2.5 and later). */
type DayReport = DayStats & { excludingAdmins?: DayStats };
interface MonthStats {
  users: number;
  excludingAdmins: { users: number };
}
interface Segment {
  startedAt?: string;
  fetchedAt: string;
  stats: DayReport;
}
export interface Store {
  version: 1;
  days: Record<string, { segments: Record<string, Segment> }>;
  /** Distinct users per month (YYYY-MM), per server process like the days (2.5 and later). */
  months?: Record<string, { segments: Record<string, MonthStats> }>;
  /** First kept day (YYYY-MM-DD): earlier days and months were deleted and are not collected again. */
  since?: string;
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

/** Decrypts the file contents; throws on a wrong key or format. */
function decryptText(text: string, k: Buffer): Store {
  const env = JSON.parse(text) as Envelope;
  if (env.version !== 1 || env.alg !== "aes-256-gcm") throw new Error("unknown file format");
  const d = createDecipheriv("aes-256-gcm", k, Buffer.from(env.iv, "base64"));
  d.setAAD(AAD);
  d.setAuthTag(Buffer.from(env.tag, "base64"));
  try {
    const plain = Buffer.concat([d.update(Buffer.from(env.data, "base64")), d.final()]);
    return JSON.parse(plain.toString("utf8")) as Store;
  } catch {
    throw new Error("cannot decrypt (wrong STATS_ENC_KEY?)");
  }
}

function decrypt(file: string, k: Buffer): Store {
  if (!existsSync(file)) return { version: 1, days: {} };
  try {
    return decryptText(readFileSync(file, "utf8"), k);
  } catch (e) {
    fail(`${file}: ${(e as Error).message}.`);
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

export interface StatsResponse {
  instance?: string;
  startedAt?: string;
  merged?: boolean;
  includes?: string[];
  days: (DayReport & { date: string })[];
  months?: (MonthStats & { month: string })[];
}

/** Reports of all processes replace each other; servers before 2.1.2 report no instance id. */
const segmentId = (body: StatsResponse) => (body.merged ? "merged" : (body.instance ?? "unknown"));

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Deletes the days before `store.since` and the months before its month; returns how many.
 * The month of `since` stays: it may count users of days before it.
 */
export function prune(store: Store): number {
  const since = store.since;
  if (!since) return 0;
  let removed = 0;
  for (const date of Object.keys(store.days))
    if (date < since) {
      delete store.days[date];
      removed++;
    }
  for (const month of Object.keys(store.months ?? {}))
    if (month < since.slice(0, 7)) {
      delete store.months![month];
      removed++;
    }
  return removed;
}

/**
 * Puts a server's report into the store and returns how many days and months changed. Segments
 * of the processes in `includes` are dropped for the reported days and months: the report
 * contains their counts.
 */
export function merge(store: Store, body: StatsResponse, now: string): number {
  const id = segmentId(body);
  const included = (body.includes ?? []).filter((i) => i !== id);
  let changed = 0;
  const put = <T>(segments: Record<string, T>, value: T, same: (prev: T) => boolean) => {
    let dirty = false;
    for (const i of included)
      if (segments[i]) {
        delete segments[i];
        dirty = true;
      }
    if (!segments[id] || !same(segments[id])) {
      segments[id] = value;
      dirty = true;
    }
    if (dirty) changed++;
    return sortKeys(segments);
  };
  for (const { date, ...stats } of body.days) {
    if (!DATE.test(date) || (store.since && date < store.since)) continue;
    const day = (store.days[date] ??= { segments: {} });
    day.segments = put(
      day.segments,
      { startedAt: body.startedAt, fetchedAt: now, stats },
      (prev) => JSON.stringify(prev.stats) === JSON.stringify(stats),
    );
  }
  for (const { month, ...stats } of body.months ?? []) {
    if (!/^\d{4}-\d{2}$/.test(month) || (store.since && month < store.since.slice(0, 7))) continue;
    const months = (store.months ??= {});
    const m = (months[month] ??= { segments: {} });
    m.segments = put(m.segments, stats, (prev) => JSON.stringify(prev) === JSON.stringify(stats));
    store.months = sortKeys(months);
  }
  store.days = sortKeys(store.days);
  // A collector before `since` existed may have put deleted days back.
  return changed + prune(store);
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
  const body = (await res.json()) as StatsResponse;
  const store = decrypt(file, k);
  const changed = merge(store, body, new Date().toISOString());
  if (!changed) {
    console.log("No new counts.");
    return;
  }
  encrypt(file, k, store);
  console.log(`Updated ${changed} day(s) or month(s) from instance ${segmentId(body).slice(0, 8)}.`);
}

type TotalStats = DayStats & { byClient: Record<string, ClientCounts> };
type DayTotal = TotalStats & { excludingAdmins: TotalStats; segments: number };

/** Names come from requests: a client called "constructor" must not find an inherited entry. */
function addNames(target: Record<string, number>, src: Record<string, number>) {
  for (const [name, n] of Object.entries(src))
    target[name] = (Object.hasOwn(target, name) ? target[name]! : 0) + n;
}

export function total(segments: Record<string, Segment>): DayTotal {
  const zero = (): TotalStats => ({
    requests: 0,
    toolCalls: 0,
    users: 0,
    tools: {},
    clients: {},
    countries: {},
    byClient: {},
  });
  const add = (t: TotalStats, s: DayStats) => {
    t.requests += s.requests;
    t.toolCalls += s.toolCalls;
    t.users += s.users;
    for (const f of ["tools", "clients", "countries"] as const) addNames(t[f], s[f]);
    for (const [name, c] of Object.entries(s.byClient ?? {})) {
      if (!Object.hasOwn(t.byClient, name)) t.byClient[name] = { requests: 0, toolCalls: 0, tools: {} };
      const sum = t.byClient[name]!;
      sum.requests += c.requests;
      sum.toolCalls += c.toolCalls;
      addNames(sum.tools, c.tools);
    }
  };
  const t: DayTotal = { ...zero(), excludingAdmins: zero(), segments: 0 };
  for (const { stats: s } of Object.values(segments)) {
    t.segments++;
    add(t, s);
    add(t.excludingAdmins, s.excludingAdmins ?? s); // before 2.5: no admins known
  }
  return t;
}

function show(file: string) {
  if (!existsSync(file))
    fail(`${file} not found (git fetch origin stats && git show origin/stats:stats.json.enc > ${file}).`);
  const store = decrypt(file, key());
  prune(store);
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
  console.log("date        users  calls  requests  top countries");
  for (const r of rows)
    console.log(
      `${r.date}  ${String(r.users).padStart(5)}  ${String(r.toolCalls).padStart(5)}  ${String(r.requests).padStart(8)}  ${top(r.countries)}`,
    );
}

const ROOT = fileURLToPath(new URL("..", import.meta.url));

function run(cmd: string, args: string[], timeout = 60_000): Promise<string> {
  return new Promise((resolve, reject) =>
    execFile(cmd, args, { cwd: ROOT, timeout, maxBuffer: 32 * 1024 * 1024 }, (err, stdout, stderr) =>
      err ? reject(new Error(`${cmd} ${args[0]}: ${(stderr || err.message).trim()}`)) : resolve(stdout),
    ),
  );
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

interface LastRun {
  status: string;
  conclusion: string;
  updatedAt: string;
  url: string;
}

async function lastRun(): Promise<LastRun | undefined> {
  try {
    const out = await run("gh", [
      ...["run", "list", "--workflow", "stats.yml", "--limit", "1"],
      ...["--json", "status,conclusion,updatedAt,url"],
    ]);
    return (JSON.parse(out) as LastRun[])[0];
  } catch {
    return undefined; // gh missing or not logged in: the data still loads
  }
}

async function dashboardData(k: Buffer, localFile?: string) {
  let text: string;
  let changedAt: string;
  let last: LastRun | undefined;
  if (localFile) {
    text = readFileSync(localFile, "utf8");
    changedAt = statSync(localFile).mtime.toISOString();
  } else {
    await run("git", ["fetch", "-q", "origin", "stats"]);
    [text, changedAt, last] = await Promise.all([
      run("git", ["show", "origin/stats:stats.json.enc"]),
      run("git", ["log", "-1", "--format=%cI", "origin/stats"]),
      lastRun(),
    ]);
  }
  const store = decryptText(text, k);
  prune(store);
  const days = Object.entries(store.days)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, d]) => ({ date, ...total(d.segments) }));
  const months = Object.entries(store.months ?? {})
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, m]) => {
      const parts = Object.values(m.segments);
      return {
        month,
        users: parts.reduce((n, p) => n + p.users, 0),
        excludingAdmins: { users: parts.reduce((n, p) => n + p.excludingAdmins.users, 0) },
      };
    });
  return { changedAt: changedAt.trim(), lastRun: last, since: store.since, days, months };
}

/** Starts stats.yml, waits for the run and returns its URL. */
async function triggerCollect(): Promise<string> {
  const started = Date.now();
  await run("gh", ["workflow", "run", "stats.yml", "--ref", "main"]);
  for (let i = 0; i < 30; i++) {
    await sleep(2000);
    const runs = JSON.parse(
      await run("gh", [
        ...["run", "list", "--workflow", "stats.yml", "--event", "workflow_dispatch", "--limit", "5"],
        ...["--json", "databaseId,createdAt,url"],
      ]),
    ) as { databaseId: number; createdAt: string; url: string }[];
    const mine = runs.find((r) => Date.parse(r.createdAt) >= started - 10_000);
    if (!mine) continue;
    try {
      await run("gh", ["run", "watch", String(mine.databaseId), "--exit-status", "--interval", "3"], 600_000);
    } catch {
      throw Object.assign(new Error("The stats workflow failed."), { url: mine.url });
    }
    return mine.url;
  }
  throw new Error("The stats workflow did not start within a minute.");
}

function dashboard(localFile?: string) {
  const k = key();
  const token = randomBytes(24).toString("hex");
  const page = readFileSync(new URL("stats-dashboard.html", import.meta.url), "utf8").replace(
    "__DASHBOARD_TOKEN__",
    token,
  );
  let refreshing = false;

  const send = (res: ServerResponse, status: number, body: unknown) => {
    res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" });
    res.end(JSON.stringify(body));
  };
  const authorized = (req: IncomingMessage) => {
    const given = Buffer.from(String(req.headers["x-dashboard-token"] ?? ""));
    return given.length === token.length && timingSafeEqual(given, Buffer.from(token));
  };

  const server = createServer(async (req, res) => {
    const { port } = server.address() as { port: number };
    // Only this machine's own origin (blocks DNS rebinding).
    if (req.headers.host !== `127.0.0.1:${port}` && req.headers.host !== `localhost:${port}`) {
      res.writeHead(403).end();
      return;
    }
    const path = new URL(req.url ?? "/", "http://localhost").pathname;
    if (req.method === "GET" && path === "/") {
      res.writeHead(200, {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "no-store",
        "content-security-policy":
          "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'",
      });
      res.end(page);
      return;
    }
    if (!path.startsWith("/api/")) {
      res.writeHead(404).end();
      return;
    }
    // The token is only in the served page, so other websites cannot call the API (CSRF).
    if (!authorized(req)) return send(res, 403, { error: "forbidden" });
    try {
      if (req.method === "GET" && path === "/api/data")
        return send(res, 200, await dashboardData(k, localFile));
      if (req.method === "POST" && path === "/api/refresh") {
        // A local file is filled by `collect --file`; re-read it.
        if (localFile) return send(res, 200, await dashboardData(k, localFile));
        if (refreshing) return send(res, 409, { error: "A refresh is already running." });
        refreshing = true;
        try {
          const runUrl = await triggerCollect();
          return send(res, 200, { runUrl, ...(await dashboardData(k)) });
        } finally {
          refreshing = false;
        }
      }
      send(res, 404, { error: "not found" });
    } catch (e) {
      send(res, 500, { error: (e as Error).message, runUrl: (e as { url?: string }).url });
    }
  });

  const ready = () => {
    const url = `http://127.0.0.1:${(server.address() as { port: number }).port}/`;
    console.log(`Stats dashboard: ${url}  (Ctrl+C to stop)`);
    if (!process.argv.includes("--no-open") && process.platform === "darwin")
      spawn("open", [url], { stdio: "ignore", detached: true }).unref();
  };
  server.once("error", (e: NodeJS.ErrnoException) => {
    if (e.code !== "EADDRINUSE") fail(e.message);
    server.listen(0, "127.0.0.1", ready); // port taken: any free one
  });
  server.listen(Number(arg("port") ?? 4321), "127.0.0.1", ready);
}

function pruneFile(file: string) {
  const before = arg("before");
  if (!before || !DATE.test(before) || Number.isNaN(Date.parse(before)))
    fail("Usage: node scripts/collect-stats.ts prune --before YYYY-MM-DD [--file F]");
  if (!existsSync(file)) fail(`${file} not found.`);
  const k = key();
  const store = decrypt(file, k);
  // Deleted data cannot come back: an earlier date than the current one changes nothing.
  if (store.since && store.since >= before) {
    console.log(`Already deleted before ${store.since}.`);
    return;
  }
  store.since = before;
  const removed = prune(store);
  encrypt(file, k, store);
  console.log(`Deleted ${removed} day(s) or month(s) before ${before}.`);
}

// Only when run as a script (the tests import `merge`).
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.loadEnvFile(".env");
  } catch {}
  const file = arg("file") ?? "stats.json.enc";
  const cmd = process.argv[2];
  if (cmd === "collect") await collect(file);
  else if (cmd === "show") show(file);
  else if (cmd === "dashboard") dashboard(arg("file"));
  else if (cmd === "prune") pruneFile(file);
  else
    fail(
      "Usage: node scripts/collect-stats.ts collect|show|dashboard|prune [--file F] [--days N] [--json] [--port P] [--before YYYY-MM-DD]",
    );
}
