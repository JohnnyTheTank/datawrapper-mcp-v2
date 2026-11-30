import { createHash, randomBytes } from "node:crypto";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { loadConfig } from "../../src/config.js";
import { createHttpApp, type HttpOptions } from "../../src/http/app.js";
import { UsageStats } from "../../src/http/stats.js";
import { MemoryStore } from "../../src/http/stats-store.js";
import { fakeApi, json } from "../helpers.js";

const DW_TOKEN = "dwTokenABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
const BASE = "https://mcp.example.com";
const REDIRECT = "https://client.example.com/callback";

function setup(extra: Partial<HttpOptions> = {}) {
  const api = fakeApi([
    ({ path, method }) =>
      method === "GET" && path === "/me"
        ? json({ id: 42, name: "Test User", role: "editor", workspaces: [] })
        : undefined,
    ({ path }) => (path === "/workspaces" ? json({ list: [], total: 0 }) : undefined),
    ({ path }) => (path === "/teams" ? json({ list: [], total: 0 }) : undefined),
    ({ path }) => (path === "/auth/tokens" ? json({ list: [], total: 0 }) : undefined),
  ]);
  const config = { ...loadConfig({ ...process.env, DW_PREVIEW: "never" }), token: undefined };
  const { app } = createHttpApp(config, {
    publicUrl: new URL(BASE),
    oauthSecret: "x".repeat(40),
    fetch: api.fetch,
    ...extra,
  });
  const req = async (path: string, init?: RequestInit): Promise<Response> =>
    app.fetch(new Request(`${BASE}${path}`, init));
  return { app, req, api };
}

const pkce = () => {
  const verifier = randomBytes(32).toString("base64url");
  return { verifier, challenge: createHash("sha256").update(verifier).digest("base64url") };
};

async function authorize(
  req: ReturnType<typeof setup>["req"],
  clientId: string,
  challenge: string,
  token = DW_TOKEN,
  headers: Record<string, string> = {},
) {
  const q = new URLSearchParams({
    response_type: "code",
    client_id: clientId,
    redirect_uri: REDIRECT,
    code_challenge: challenge,
    code_challenge_method: "S256",
    state: "xyz",
    resource: `${BASE}/mcp`,
  });
  const page = await req(`/authorize?${q}`);
  expect(page.status).toBe(200);
  const html = await page.text();
  expect(html).toContain("Connect Datawrapper");
  const ticket = html.match(/name="ticket" value="([^"]+)"/)![1]!;
  return req("/authorize", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", ...headers },
    body: new URLSearchParams({ ticket, token, action: "allow" }),
  });
}

afterEach(() => vi.useRealTimers());

