/**
 * Daily and monthly usage statistics: counts, never user ids.
 *
 * - Requests and tool calls are plain counters, kept in total and per MCP client.
 * - Distinct users are counted through keyed hashes (HMAC-SHA256) of the user id. The key stays on
 *   the server. There is one hash per user and UTC day and a separate one per user and month; the
 *   two cannot be linked, so the data does not show on which days a month's user was active, and
 *   nobody can be followed from one day or month to the next.
 * - The hashes are the same in every server process, so a user who comes back after a restart or
 *   a deploy is counted once. Each process writes its own objects to a store (stats-store.ts);
 *   reports merge the objects of all processes.
 * - With the default store (memory) a process that shuts down hands its objects to its successor
 *   (`handOver`), which reports them as its own from then on. A process that dies without doing
 *   so takes its counts with it; a collector that saw them keeps them (see `includes`).
 * - Two days after a day or month has ended, its objects are replaced by one object with the
 *   counts alone, and the hashes are deleted.
 * - Users listed as admins (the operator's own accounts) are counted like everyone else and
 *   reported a second time without them (`excludingAdmins`).
 * - Countries come from the encrypted access token (set from the browser IP when the user signs
 *   in) and are counted per distinct user. Countries with fewer than `minCountryUsers` users are
 *   reported as "other".
 */
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { MemoryStore, type StatsStore } from "./stats-store.js";

/** The counters of one MCP client. */
export interface ClientCounts {
  requests: number;
  toolCalls: number;
  tools: Record<string, number>;
}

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
  /** Requests and tool calls per MCP client name; counts made before 2.8 are in the totals only. */
  byClient: Record<string, ClientCounts>;
}

/** A day's counts for everyone, and the same without the admins. */
export interface DayReport extends DayStats {
  excludingAdmins: DayStats;
}

export interface MonthReport {
  /** YYYY-MM (UTC). */
  month: string;
  /** Distinct users in the month. */
  users: number;
  excludingAdmins: { users: number };
}

export interface StatsEvent {
  /** Stable per-user key (e.g. the Datawrapper user id); only keyed hashes of it are kept. */
  userKey: string;
  client?: string;
  country?: string;
  tools?: string[];
  /** The operator's own account. */
  admin?: boolean;
}

export interface StatsOptions {
  /** Where the counts are kept; in memory by default. */
  store?: StatsStore;
  /**
   * Key for the user hashes. It must be the same in every process that shares the store; without
   * it a random key is used and users are counted again after a restart.
   */
  secret?: string | Buffer;
  /** Countries with fewer distinct users per day are reported as "other". */
  minCountryUsers?: number;
  /** Days of history to keep. */
  retainDays?: number;
  now?: () => Date;
  log?: (line: string) => void;
}

const MAX_KEYS = 100; // per map, so arbitrary tool/client names cannot grow memory without bound
const MAX_USERS = 1_000_000; // per day and per month
const DAY_MS = 86_400_000;

const DAYS = "v2/days/";
const MONTHS = "v2/months/";
const FINAL_DAYS = "v2/final/days/";
const FINAL_MONTHS = "v2/final/months/";

interface Counters {
  requests: number;
  toolCalls: number;
  tools: Record<string, number>;
  /** Missing in segments written before 2.8. */
  byClient?: Record<string, ClientCounts>;
}
/** One user of a day: clients, country, admin flag. */
interface UserRecord {
  c: string[];
  k: string;
  a?: 1;
}
/** What one process counted on one day. */
interface DaySegment {
  v: 2;
  date: string;
  /** Time of writing; when two segments know a user's country, the later one wins. */
  t: string;
  regular: Counters;
  admin: Counters;
  users: Record<string, UserRecord>;
  /** Counts without hashes, added on top (counts imported from a pre-2.5 STATS_FILE). */
  extra?: { all: DayStats; excludingAdmins: DayStats };
}
interface MonthSegment {
  v: 2;
  month: string;
  /** Month hash → 1 for an admin. */
  users: Record<string, 0 | 1>;
}
interface FinalDay {
  v: 2;
  date: string;
  all: DayStats;
  excludingAdmins: DayStats;
}
interface FinalMonth {
  v: 2;
  month: string;
  users: number;
  regularUsers: number;
}

