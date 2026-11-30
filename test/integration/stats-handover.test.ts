/** A process that shuts down hands its usage counts to its successor over POST /stats/handover. */
import { describe, expect, it, vi } from "vitest";
import { merge, type StatsResponse, type Store, total } from "../../scripts/collect-stats.js";
import { loadConfig } from "../../src/config.js";
import { createHttpApp } from "../../src/http/app.js";
import { handOver, UsageStats } from "../../src/http/stats.js";
import { DirStore } from "../../src/http/stats-store.js";

const BASE = "https://mcp.example.com";
const TOKEN = "handover-token";
const quiet = () => {};

function clock(iso: string) {
  let t = new Date(iso).getTime();
  return { now: () => new Date(t), advance: (ms: number) => (t += ms) };
}

/** One server process: its counts and the HTTP app in front of them. */
function server(c: ReturnType<typeof clock>, opts: { token?: string } = {}) {
  const stats = new UsageStats({ secret: "k".repeat(32), now: c.now, minCountryUsers: 1, log: quiet });
  const config = { ...loadConfig({ ...process.env, DW_PREVIEW: "never" }), token: undefined };
  const { app } = createHttpApp(config, {
    publicUrl: new URL(BASE),
    oauthSecret: "x".repeat(40),
    stats,
    statsToken: "stats-secret",
    statsHandoverToken: opts.token ?? TOKEN,
  });
  const fetchFn = ((input: RequestInfo | URL, init?: RequestInit) =>
    app.fetch(new Request(input, init))) as typeof fetch;
  const report = async (): Promise<StatsResponse> =>
    (
      await app.fetch(new Request(`${BASE}/stats`, { headers: { authorization: "Bearer stats-secret" } }))
    ).json();
  return { stats, app, fetchFn, report };
}

const to = (target: ReturnType<typeof server>, lines: string[] = []) => ({
  url: `${BASE}/stats/handover`,
  token: TOKEN,
  fetch: target.fetchFn,
  log: (l: string) => lines.push(l),
});

describe("stats handover", () => {
  it("passes the counts to the successor, which counts returning users once", async () => {
    const c = clock("2026-12-10T10:00:00Z");
    const errors = vi.spyOn(console, "error").mockImplementation(quiet);
    const blue = server(c);
    blue.stats.record({ userKey: "dw:1", client: "Claude", country: "DE", tools: ["whoami"] });
    blue.stats.record({ userKey: "dw:2", client: "Cursor", country: "US", admin: true });

    const green = server(c);
    green.stats.record({ userKey: "dw:1", client: "Claude", country: "DE" }); // during the overlap
    const lines: string[] = [];
    expect(await handOver(blue.stats, to(green, lines))).toBe(true); // at the signal
    blue.stats.record({ userKey: "dw:3", client: "Claude" }); // a request that was still running
    expect(await handOver(blue.stats, to(green, lines))).toBe(true); // before the exit
    expect(lines[0]).toMatch(/^\[stats\] handed 2 object\(s\) over to instance [0-9a-f]{8}$/);
    expect(errors).toHaveBeenCalledWith(
      expect.stringMatching(/^\[stats\] took over 2 object\(s\) from instance/),
    );

    green.stats.record({ userKey: "dw:2", client: "Cursor", country: "US", admin: true });
    const body = await green.report();
    expect(body.merged).toBe(false);
    expect(body.includes).toEqual([blue.stats.instance]);
    expect(body.days[0]).toMatchObject({
      date: "2026-12-10",
      requests: 5,
      toolCalls: 1,
      users: 3,
      clients: { Claude: 2, Cursor: 1 },
      excludingAdmins: { requests: 3, users: 2 },
    });
    expect(body.months).toEqual([{ month: "2026-12", users: 3, excludingAdmins: { users: 2 } }]);
    expect(JSON.stringify(body)).not.toMatch(/dw:\d/);
    errors.mockRestore();
  });

  it("carries the counts through a chain of deploys, across days", async () => {
    const c = clock("2026-12-10T10:00:00Z");
    const errors = vi.spyOn(console, "error").mockImplementation(quiet);
    let current = server(c);
    const ids = [current.stats.instance];
    for (let day = 0; day < 4; day++) {
      current.stats.record({ userKey: "dw:1" });
      current.stats.record({ userKey: `dw:day-${day}` });
      const next = server(c);
      expect(await handOver(current.stats, to(next))).toBe(true);
      current = next;
      ids.push(current.stats.instance);
      current.stats.record({ userKey: "dw:1" });
      c.advance(24 * 3_600_000);
    }
    const body = await current.report();
    expect(body.includes).toEqual(ids.slice(0, -1));
    expect(body.days.map((d) => [d.date, d.requests, d.users])).toEqual([
      ["2026-12-14", 0, 0],
      ["2026-12-13", 3, 2],
      ["2026-12-12", 3, 2],
      ["2026-12-11", 3, 2],
      ["2026-12-10", 3, 2],
    ]);
    expect(body.months).toEqual([{ month: "2026-12", users: 5, excludingAdmins: { users: 5 } }]);
    errors.mockRestore();
  });

  it("refuses a wrong token, a handover to itself and malformed input", async () => {
    const c = clock("2026-12-10T10:00:00Z");
    const a = server(c);
    a.stats.record({ userKey: "dw:1" });
    const lines: string[] = [];
    // No successor: the request comes back to the same process.
    expect(await handOver(a.stats, to(a, lines))).toBe(false);
    expect(await handOver(a.stats, { ...to(server(c), lines), token: "wrong" })).toBe(false);
    expect(
      await handOver(a.stats, { ...to(a, lines), fetch: () => Promise.reject(new Error("timeout")) }),
    ).toBe(false);
    expect(lines).toEqual([
      "[stats] no successor took the counts: HTTP 409 same_instance",
      "[stats] no successor took the counts: HTTP 401 unauthorized",
      "[stats] no successor took the counts: timeout",
    ]);

    const post = (body: unknown) =>
      a.fetchFn(`${BASE}/stats/handover`, {
        method: "POST",
        headers: { authorization: `Bearer ${TOKEN}`, "content-type": "application/json" },
        body: typeof body === "string" ? body : JSON.stringify(body),
      });
    expect((await post("{")).status).toBe(400);
    expect((await post({ v: 1 })).status).toBe(400);
    const res = await post({
      v: 2,
      from: "11111111-1111-1111-1111-111111111111",
      includes: ["../x"],
      objects: {
        "../../etc/passwd": "x",
        "v2/days/2026-12-10/evil/../x.json": "{}",
        "v2/days/2026-12-10/ok.json": 5,
      },
    });
    expect(await res.json()).toMatchObject({ objects: 0 });
    expect(a.stats.includes).toEqual(["11111111-1111-1111-1111-111111111111"]);
    expect((await a.stats.report())[0]!.stats).toMatchObject({ requests: 1, users: 1 });
  });

  it("has no handover endpoint without a token or with a shared store", async () => {
    const c = clock("2026-12-10T10:00:00Z");
    const config = { ...loadConfig({ ...process.env, DW_PREVIEW: "never" }), token: undefined };
    const post = (extra: Parameters<typeof createHttpApp>[1]) =>
      createHttpApp(config, extra).app.fetch(
        new Request(`${BASE}/stats/handover`, {
          method: "POST",
          headers: { authorization: `Bearer ${TOKEN}` },
        }),
      );
    const base = { publicUrl: new URL(BASE), oauthSecret: "x".repeat(40) };
    expect((await post({ ...base, stats: new UsageStats({ now: c.now, log: quiet }) })).status).toBe(404);
    const shared = new UsageStats({ store: new DirStore("/nonexistent"), now: c.now, log: quiet });
    expect((await post({ ...base, stats: shared, statsHandoverToken: TOKEN })).status).toBe(404);
    expect(await handOver(shared, { url: "http://unused", token: TOKEN, log: quiet })).toBe(false);
  });
});

