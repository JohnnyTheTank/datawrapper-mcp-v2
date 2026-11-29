import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { UsageStats } from "../../src/http/stats.js";

function clock(iso: string) {
  let t = new Date(iso).getTime();
  return { now: () => new Date(t), advance: (ms: number) => (t += ms) };
}

describe("UsageStats", () => {
  it("counts requests, tool calls and distinct users per day", () => {
    const c = clock("2026-11-29T10:00:00Z");
    const s = new UsageStats({ now: c.now, minCountryUsers: 1, log: () => {} });
    s.record({ userKey: "dw:1", client: "Claude", country: "DE", tools: ["create_chart"] });
    s.record({ userKey: "dw:1", client: "Claude", country: "DE", tools: ["update_chart", "preview_chart"] });
    s.record({ userKey: "dw:2", client: "Cursor", country: "US" });
    const [today] = s.report();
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

  it("starts a new day at UTC midnight and logs only totals", () => {
    const c = clock("2026-11-29T23:59:00Z");
    const lines: string[] = [];
    const s = new UsageStats({ now: c.now, minCountryUsers: 1, log: (l) => lines.push(l) });
    s.record({ userKey: "dw:1", country: "DE" });
    c.advance(2 * 60_000);
    s.record({ userKey: "dw:1", country: "DE" });
    const [today, yesterday] = s.report();
    expect(today).toMatchObject({ date: "2026-11-30", stats: { users: 1, requests: 1 } });
    expect(yesterday).toMatchObject({ date: "2026-11-29", stats: { users: 1, requests: 1 } });
    expect(lines).toEqual(["[stats] 2026-11-29 requests=1 toolCalls=0 users=1 countries=DE:1"]);
  });

  it("counts a user once per client and keeps the last known country", () => {
    const s = new UsageStats({ minCountryUsers: 1, log: () => {} });
    s.record({ userKey: "dw:1", client: "Claude", country: "DE" });
    s.record({ userKey: "dw:1", client: "Cursor" });
    expect(s.report()[0]!.stats).toMatchObject({
      users: 1,
      clients: { Claude: 1, Cursor: 1 },
      countries: { DE: 1 },
    });
  });

  it("merges small countries into 'other'", () => {
    const s = new UsageStats({ minCountryUsers: 2, log: () => {} });
    s.record({ userKey: "a", country: "DE" });
    s.record({ userKey: "b", country: "DE" });
    s.record({ userKey: "c", country: "LU" });
    s.record({ userKey: "d", country: "MT" });
    s.record({ userKey: "e" });
    expect(s.report()[0]!.stats.countries).toEqual({ DE: 2, other: 2, unknown: 1 });
  });

  it("rejects odd tool names and caps the number of keys", () => {
    const s = new UsageStats({ log: () => {} });
    s.record({ userKey: "a", tools: ["<script>", ...Array.from({ length: 150 }, (_, i) => `t${i}`)] });
    const tools = s.report()[0]!.stats.tools;
    expect(Object.keys(tools).length).toBeLessThanOrEqual(101);
    expect(tools.other).toBeGreaterThan(1);
  });

  it("persists only counts and adds them up after a restart", () => {
    const file = join(mkdtempSync(join(tmpdir(), "dw-stats-")), "stats.json");
    const c = clock("2026-11-29T10:00:00Z");
    const a = new UsageStats({ file, now: c.now, log: () => {} });
    a.record({ userKey: "dw:secret-user-1", client: "Claude", country: "DE", tools: ["whoami"] });
    a.flush();
    const raw = readFileSync(file, "utf8");
    expect(raw).not.toContain("secret-user");
    expect(JSON.parse(raw).days["2026-11-29"]).toMatchObject({ requests: 1, users: 1, countries: { DE: 1 } });

    const b = new UsageStats({ file, now: c.now, minCountryUsers: 1, log: () => {} });
    b.record({ userKey: "dw:2", country: "FR" });
    expect(b.report()[0]!.stats).toMatchObject({
      requests: 2,
      toolCalls: 1,
      users: 2,
      countries: { DE: 1, FR: 1 },
    });
  });
});