/** What a process that shuts down sends to its successor. */
export interface Handover {
  v: 2;
  /** The sending process. */
  from: string;
  /** Earlier processes whose objects the sender had taken over itself. */
  includes: string[];
  /** Store objects: key → JSON text. */
  objects: Record<string, string>;
}

const HANDOVER_KEY =
  /^v2\/(days\/\d{4}-\d{2}-\d{2}\/[A-Za-z0-9-]+|months\/\d{4}-\d{2}\/[A-Za-z0-9-]+|final\/days\/\d{4}-\d{2}-\d{2}|final\/months\/\d{4}-\d{2})\.json$/;
const MAX_INCLUDES = 200;

const empty = (): DayStats => ({
  requests: 0,
  toolCalls: 0,
  users: 0,
  tools: {},
  clients: {},
  countries: {},
  byClient: {},
});
const noClientCounts = (): ClientCounts => ({ requests: 0, toolCalls: 0, tools: {} });
const noCounts = (): Counters => ({ ...noClientCounts(), byClient: {} });
const utcDay = (d: Date) => d.toISOString().slice(0, 10);

/**
 * Names come from requests (tool and client names): only own entries count, "__proto__" is no name,
 * and names beyond the cap share "other".
 */
function slot(map: object, key: string): string {
  const fits = key !== "__proto__" && (Object.hasOwn(map, key) || Object.keys(map).length < MAX_KEYS);
  return fits ? key : "other";
}

function bump(map: Record<string, number>, key: string, by = 1) {
  const k = slot(map, key);
  map[k] = (Object.hasOwn(map, k) ? map[k]! : 0) + by;
}

/** The counters of one client in `map`, created when first needed. */
function clientCounts(map: Record<string, ClientCounts>, client: string): ClientCounts {
  const k = slot(map, client);
  if (!Object.hasOwn(map, k)) map[k] = noClientCounts();
  return map[k]!;
}

/** Adds one set of counters (a day, a segment or a client) to another. */
function addCounts(target: ClientCounts, src: Partial<ClientCounts> | undefined) {
  target.requests += src?.requests ?? 0;
  target.toolCalls += src?.toolCalls ?? 0;
  for (const [name, n] of Object.entries(src?.tools ?? {})) bump(target.tools, name, n);
}

function addInto(target: DayStats, src: DayStats): DayStats {
  addCounts(target, src);
  target.users += src.users;
  for (const f of ["clients", "countries"] as const)
    for (const [k, v] of Object.entries(src[f] ?? {})) bump(target[f], k, v);
  for (const [k, c] of Object.entries(src.byClient ?? {})) addCounts(clientCounts(target.byClient, k), c);
  return target;
}

function parse<T extends { v: 2 }>(text: string | undefined, field: keyof T): T | undefined {
  if (!text) return undefined;
  try {
    const o = JSON.parse(text) as T;
    return o && o.v === 2 && o[field] !== undefined ? o : undefined;
  } catch {
    return undefined;
  }
}

/** Adds up the segments of one day; a user seen in several segments is counted once. */
function mergeDay(segments: DaySegment[]): { all: DayStats; excludingAdmins: DayStats } {
  const all = empty();
  const regular = empty();
  const users = new Map<string, { clients: Set<string>; country: string; admin: boolean }>();
  for (const s of [...segments].sort((a, b) => String(a.t).localeCompare(String(b.t)))) {
    for (const [target, parts] of [
      [all, [s.regular, s.admin]],
      [regular, [s.regular]],
    ] as const)
      for (const c of parts) {
        addCounts(target, c);
        for (const [k, v] of Object.entries(c?.byClient ?? {}))
          addCounts(clientCounts(target.byClient, k), v);
      }
    for (const [id, u] of Object.entries(s.users ?? {})) {
      const m = users.get(id) ?? { clients: new Set<string>(), country: "unknown", admin: false };
      for (const c of u.c ?? []) m.clients.add(c);
      if (u.k && u.k !== "unknown") m.country = u.k;
      if (u.a) m.admin = true;
      users.set(id, m);
    }
  }
  for (const u of users.values())
    for (const target of u.admin ? [all] : [all, regular]) {
      target.users++;
      for (const c of u.clients) bump(target.clients, c);
      bump(target.countries, u.country);
    }
  for (const s of segments)
    if (s.extra) {
      addInto(all, s.extra.all);
      addInto(regular, s.extra.excludingAdmins);
    }
  return { all, excludingAdmins: regular };
}

