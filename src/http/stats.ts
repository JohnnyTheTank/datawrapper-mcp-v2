/**
 * Anonymous daily usage statistics: counts only, no per-user records.
 *
 * - Requests and tool calls are plain counters.
 * - Distinct users are counted through an HMAC of the user id with a random salt that exists only
 *   in memory and is replaced every UTC day. At the end of the day only the counts are kept; the
 *   hashes and the salt are dropped, so users cannot be followed across days. A restart mid-day
 *   starts a new salt, so on such days some users are counted twice.
 * - Countries come from the encrypted access token (set from the browser IP when the user signs
 *   in) and are counted per distinct user. Countries with fewer than `minCountryUsers` users are
 *   reported as "other".
 *
 * Optionally the per-day counts are persisted to a JSON file (STATS_FILE).
 */
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

export interface DayStats {
  /** Authenticated MCP HTTP requests (including initialize, list and notification requests). */
  requests: number;
  /** JSON-RPC `tools/call` messages. */
  toolCalls: number;
  /** Distinct users. */
  users: number;
  /** Tool calls per tool name. */
  tools: Record<string, number>;
  /** Distinct users per MCP client name. */
  clients: Record<string, number>;
  /** Distinct users per ISO country code ("unknown" when no country is known). */
  countries: Record<string, number>;
}

export interface StatsEvent {
  /** Stable per-user key (e.g. the Datawrapper user id); only its salted daily hash is kept. */
  userKey: string;
  client?: string;
  country?: string;
  tools?: string[];
}

export interface StatsOptions {
  file?: string;
  /** Countries with fewer distinct users per day are reported as "other". */
  minCountryUsers?: number;
  /** Days of history to keep. */
  retainDays?: number;
  now?: () => Date;
  log?: (line: string) => void;
}

const MAX_KEYS = 100; // per map, so arbitrary tool/client names cannot grow memory without bound
const MAX_USERS_PER_DAY = 1_000_000;

const empty = (): DayStats => ({
  requests: 0,
  toolCalls: 0,
  users: 0,
  tools: {},
  clients: {},
  countries: {},
});
const utcDay = (d: Date) => d.toISOString().slice(0, 10);

function bump(map: Record<string, number>, key: string, by = 1) {
  const k = key in map || Object.keys(map).length < MAX_KEYS ? key : "other";
  map[k] = (map[k] ?? 0) + by;
}

function addInto(target: DayStats, src: DayStats): DayStats {
  target.requests += src.requests;
  target.toolCalls += src.toolCalls;
  target.users += src.users;
  for (const f of ["tools", "clients", "countries"] as const)
    for (const [k, v] of Object.entries(src[f])) bump(target[f], k, v);
  return target;
}

interface LiveDay {
  date: string;
  salt: Buffer;
  requests: number;
  toolCalls: number;
  tools: Record<string, number>;
  /** Salted user hash → clients used today and the latest country. */
  users: Map<string, { clients: Set<string>; country: string }>;
}

export class UsageStats {
  /**
   * Random id of this process's counters, so an external collector can tell segments apart: after
   * a restart the counts start again from zero under a new id.
   */
  readonly instance = randomUUID();
  readonly startedAt: string;
  private live: LiveDay;
  /** Finished days, plus counts for today carried over from before a restart. */
  private history: Record<string, DayStats> = {};
  private dirty = false;
  private writeFailed = false;
  private readonly now: () => Date;
  private readonly log: (line: string) => void;
  readonly minCountryUsers: number;
  private readonly retainDays: number;

  constructor(private readonly opts: StatsOptions = {}) {
    this.now = opts.now ?? (() => new Date());
    this.log = opts.log ?? ((l) => console.error(l));
    this.minCountryUsers = Math.max(1, opts.minCountryUsers ?? 5);
    this.retainDays = opts.retainDays ?? 400;
    this.startedAt = this.now().toISOString();
    this.live = this.newDay(utcDay(this.now()));
    if (opts.file) this.load(opts.file);
  }

  private newDay(date: string): LiveDay {
    return { date, salt: randomBytes(32), requests: 0, toolCalls: 0, tools: {}, users: new Map() };
  }

