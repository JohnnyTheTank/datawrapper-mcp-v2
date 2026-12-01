/** Deleting old usage stats from the collected file (`prune --before`). */
import { describe, expect, it } from "vitest";
import { merge, prune, type StatsResponse, type Store, total } from "../../scripts/collect-stats.js";

const day = (date: string, users: number) => ({
  date,
  requests: users * 2,
  toolCalls: users,
  users,
  tools: {},
  clients: {},
  countries: {},
});

const report = (instance: string): StatsResponse => ({
  instance,
  days: [day("2026-11-29", 1), day("2026-11-30", 3), day("2026-12-01", 1)],
  months: [
    { month: "2026-11", users: 3, excludingAdmins: { users: 2 } },
    { month: "2026-12", users: 1, excludingAdmins: { users: 1 } },
  ],
});

describe("prune", () => {
  it("deletes the days before `since` and the months before its month", () => {
    const store: Store = { version: 1, days: {} };
    merge(store, report("a"), "2026-12-01T10:00:00Z");
    store.since = "2026-12-01";
    expect(prune(store)).toBe(3);
    expect(Object.keys(store.days)).toEqual(["2026-12-01"]);
    expect(Object.keys(store.months ?? {})).toEqual(["2026-12"]);
    expect(prune(store)).toBe(0);
  });

  it("keeps the month of a `since` in the middle of it", () => {
    const store: Store = { version: 1, days: {} };
    merge(store, report("a"), "2026-12-01T10:00:00Z");
    store.since = "2026-11-30";
    prune(store);
    expect(Object.keys(store.days)).toEqual(["2026-11-30", "2026-12-01"]);
    expect(Object.keys(store.months ?? {})).toEqual(["2026-11", "2026-12"]);
  });

  it("does nothing without `since`", () => {
    const store: Store = { version: 1, days: {} };
    merge(store, report("a"), "2026-12-01T10:00:00Z");
    expect(prune(store)).toBe(0);
    expect(Object.keys(store.days)).toHaveLength(3);
  });
});

describe("merge after prune", () => {
  it("does not collect the deleted days again", () => {
    const store: Store = { version: 1, days: {}, since: "2026-12-01" };
    expect(merge(store, report("a"), "2026-12-01T10:00:00Z")).toBe(2); // one day, one month
    expect(Object.keys(store.days)).toEqual(["2026-12-01"]);
    expect(Object.keys(store.months ?? {})).toEqual(["2026-12"]);
  });

  it("removes deleted days that an older collector put back", () => {
    const store: Store = { version: 1, days: {} };
    merge(store, report("a"), "2026-12-01T10:00:00Z"); // as an older collector ignoring `since`
    store.since = "2026-12-01";
    // Nothing new from the server, but the old days are dropped, so the file is written.
    expect(merge(store, report("a"), "2026-12-01T11:00:00Z")).toBe(3);
    expect(Object.keys(store.days)).toEqual(["2026-12-01"]);
  });
});

describe("total", () => {
  it("adds up the counts per client over segments, with and without them", () => {
    const client = (toolCalls: number) => ({
      requests: toolCalls * 2,
      toolCalls,
      tools: { whoami: toolCalls },
    });
    const byClient = (n: number) => ({ Claude: client(n), constructor: client(1) });
    const counted = { ...day("2026-12-01", 2), clients: { constructor: 1 }, byClient: byClient(2) };
    const t = total({
      old: { fetchedAt: "", stats: day("2026-12-01", 1) }, // a server before the split
      a: { fetchedAt: "", stats: counted },
      b: { fetchedAt: "", stats: { ...counted, excludingAdmins: { ...counted, byClient: byClient(5) } } },
    });
    expect(t.toolCalls).toBe(5);
    expect(t.clients).toEqual({ constructor: 2 });
    expect(t.byClient).toEqual({
      Claude: { requests: 8, toolCalls: 4, tools: { whoami: 4 } },
      constructor: { requests: 4, toolCalls: 2, tools: { whoami: 2 } },
    });
    expect(t.excludingAdmins.byClient.Claude).toEqual({ requests: 14, toolCalls: 7, tools: { whoami: 7 } });
  });
});
