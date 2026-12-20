/** API robustness: timeouts, Retry-After, retries, the Nominatim gate, the cache and input limits. */

import { afterEach, describe, expect, it, vi } from "vitest";
import * as z from "zod/v4";
import { checkVisualize } from "../../src/catalog/options.js";
import { buildChart, resolveTypeOrThrow } from "../../src/charts/service.js";
import { chartContentFields } from "../../src/charts/spec.js";
import {
  dataInputSchema,
  googleSheetCsvUrl,
  MAX_CSV_CHARS,
  MAX_INPUT_ROWS,
  normalizeData,
  splitNumberCell,
} from "../../src/data/normalize.js";
import { backoffMs, DatawrapperApiError, DatawrapperClient, parseRetryAfter } from "../../src/dw/client.js";
import { TtlCache } from "../../src/lib/cache.js";
import { didYouMean } from "../../src/lib/text.js";
import { basemapKeyValues, VALUES_CACHE_BYTES } from "../../src/maps/basemaps.js";
import { createRateGate, resolveBoundaries } from "../../src/maps/boundaries.js";
import { fakeApi, json } from "../helpers.js";

afterEach(() => vi.restoreAllMocks());

const TOKEN = "test-token-0123456789";

/** A fetch that never answers, but rejects like the real one when its signal aborts. */
const hangingFetch = (async (_url: unknown, init?: RequestInit) =>
  new Promise<Response>((_, reject) => {
    init?.signal?.addEventListener("abort", () => reject(init.signal!.reason), { once: true });
  })) as typeof fetch;