describe("OAuth 2.1 authorization server", () => {
  it("publishes protected resource and AS metadata", async () => {
    const { req } = setup();
    const prm = await (await req("/.well-known/oauth-protected-resource/mcp")).json();
    expect(prm.resource).toBe(`${BASE}/mcp`);
    expect(prm.authorization_servers).toEqual([BASE]);
    const as = await (await req("/.well-known/oauth-authorization-server")).json();
    expect(as.code_challenge_methods_supported).toEqual(["S256"]);
    expect(as.client_id_metadata_document_supported).toBe(true);
  });

  it("challenges unauthenticated MCP requests", async () => {
    const { req } = setup();
    const res = await req("/mcp", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{}",
    });
    expect(res.status).toBe(401);
    expect(res.headers.get("www-authenticate")).toContain("resource_metadata=");
  });

  it("runs the full DCR + PKCE + refresh flow and serves MCP", async () => {
    const { req } = setup();
    const reg = await req("/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ redirect_uris: [REDIRECT], client_name: "Test Client" }),
    });
    expect(reg.status).toBe(201);
    const { client_id } = await reg.json();

    const { verifier, challenge } = pkce();
    const consent = await authorize(req, client_id, challenge);
    expect(consent.status).toBe(302);
    const loc = new URL(consent.headers.get("location")!);
    expect(loc.searchParams.get("state")).toBe("xyz");
    expect(loc.searchParams.get("iss")).toBe(BASE);
    const code = loc.searchParams.get("code")!;

    const bad = await req("/token", {
      method: "POST",
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: REDIRECT,
        client_id,
        code_verifier: "wrong",
      }),
    });
    expect(bad.status).toBe(400);
    expect((await bad.json()).error).toBe("invalid_grant");

    const tok = await req("/token", {
      method: "POST",
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: REDIRECT,
        client_id,
        code_verifier: verifier,
      }),
    });
    expect(tok.status).toBe(200);
    const tokens = await tok.json();
    const replay = await req("/token", {
      method: "POST",
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: REDIRECT,
        client_id,
        code_verifier: verifier,
      }),
    });
    expect(replay.status).toBe(400);
    expect(tokens.token_type).toBe("Bearer");
    expect(tokens.access_token).not.toContain(DW_TOKEN);

    // MCP over HTTP with the access token
    const transport = new StreamableHTTPClientTransport(new URL(`${BASE}/mcp`), {
      fetch: (url, init) => {
        const headers = new Headers(init?.headers);
        headers.set("authorization", `Bearer ${tokens.access_token}`);
        return req(new URL(url).pathname, { ...init, headers });
      },
    });
    const client = new Client({ name: "t", version: "1" }, { versionNegotiation: { mode: "auto" } });
    await client.connect(transport);
    const who = await client.callTool({ name: "whoami", arguments: {} });
    expect((who.content as { text: string }[])[0]!.text).toContain("Test User");
    await client.close();

    const refreshed = await req("/token", {
      method: "POST",
      body: new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: tokens.refresh_token,
        client_id,
      }),
    });
    expect(refreshed.status).toBe(200);
    expect((await refreshed.json()).access_token).toBeTruthy();
  });

  it("rejects bad redirect URIs, missing PKCE and wrong resources", async () => {
    const { req } = setup();
    const reg = await req("/register", {
      method: "POST",
      body: JSON.stringify({ redirect_uris: ["http://evil.example.com/cb"] }),
      headers: { "content-type": "application/json" },
    });
    expect(reg.status).toBe(400);
    const { client_id } = await (
      await req("/register", {
        method: "POST",
        body: JSON.stringify({ redirect_uris: [REDIRECT] }),
        headers: { "content-type": "application/json" },
      })
    ).json();
    const other = await req(
      `/authorize?${new URLSearchParams({ response_type: "code", client_id, redirect_uri: "https://attacker.example/cb", code_challenge: "x", code_challenge_method: "S256" })}`,
    );
    expect(other.status).toBe(400);
    const noPkce = await req(
      `/authorize?${new URLSearchParams({ response_type: "code", client_id, redirect_uri: REDIRECT })}`,
    );
    // A self-registered client gets an error page, not a redirect to the address it registered.
    expect(noPkce.status).toBe(400);
    expect(noPkce.headers.get("location")).toBeNull();
    expect(await noPkce.text()).toContain("PKCE with S256 is required");
    const wrongRes = await req(
      `/authorize?${new URLSearchParams({ response_type: "code", client_id, redirect_uri: REDIRECT, code_challenge: "x".repeat(43), code_challenge_method: "S256", resource: "https://other.example/mcp" })}`,
    );
    expect(wrongRes.status).toBe(400);
    expect(wrongRes.headers.get("location")).toBeNull();
    expect(await wrongRes.text()).toContain("resource must be");
    const forged = await req(
      `/authorize?${new URLSearchParams({ response_type: "code", client_id: "forged", redirect_uri: REDIRECT, code_challenge: "x", code_challenge_method: "S256" })}`,
    );
    expect(forged.status).toBe(400);
  });

  it("rejects raw Datawrapper tokens unless explicitly allowed (no token passthrough)", async () => {
    const mcpCall = (r: (p: string, i?: RequestInit) => Promise<Response>) =>
      r("/mcp", {
        method: "POST",
        headers: {
          authorization: `Bearer ${DW_TOKEN}`,
          "content-type": "application/json",
          accept: "application/json, text/event-stream",
        },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
      });
    expect((await mcpCall(setup().req)).status).toBe(401);
    expect((await mcpCall(setup({ allowRawTokens: true }).req)).status).toBe(200);
  });

  it("rate-limits OAuth endpoints and ignores spoofed X-Forwarded-For", async () => {
    const { req } = setup();
    let last = 0;
    for (let i = 0; i < 32; i++) {
      const res = await req("/register", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": `203.0.113.${i}` },
        body: JSON.stringify({ redirect_uris: [REDIRECT] }),
      });
      last = res.status;
    }
    expect(last).toBe(429);
  });

  it("rejects foreign hosts", async () => {
    const { req } = setup({ allowRawTokens: true });
    const res = await req("/mcp", {
      method: "POST",
      headers: {
        authorization: `Bearer ${DW_TOKEN}`,
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
    });
    expect(res.status).toBe(200);
    const evil = await setup().app.fetch(
      new Request("https://evil.example/mcp", { method: "POST", headers: { host: "evil.example" } }),
    );
    expect(evil.status).toBe(403);
  });

  it("counts usage anonymously with the sign-in country from the token", async () => {
    const stats = new UsageStats({ minCountryUsers: 1, log: () => {} });
    const seen: string[] = [];
    const { req } = setup({
      stats,
      statsToken: "stats-secret",
      trustProxyHops: 1,
      countryLookup: (ip) => {
        seen.push(ip);
        return ip === "203.0.113.7" ? "DE" : undefined;
      },
    });
    const { client_id } = await (
      await req("/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ redirect_uris: [REDIRECT], client_name: "Test Client" }),
      })
    ).json();
    const { verifier, challenge } = pkce();
    const consent = await authorize(req, client_id, challenge, DW_TOKEN, {
      "x-forwarded-for": "203.0.113.7",
    });
    const code = new URL(consent.headers.get("location")!).searchParams.get("code")!;
    const tokens = await (
      await req("/token", {
        method: "POST",
        body: new URLSearchParams({
          grant_type: "authorization_code",
          code,
          redirect_uri: REDIRECT,
          client_id,
          code_verifier: verifier,
        }),
      })
    ).json();
    // The refreshed token keeps the country although the refresh comes from elsewhere.
    const refreshed = await (
      await req("/token", {
        method: "POST",
        headers: { "x-forwarded-for": "198.51.100.1" },
        body: new URLSearchParams({
          grant_type: "refresh_token",
          refresh_token: tokens.refresh_token,
          client_id,
        }),
      })
    ).json();

    // MCP requests come from the client's data center, not from the user.
    const transport = new StreamableHTTPClientTransport(new URL(`${BASE}/mcp`), {
      fetch: (url, init) => {
        const headers = new Headers(init?.headers);
        headers.set("authorization", `Bearer ${refreshed.access_token}`);
        headers.set("x-forwarded-for", "160.79.104.10");
        return req(new URL(url).pathname, { ...init, headers });
      },
    });
    const client = new Client({ name: "t", version: "1" }, { versionNegotiation: { mode: "auto" } });
    await client.connect(transport);
    await client.callTool({ name: "whoami", arguments: {} });
    await client.close();

    expect(await req("/stats").then((r) => r.status)).toBe(401);
    expect(await req("/stats", { headers: { authorization: "Bearer wrong" } }).then((r) => r.status)).toBe(
      401,
    );
    const res = await req("/stats", { headers: { authorization: "Bearer stats-secret" } });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.instance).toMatch(/^[0-9a-f-]{36}$/);
    expect(Date.parse(body.startedAt)).not.toBeNaN();
    const today = body.days[0];
    expect(today.users).toBe(1);
    expect(today.toolCalls).toBe(1);
    expect(today.tools).toEqual({ whoami: 1 });
    expect(today.requests).toBeGreaterThanOrEqual(2);
    expect(today.countries).toEqual({ DE: 1 });
    expect(today.clients).toEqual({ "Test Client": 1 });
    expect(today.excludingAdmins).toMatchObject({ users: 1, toolCalls: 1, countries: { DE: 1 } });
    expect(body.months).toEqual([{ month: today.date.slice(0, 7), users: 1, excludingAdmins: { users: 1 } }]);
    // Anthropic's egress IP is never geolocated.
    expect(seen).not.toContain("160.79.104.10");
    expect(JSON.stringify(body)).not.toContain("203.0.113.7");
  });

  it("does not present a self-chosen client name as verified (consent phishing)", async () => {
    const { req } = setup();
    const evil = "https://attacker.example/cb";
    const reg = await req("/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ redirect_uris: [evil], client_name: "Claude" }),
    });
    const { client_id } = await reg.json();
    const q = new URLSearchParams({
      response_type: "code",
      client_id,
      redirect_uri: evil,
      code_challenge: pkce().challenge,
      code_challenge_method: "S256",
      resource: `${BASE}/mcp`,
    });
    const html = await (await req(`/authorize?${q}`)).text();
    expect(html).toContain("An app calling itself <strong>“Claude”</strong>");
    expect(html).toContain('class="badge warn">unverified');
    expect(html).not.toMatch(/badge">verified/);
    expect(html).toContain("<strong><code>attacker.example</code></strong>");
    expect(html).toContain("you recognise <code>attacker.example</code>");
    // Scopes beyond charts and folders are optional.
    expect(html).toMatch(/Optional: <code>team:read<\/code>.*<code>auth:write<\/code>/);
  });

  it("ends a connection 180 days after sign-in, however often it is refreshed", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const t0 = Date.now();
    const day = 24 * 60 * 60 * 1000;
    const { req } = setup();
    const reg = await req("/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ redirect_uris: [REDIRECT], client_name: "Test Client" }),
    });
    const { client_id } = await reg.json();
    const { verifier, challenge } = pkce();
    const code = new URL(
      (await authorize(req, client_id, challenge)).headers.get("location")!,
    ).searchParams.get("code")!;
    let tokens = await (
      await req("/token", {
        method: "POST",
        body: new URLSearchParams({
          grant_type: "authorization_code",
          code,
          redirect_uri: REDIRECT,
          client_id,
          code_verifier: verifier,
        }),
      })
    ).json();
    const refresh = () =>
      req("/token", {
        method: "POST",
        body: new URLSearchParams({
          grant_type: "refresh_token",
          refresh_token: tokens.refresh_token,
          client_id,
        }),
      });
    for (const at of [80, 160, 179.9]) {
      vi.setSystemTime(t0 + at * day);
      const res = await refresh();
      expect(res.status, `day ${at}`).toBe(200);
      tokens = await res.json();
    }
    expect(tokens.expires_in).toBeLessThanOrEqual((0.1 * day) / 1000 + 1);
    vi.setSystemTime(t0 + 181 * day);
    const late = await refresh();
    expect(late.status).toBe(400);
    expect((await late.json()).error).toBe("invalid_grant");
  });

  /** Signs in as Datawrapper user 42 and sends one MCP request. */
  async function signInAndCall(req: ReturnType<typeof setup>["req"]) {
    const { client_id } = await (
      await req("/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ redirect_uris: [REDIRECT] }),
      })
    ).json();
    const { verifier, challenge } = pkce();
    const consent = await authorize(req, client_id, challenge);
    const code = new URL(consent.headers.get("location")!).searchParams.get("code")!;
    const tokens = await (
      await req("/token", {
        method: "POST",
        body: new URLSearchParams({
          grant_type: "authorization_code",
          code,
          redirect_uri: REDIRECT,
          client_id,
          code_verifier: verifier,
        }),
      })
    ).json();
    const res = await req("/mcp", {
      method: "POST",
      headers: {
        authorization: `Bearer ${tokens.access_token}`,
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
    });
    expect(res.status).toBe(200);
  }

  it("leaves excluded Datawrapper users out of the usage counts", async () => {
    const stats = new UsageStats({ log: () => {} });
    const { req } = setup({ stats, statsToken: "stats-secret", statsExcludeUsers: ["42"] });
    await signInAndCall(req);
    const today = (await stats.report(1))[0]!.stats;
    expect(today.requests).toBe(0);
    expect(today.users).toBe(0);
  });

  it("counts admins and reports the day and the month with and without them", async () => {
    const stats = new UsageStats({ log: () => {} });
    const { req } = setup({ stats, statsToken: "stats-secret", statsAdminUsers: ["42"] });
    await signInAndCall(req);
    const body = await (await req("/stats", { headers: { authorization: "Bearer stats-secret" } })).json();
    expect(body.days[0]).toMatchObject({
      requests: 1,
      users: 1,
      excludingAdmins: { requests: 0, users: 0, clients: {}, countries: {} },
    });
    expect(body.months).toEqual([
      { month: new Date().toISOString().slice(0, 7), users: 1, excludingAdmins: { users: 0 } },
    ]);
    // Counts of this process only (no durable store): the collector keeps them per instance.
    expect(body.merged).toBe(false);
    expect(JSON.stringify(body)).not.toContain('"42"');
  });

  it("answers 503 on /stats while the store cannot be read", async () => {
    const store = new MemoryStore();
    store.list = async () => {
      throw new Error("store unreachable");
    };
    const { req } = setup({ stats: new UsageStats({ store, log: () => {} }), statsToken: "stats-secret" });
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await req("/stats", { headers: { authorization: "Bearer stats-secret" } });
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: "stats_store_unavailable" });
    expect(errors).toHaveBeenCalledWith("[stats] memory failed: store unreachable");
    errors.mockRestore();
  });

  it("hides /stats without a STATS_TOKEN", async () => {
    const { req } = setup({ stats: new UsageStats({ log: () => {} }) });
    expect((await req("/stats", { headers: { authorization: "Bearer x" } })).status).toBe(404);
  });
});

