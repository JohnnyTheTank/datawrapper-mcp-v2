/**
 * Collects the anonymous daily usage counts from the public instance's GET /stats and keeps them in
 * an AES-256-GCM encrypted JSON file (the `stats` branch of this public repository), so they survive
 * deploys and restarts of the server, which keeps its counts only in memory.
 *
 *   node scripts/collect-stats.ts collect [--file stats.json.enc]   (STATS_TOKEN, STATS_ENC_KEY)
 *   node scripts/collect-stats.ts show [--file stats.json.enc] [--days 30] [--json]   (STATS_ENC_KEY)
 *   node scripts/collect-stats.ts dashboard [--port 4321] [--no-open]   (STATS_ENC_KEY, git, gh)
 *
 * `dashboard` (npm run stats) serves scripts/stats-dashboard.html on 127.0.0.1. It reads the file
 * from origin/stats; its "Fetch latest" button starts stats.yml with the logged-in `gh`, waits for
 * the run and reloads.
 *
 * The server reports per-day counts for its own process only; after a restart they start again from
 * zero under a new `instance` id. The file therefore keeps one snapshot per day and instance
 * (replaced on every fetch), and a day's total is the sum of its instances. Distinct users who
 * used the server both before and after a restart on the same day are counted in both segments.
 *
 * Deploys are blue-green (fly.toml): for a short time an old and a new instance run side by side.
 * A collection may reach either; each has its own instance id and segment, so nothing is counted
 * twice. The old instance's counts after the last pre-deploy collection are not collected; it logs
 * them as `[stats] shutdown …` when it exits.
 *
 * Runs on plain Node ≥ 23.6 (type stripping), no dependencies. Reads `.env` when present.
 * STATS_ENC_KEY: 32 random bytes, base64 (`openssl rand -base64 32`).
 */
import { execFile, spawn } from "node:child_process";
import { createCipheriv, createDecipheriv, randomBytes, timingSafeEqual } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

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

async function dashboardData(k: Buffer) {
  await run("git", ["fetch", "-q", "origin", "stats"]);
  const [text, changedAt, last] = await Promise.all([
    run("git", ["show", "origin/stats:stats.json.enc"]),
    run("git", ["log", "-1", "--format=%cI", "origin/stats"]),
    lastRun(),
  ]);
  const days = Object.entries(decryptText(text, k).days)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, d]) => ({ date, ...total(d.segments) }));
  return { changedAt: changedAt.trim(), lastRun: last, days };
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

function dashboard() {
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
      if (req.method === "GET" && path === "/api/data") return send(res, 200, await dashboardData(k));
      if (req.method === "POST" && path === "/api/refresh") {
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

try {
  process.loadEnvFile(".env");
} catch {}
const file = arg("file") ?? "stats.json.enc";
const cmd = process.argv[2];
if (cmd === "collect") await collect(file);
else if (cmd === "show") show(file);
else if (cmd === "dashboard") dashboard();
else
  fail(
    "Usage: node scripts/collect-stats.ts collect|show|dashboard [--file F] [--days N] [--json] [--port P]",
  );