function mergeMonth(segments: MonthSegment[]): { users: number; regularUsers: number } {
  const users = new Map<string, boolean>();
  for (const s of segments)
    for (const [id, a] of Object.entries(s.users ?? {})) users.set(id, (users.get(id) ?? false) || a === 1);
  let regularUsers = 0;
  for (const admin of users.values()) if (!admin) regularUsers++;
  return { users: users.size, regularUsers };
}

/** Runs `fn` over `items`, a few at a time. */
async function each<T>(items: T[], fn: (item: T) => Promise<void>, limit = 16) {
  for (let i = 0; i < items.length; i += limit) await Promise.all(items.slice(i, i + limit).map(fn));
}

/** Period (date or month) of a key below `prefix`: "v2/days/2026-12-01/x.json" → "2026-12-01". */
const periodOf = (key: string, prefix: string) =>
  key
    .slice(prefix.length)
    .split("/")[0]!
    .replace(/\.json$/, "");

interface LiveDay {
  date: string;
  regular: Counters;
  admin: Counters;
  /** Day hash → clients used today, the latest country and the admin flag. */
  users: Map<string, { clients: Set<string>; country: string; admin: boolean }>;
}
interface LiveMonth {
  month: string;
  /** Month hash → admin flag. */
  users: Map<string, boolean>;
}

export class UsageStats {
  /** Random id of this process; its objects in the store carry it. */
  readonly instance = randomUUID();
  readonly startedAt: string;
  readonly store: StatsStore;
  readonly minCountryUsers: number;
  private readonly key: Buffer;
  private day: LiveDay;
  private month: LiveMonth;
  /** The live counts changed since they were last put in the outbox. */
  private dirty = false;
  /** Objects waiting to be written; they stay here while the store cannot be reached. */
  private outbox = new Map<string, string>();
  private flushing: Promise<void> = Promise.resolve();
  private storeFailed = false;
  /** The store answered at least once (logged once, so a start shows that the directory works). */
  private ready = false;
  private compactDue = true;
  private finalDays = new Map<string, FinalDay>();
  private finalMonths = new Map<string, FinalMonth>();
  /** Earlier processes whose objects were handed over to this one, oldest first. */
  private absorbed = new Set<string>();
  private readonly now: () => Date;
  private readonly log: (line: string) => void;
  private readonly retainDays: number;

  constructor(opts: StatsOptions = {}) {
    this.now = opts.now ?? (() => new Date());
    this.log = opts.log ?? ((l) => console.error(l));
    this.store = opts.store ?? new MemoryStore();
    this.key = opts.secret ? Buffer.from(opts.secret) : randomBytes(32);
    this.minCountryUsers = Math.max(1, opts.minCountryUsers ?? 5);
    this.retainDays = opts.retainDays ?? 400;
    this.startedAt = this.now().toISOString();
    const today = utcDay(this.now());
    this.day = this.newDay(today);
    this.month = { month: today.slice(0, 7), users: new Map() };
  }

  private newDay(date: string): LiveDay {
    return { date, regular: noCounts(), admin: noCounts(), users: new Map() };
  }

  /** Keyed hash of a user for one day or one month; the period is part of the hashed text. */
  private id(kind: "day" | "month", period: string, userKey: string): string {
    return createHmac("sha256", this.key)
      .update(`${kind}:${period}:${userKey}`)
      .digest("base64url")
      .slice(0, 22);
  }