describe("collector", () => {
  const day = (requests: number, users: number) => ({
    date: "2026-12-10",
    requests,
    toolCalls: 0,
    users,
    tools: {},
    clients: {},
    countries: {},
    excludingAdmins: { requests, toolCalls: 0, users: users - 1, tools: {}, clients: {}, countries: {} },
  });
  const month = (users: number) => ({ month: "2026-12", users, excludingAdmins: { users: users - 1 } });
  const totals = (store: Store) => {
    const t = total(store.days["2026-12-10"]!.segments);
    const m = Object.values(store.months!["2026-12"]!.segments);
    return [t.requests, t.users, t.excludingAdmins.users, t.segments, m.reduce((n, p) => n + p.users, 0)];
  };

  it("replaces the segments of processes whose counts were handed over", () => {
    const store: Store = { version: 1, days: {} };
    const report = (
      instance: string,
      includes: string[],
      requests: number,
      users: number,
    ): StatsResponse => ({
      instance,
      includes,
      days: [day(requests, users)],
      months: [month(users)],
    });
    expect(merge(store, report("blue", [], 10, 3), "t1")).toBe(2);
    expect(merge(store, report("blue", [], 10, 3), "t2")).toBe(0); // nothing new
    // Collected from the new process before the old one handed over: two segments for a moment.
    merge(store, report("green", [], 1, 1), "t3");
    expect(totals(store)).toEqual([11, 4, 2, 2, 4]);
    // After the handover the new process reports everything: one segment, users counted once.
    merge(store, report("green", ["blue"], 13, 3), "t4");
    expect(totals(store)).toEqual([13, 3, 2, 1, 3]);
    // A crash: the next process knows nothing of the earlier ones, their segment stays.
    merge(store, report("red", [], 2, 1), "t5");
    expect(totals(store)).toEqual([15, 4, 2, 2, 4]);
    // The process after it inherits only from the crashed one's successor.
    merge(store, report("grey", ["red"], 4, 2), "t6");
    expect(totals(store)).toEqual([17, 5, 3, 2, 5]);
    expect(Object.keys(store.days["2026-12-10"]!.segments)).toEqual(["green", "grey"]);
  });

  it("keeps one segment for a server with a shared store and sums days from before 2.5", () => {
    const old = { requests: 5, toolCalls: 1, users: 2, tools: {}, clients: {}, countries: {} };
    const store: Store = {
      version: 1,
      days: {
        "2026-12-10": {
          segments: { a: { fetchedAt: "t0", stats: old }, b: { fetchedAt: "t0", stats: old } },
        },
      },
    };
    const report = (instance: string, requests: number): StatsResponse => ({
      instance,
      merged: true,
      days: [day(requests, 3)],
      months: [month(3)],
    });
    merge(store, report("p1", 4), "t1");
    merge(store, report("p2", 9), "t2");
    expect(Object.keys(store.days["2026-12-10"]!.segments)).toEqual(["a", "b", "merged"]);
    expect(totals(store)).toEqual([19, 7, 6, 3, 3]);
  });
});
