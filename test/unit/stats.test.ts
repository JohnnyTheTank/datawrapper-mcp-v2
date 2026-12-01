import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { importLegacyCounts, UsageStats } from "../../src/http/stats.js";
import { DirStore, MemoryStore, type StatsStore } from "../../src/http/stats-store.js";

function clock(iso: string) {
  let t = new Date(iso).getTime();
  return { now: () => new Date(t), advance: (ms: number) => (t += ms) };
}
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const quiet = () => {};

/** A durable store shared by several server processes. */
class SharedStore extends MemoryStore {
  override readonly durable = true;
  down = false;
  private check() {
    if (this.down) throw new Error("store unreachable");
  }
  override async get(key: string) {
    this.check();
    return super.get(key);
  }
  override async put(key: string, body: string) {
    this.check();
    return super.put(key, body);
  }
  override async list(prefix: string) {
    this.check();
    return super.list(prefix);
  }
  override async delete(key: string) {
    this.check();
    return super.delete(key);
  }
}

describe("UsageStats", () => {
  it("counts requests, tool calls and distinct users per day", async () => {
    const c = clock("2026-11-29T10:00:00Z");
    const s = new UsageStats({ now: c.now, minCountryUsers: 1, log: quiet });
    s.record({ userKey: "dw:1", client: "Claude", country: "DE", tools: ["create_chart"] });
    s.record({ userKey: "dw:1", client: "Claude", country: "DE", tools: ["update_chart", "preview_chart"] });
    s.record({ userKey: "dw:2", client: "Cursor", country: "US" });
    const [today] = await s.report();
    expect(today!.date).toBe("2026-11-29");
    expect(today!.stats).toMatchObject({
      requests: 3,
      toolCalls: 3,
      users: 2,
      tools: { create_chart: 1, update_chart: 1, preview_chart: 1 },
      clients: { Claude: 1, Cursor: 1 },
      countries: { DE: 1, US: 1 },
    });
  });

  it("starts a new day at UTC midnight and logs only totals", async () => {
    const c = clock("2026-11-29T23:59:00Z");
    const lines: string[] = [];
    const s = new UsageStats({ now: c.now, minCountryUsers: 1, log: (l) => lines.push(l) });
    s.record({ userKey: "dw:1", country: "DE" });
    c.advance(2 * 60_000);
    s.record({ userKey: "dw:1", country: "DE" });
    const [today, yesterday] = await s.report();
    expect(today).toMatchObject({ date: "2026-11-30", stats: { users: 1, requests: 1 } });
    expect(yesterday).toMatchObject({ date: "2026-11-29", stats: { users: 1, requests: 1 } });
    expect(lines).toEqual(["[stats] 2026-11-29 requests=1 toolCalls=0 users=1 countries=DE:1"]);
  });

  it("counts a user once per client and keeps the last known country", async () => {
    const s = new UsageStats({ minCountryUsers: 1, log: quiet });
    s.record({ userKey: "dw:1", client: "Claude", country: "DE" });
    s.record({ userKey: "dw:1", client: "Cursor" });
    expect((await s.report())[0]!.stats).toMatchObject({
      users: 1,
      clients: { Claude: 1, Cursor: 1 },
      countries: { DE: 1 },
    });
  });

  it("merges small countries into 'other'", async () => {
    const s = new UsageStats({ minCountryUsers: 2, log: quiet });
    s.record({ userKey: "a", country: "DE" });
    s.record({ userKey: "b", country: "DE" });
    s.record({ userKey: "c", country: "LU" });
    s.record({ userKey: "d", country: "MT" });
    s.record({ userKey: "e" });
    expect((await s.report())[0]!.stats.countries).toEqual({ DE: 2, other: 2, unknown: 1 });
  });

  it("rejects odd tool names and caps the number of keys", async () => {
    const s = new UsageStats({ log: quiet });
    s.record({ userKey: "a", tools: ["<script>", ...Array.from({ length: 150 }, (_, i) => `t${i}`)] });
    const tools = (await s.report())[0]!.stats.tools;
    expect(Object.keys(tools).length).toBeLessThanOrEqual(101);
    expect(tools.other).toBeGreaterThan(1);
  });

  it("counts requests and tool calls per client", async () => {
    const s = new UsageStats({ log: quiet });
    s.record({ userKey: "dw:1", client: "Claude", tools: ["create_chart", "<script>"] });
    s.record({ userKey: "dw:1", client: "Cursor", tools: ["create_chart"] });
    s.record({ userKey: "dw:2", client: "Claude" });
    s.record({ userKey: "dw:3" });
    expect((await s.report())[0]!.stats.byClient).toEqual({
      Claude: { requests: 2, toolCalls: 2, tools: { create_chart: 1, other: 1 } },
      Cursor: { requests: 1, toolCalls: 1, tools: { create_chart: 1 } },
      unknown: { requests: 1, toolCalls: 0, tools: {} },
    });
  });

  it("caps the clients and takes no client name for an inherited property", async () => {
    const s = new UsageStats({ log: quiet });
    for (const client of ["constructor", "__proto__", ...Array.from({ length: 150 }, (_, i) => `c${i}`)])
      s.record({ userKey: client, client, tools: ["whoami"] });
    const { byClient, toolCalls } = (await s.report())[0]!.stats;
    expect(Object.keys(byClient).length).toBeLessThanOrEqual(101);
    expect(byClient.constructor).toEqual({ requests: 1, toolCalls: 1, tools: { whoami: 1 } });
    expect(Object.hasOwn(byClient, "__proto__")).toBe(false);
    expect(Object.values(byClient).reduce((n, c) => n + c.toolCalls, 0)).toBe(toolCalls);
    expect(({} as Record<string, unknown>).requests).toBeUndefined();
  });

  it("reports admins in the totals and leaves them out of excludingAdmins", async () => {
    const s = new UsageStats({ minCountryUsers: 1, log: quiet });
    s.record({ userKey: "dw:1", client: "Claude", country: "DE", tools: ["whoami"], admin: true });
    s.record({ userKey: "dw:2", client: "Cursor", country: "US", tools: ["create_chart"] });
    s.record({ userKey: "dw:2", client: "Cursor", country: "US" });
    const { stats } = (await s.report())[0]!;
    expect(stats).toMatchObject({
      requests: 3,
      toolCalls: 2,
      users: 2,
      tools: { whoami: 1, create_chart: 1 },
      clients: { Claude: 1, Cursor: 1 },
      countries: { DE: 1, US: 1 },
    });
    expect(stats.excludingAdmins).toEqual({
      requests: 2,
      toolCalls: 1,
      users: 1,
      tools: { create_chart: 1 },
      clients: { Cursor: 1 },
      countries: { US: 1 },
      byClient: { Cursor: { requests: 2, toolCalls: 1, tools: { create_chart: 1 } } },
    });
    expect(stats.byClient).toEqual({
      Claude: { requests: 1, toolCalls: 1, tools: { whoami: 1 } },
      Cursor: { requests: 2, toolCalls: 1, tools: { create_chart: 1 } },
    });
    expect(await s.reportMonths()).toEqual([
      { month: s.startedAt.slice(0, 7), users: 2, excludingAdmins: { users: 1 } },
    ]);
  });
});

