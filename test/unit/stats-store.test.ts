import { mkdtempSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DirStore, MemoryStore, type StatsStore, statsStoreFromEnv } from "../../src/http/stats-store.js";

async function exercise(store: StatsStore) {
  expect(await store.get("v2/days/2026-12-01/a.json")).toBeUndefined();
  expect(await store.list("v2/")).toEqual([]);
  await store.put("v2/days/2026-12-01/a.json", '{"n":1}');
  await store.put("v2/days/2026-12-01/a.json", '{"n":2}');
  await store.put("v2/days/2026-12-01/b.json", "{}");
  await store.put("v2/days/2026-12-02/a.json", "{}");
  await store.put("v2/final/days/2026-11-30.json", "{}");
  expect(await store.get("v2/days/2026-12-01/a.json")).toBe('{"n":2}');
  expect(await store.list("v2/days/")).toEqual([
    "v2/days/2026-12-01/a.json",
    "v2/days/2026-12-01/b.json",
    "v2/days/2026-12-02/a.json",
  ]);
  expect(await store.list("v2/final/days/")).toEqual(["v2/final/days/2026-11-30.json"]);
  await store.delete("v2/days/2026-12-01/a.json");
  await store.delete("v2/days/2026-12-01/a.json"); // missing: no error
  expect(await store.list("v2/days/2026-12-01/")).toEqual(["v2/days/2026-12-01/b.json"]);
  await expect(store.put("../outside.json", "{}")).rejects.toThrow("invalid stats key");
}

describe("stats stores", () => {
  it("MemoryStore", async () => {
    const store = new MemoryStore();
    await exercise(store);
    expect(store.durable).toBe(false);
  });

  it("DirStore keeps files in a directory and leaves no temporary files", async () => {
    const dir = join(mkdtempSync(join(tmpdir(), "dw-store-")), "stats");
    const store = new DirStore(dir);
    await exercise(store);
    expect(store.durable).toBe(true);
    expect(readdirSync(dir, { recursive: true }).filter((n) => String(n).endsWith(".tmp"))).toEqual([]);
    // Another process on the same directory sees the same objects.
    expect(await new DirStore(dir).list("v2/final/")).toEqual(["v2/final/days/2026-11-30.json"]);
  });
});

describe("statsStoreFromEnv", () => {
  it("uses memory unless a directory is configured", () => {
    expect(statsStoreFromEnv({})).toBeInstanceOf(MemoryStore);
  });

  it("uses a directory for STATS_DIR and for a pre-2.5 STATS_FILE", () => {
    expect(statsStoreFromEnv({ STATS_DIR: "/data/stats" }).label).toBe("directory /data/stats");
    expect(statsStoreFromEnv({ STATS_FILE: "/data/stats.json" }).label).toBe("directory /data/stats.json.d");
  });
});