  private dayKey(date = this.day.date) {
    return `${DAYS}${date}/${this.instance}.json`;
  }
  private monthKey(month = this.month.month) {
    return `${MONTHS}${month}/${this.instance}.json`;
  }

  private daySegment(): DaySegment {
    const users: Record<string, UserRecord> = {};
    for (const [id, u] of this.day.users)
      users[id] = { c: [...u.clients], k: u.country, ...(u.admin ? { a: 1 as const } : {}) };
    return {
      v: 2,
      date: this.day.date,
      t: this.now().toISOString(),
      regular: this.day.regular,
      admin: this.day.admin,
      users,
    };
  }

  private monthSegment(): MonthSegment {
    const users: Record<string, 0 | 1> = {};
    for (const [id, admin] of this.month.users) users[id] = admin ? 1 : 0;
    return { v: 2, month: this.month.month, users };
  }

  /** Puts the live counts in the outbox if they changed. */
  private stage() {
    if (!this.dirty) return;
    this.outbox.set(this.dayKey(), JSON.stringify(this.daySegment()));
    this.outbox.set(this.monthKey(), JSON.stringify(this.monthSegment()));
    this.dirty = false;
  }

  private rollover() {
    const today = utcDay(this.now());
    if (today === this.day.date) return;
    this.stage();
    this.log(`[stats] ${this.day.date} ${this.summary(mergeDay([this.daySegment()]).all)}`);
    this.day = this.newDay(today);
    if (today.slice(0, 7) !== this.month.month) this.month = { month: today.slice(0, 7), users: new Map() };
    this.compactDue = true;
    void this.flush();
  }

  record(e: StatsEvent) {
    this.rollover();
    const day = this.day;
    const counts = e.admin ? day.admin : day.regular;
    const client = (e.client ?? "unknown").replace(/[^\p{L}\p{N} ._()-]/gu, "").slice(0, 40) || "unknown";
    const targets = [counts, clientCounts((counts.byClient ??= {}), client)];
    for (const t of targets) t.requests++;
    for (const name of e.tools ?? []) {
      const tool = /^[a-z][a-z0-9_]{0,63}$/.test(name) ? name : "other";
      for (const t of targets) {
        t.toolCalls++;
        bump(t.tools, tool);
      }
    }
    const id = this.id("day", day.date, e.userKey);
    const user =
      day.users.get(id) ??
      (day.users.size < MAX_USERS
        ? { clients: new Set<string>(), country: "unknown", admin: false }
        : undefined);
    if (user) {
      if (user.clients.size < 10) user.clients.add(client);
      if (e.country && /^[A-Z]{2}$/.test(e.country)) user.country = e.country;
      if (e.admin) user.admin = true;
      day.users.set(id, user);
    }
    const monthId = this.id("month", this.month.month, e.userKey);
    const known = this.month.users.get(monthId);
    if (known !== undefined || this.month.users.size < MAX_USERS)
      this.month.users.set(monthId, (known ?? false) || !!e.admin);
    this.dirty = true;
  }

  /** Outbox plus the live counts: what this process knows and the store may not have yet. */
  private overlay(): Map<string, string> {
    const o = new Map(this.outbox);
    if (this.day.regular.requests + this.day.admin.requests > 0)
      o.set(this.dayKey(), JSON.stringify(this.daySegment()));
    if (this.month.users.size) o.set(this.monthKey(), JSON.stringify(this.monthSegment()));
    return o;
  }