/** Registers a client and signs in; returns its client_id and the issued tokens. */
async function signIn(req: ReturnType<typeof setup>["req"]) {
  const reg = await req("/register", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ redirect_uris: [REDIRECT], client_name: "Test Client" }),
  });
  const { client_id } = (await reg.json()) as { client_id: string };
  const { verifier, challenge } = pkce();
  const consent = await authorize(req, client_id, challenge);
  const code = new URL(consent.headers.get("location")!).searchParams.get("code")!;
  const tok = await req("/token", {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: REDIRECT,
      client_id,
      code_verifier: verifier,
    }),
  });
  expect(tok.status).toBe(200);
  return { client_id, tokens: (await tok.json()) as { access_token: string; refresh_token: string } };
}

const listTools = (req: ReturnType<typeof setup>["req"], accessToken: string) =>
  req("/mcp", {
    method: "POST",
    headers: {
      authorization: `Bearer ${accessToken}`,
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
  });

describe("hosting hardening", () => {
  it("sends HSTS only when the public URL is https", async () => {
    const https = await setup().req("/privacy");
    expect(https.headers.get("strict-transport-security")).toBe("max-age=31536000; includeSubDomains");
    const config = { ...loadConfig({ ...process.env, DW_PREVIEW: "never" }), token: undefined };
    const { app } = createHttpApp(config, { publicUrl: new URL("http://localhost:3000") });
    const plain = await app.fetch(new Request("http://localhost:3000/privacy"));
    expect(plain.status).toBe(200);
    expect(plain.headers.get("strict-transport-security")).toBeNull();
  });

  it("rate-limits GET /authorize per IP, grouping IPv6 addresses per /64", async () => {
    const { req } = setup({ trustProxyHops: 1 });
    const get = (ip: string) =>
      req(`/authorize?client_id=forged&redirect_uri=${encodeURIComponent(REDIRECT)}`, {
        headers: { "x-forwarded-for": ip },
      });
    const statuses: number[] = [];
    // A new address of the same /64 on every request: still one bucket.
    for (let i = 1; i <= 31; i++) statuses.push((await get(`2001:db8:aa:bb::${i.toString(16)}`)).status);
    expect(statuses.slice(0, 30).every((s) => s === 400)).toBe(true);
    expect(statuses[30]).toBe(429);
    expect((await get("2001:db8:aa:cc::1")).status).toBe(400); // another /64
    expect((await get("198.51.100.1")).status).toBe(400);
  });

  it("keeps everyone signed in across a secret rotation (OAUTH_SECRET_PREVIOUS)", async () => {
    const oldSecret = "o".repeat(40);
    const newSecret = "n".repeat(40);
    const before = setup({ oauthSecret: oldSecret });
    const { client_id, tokens } = await signIn(before.req);

    const rotated = setup({ oauthSecret: newSecret, oauthSecretPrevious: [oldSecret] });
    expect((await listTools(rotated.req, tokens.access_token)).status).toBe(200);
    // The client id registered under the old secret still opens the consent page.
    await authorize(rotated.req, client_id, pkce().challenge);
    const refreshed = await rotated.req("/token", {
      method: "POST",
      body: new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: tokens.refresh_token,
        client_id,
      }),
    });
    expect(refreshed.status).toBe(200);
    const fresh = (await refreshed.json()) as { access_token: string };

    // Once the old secret is dropped, only tokens issued after the rotation still work.
    const after = setup({ oauthSecret: newSecret });
    expect((await listTools(after.req, fresh.access_token)).status).toBe(200);
    expect((await listTools(after.req, tokens.access_token)).status).toBe(401);
  });

  it("checks client_id at /token when sent and logs requests without it", async () => {
    const { req } = setup();
    const { client_id, tokens } = await signIn(req);
    const refresh = (extra: Record<string, string>) =>
      req("/token", {
        method: "POST",
        body: new URLSearchParams({
          grant_type: "refresh_token",
          refresh_token: tokens.refresh_token,
          ...extra,
        }),
      });
    const wrong = await refresh({ client_id: `${client_id}x` });
    expect(wrong.status).toBe(400);
    expect((await wrong.json()).error).toBe("invalid_grant");
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await refresh({})).status).toBe(200);
    expect(log).toHaveBeenCalledWith('[oauth] refresh_token without client_id (client: "Test Client")');
    log.mockRestore();
    expect((await refresh({ client_id })).status).toBe(200);
  });
});
