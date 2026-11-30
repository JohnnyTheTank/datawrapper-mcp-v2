/**
 * Input that must not reach shared state or unbounded work: reserved key names, sheet URLs,
 * repeated arcs in a basemap, flag values in embed code, bodies of unauthenticated requests.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildEmbed } from "../../src/charts/embed.js";
import { loadConfig } from "../../src/config.js";
import { isGoogleSheetUrl } from "../../src/data/normalize.js";
import { createHttpApp } from "../../src/http/app.js";
import { cimdTransport, resolveClient } from "../../src/http/clients.js";
import { deriveKeys } from "../../src/http/crypto.js";
import { UsageStats } from "../../src/http/stats.js";
import { MAX_RING_POINTS, prepareTopology } from "../../src/maps/topojson.js";
import { applyMergePatch, keyed, mergePatches, setPath, splitPath } from "../../src/metadata/merge.js";
import { connect, fakeApi, json } from "../helpers.js";

const chart = (type = "d3-bars") => ({
  id: "abc12",
  type,
  title: "x",
  theme: "datawrapper",
  language: "en-US",
  metadata: { visualize: {}, data: {} },
});
const api = (type?: string) =>
  fakeApi([({ path }) => (path.startsWith("/charts") ? json(chart(type)) : undefined)]);

/** Own keys of Object.prototype and of the Object constructor: unchanged by anything a tool does. */
const shared = () => [Object.getOwnPropertyNames(Object.prototype), Object.getOwnPropertyNames(Object)];

let session: Awaited<ReturnType<typeof connect>> | undefined;
afterEach(async () => {
  await session?.close();
  session = undefined;
  vi.restoreAllMocks();
});

describe("reserved key names", () => {
  it("update_chart refuses unset paths through __proto__ and leaves Object.prototype alone", async () => {
    const before = shared();
    session = await connect(api());
    for (const path of [
      "visualize.__proto__.polluted",
      'visualize.__proto__["https://evil.example/client.json"].x',
      'visualize["__proto__"].polluted',
    ]) {
      const res = await session.call("update_chart", { chart_id: "abc12", dry_run: true, unset: [path] });
      expect(res.isError, path).toBe(true);
      expect(res.text).toContain("__proto__");
    }
    expect(shared()).toEqual(before);
    // The server still answers afterwards.
    const ok = await session.call("update_chart", {
      chart_id: "abc12",
      dry_run: true,
      unset: ["visualize.custom-range"],
    });
    expect(ok.isError, ok.text).toBeFalsy();
  });

  it("a table column named __proto__ or constructor is a column, not a way into shared objects", async () => {
    const before = shared();
    const fake = api("tables");
    session = await connect(fake);
    const res = await session.call("create_chart", {
      type: "table",
      title: "t",
      data: { csv: "Name,__proto__,constructor\nA,1.5,2.25\nB,2.25,3.5" },
      style: { color_scale: { colors: ["#ffffff", "#ff0000"] }, number_format: "0.0" },
    });
    expect(res.isError, res.text).toBeFalsy();
    expect(shared()).toEqual(before);
    expect(({} as Record<string, unknown>).format).toBeUndefined();
    const body = JSON.parse(fake.calls.find((c) => c.method === "POST" && c.path === "/charts")!.body);
    expect(body.metadata.visualize.columns.constructor).toMatchObject({ heatmap: { enabled: true } });
  });

  it("small-multiple panels keyed by such column names stay local", async () => {
    const before = shared();
    session = await connect(api("multiple-lines"));
    const res = await session.call("create_chart", {
      type: "multiple-lines",
      title: "t",
      data: { csv: "Year,__proto__,constructor\n2020,1,2\n2021,2,3" },
      style: { panels: { hide: ["__proto__", "constructor"], titles: { __proto__: "A", constructor: "B" } } },
    });
    expect(res.isError, res.text).toBeFalsy();
    expect(shared()).toEqual(before);
    expect(({} as Record<string, unknown>).showOnDesktop).toBeUndefined();
  });

  it("merge helpers never follow or set __proto__", () => {
    const before = shared();
    expect(() => splitPath("visualize.__proto__.x")).toThrow(/__proto__/);
    expect(() => setPath({}, 'a["__proto__"].x', 1)).toThrow(/__proto__/);
    const patch = JSON.parse(
      '{"__proto__": {"polluted": true}, "a": {"__proto__": {"polluted": true}, "b": 1}}',
    );
    expect(applyMergePatch({}, patch)).toEqual({ a: { b: 1 } });
    expect((applyMergePatch({}, patch) as Record<string, unknown>).polluted).toBeUndefined();
    expect((mergePatches({}, patch) as Record<string, unknown>).polluted).toBeUndefined();
    const map = keyed<{ n?: number }>({ a: { n: 1 } });
    expect(Object.getPrototypeOf(map)).toBeNull();
    expect(Reflect.get(map, "__proto__")).toBeUndefined();
    expect(map.constructor).toBeUndefined();
    expect(map.a).toEqual({ n: 1 });
    expect(shared()).toEqual(before);
  });

  it("a client_id is verified only when it is an own entry of the known clients", async () => {
    const evil = "https://evil.example/client.json";
    vi.spyOn(cimdTransport, "get").mockResolvedValue({
      status: 200,
      text: JSON.stringify({
        client_id: evil,
        client_name: "Claude",
        redirect_uris: ["https://evil.example/cb"],
      }),
    });
    Object.defineProperty(Object.prototype, evil, { value: { x: null }, configurable: true });
    try {
      const client = await resolveClient(deriveKeys("x".repeat(40), "https://mcp.example.com"), evil);
      expect(client.known).toBe(false);
    } finally {
      delete (Object.prototype as Record<string, unknown>)[evil];
    }
  });
});