  /**
   * The periods below `prefix` (newest first, at most `limit`) with either their final object or
   * the segments of all processes. Throws when the store cannot be read.
   */
  private async periods<F extends { v: 2 }>(
    prefix: string,
    finalPrefix: string,
    cache: Map<string, F>,
    field: keyof F,
    current: string,
    limit: number,
  ): Promise<{ period: string; final?: F; segments: string[] }[]> {
    const overlay = this.overlay();
    const [finalKeys, storeKeys] = await Promise.all([this.store.list(finalPrefix), this.store.list(prefix)]);
    const finals = new Set(finalKeys.map((k) => periodOf(k, finalPrefix)));
    const open = new Map<string, Set<string>>();
    for (const key of [...storeKeys, ...overlay.keys()]) {
      if (!key.startsWith(prefix)) continue;
      const period = periodOf(key, prefix);
      if (finals.has(period)) continue; // closed: late segments are not counted
      let keys = open.get(period);
      if (!keys) open.set(period, (keys = new Set()));
      keys.add(key);
    }
    const out = [...new Set([current, ...finals, ...open.keys()])]
      .sort()
      .reverse()
      .slice(0, limit)
      .map((period) => ({ period, final: undefined as F | undefined, segments: [] as string[] }));
    await each(out, async (p) => {
      if (finals.has(p.period)) {
        let f = cache.get(p.period);
        if (!f) {
          f = parse<F>(await this.store.get(`${finalPrefix}${p.period}.json`), field);
          if (f) cache.set(p.period, f);
        }
        p.final = f;
        return;
      }
      for (const key of open.get(p.period) ?? []) {
        const body = overlay.get(key) ?? (await this.store.get(key));
        if (body) p.segments.push(body);
      }
    });
    return out;
  }

  /**
   * Per-day counts of all processes, newest first; small countries are merged into "other".
   * Throws when the store cannot be read.
   */
  async report(days = 30): Promise<{ date: string; stats: DayReport }[]> {
    this.rollover();
    const limit = Math.max(1, Math.min(days, this.retainDays));
    const periods = await this.periods<FinalDay>(
      DAYS,
      FINAL_DAYS,
      this.finalDays,
      "all",
      this.day.date,
      limit,
    );
    return periods.map(({ period, final, segments }) => {
      const m =
        final ??
        mergeDay(
          segments.map((s) => parse<DaySegment>(s, "users")).filter((s): s is DaySegment => s !== undefined),
        );
      return {
        date: period,
        stats: { ...this.anonymize(m.all), excludingAdmins: this.anonymize(m.excludingAdmins) },
      };
    });
  }