describe("request timeouts", () => {
  it("gives up after the per-request timeout with a clear error", async () => {
    const client = new DatawrapperClient({ token: TOKEN, fetch: hangingFetch, timeoutMs: 50 });
    const started = Date.now();
    const err = await client.me().catch((e) => e);
    expect(err).toBeInstanceOf(DatawrapperApiError);
    expect(err.message).toMatch(/GET \/me did not answer within 0 seconds/);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  it("passes the caller's cancellation through unchanged", async () => {
    const client = new DatawrapperClient({ token: TOKEN, fetch: hangingFetch, timeoutMs: 5000 });
    const ctrl = new AbortController();
    const p = client.me(ctrl.signal);
    ctrl.abort(new Error("cancelled by user"));
    await expect(p).rejects.toThrow("cancelled by user");
  });

  it("bounds the HEAD check for public files too", async () => {
    const client = new DatawrapperClient({ token: TOKEN, fetch: hangingFetch, timeoutMs: 50 });
    expect(await client.publicFileExists("https://example.com/x.png")).toBe(false);
  });

  it("gives synchronous exports three times the timeout", async () => {
    let seen: AbortSignal | undefined;
    const f = (async (_u: unknown, init?: RequestInit) => {
      seen = init?.signal ?? undefined;
      await new Promise((r) => setTimeout(r, 120));
      return new Response(new Uint8Array([1, 2, 3]), { headers: { "content-type": "image/png" } });
    }) as typeof fetch;
    const client = new DatawrapperClient({ token: TOKEN, fetch: f, timeoutMs: 60 });
    const out = await client.exportChart("abcde", "png", {});
    expect([...out.bytes]).toEqual([1, 2, 3]);
    expect(seen?.aborted).toBe(false);
  });
});

describe("Retry-After and backoff", () => {
  it("reads delta seconds and HTTP dates", () => {
    const now = Date.parse("2026-11-30T10:00:00Z");
    expect(parseRetryAfter("3", now)).toBe(3000);
    expect(parseRetryAfter("1.5", now)).toBe(1500);
    expect(parseRetryAfter("Mon, 30 Nov 2026 10:00:20 GMT", now)).toBe(20_000);
    expect(parseRetryAfter("Mon, 30 Nov 2026 09:00:00 GMT", now)).toBe(0);
    expect(parseRetryAfter("soon", now)).toBeUndefined();
    expect(parseRetryAfter(null, now)).toBeUndefined();
  });

  it("jitters the exponential backoff by ±25 %", () => {
    expect(backoffMs(400, 1, () => 0)).toBe(600);
    expect(backoffMs(400, 1, () => 1)).toBe(1000);
    expect(backoffMs(400, 1, () => 0.5)).toBe(800);
  });

  it("waits for an HTTP-date Retry-After and then retries", async () => {
    let n = 0;
    const api = fakeApi([
      ({ path }) => {
        if (path !== "/me") return undefined;
        if (n++ === 0)
          return new Response("slow down", {
            status: 429,
            headers: { "retry-after": new Date(Date.now() + 1000).toUTCString() },
          });
        return json({ id: 1 });
      },
    ]);
    const client = new DatawrapperClient({ token: TOKEN, fetch: api.fetch });
    expect(await client.me()).toEqual({ id: 1 });
    expect(api.calls).toHaveLength(2);
  });

  it("does not wait for a Retry-After above the cap and says when to retry", async () => {
    const api = fakeApi([
      () =>
        new Response(JSON.stringify({ message: "Too many requests" }), {
          status: 429,
          headers: { "retry-after": "120", "content-type": "application/json" },
        }),
    ]);
    const client = new DatawrapperClient({ token: TOKEN, fetch: api.fetch });
    const started = Date.now();
    const err = await client.me().catch((e) => e);
    expect(Date.now() - started).toBeLessThan(500);
    expect(api.calls).toHaveLength(1);
    expect(err.status).toBe(429);
    expect(err.message).toMatch(/asks to wait 120 seconds \(until \d\d:\d\d:\d\d UTC\)/);
    expect(err.message).toMatch(/longer than this server waits/);
  });

  it("retries a POST that got 429 (not processed), but not one that got 5xx", async () => {
    let n = 0;
    const rate = fakeApi([
      ({ method }) =>
        method === "POST"
          ? n++ === 0
            ? new Response("", { status: 429, headers: { "retry-after": "0" } })
            : json({ id: "abcde" }, 201)
          : undefined,
    ]);
    vi.spyOn(Math, "random").mockReturnValue(0);
    const c1 = new DatawrapperClient({ token: TOKEN, fetch: rate.fetch });
    expect(await c1.createChart({ type: "d3-bars" } as never)).toMatchObject({ id: "abcde" });
    expect(rate.calls.filter((c) => c.method === "POST")).toHaveLength(2);

    const broken = fakeApi([() => new Response("oops", { status: 502 })]);
    const c2 = new DatawrapperClient({ token: TOKEN, fetch: broken.fetch });
    await expect(c2.createChart({ type: "d3-bars" } as never)).rejects.toMatchObject({ status: 502 });
    expect(broken.calls).toHaveLength(1);
  });
});

describe("Nominatim rate gate", () => {
  // Fake timers: the gate's spacing is exact, independent of how busy the machine is.
  afterEach(() => {
    vi.useRealTimers();
  });

  it("spaces concurrent starts by the gap", async () => {
    vi.useFakeTimers({ now: 0 });
    const gate = createRateGate(80);
    const starts: number[] = [];
    const all = Promise.all([1, 2, 3].map(() => gate().then(() => starts.push(Date.now()))));
    await vi.runAllTimersAsync();
    await all;
    expect(starts).toEqual([0, 80, 160]);
  });

  it("stops waiting when the signal aborts and hands the slot back", async () => {
    vi.useFakeTimers({ now: 0 });
    const gate = createRateGate(300);
    const first = gate();
    await vi.advanceTimersByTimeAsync(0);
    await first;
    const ctrl = new AbortController();
    const waiting = expect(gate(ctrl.signal)).rejects.toThrow("gone");
    await vi.advanceTimersByTimeAsync(20);
    ctrl.abort(new Error("gone"));
    await waiting;
    expect(Date.now()).toBe(20);
    // The returned slot is the one 300 ms after the first call, not 600 ms.
    let started = false;
    const third = gate().then(() => {
      started = true;
    });
    await vi.advanceTimersByTimeAsync(279);
    expect(started).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(started).toBe(true);
    await third;
  });

  it("uses the injected fetch with a timeout", async () => {
    const err = await resolveBoundaries([{ type: "boundary", name: "Hangland" }] as never, [], {
      fetch: hangingFetch,
      timeoutMs: 50,
    }).catch((e) => e);
    expect(err.message).toMatch(
      /Boundary "Hangland": OpenStreetMap lookup failed \(no answer within 0 seconds\)/,
    );
  });
});

describe("TtlCache", () => {
  it("evicts the least recently used entry", () => {
    const c = new TtlCache<number>(60_000, 2);
    c.set("a", 1);
    c.set("b", 2);
    expect(c.get("a")).toBe(1); // a is now the most recent
    c.set("c", 3);
    expect(c.get("b")).toBeUndefined();
    expect(c.get("a")).toBe(1);
    expect(c.get("c")).toBe(3);
  });

  it("does not evict another entry when overwriting a key", () => {
    const c = new TtlCache<number>(60_000, 2);
    c.set("a", 1);
    c.set("b", 2);
    c.set("b", 3);
    expect(c.get("a")).toBe(1);
    expect(c.get("b")).toBe(3);
  });

  it("keeps the total weight within its budget and skips values heavier than all of it", () => {
    const c = new TtlCache<string>(60_000, 100, { maxWeight: 10, weigh: (v) => v.length });
    c.set("a", "aaaa");
    c.set("b", "bbbb");
    c.set("c", "cccc"); // 12 > 10: the least recently used entry leaves
    expect(c.get("a")).toBeUndefined();
    expect(c.get("b")).toBe("bbbb");
    expect(c.get("c")).toBe("cccc");
    c.set("big", "x".repeat(11));
    expect(c.get("big")).toBeUndefined();
    expect(c.get("b")).toBe("bbbb");
    c.set("b", "bb"); // overwriting frees the old weight
    c.set("d", "dddd"); // 4 + 2 + 4 = 10 fits
    expect(c.get("c")).toBe("cccc");
    expect(c.get("b")).toBe("bb");
    expect(c.get("d")).toBe("dddd");
    c.set("d", "y".repeat(11)); // a replacement too heavy to keep drops the stale value
    expect(c.get("d")).toBeUndefined();
    c.delete("c");
    c.set("e", "eeeeeeee"); // 2 + 8 = 10 fits once c's weight is released
    expect(c.get("b")).toBe("bb");
    expect(c.get("e")).toBe("eeeeeeee");
  });

  it("lets one caller give up without cancelling the shared load for the others", async () => {
    const c = new TtlCache<string>(60_000);
    let loadSignal: AbortSignal | undefined;
    let finish!: (v: string) => void;
    const load = vi.fn((s: AbortSignal) => {
      loadSignal = s;
      return new Promise<string>((r) => {
        finish = r;
      });
    });
    const first = new AbortController();
    const second = new AbortController();
    const p1 = c.getOrSet("k", load, first.signal);
    const p2 = c.getOrSet("k", load, second.signal);
    await Promise.resolve();
    first.abort(new Error("first gave up"));
    await expect(p1).rejects.toThrow("first gave up");
    expect(loadSignal?.aborted).toBe(false);
    finish("value");
    await expect(p2).resolves.toBe("value");
    expect(load).toHaveBeenCalledTimes(1);
    expect(c.get("k")).toBe("value");
  });

  it("aborts the shared load once every caller gave up, and starts fresh afterwards", async () => {
    const c = new TtlCache<string>(60_000);
    const signals: AbortSignal[] = [];
    const load = (s: AbortSignal) => {
      signals.push(s);
      return new Promise<string>((resolve, reject) => {
        s.addEventListener("abort", () => reject(s.reason));
        if (signals.length > 1) resolve("fresh");
      });
    };
    const a = new AbortController();
    const b = new AbortController();
    const pa = c.getOrSet("k", load, a.signal);
    const pb = c.getOrSet("k", load, b.signal);
    await Promise.resolve();
    a.abort(new Error("a"));
    b.abort(new Error("b"));
    await expect(pa).rejects.toThrow("a");
    await expect(pb).rejects.toThrow("b");
    expect(signals[0]!.aborted).toBe(true);
    await expect(c.getOrSet("k", load)).resolves.toBe("fresh");
  });

  it("never aborts the load while a caller without a signal waits", async () => {
    const c = new TtlCache<string>(60_000);
    let loadSignal: AbortSignal | undefined;
    let finish!: (v: string) => void;
    const load = (s: AbortSignal) => {
      loadSignal = s;
      return new Promise<string>((r) => {
        finish = r;
      });
    };
    const ctrl = new AbortController();
    const withSignal = c.getOrSet("k", load, ctrl.signal);
    const plain = c.getOrSet("k", load);
    await Promise.resolve();
    ctrl.abort(new Error("x"));
    await expect(withSignal).rejects.toThrow("x");
    expect(loadSignal?.aborted).toBe(false);
    finish("ok");
    await expect(plain).resolves.toBe("ok");
  });
});

describe("basemap value cache", () => {
  it("stays within its byte budget however many tokens fetch large lists", async () => {
    const values = Array.from({ length: 35_000 }, (_, i) => String(i).padStart(8, "0"));
    let loads = 0;
    const client = (scope: string) =>
      ({
        cacheScope: scope,
        basemapKeyValues: async () => {
          loads++;
          return { values };
        },
      }) as never;
    await basemapKeyValues(client("first"), "big-municipalities", "ags");
    await basemapKeyValues(client("first"), "big-municipalities", "ags");
    expect(loads).toBe(1);
    // Enough per-token copies of the same large list to exceed the budget on their own.
    const perList = 2 * JSON.stringify({ values }).length + 32 * values.length;
    const copies = Math.ceil(VALUES_CACHE_BYTES / perList);
    expect(copies).toBeLessThan(100); // far below the 2,000-entry count limit
    for (let i = 0; i < copies; i++) {
      await basemapKeyValues(client(`token-${i}`), "big-municipalities", "ags");
    }
    loads = 0;
    await basemapKeyValues(client("first"), "big-municipalities", "ags");
    expect(loads).toBe(1); // evicted by size, fetched again
  });
});

describe("input limits", () => {
  it("rejects oversized inline data with a hint", () => {
    const csv = dataInputSchema.safeParse({ csv: "a".repeat(MAX_CSV_CHARS + 1) });
    expect(csv.success).toBe(false);
    expect(csv.error?.issues[0]?.message).toMatch(/longer than 5,000,000 characters.*external_url/);

    const rows = dataInputSchema.safeParse({ rows: Array.from({ length: MAX_INPUT_ROWS + 1 }, () => ({})) });
    expect(rows.error?.issues[0]?.message).toMatch(/more than 50,000 rows/);

    const columns = dataInputSchema.safeParse({ columns: { a: new Array(MAX_INPUT_ROWS + 1).fill(1) } });
    expect(columns.error?.issues[0]?.message).toMatch(/more than 50,000 values/);

    const wide = dataInputSchema.safeParse({
      columns: Object.fromEntries(Array.from({ length: 1001 }, (_, i) => [`c${i}`, [1]])),
    });
    expect(wide.error?.issues[0]?.message).toMatch(/At most 1,000 columns/);

    expect(dataInputSchema.safeParse({ csv: "a,b\n1,2" }).success).toBe(true);
  });

  it("finds footnote markers in linear time, also in cells with long whitespace or marker runs", () => {
    const n = 100_000;
    const started = Date.now();
    expect(splitNumberCell(`1${" ".repeat(n)}x`)).toMatchObject({ core: "1", suffix: "x", footnote: false });
    expect(splitNumberCell(`1${"*".repeat(n)}x`)).toBeUndefined();
    expect(splitNumberCell(`1${"*".repeat(n)}`)).toMatchObject({ core: "1", footnote: true });
    expect(Date.now() - started).toBeLessThan(1000);

    expect(splitNumberCell("28.4†")).toMatchObject({ core: "28.4", footnote: true });
    expect(splitNumberCell("1,303[1]")).toMatchObject({ core: "1,303", footnote: true });
    expect(splitNumberCell("12 [^ab]")).toMatchObject({ core: "12", footnote: true });
    expect(splitNumberCell("5 ¹²")).toMatchObject({ core: "5", footnote: true });
    expect(splitNumberCell("7 kg*")).toMatchObject({ core: "7", suffix: "kg", footnote: true });
    expect(splitNumberCell("42")).toMatchObject({ core: "42", footnote: false });
    expect(splitNumberCell("[1]")).toBeUndefined();
  });

  it("recognises Google Sheets CSV links in linear time, even when a URL repeats /pub? many times", () => {
    const sheet = "https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789";
    for (const kept of [
      "https://docs.google.com/spreadsheets/d/e/2PACX-1vAbCdEfGh/pub?gid=0&single=true&output=csv",
      `${sheet}/pub?output=csv`,
      `${sheet}/export?format=csv&gid=3`,
      `${sheet}/gviz/tq?tqx=out:csv&sheet=Data`,
    ])
      expect(googleSheetCsvUrl(kept), kept).toBe(kept);
    for (const link of [
      `${sheet}/edit?output=csv`,
      `${sheet}/pub?\noutput=csv`,
      `${sheet}/format=csv/export?`,
    ])
      expect(googleSheetCsvUrl(link), link).toBe(`${sheet}/export?format=csv`);

    const started = Date.now();
    for (const head of ["/pub?", "/export?"]) {
      const url = `https://docs.google.com/spreadsheets/${head.repeat(50_000)}`;
      expect(googleSheetCsvUrl(url)).toBe(url);
      expect(normalizeData({ external_url: url }).externalUrl).toBe(url);
    }
    expect(Date.now() - started).toBeLessThan(500);
  });

  it("caps column lists, column types, custom fields and axes", () => {
    const spec = z.object(chartContentFields);
    const many = Array.from({ length: 1001 }, (_, i) => `c${i}`);
    expect(spec.safeParse({ hide_columns: many }).success).toBe(false);
    expect(spec.safeParse({ show_columns: many }).success).toBe(false);
    expect(spec.safeParse({ column_types: Object.fromEntries(many.map((c) => [c, "text"])) }).success).toBe(
      false,
    );
    expect(
      spec.safeParse({ custom_fields: Object.fromEntries(many.slice(0, 101).map((c) => [c, "x"])) }).success,
    ).toBe(false);
    expect(spec.safeParse({ custom_fields: { slug: "x".repeat(10_001) } }).success).toBe(false);
    expect(spec.safeParse({ axes: Object.fromEntries(many.slice(0, 51).map((c) => [c, c])) }).success).toBe(
      false,
    );
    expect(
      spec.safeParse({
        hide_columns: ["Notes"],
        axes: { x: "Year", y: ["A", "B"] },
        custom_fields: { slug: "s" },
      }).success,
    ).toBe(true);
  });

  it("caps the number and length of visualize keys", () => {
    const spec = z.object(chartContentFields);
    const keys = (n: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`option-${i}`, 1]));
    const many = spec.safeParse({ visualize: keys(501) });
    expect(many.success).toBe(false);
    expect(many.error?.issues[0]?.message).toMatch(/At most 500 visualize options/);
    expect(spec.safeParse({ visualize: { ["q".repeat(201)]: true } }).success).toBe(false);
    expect(
      spec.safeParse({ visualize: { ...keys(498), "sort-bars": true, ["q".repeat(200)]: 1 } }).success,
    ).toBe(true);
  });

  it("keeps spelling hints for unknown visualize keys cheap", () => {
    // Inputs longer than MAX_SUGGEST_INPUT get no suggestions at all; shorter ones skip the edit
    // distance when the length difference alone rules a candidate out.
    expect(didYouMean("q".repeat(1_000_000), ["sort-bars", "base-color"])).toEqual([]);
    expect(didYouMean(`${"q".repeat(1_000_000)}-sort-bars`, ["sort-bars"])).toEqual([]);
    expect(didYouMean("sort-bar", ["sort-bars", "base-color"])).toEqual(["sort-bars"]);

    const long = "q".repeat(1_000_000);
    const r = checkVisualize("d3-bars", { [long]: 1, "sort-bar": true });
    expect(r.warningKeys).toEqual([long, "sort-bar"]);
    expect(r.warnings[1]).toMatch(/did you mean "sort-bars"/);

    // Unexpected fields of an object option: hints for the first 25 only.
    const fields = Object.fromEntries(Array.from({ length: 100_000 }, (_, i) => [`mapp${i}`, 1]));
    const t = checkVisualize("tables", { heatmap: fields });
    expect(t.warningKeys).toEqual(["heatmap"]);
    expect(t.warnings[0]!.match(/did you mean map\?/g)).toHaveLength(25);
  });

  it("reports visualize warnings only for the caller's keys", async () => {
    const r = await buildChart(
      {} as never,
      resolveTypeOrThrow("d3-bars"),
      { data: { csv: "Country,Value\nA,1\nB,2" }, visualize: { "sort-bar": true } } as never,
      {},
    );
    expect(r.warnings.filter((w) => w.startsWith("visualize."))).toEqual([
      expect.stringMatching(
        /^visualize\.sort-bar is not a known option for d3-bars — did you mean "sort-bars"/,
      ),
    ]);
  });
});