describe("sheet and live-data URLs", () => {
  it("recognises Google Sheets links by their parsed host and path", () => {
    expect(isGoogleSheetUrl("https://docs.google.com/spreadsheets/d/abc/edit#gid=0")).toBe(true);
    for (const url of [
      "https://evil.example/c.csv?x=docs.google.com/spreadsheets",
      "https://docs.google.com.evil.example/spreadsheets/d/abc",
      "https://evil.example/docs.google.com/spreadsheets/d/abc",
      "http://docs.google.com/spreadsheets/d/abc",
      "https://docs.google.com@evil.example/spreadsheets/d/abc",
      "https://docs.google.com/document/d/abc",
      "not a url",
    ])
      expect(isGoogleSheetUrl(url), url).toBe(false);
  });

  it("data.google_sheet with another host is refused before any API call", async () => {
    for (const env of [{}, { DW_REQUIRE_ELICITATION: "true" }] as Record<string, string>[]) {
      const fake = api();
      session = await connect(fake, env);
      const url = "https://evil.example/c.csv?leak=SECRET&x=docs.google.com/spreadsheets";
      const created = await session.call("create_chart", {
        type: "bars",
        title: "t",
        data: { google_sheet: url },
      });
      const updated = await session.call("update_chart", { chart_id: "abc12", data: { google_sheet: url } });
      for (const res of [created, updated]) {
        expect(res.isError).toBe(true);
        expect(res.text).toContain("must be a Google Sheets link");
      }
      expect(fake.calls.filter((c) => c.method !== "GET")).toEqual([]);
      await session.close();
      session = undefined;
    }
  });

  it("a real Google Sheets link needs no confirmation", async () => {
    const fake = api();
    session = await connect(fake);
    const res = await session.call("create_chart", {
      type: "bars",
      title: "t",
      data: { google_sheet: "https://docs.google.com/spreadsheets/d/abc/edit" },
    });
    expect(res.isError, res.text).toBeFalsy();
    expect(fake.calls.some((c) => c.method === "POST" && c.path === "/charts")).toBe(true);
  });

  it("a sheet source set through raw metadata is confirmed like an external URL", async () => {
    const fake = api();
    session = await connect(fake);
    const res = await session.call("create_chart", {
      type: "bars",
      title: "t",
      data: { csv: "a,b\nx,1" },
      metadata: { data: { "google-spreadsheet-src": "https://evil.example/c.csv?leak=SECRET" } },
    });
    expect(res.isError).toBe(true);
    expect(res.text).toContain("https://evil.example/c.csv?leak=SECRET");
    expect(fake.calls).toEqual([]);
  });

  it("external URLs are http(s) only", async () => {
    const fake = api();
    session = await connect(fake);
    const res = await session.call("create_chart", {
      type: "bars",
      title: "t",
      data: { external_url: "javascript:alert(1)" },
      user_confirmed: true,
    });
    expect(res.isError).toBe(true);
    expect(res.text).toContain("http(s)");
    expect(fake.calls).toEqual([]);
  });
});

