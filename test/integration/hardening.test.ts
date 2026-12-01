/**
 * Input that must not reach shared state or unbounded work: reserved key names, sheet URLs,
 * repeated arcs in a basemap, flag values in embed code, bodies of unauthenticated requests.
 */
import { mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { Socket } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildEmbed } from "../../src/charts/embed.js";
import { loadConfig } from "../../src/config.js";
import { isGoogleSheetUrl } from "../../src/data/normalize.js";
import { createHttpApp, type HttpOptions } from "../../src/http/app.js";
import {
  cimdTransport,
  isPrivateAddress,
  type ResolvedClient,
  redirectAllowed,
  resolveClient,
} from "../../src/http/clients.js";
import { deriveKeys, seal, sha256 } from "../../src/http/crypto.js";
import { UsageStats } from "../../src/http/stats.js";
import { createRateGate, MAX_BOUNDARIES, resolveBoundaries } from "../../src/maps/boundaries.js";
import { MAX_RING_POINTS, prepareTopology } from "../../src/maps/topojson.js";
import { applyMergePatch, keyed, mergePatches, setPath, splitPath } from "../../src/metadata/merge.js";
import { saveExport } from "../../src/tools/publish.js";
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
      '"><SCRIPT src=//evil.example/x.js></SCRIPT>',
      "</script><ScRiPt>alert(1)</sCrIpT>",
    ]) {
      const code = buildEmbed("script", codes, { search }, meta)!;
      // Tag names are case-insensitive in HTML: count and read them that way.
      expect(code.match(/<script\b/gi), search).toHaveLength(1);
      expect(code.match(/<\/script\b/gi), search).toHaveLength(1);
      const tag = code.match(/<script\b[^>]*>/i)![0];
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

describe("hosted server limits", () => {
  const BASE = "https://mcp.example.com";
  const SECRET = "x".repeat(40);
  const setup = (extra: Partial<HttpOptions> = {}) => {
    const config = { ...loadConfig({ ...process.env, DW_PREVIEW: "never" }), token: undefined };
    const { app } = createHttpApp(config, { publicUrl: new URL(BASE), oauthSecret: SECRET, ...extra });
    return (path: string, init?: RequestInit) => app.fetch(new Request(`${BASE}${path}`, init));
  };
  /** Requests to GET /authorize until the first 429 (at most 40). */
  const untilLimited = async (
    req: ReturnType<typeof setup>,
    headers: (i: number) => Record<string, string>,
  ) => {
    for (let i = 1; i <= 40; i++)
      if ((await req("/authorize", { headers: headers(i) })).status === 429) return i;
    return undefined;
  };

  it("reads the client address from the platform's header when one is configured", async () => {
    // What a platform sends that puts its own address last in X-Forwarded-For.
    const tail = "66.241.124.10";
    const distinct = (i: number) => ({
      "fly-client-ip": `198.51.100.${i}`,
      "x-forwarded-for": `198.51.100.${i}, ${tail}`,
    });
    expect(await untilLimited(setup({ trustClientIpHeader: "Fly-Client-IP" }), distinct)).toBeUndefined();
    const same = () => ({ "fly-client-ip": "198.51.100.7", "x-forwarded-for": `1.2.3.4, ${tail}` });
    expect(await untilLimited(setup({ trustClientIpHeader: "Fly-Client-IP" }), same)).toBe(31);
    // Without the setting, one trusted hop takes the platform's address: everyone shares a bucket.
    expect(await untilLimited(setup({ trustProxyHops: 1 }), distinct)).toBe(31);
    // A value that is no address is ignored.
    const junk = (i: number) => ({ "fly-client-ip": "not-an-ip", "x-forwarded-for": `198.51.100.${i}` });
    expect(
      await untilLimited(setup({ trustClientIpHeader: "Fly-Client-IP", trustProxyHops: 1 }), junk),
    ).toBeUndefined();
  });

  it("a drained Anthropic bucket on POST /token still lets this server's own grants through", async () => {
    // No refill while the test runs, and no connection anywhere.
    const now = Date.now();
    vi.spyOn(Date, "now").mockReturnValue(now);
    const connects = [
      vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("no network in this test")),
      vi.spyOn(Socket.prototype, "connect").mockImplementation(() => {
        throw new Error("no network in this test");
      }),
    ];
    const dw = fakeApi([
      ({ path }) =>
        path === "/me" ? json({ id: 42, name: "u", role: "editor", workspaces: [] }) : undefined,
    ]);
    const keys = deriveKeys(SECRET, BASE);
    const ati = Math.floor(now / 1000);
    const refresh = (uid: number, k = keys) =>
      seal(k, "refresh", { dwt: "d".repeat(40), uid, cid: "c", aud: `${BASE}/mcp`, ati }, 600);
    const post = async (req: ReturnType<typeof setup>, body: Record<string, unknown> | URLSearchParams) =>
      (
        await req("/token", {
          method: "POST",
          headers: {
            "fly-client-ip": "160.79.104.10",
            "content-type":
              body instanceof URLSearchParams ? "application/x-www-form-urlencoded" : "application/json",
          },
          body: body instanceof URLSearchParams ? body : JSON.stringify(body),
        })
      ).status;
    // Refresh grants as a form, the authorization code below as JSON: the token endpoint reads both.
    const refreshAs = async (req: ReturnType<typeof setup>, uid: number, k = keys) =>
      post(
        req,
        new URLSearchParams({
          grant_type: "refresh_token",
          refresh_token: await refresh(uid, k),
          client_id: "c",
        }),
      );

    // Unchanged while the shared bucket has room: one user may refresh more often than its own allowance.
    const fresh = setup({ trustClientIpHeader: "Fly-Client-IP", fetch: dw.fetch });
    for (let i = 0; i < 40; i++) expect(await refreshAs(fresh, 1)).toBe(200);

    // Requests that are no grant of ours (here: MCP initialize) drain the shared bucket.
    const req = setup({ trustClientIpHeader: "Fly-Client-IP", fetch: dw.fetch });
    const junk = { jsonrpc: "2.0", id: 1, method: "initialize", params: {} };
    for (let i = 0; i < 600; i++) expect(await post(req, junk)).toBe(400);
    expect(await post(req, junk)).toBe(429);
    // Forged or foreign grants stay limited.
    expect(await post(req, { grant_type: "refresh_token", refresh_token: "a.b.c.d.e" })).toBe(429);
    expect(await refreshAs(req, 1, deriveKeys("y".repeat(40), BASE))).toBe(429);

    // Real grants are counted per Datawrapper user instead.
    const verifier = "v".repeat(43);
    const code = await seal(
      keys,
      "code",
      {
        req: {
          client_id: "c",
          redirect_uri: "https://client.example.com/cb",
          code_challenge: await sha256(verifier),
          scope: "datawrapper",
          resource: `${BASE}/mcp`,
        },
        dwt: "d".repeat(40),
        uid: 3,
        ati,
      },
      300,
    );
    const exchange = {
      grant_type: "authorization_code",
      code,
      redirect_uri: "https://client.example.com/cb",
      code_verifier: verifier,
      client_id: "c",
    };
    expect(await post(req, exchange)).toBe(200);
    for (let i = 0; i < 30; i++) expect(await refreshAs(req, 1)).toBe(200);
    expect(await refreshAs(req, 1)).toBe(429);
    expect(await refreshAs(req, 2)).toBe(200);
    expect(await post(req, junk)).toBe(429);

    for (const stub of connects) expect(stub).not.toHaveBeenCalled();
    expect(dw.calls.every((call) => call.path === "/me")).toBe(true);
  });

  it("/mcp counts requests per user, not per token", async () => {
    const keys = deriveKeys(SECRET, BASE);
    const token = (sub: string) =>
      seal(
        keys,
        "access",
        { dwt: "d".repeat(40), sub, cid: "c", aud: `${BASE}/mcp`, scope: "datawrapper" },
        600,
      );
    const req = setup({ rateLimitPerMinute: 2 });
    const call = async (t: string) =>
      (
        await req("/mcp", {
          method: "POST",
          headers: { authorization: `Bearer ${t}`, "content-type": "application/json" },
          body: "{}",
        })
      ).status;
    const [a1, a2, a3, b1] = await Promise.all([token("1"), token("1"), token("1"), token("2")]);
    expect(new Set([a1, a2, a3]).size).toBe(3);
    expect(await call(a1)).not.toBe(429);
    expect(await call(a2)).not.toBe(429);
    expect(await call(a3)).toBe(429);
    expect(await call(b1)).not.toBe(429);
  });

  it("OAuth error pages carry the same headers as the consent page", async () => {
    const req = setup();
    for (const path of ["/authorize", "/authorize?client_id=abc&redirect_uri=https://x.example/cb"]) {
      const res = await req(path);
      expect(res.status).toBe(400);
      expect(res.headers.get("content-security-policy")).toContain("base-uri 'none'");
      expect(res.headers.get("x-frame-options")).toBe("DENY");
      expect(res.headers.get("referrer-policy")).toBe("no-referrer");
      expect(res.headers.get("cache-control")).toBe("no-store");
    }
    const expired = await req("/authorize", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: "ticket=nope",
    });
    expect(expired.status).toBe(400);
    expect(expired.headers.get("referrer-policy")).toBe("no-referrer");
  });

  it("JSON bodies that are no object are a 400, not a server error", async () => {
    const req = setup();
    const post = (path: string, body: string) =>
      req(path, { method: "POST", headers: { "content-type": "application/json" }, body });
    for (const body of ["null", "[]", "5", '"x"']) {
      expect((await post("/register", body)).status, `/register ${body}`).toBe(400);
      expect((await post("/token", body)).status, `/token ${body}`).toBe(400);
    }
    const typed = await post(
      "/token",
      '{"grant_type":"refresh_token","refresh_token":5,"resource":123,"client_id":{}}',
    );
    expect(typed.status).toBe(400);
  });

  it("loopback redirects may differ in the port only", () => {
    const client: ResolvedClient = {
      clientId: "c",
      name: "c",
      redirectUris: ["http://localhost/cb"],
      kind: "dcr",
      known: false,
    };
    expect(redirectAllowed(client, "http://localhost:51234/cb")).toBe(true);
    for (const uri of [
      "http://localhost:51234/cb?x=1",
      "http://user:pw@localhost:51234/cb",
      "http://localhost:51234/other",
      "http://127.0.0.1:51234/cb",
    ])
      expect(redirectAllowed(client, uri), uri).toBe(false);
  });

  it("metadata fetches refuse IPv6 forms that carry an IPv4 address", () => {
    for (const ip of [
      "::127.0.0.1",
      "::10.0.0.1",
      "::ffff:0:127.0.0.1",
      "2001:10::1",
      "2001:20::1",
      "::1",
      "::",
    ])
      expect(isPrivateAddress(ip), ip).toBe(true);
    for (const ip of ["8.8.8.8", "160.79.104.10", "::ffff:8.8.8.8", "2606:4700::1111"])
      expect(isPrivateAddress(ip), ip).toBe(false);
  });

  it("usage counts treat inherited names as names", async () => {
    const stats = new UsageStats({ minCountryUsers: 1, log: () => {} });
    stats.record({ userKey: "dw:1", client: "constructor", tools: ["constructor", "toString", "get_chart"] });
    stats.record({ userKey: "dw:2", client: "__proto__", tools: ["constructor"] });
    const [today] = await stats.report();
    // "toString" has a capital letter: no tool name, counted as "other" like before.
    expect(today!.stats.tools).toEqual({ constructor: 2, other: 1, get_chart: 1 });
    expect(today!.stats.clients).toEqual({ constructor: 1, other: 1 });
  });
});

