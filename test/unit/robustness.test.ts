/** API robustness: timeouts, Retry-After, retries, the Nominatim gate, the cache and input limits. */

import { afterEach, describe, expect, it, vi } from "vitest";
import * as z from "zod/v4";
import { chartContentFields } from "../../src/charts/spec.js";
import { dataInputSchema, MAX_CSV_CHARS, MAX_INPUT_ROWS } from "../../src/data/normalize.js";
import { backoffMs, DatawrapperApiError, DatawrapperClient, parseRetryAfter } from "../../src/dw/client.js";
import { TtlCache } from "../../src/lib/cache.js";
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
  it("spaces concurrent starts by the gap", async () => {
    const gate = createRateGate(80);
    const starts: number[] = [];
    await Promise.all([1, 2, 3].map(() => gate().then(() => starts.push(Date.now()))));
    starts.sort();
    // Timers fire a few ms early now and then: the gap is 80.
    expect(starts[1]! - starts[0]!).toBeGreaterThanOrEqual(70);
    expect(starts[2]! - starts[1]!).toBeGreaterThanOrEqual(70);
  });

  it("stops waiting when the signal aborts and hands the slot back", async () => {
    const gate = createRateGate(300);
    await gate();
    const ctrl = new AbortController();
    const started = Date.now();
    const waiting = gate(ctrl.signal);
    setTimeout(() => ctrl.abort(new Error("gone")), 20);
    await expect(waiting).rejects.toThrow("gone");
    expect(Date.now() - started).toBeLessThan(200);
    // The returned slot is the one 300 ms after the first call, not 600 ms.
    const t = Date.now();
    await gate();
    expect(Date.now() - t).toBeLessThan(400);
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
});