  private load(file: string) {
    try {
      const data = JSON.parse(readFileSync(file, "utf8")) as { days?: Record<string, DayStats> };
      for (const [date, d] of Object.entries(data.days ?? {}))
        if (/^\d{4}-\d{2}-\d{2}$/.test(date)) this.history[date] = addInto(empty(), d);
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "ENOENT")
        this.log(`[stats] could not read ${file}: ${(e as Error).message}`);
    }
  }

  /** Aggregates the live day (counts only). */
  private liveCounts(): DayStats {
    const d = empty();
    d.requests = this.live.requests;
    d.toolCalls = this.live.toolCalls;
    d.users = this.live.users.size;
    d.tools = { ...this.live.tools };
    for (const u of this.live.users.values()) {
      for (const client of u.clients) bump(d.clients, client);
      bump(d.countries, u.country);
    }
    return d;
  }

  private rollover() {
    const today = utcDay(this.now());
    if (today === this.live.date) return;
    const finished = addInto(this.history[this.live.date] ?? empty(), this.liveCounts());
    this.history[this.live.date] = finished;
    this.log(`[stats] ${this.live.date} ${this.summary(finished)}`);
    this.live = this.newDay(today); // drops the salt and all user hashes
    const cutoff = utcDay(new Date(this.now().getTime() - this.retainDays * 86_400_000));
    for (const date of Object.keys(this.history)) if (date < cutoff) delete this.history[date];
    this.dirty = true;
    this.flush();
  }

  record(e: StatsEvent) {
    this.rollover();
    const day = this.live;
    day.requests++;
    for (const name of e.tools ?? []) {
      day.toolCalls++;
      bump(day.tools, /^[a-z][a-z0-9_]{0,63}$/.test(name) ? name : "other");
    }
    const id = createHmac("sha256", day.salt).update(e.userKey).digest("base64url").slice(0, 22);
    const user =
      day.users.get(id) ??
      (day.users.size < MAX_USERS_PER_DAY ? { clients: new Set<string>(), country: "unknown" } : undefined);
    if (user) {
      const client = (e.client ?? "unknown").replace(/[^\p{L}\p{N} ._()-]/gu, "").slice(0, 40) || "unknown";
      if (user.clients.size < 10) user.clients.add(client);
      if (e.country && /^[A-Z]{2}$/.test(e.country)) user.country = e.country;
      day.users.set(id, user);
    }
    this.dirty = true;
  }

  /** Per-day counts, newest first; small countries are merged into "other". */
  report(days = 30): { date: string; stats: DayStats }[] {
    this.rollover();
    const all: Record<string, DayStats> = {};
    for (const [date, d] of Object.entries(this.history)) all[date] = addInto(empty(), d);
    all[this.live.date] = addInto(all[this.live.date] ?? empty(), this.liveCounts());
    return Object.keys(all)
      .sort()
      .reverse()
      .slice(0, Math.max(1, Math.min(days, this.retainDays)))
      .map((date) => ({ date, stats: this.anonymize(all[date]!) }));
  }

  private anonymize(d: DayStats): DayStats {
    const countries: Record<string, number> = {};
    for (const [k, v] of Object.entries(d.countries).sort((a, b) => b[1] - a[1])) {
      const key = k === "unknown" || v >= this.minCountryUsers ? k : "other";
      countries[key] = (countries[key] ?? 0) + v;
    }
    return { ...d, countries };
  }

  private summary(d: DayStats): string {
    const c = Object.entries(this.anonymize(d).countries)
      .map(([k, v]) => `${k}:${v}`)
      .join(",");
    return `requests=${d.requests} toolCalls=${d.toolCalls} users=${d.users} countries=${c || "-"}`;
  }

  /**
   * Logs today's counts of this process (e.g. before it exits). Platform logs then still hold the
   * counts between the last collection and the end of the process.
   */
  logSummary(label: string) {
    this.rollover();
    const today = addInto(addInto(empty(), this.history[this.live.date] ?? empty()), this.liveCounts());
    this.log(
      `[stats] ${label} ${this.live.date} instance=${this.instance.slice(0, 8)} ${this.summary(today)}`,
    );
  }

  /** Writes per-day counts (never hashes or salts) to the stats file, if one is configured. */
  flush() {
    const file = this.opts.file;
    if (!file || !this.dirty) return;
    const days: Record<string, DayStats> = {};
    for (const [date, d] of Object.entries(this.history)) days[date] = d;
    days[this.live.date] = addInto(
      addInto(empty(), this.history[this.live.date] ?? empty()),
      this.liveCounts(),
    );
    try {
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(`${file}.tmp`, `${JSON.stringify({ version: 1, days })}\n`);
      renameSync(`${file}.tmp`, file);
      this.dirty = false;
      this.writeFailed = false;
    } catch (e) {
      if (!this.writeFailed) this.log(`[stats] could not write ${file}: ${(e as Error).message}`);
      this.writeFailed = true;
    }
  }

  /** Periodic rollover and flush; the timer does not keep the process alive. */
  start(intervalMs = 10 * 60_000): () => void {
    const t = setInterval(() => {
      this.rollover();
      this.flush();
    }, intervalMs);
    t.unref();
    return () => clearInterval(t);
  }
}