describe("local exports and lookups", () => {
  it("creates no folders through a symlink that leaves the export directory", async () => {
    const base = await mkdtemp(join(tmpdir(), "dw-hardening-"));
    try {
      const dir = join(base, "exports");
      const elsewhere = join(base, "elsewhere");
      await mkdir(dir);
      await mkdir(elsewhere);
      await symlink(elsewhere, join(dir, "link"));
      const res = await saveExport(dir, "link/a/b/chart", "png", new Uint8Array([1]), false);
      expect(res).toHaveProperty("error");
      expect(await readdir(elsewhere)).toEqual([]);
      // Real subfolders still work, also below an existing one.
      expect(await saveExport(dir, "sub/deeper/chart", "png", new Uint8Array([1]), false)).toHaveProperty(
        "file",
      );
      expect(await saveExport(dir, "sub/other/chart", "png", new Uint8Array([1]), false)).toHaveProperty(
        "file",
      );
    } finally {
      await rm(base, { recursive: true, force: true });
    }
  });

  it("export_chart refuses save_to over HTTP before it exports", async () => {
    const fake = api();
    session = await connect(fake);
    const res = await session.call("export_chart", { chart_id: "abc12", save_to: "chart" });
    expect(res.isError).toBe(true);
    expect(res.text).toContain("save_to");
    expect(fake.calls).toEqual([]);
  });

  it("limits the boundary lookups of one call", async () => {
    const markers = Array.from({ length: MAX_BOUNDARIES + 1 }, (_, i) => ({
      type: "boundary",
      name: `Region ${i}`,
    }));
    const fetched: string[] = [];
    await expect(
      resolveBoundaries(markers as never, [], {
        fetch: (async (url: string) => {
          fetched.push(url);
          return new Response("[]");
        }) as never,
      }),
    ).rejects.toThrow(/at most 30/);
    expect(fetched).toEqual([]);
  });
});