  /** Distinct users per month over all processes, newest first. */
  async reportMonths(months = 13): Promise<MonthReport[]> {
    this.rollover();
    const periods = await this.periods<FinalMonth>(
      MONTHS,
      FINAL_MONTHS,
      this.finalMonths,
      "users",
      this.month.month,
      Math.max(1, months),
    );
    return periods.map(({ period, final, segments }) => {
      const m =
        final ??
        mergeMonth(
          segments
            .map((s) => parse<MonthSegment>(s, "users"))
            .filter((s): s is MonthSegment => s !== undefined),
        );
      return { month: period, users: m.users, excludingAdmins: { users: m.regularUsers } };
    });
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

  /** Logs what this process counted today (e.g. before it exits). */
  logSummary(label: string) {
    this.rollover();
    this.log(
      `[stats] ${label} ${this.day.date} instance=${this.instance.slice(0, 8)} ${this.summary(mergeDay([this.daySegment()]).all)}`,
    );
  }

  /**
   * Writes what changed to the store. Never rejects: while the store cannot be reached the counts
   * stay in memory and the next call tries again.
   */
  flush(): Promise<void> {
    this.flushing = this.flushing.then(() => this.write());
    return this.flushing;
  }

  private async write() {
    this.rollover();
    this.stage();
    try {
      for (const [key, body] of [...this.outbox]) {
        await this.store.put(key, body);
        if (this.outbox.get(key) === body) this.outbox.delete(key);
      }
      if (this.compactDue) {
        this.compactDue = false;
        await this.compact().catch((e) => {
          this.compactDue = true;
          throw e;
        });
      }
      if (this.storeFailed) this.log(`[stats] ${this.store.label} is reachable again`);
      else if (this.store.durable && !this.ready) this.log(`[stats] ${this.store.label} is ready`);
      this.ready = true;
      this.storeFailed = false;
    } catch (e) {
      if (!this.storeFailed)
        this.log(
          `[stats] ${this.store.label} failed: ${(e as Error).message} — counts stay in memory, retrying`,
        );
      this.storeFailed = true;
    }
  }

  /**
   * Replaces the segments of days and months that ended two days ago or earlier by one object with
   * the counts alone, and deletes the user hashes. Several processes may do this at once: they
   * read the same segments and write the same result.
   */
  private async compact() {
    const now = this.now();
    const cutoff = utcDay(new Date(now.getTime() - 2 * DAY_MS)); // this day and earlier are closed
    const close = async <S extends { v: 2 }>(
      prefix: string,
      finalPrefix: string,
      closed: (period: string) => boolean,
      build: (period: string, bodies: (string | undefined)[]) => S,
      cache: Map<string, S>,
    ) => {
      const finals = new Set((await this.store.list(finalPrefix)).map((k) => periodOf(k, finalPrefix)));
      const byPeriod = new Map<string, string[]>();
      for (const key of await this.store.list(prefix)) {
        const period = periodOf(key, prefix);
        byPeriod.set(period, [...(byPeriod.get(period) ?? []), key]);
      }
      for (const [period, keys] of byPeriod) {
        if (!closed(period)) continue;
        // Something of this period is still waiting to be written: next time.
        if ([...this.outbox.keys()].some((k) => k.startsWith(`${prefix}${period}/`))) continue;
        if (!finals.has(period)) {
          const final = build(period, await Promise.all(keys.map((k) => this.store.get(k))));
          await this.store.put(`${finalPrefix}${period}.json`, JSON.stringify(final));
          cache.set(period, final);
        }
        await Promise.all(keys.map((k) => this.store.delete(k)));
      }
      return finals;
    };

    const finalDays = await close<FinalDay>(
      DAYS,
      FINAL_DAYS,
      (date) => date <= cutoff,
      (date, bodies) => ({
        v: 2,
        date,
        ...mergeDay(
          bodies.map((b) => parse<DaySegment>(b, "users")).filter((s): s is DaySegment => s !== undefined),
        ),
      }),
      this.finalDays,
    );
    await close<FinalMonth>(
      MONTHS,
      FINAL_MONTHS,
      // A month is closed with its last day.
      (month) => month < utcDay(new Date(now.getTime() - DAY_MS)).slice(0, 7),
      (month, bodies) => ({
        v: 2,
        month,
        ...mergeMonth(
          bodies
            .map((b) => parse<MonthSegment>(b, "users"))
            .filter((s): s is MonthSegment => s !== undefined),
        ),
      }),
      this.finalMonths,
    );

    const oldest = utcDay(new Date(now.getTime() - this.retainDays * DAY_MS));
    for (const date of finalDays)
      if (date < oldest) {
        await this.store.delete(`${FINAL_DAYS}${date}.json`);
        this.finalDays.delete(date);
      }
  }

  /**
   * Ids of the earlier processes whose counts are part of this one's reports. A collector that
   * kept a report of one of them can drop it: this process reports those counts too.
   */
  get includes(): string[] {
    return [...this.absorbed];
  }

  /** Everything this process knows, for its successor. */
  async export(): Promise<Handover> {
    await this.flush();
    const objects: Record<string, string> = {};
    for (const key of await this.store.list("v2/")) {
      const body = await this.store.get(key);
      if (body !== undefined) objects[key] = body;
    }
    // What could not be written yet (store down) goes along as well.
    for (const [key, body] of this.outbox) objects[key] = body;
    return { v: 2, from: this.instance, includes: this.includes, objects };
  }

  /**
   * Takes over the objects of a process that shuts down. Its segments keep their own keys, so
   * taking the same handover twice (or a newer one of the same process) counts nothing twice.
   * Throws on a malformed handover and on one from this process itself.
   */
  async absorb(input: unknown): Promise<number> {
    const h = input as Partial<Handover> | null;
    if (
      h?.v !== 2 ||
      typeof h.from !== "string" ||
      !/^[A-Za-z0-9-]{8,64}$/.test(h.from) ||
      !Array.isArray(h.includes) ||
      typeof h.objects !== "object" ||
      h.objects === null
    )
      throw new Error("malformed handover");
    if (h.from === this.instance) throw new Error("handover from this process itself");
    let taken = 0;
    for (const [key, body] of Object.entries(h.objects)) {
      if (!HANDOVER_KEY.test(key) || typeof body !== "string") continue;
      // Counts of a closed day or month that this process already has stay as they are.
      if (key.startsWith("v2/final/") && (await this.store.get(key)) !== undefined) continue;
      await this.store.put(key, body);
      taken++;
    }
    for (const id of [...h.includes, h.from])
      if (typeof id === "string" && /^[A-Za-z0-9-]{8,64}$/.test(id) && id !== this.instance) {
        this.absorbed.delete(id);
        this.absorbed.add(id);
      }
    while (this.absorbed.size > MAX_INCLUDES) this.absorbed.delete(this.absorbed.values().next().value!);
    return taken;
  }

  /** Writes to the store every `intervalMs`; the timer does not keep the process alive. */
  start(intervalMs = 30_000): () => void {
    void this.flush();
    const t = setInterval(() => void this.flush(), intervalMs);
    t.unref();
    return () => clearInterval(t);
  }
}

/**
 * Copies the per-day counts of a pre-2.5 `STATS_FILE` into the store, once per day: as counts
 * without user hashes that are added on top of what is counted from now on.
 */
export async function importLegacyCounts(
  store: StatsStore,
  file: string,
  log: (line: string) => void = (l) => console.error(l),
): Promise<void> {
  let days: Record<string, DayStats>;
  try {
    days = (JSON.parse(readFileSync(file, "utf8")) as { days?: Record<string, DayStats> }).days ?? {};
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT")
      log(`[stats] could not read ${file}: ${(e as Error).message}`);
    return;
  }
  try {
    const finals = new Set((await store.list(FINAL_DAYS)).map((k) => periodOf(k, FINAL_DAYS)));
    for (const [date, d] of Object.entries(days)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || finals.has(date)) continue;
      const counts = addInto(empty(), d);
      const segment: DaySegment = {
        v: 2,
        date,
        t: "",
        regular: noCounts(),
        admin: noCounts(),
        users: {},
        extra: { all: counts, excludingAdmins: counts },
      };
      await store.put(`${DAYS}${date}/legacy.json`, JSON.stringify(segment));
    }
  } catch (e) {
    log(`[stats] could not import ${file}: ${(e as Error).message}`);
  }
}

