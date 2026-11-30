/** Small fixes: env number parsing, 402 hint, basemaps without keys. */
import { describe, expect, it, vi } from "vitest";
import { DatawrapperClient } from "../../src/dw/client.js";
import { intEnv } from "../../src/http/app.js";
import { matchRegions } from "../../src/maps/basemaps.js";
import { fakeApi, json } from "../helpers.js";

describe("intEnv", () => {
  it("uses the fallback for unset, empty, non-numeric, fractional or too small values", () => {
    const warn = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(intEnv("X", 240, 1, {})).toBe(240);
    expect(intEnv("X", 240, 1, { X: "" })).toBe(240);
    expect(intEnv("X", 240, 1, { X: "abc" })).toBe(240);
    expect(intEnv("X", 240, 1, { X: "2.5" })).toBe(240);
    expect(intEnv("X", 240, 1, { X: "0" })).toBe(240);
    expect(warn).toHaveBeenCalledTimes(3);
    warn.mockRestore();
  });

  it("reads valid whole numbers", () => {
    expect(intEnv("X", 240, 1, { X: " 60 " })).toBe(60);
    expect(intEnv("X", 5, 0, { X: "0" })).toBe(0);
  });
});

describe("Datawrapper API errors", () => {
  it("explains a 402 as the monthly quota", async () => {
    const api = fakeApi([() => json({ message: "Payment Required" }, 402)]);
    const c = new DatawrapperClient({ token: "test-token-402", fetch: api.fetch, retries: 0 });
    await expect(c.createChart({ title: "x", type: "d3-bars" } as never)).rejects.toThrow(
      /monthly Datawrapper API quota/,
    );
  });
});

describe("matchRegions", () => {
  it("reports a basemap without region keys instead of a TypeError", async () => {
    const api = fakeApi([
      ({ path }) =>
        path === "/basemaps" ? json([{ id: "empty-map", label: "Empty", keys: [] }]) : undefined,
    ]);
    const c = new DatawrapperClient({ token: "t", fetch: api.fetch, baseUrl: "https://keyless.test/v3" });
    await expect(matchRegions(c, "empty-map", ["A"])).rejects.toThrow(/has no region keys/);
  });
});