describe("remaining hardening", () => {
  const BASE = "https://mcp.example.com";
  const config = () => ({ ...loadConfig({ ...process.env, DW_PREVIEW: "never" }), token: undefined });

  it("a public server does not answer for loopback names, a local one does", async () => {
    const hosted = createHttpApp(config(), { publicUrl: new URL(BASE), oauthSecret: "x".repeat(40) }).app;
    const local = createHttpApp(config(), {
      publicUrl: new URL("http://localhost:3000"),
      oauthSecret: "x".repeat(40),
    }).app;
    const status = async (app: typeof hosted, host: string) =>
      (await app.request("http://internal/privacy", { headers: { host } })).status;
    expect(await status(hosted, "mcp.example.com")).toBe(200);
    for (const host of ["localhost", "localhost:3000", "127.0.0.1:3000", "[::1]:3000"])
      expect(await status(hosted, host), host).toBe(403);
    for (const host of ["localhost:3000", "127.0.0.1:3000", "[::1]:3000"])
      expect(await status(local, host), host).toBe(200);
    // Browsers on another site are refused on /mcp; so is a page on the visitor's own machine.
    const origin = async (app: typeof hosted, base: string, value: string) =>
      (
        await app.request(`${base}/mcp`, {
          method: "POST",
          headers: { origin: value, "content-type": "application/json" },
          body: "{}",
        })
      ).status;
    expect(await origin(hosted, BASE, "http://localhost:5173")).toBe(403);
    expect(await origin(hosted, BASE, BASE)).toBe(401);
    expect(await origin(local, "http://localhost:3000", "http://localhost:5173")).toBe(401);
  });

  it("the consent page needs a well-formed S256 challenge", async () => {
    const { app } = createHttpApp(config(), { publicUrl: new URL(BASE), oauthSecret: "x".repeat(40) });
    const { client_id } = (await (
      await app.request(`${BASE}/register`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ redirect_uris: ["https://client.example/cb"] }),
      })
    ).json()) as { client_id: string };
    const authorize = (code_challenge: string) =>
      app.request(
        `${BASE}/authorize?${new URLSearchParams({
          response_type: "code",
          client_id,
          redirect_uri: "https://client.example/cb",
          code_challenge,
          code_challenge_method: "S256",
        })}`,
      );
    expect((await authorize("x".repeat(43))).status).toBe(200);
    for (const bad of ["x", "x".repeat(42), `${"x".repeat(42)}=`, "x".repeat(44)]) {
      const res = await authorize(bad);
      expect(res.status, bad).toBe(400);
      expect(res.headers.get("location")).toBeNull();
      expect(await res.text()).toContain("code_challenge must be");
    }
  });

  it("takes the counts of a predecessor that still used the earlier secret", async () => {
    const app = createHttpApp(config(), {
      publicUrl: new URL(BASE),
      oauthSecret: "x".repeat(40),
      stats: new UsageStats({ secret: "s", log: () => {} }),
      statsHandoverToken: "current-token",
      statsHandoverTokensPrevious: ["earlier-token"],
    }).app;
    const send = async (token: string) =>
      (
        await app.request(`${BASE}/stats/handover`, {
          method: "POST",
          headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
          body: JSON.stringify({ v: 2, from: "predecessor-1", includes: [], objects: {} }),
        })
      ).status;
    expect(await send("current-token")).toBe(200);
    expect(await send("earlier-token")).toBe(200);
    expect(await send("another-token")).toBe(401);
  });

  it("pages allow no inline styles", async () => {
    const { app } = createHttpApp(config(), { publicUrl: new URL(BASE), oauthSecret: "x".repeat(40) });
    for (const path of ["/", "/privacy", "/authorize"]) {
      const res = await app.request(`${BASE}${path}`, { headers: { accept: "text/html" } });
      const html = await res.text();
      expect(res.headers.get("content-security-policy"), path).toContain("style-src 'self';");
      expect(html, path).not.toMatch(/<style\b|\sstyle=/);
    }
  });

  it("source_url takes web links only", async () => {
    const fake = api();
    session = await connect(fake);
    const create = (source_url: string) =>
      session!.call("create_chart", { type: "bars", title: "t", data: { csv: "a,b\nx,1" }, source_url });
    for (const bad of ["javascript:alert(1)", "data:text/html,x", " JavaScript:alert(1)"])
      expect((await create(bad)).isError, bad).toBe(true);
    expect(fake.calls).toEqual([]);
    for (const good of ["https://example.org/data", "example.org/data", "example.org:8080/data"])
      expect((await create(good)).isError, good).toBeFalsy();
  });

  it("an export does not write through a symlink at the file name", async () => {
    const base = await mkdtemp(join(tmpdir(), "dw-hardening-"));
    try {
      const dir = join(base, "exports");
      await mkdir(dir);
      const target = join(base, "target.png");
      await writeFile(target, "keep");
      await symlink(target, join(dir, "chart.png"));
      const res = await saveExport(dir, "chart", "png", new Uint8Array([1]), true);
      expect(res).toHaveProperty("error");
      expect(await readFile(target, "utf8")).toBe("keep");
      // Plain files: created, kept without overwrite, replaced with it.
      expect(await saveExport(dir, "plain", "png", new TextEncoder().encode("one"), false)).toHaveProperty(
        "file",
      );
      expect(await saveExport(dir, "plain", "png", new TextEncoder().encode("two"), false)).toHaveProperty(
        "error",
      );
      expect(await saveExport(dir, "plain", "png", new TextEncoder().encode("2"), true)).toHaveProperty(
        "file",
      );
      expect(await readFile(join(dir, "plain.png"), "utf8")).toBe("2");
    } finally {
      await rm(base, { recursive: true, force: true });
    }
  });

  it("the lookup gate refuses to queue beyond its limit", async () => {
    const gate = createRateGate(50, 120);
    await gate();
    const queued = [gate(), gate(), gate()]; // waits of 50, 100 and 150 ms
    await expect(queued[2]).rejects.toThrow(/queued up/);
    await Promise.all(queued.slice(0, 2));
  });
});