export interface HandOverOptions {
  /** The successor's handover endpoint: the public URL, which the platform routes to it. */
  url: string;
  /** Shared bearer token (derived from the statistics key). */
  token: string;
  timeoutMs?: number;
  fetch?: typeof fetch;
  log?: (line: string) => void;
}

/**
 * Sends the counts of a process that shuts down to its successor. Not needed (and not done) with
 * a store that all processes share. Returns whether a successor took them; never throws.
 */
export async function handOver(stats: UsageStats, opts: HandOverOptions): Promise<boolean> {
  if (stats.store.durable) return false;
  const log = opts.log ?? ((l: string) => console.error(l));
  try {
    const handover = await stats.export();
    const n = Object.keys(handover.objects).length;
    if (!n) return true; // nothing counted and nothing inherited
    const res = await (opts.fetch ?? fetch)(opts.url, {
      method: "POST",
      headers: { authorization: `Bearer ${opts.token}`, "content-type": "application/json" },
      body: JSON.stringify(handover),
      signal: AbortSignal.timeout(opts.timeoutMs ?? 3500),
    });
    if (!res.ok) {
      const error = ((await res.json().catch(() => ({}))) as { error?: string }).error;
      log(`[stats] no successor took the counts: HTTP ${res.status}${error ? ` ${error}` : ""}`);
      return false;
    }
    const to = ((await res.json().catch(() => ({}))) as { instance?: string }).instance;
    log(`[stats] handed ${n} object(s) over to instance ${String(to).slice(0, 8)}`);
    return true;
  } catch (e) {
    log(`[stats] no successor took the counts: ${(e as Error).message}`);
    return false;
  }
}