describe("UsageStats with a shared store", () => {
  const setup = (iso = "2026-12-10T10:00:00Z") => {
    const c = clock(iso);
    const store = new SharedStore();
    const lines: string[] = [];
    const server = () =>
      new UsageStats({
        store,
        secret: "k".repeat(32),
        now: c.now,
        minCountryUsers: 1,
        log: (l) => lines.push(l),
      });
    return { c, store, lines, server };
  };

  it("counts a user once across a restart on the same day", async () => {
    const { store, server } = setup();
    const a = server();
    a.record({ userKey: "dw:1", client: "Claude", country: "DE", tools: ["whoami"] });
    a.record({ userKey: "dw:2", client: "Cursor", country: "US" });
    await a.flush();

    const b = server();
    b.record({ userKey: "dw:1", client: "ChatGPT", tools: ["create_chart"] });
    b.record({ userKey: "dw:3", country: "FR" });
    expect((await b.report())[0]!.stats).toMatchObject({
      requests: 4,
      toolCalls: 2,
      users: 3,
      tools: { whoami: 1, create_chart: 1 },
      clients: { Claude: 1, ChatGPT: 1, Cursor: 1, unknown: 1 },
      countries: { DE: 1, US: 1, FR: 1 },
    });
    expect(await b.reportMonths()).toEqual([{ month: "2026-12", users: 3, excludingAdmins: { users: 3 } }]);
    expect([...store.objects.values()].join("\n")).not.toMatch(/dw:\d/);
  });

  it("recognises nobody without the shared key", async () => {
    const { c, store } = setup();
    const a = new UsageStats({ store, now: c.now, log: quiet });
    a.record({ userKey: "dw:1" });
    await a.flush();
    const b = new UsageStats({ store, now: c.now, log: quiet });
    b.record({ userKey: "dw:1" });
    expect((await b.report())[0]!.stats.users).toBe(2);
  });

  it("merges two processes that run side by side (blue-green deploy)", async () => {
    const { server } = setup();
    const blue = server();
    const green = server();
    blue.record({ userKey: "dw:1", client: "Claude", tools: ["whoami"] });
    green.record({ userKey: "dw:1", client: "Claude", tools: ["whoami"] });
    green.record({ userKey: "dw:2", client: "Claude" });
    blue.record({ userKey: "dw:1", client: "Claude" });
    await blue.flush(); // SIGTERM
    // The new process sees its own counts at once, others see them after its next write.
    expect((await green.report())[0]!.stats).toMatchObject({ requests: 4, users: 2 });
    expect((await server().report())[0]!.stats).toMatchObject({ requests: 2, users: 1 });
    await green.flush();
    for (const s of [green, server()])
      expect((await s.report())[0]!.stats).toMatchObject({
        requests: 4,
        toolCalls: 2,
        users: 2,
        clients: { Claude: 2 },
      });
  });

  it("keeps what was written before a crash", async () => {
    const { server } = setup();
    const a = server();
    a.record({ userKey: "dw:1" });
    await a.flush();
    a.record({ userKey: "dw:2" }); // never written: the process dies
    expect((await server().report())[0]!.stats).toMatchObject({ requests: 1, users: 1 });
  });

  it("keeps the counts in memory while the store is down and writes them later", async () => {
    const { c, store, lines, server } = setup("2026-12-10T23:50:00Z");
    const a = server();
    store.down = true;
    a.record({ userKey: "dw:1" });
    await a.flush();
    await a.flush();
    await expect(a.report()).rejects.toThrow("store unreachable");
    c.advance(20 * 60_000); // next day, still down
    a.record({ userKey: "dw:1" });
    await a.flush();
    expect(lines.filter((l) => l.includes("failed"))).toHaveLength(1);
    expect(store.objects.size).toBe(0);

    store.down = false;
    await a.flush();
    expect(lines.at(-1)).toContain("reachable again");
    const days = await server().report();
    expect(days.map((d) => [d.date, d.stats.requests, d.stats.users])).toEqual([
      ["2026-12-11", 1, 1],
      ["2026-12-10", 1, 1],
    ]);
  });

  it("counts monthly users across days and keeps day and month hashes apart", async () => {
    const { c, store, server } = setup("2026-12-10T10:00:00Z");
    const a = server();
    a.record({ userKey: "dw:1" });
    a.record({ userKey: "dw:2", admin: true });
    await a.flush();
    c.advance(DAY);
    const b = server();
    b.record({ userKey: "dw:1" });
    b.record({ userKey: "dw:3" });
    await b.flush();
    expect(await b.reportMonths()).toEqual([{ month: "2026-12", users: 3, excludingAdmins: { users: 2 } }]);

    const ids = (prefix: string) =>
      [...store.objects]
        .filter(([k]) => k.startsWith(prefix))
        .flatMap(([, v]) => Object.keys(JSON.parse(v).users));
    const dayIds = ids("v2/days/");
    const monthIds = ids("v2/months/");
    expect(new Set(dayIds).size).toBe(4); // dw:1 has a different hash on each day
    expect(new Set(monthIds).size).toBe(3);
    expect(dayIds.filter((id) => monthIds.includes(id))).toEqual([]);
  });

  it("replaces closed days and months by counts and deletes the hashes", async () => {
    const { c, store, server } = setup("2026-11-30T10:00:00Z");
    const a = server();
    a.record({ userKey: "dw:1", client: "Claude", country: "DE", tools: ["whoami"] });
    a.record({ userKey: "dw:2", client: "Cursor", country: "US", admin: true });
    await a.flush();
    const b = server();
    b.record({ userKey: "dw:1", client: "Claude", country: "DE" });
    await b.flush();

    c.advance(DAY); // Dec 1: nothing is closed yet
    await server().flush();
    expect((await store.list("v2/final/")).length).toBe(0);

    c.advance(DAY); // Dec 2: Nov 30 and November are closed
    const late = server();
    await Promise.all([late.flush(), server().flush()]); // two processes tidy up at once
    expect(await store.list("v2/final/")).toEqual([
      "v2/final/days/2026-11-30.json",
      "v2/final/months/2026-11.json",
    ]);
    expect(await store.list("v2/days/")).toEqual([]);
    expect(await store.list("v2/months/")).toEqual([]);
    expect([...store.objects.values()].join("\n")).not.toContain('"users":{');

    for (const s of [late, server()]) {
      const days = await s.report();
      expect(days.find((d) => d.date === "2026-11-30")!.stats).toMatchObject({
        requests: 3,
        toolCalls: 1,
        users: 2,
        clients: { Claude: 1, Cursor: 1 },
        countries: { DE: 1, US: 1 },
        excludingAdmins: { requests: 2, users: 1, clients: { Claude: 1 }, countries: { DE: 1 } },
      });
      expect(await s.reportMonths()).toEqual([
        { month: "2026-12", users: 0, excludingAdmins: { users: 0 } },
        { month: "2026-11", users: 2, excludingAdmins: { users: 1 } },
      ]);
    }
  });

  it("drops days older than the retention", async () => {
    const { c, store } = setup("2026-11-30T10:00:00Z");
    const server = () => new UsageStats({ store, secret: "k", now: c.now, retainDays: 5, log: quiet });
    const a = server();
    a.record({ userKey: "dw:1" });
    await a.flush();
    c.advance(3 * DAY);
    await server().flush();
    expect(await store.list("v2/final/days/")).toEqual(["v2/final/days/2026-11-30.json"]);
    c.advance(3 * DAY);
    await server().flush();
    expect(await store.list("v2/final/days/")).toEqual([]);
  });

  it("writes on a timer", async () => {
    const { store, server } = setup();
    const a = server();
    const stop = a.start(10);
    a.record({ userKey: "dw:1" });
    await expect.poll(() => store.objects.size, { timeout: 2000 }).toBe(2);
    stop();
  });

  it("takes over the counts of a pre-2.5 STATS_FILE", async () => {
    const dir = mkdtempSync(join(tmpdir(), "dw-stats-"));
    const file = join(dir, "stats.json");
    const old = {
      requests: 5,
      toolCalls: 2,
      users: 2,
      tools: { whoami: 2 },
      clients: { Claude: 2 },
      countries: { DE: 2 },
    };
    writeFileSync(file, JSON.stringify({ version: 1, days: { "2026-12-01": old, "2026-12-10": old } }));
    const c = clock("2026-12-10T10:00:00Z");
    const store: StatsStore = new DirStore(`${file}.d`);
    const server = () => new UsageStats({ store, secret: "k", now: c.now, minCountryUsers: 1, log: quiet });

    await importLegacyCounts(store, file, quiet);
    const a = server();
    a.record({ userKey: "dw:1", client: "Claude", country: "DE", tools: ["whoami"] });
    await a.flush();
    await importLegacyCounts(store, file, quiet); // the next start imports nothing twice
    const days = await server().report();
    expect(days.map((d) => [d.date, d.stats.requests, d.stats.users, d.stats.excludingAdmins.users])).toEqual(
      [
        ["2026-12-10", 6, 3, 3],
        ["2026-12-01", 5, 2, 2],
      ],
    );
    expect(days[0]!.stats).toMatchObject({
      tools: { whoami: 3 },
      clients: { Claude: 3 },
      countries: { DE: 3 },
    });
    expect(await store.list("v2/final/days/")).toEqual(["v2/final/days/2026-12-01.json"]);
  });
});