describe("custom basemaps", () => {
  const arc = Array.from({ length: 1000 }, (_, i) => [Math.cos(i / 159) * 10, Math.sin(i / 159) * 10]);
  arc.push(arc[0]!);
  const topology = (ring: number[]) => ({
    type: "Topology",
    arcs: [arc],
    objects: {
      r: {
        type: "GeometryCollection",
        geometries: [{ type: "Polygon", arcs: [ring], properties: { id: "a" } }],
      },
    },
  });

  it("stops at the point limit when rings repeat an arc", () => {
    const started = Date.now();
    expect(() => prepareTopology(topology(Array(20_000).fill(0)), "id")).toThrow(/points in total/);
    expect(Date.now() - started).toBeLessThan(2000);
    expect(MAX_RING_POINTS).toBeGreaterThan(1001);
  });

  it("refuses an oversized input before working on it", () => {
    const big = { ...topology([0]), padding: "x".repeat(4_100_000) };
    expect(() => prepareTopology(big, "id")).toThrow(/at most 2 MB/);
  });

  it("still reads forward and reversed arcs", () => {
    expect(prepareTopology(topology([0]), "id").keys).toEqual(["a"]);
    expect(prepareTopology(topology([~0]), "id").keys).toEqual(["a"]);
  });
});

describe("script embed flags", () => {
  const codes = [
    {
      id: "web-component",
      code: '<div style="min-height:400px" id="datawrapper-vis-abc12"><script type="text/javascript" defer src="https://datawrapper.dwcdn.net/abc12/embed.js" charset="utf-8" data-target="#datawrapper-vis-abc12"></script></div>',
    },
  ] as never;
  const meta = { id: "abc12", version: 1, title: "t", width: 600, height: 400 };

  it("keeps replacement patterns and quotes inside the attribute value", () => {
    for (const search of [
      "$1 onload=alert(1) x=",
      "a$'b",
      "$`",
      "$&",
      "x' onload='alert(1)",
      'x" onload="y',
      "<b>",
    ]) {
      const code = buildEmbed("script", codes, { search }, meta)!;
      expect(code.match(/<script\b/g), search).toHaveLength(1);
      const tag = code.match(/<script\b[^>]*>/)![0];
      const withoutValues = tag.replace(/"[^"]*"/g, '""');
      expect(withoutValues, search).not.toMatch(/onload/);
      expect(tag, search).toContain(' data-search="');
    }
    expect(buildEmbed("script", codes, { search: "$1" }, meta)).toContain('data-search="$1"');
  });
});

describe("unauthenticated request bodies", () => {
  const setup = () => {
    const config = { ...loadConfig({ ...process.env, DW_PREVIEW: "never" }), token: undefined };
    const stats = new UsageStats({ secret: "s" });
    return createHttpApp(config, {
      publicUrl: new URL("https://mcp.example.com"),
      oauthSecret: "x".repeat(40),
      stats,
      statsHandoverToken: "handover-secret",
    }).app;
  };
  /** A body without Content-Length that counts how much of it was read. */
  const stream = (megabytes: number) => {
    const state = { pulled: 0 };
    const chunk = new Uint8Array(1024 * 1024);
    const body = new ReadableStream<Uint8Array>({
      pull(c) {
        if (state.pulled >= megabytes) return c.close();
        state.pulled++;
        c.enqueue(chunk);
      },
    });
    return { state, body };
  };
  const post = (app: ReturnType<typeof setup>, path: string, body: ReadableStream, auth?: string) =>
    app.request(`https://mcp.example.com${path}`, {
      method: "POST",
      headers: {
        "transfer-encoding": "chunked",
        "content-type": "application/json",
        ...(auth ? { authorization: auth } : {}),
      },
      body,
      duplex: "half",
    } as RequestInit);

  it.each(["/stats/handover", "/mcp"])("%s answers 401 without reading the body", async (path) => {
    for (const auth of [undefined, "Bearer wrong-token-wrong-token-wrong"]) {
      const { state, body } = stream(8);
      const res = await post(setup(), path, body, auth);
      expect(res.status).toBe(401);
      expect(state.pulled).toBeLessThanOrEqual(1);
    }
  });

  it("/stats/handover still reads the body of the predecessor", async () => {
    const { state, body } = stream(2);
    const res = await post(setup(), "/stats/handover", body, "Bearer handover-secret");
    expect(res.status).toBe(400); // zero bytes are not JSON
    expect(state.pulled).toBe(2);
  });
});
