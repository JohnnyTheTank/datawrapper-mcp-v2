import { afterEach, describe, expect, it, vi } from "vitest";

const dns = vi.hoisted(() => ({ addrs: [{ address: "160.79.104.10", family: 4 }] }));
vi.mock("node:dns/promises", () => ({ lookup: async () => dns.addrs }));

const {
  CIMD_FAILURE_TTL_MS,
  cimdTransport,
  isPrivateAddress,
  redirectMatchesClient,
  resolveClient,
  safeLookup,
} = await import("../../src/http/clients.js");
const { deriveKeys } = await import("../../src/http/crypto.js");

const keys = deriveKeys("x".repeat(40), "https://mcp.example.com");
const CLAUDE = "https://claude.ai/oauth/mcp-oauth-client-metadata";

const respond = (status: number, body: unknown) =>
  vi
    .spyOn(cimdTransport, "get")
    .mockResolvedValue({ status, text: typeof body === "string" ? body : JSON.stringify(body) });

afterEach(() => {
  vi.restoreAllMocks();
  dns.addrs = [{ address: "160.79.104.10", family: 4 }];
});

describe("client ID metadata documents", () => {
  it("falls back to the built-in claude.ai document when the fetch is refused (Cloudflare 403)", async () => {
    const get = respond(403, "forbidden");
    const client = await resolveClient(keys, CLAUDE);
    expect(client).toMatchObject({
      name: "Claude",
      kind: "cimd",
      known: true,
      host: "claude.ai",
      redirectUris: ["https://claude.ai/api/mcp/auth_callback"],
    });
    expect(get.mock.calls[0]![1]["User-Agent"]).toMatch(/^datawrapper-mcp/);
  });

  it("still rejects unknown clients whose document cannot be fetched", async () => {
    respond(403, "forbidden");
    await expect(resolveClient(keys, "https://unknown-client.example/meta.json")).rejects.toThrow(/HTTP 403/);
  });

  it("remembers a failed fetch briefly instead of fetching again", async () => {
    const url = "https://broken-client.example/meta.json";
    const get = respond(500, "oops");
    await expect(resolveClient(keys, url)).rejects.toThrow(/HTTP 500/);
    await expect(resolveClient(keys, url)).rejects.toThrow(/HTTP 500/);
    expect(get).toHaveBeenCalledTimes(1);
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(Date.now() + CIMD_FAILURE_TTL_MS + 1000);
    respond(200, {
      client_id: url,
      client_name: "Fixed",
      redirect_uris: ["https://broken-client.example/cb"],
    });
    expect((await resolveClient(keys, url)).name).toBe("Fixed");
    vi.useRealTimers();
  });

  it("uses the live document when it can be fetched, but never marks it as known", async () => {
    const url = "https://other-client.example/oauth/meta.json";
    respond(200, {
      client_id: url,
      client_name: "Other",
      redirect_uris: ["https://other-client.example/cb"],
    });
    expect(await resolveClient(keys, url)).toMatchObject({
      name: "Other",
      known: false,
      host: "other-client.example",
      redirectUris: ["https://other-client.example/cb"],
    });
  });

  it("drops redirect URIs a registration would not accept", async () => {
    const url = "https://lax-client.example/meta.json";
    respond(200, {
      client_id: url,
      redirect_uris: ["http://lax-client.example/cb", "javascript:alert(1)", "https://lax-client.example/cb"],
    });
    expect((await resolveClient(keys, url)).redirectUris).toEqual(["https://lax-client.example/cb"]);
    const none = "https://bad-client.example/meta.json";
    respond(200, { client_id: none, redirect_uris: ["http://bad-client.example/cb"] });
    await expect(resolveClient(keys, none)).rejects.toThrow(/no valid redirect_uris/);
  });

  it("refuses private IP literals before any request", async () => {
    const get = respond(200, {});
    for (const url of ["https://127.0.0.1/m.json", "https://[::1]/m.json", "https://[::ffff:a00:1]/m.json"])
      await expect(resolveClient(keys, url)).rejects.toThrow(/not publicly reachable/);
    expect(get).not.toHaveBeenCalled();
  });
});

describe("SSRF protection", () => {
  it("blocks private, reserved and IPv4-in-IPv6 ranges", () => {
    for (const ip of [
      "10.1.2.3",
      "172.20.0.1",
      "192.168.1.1",
      "100.100.0.1",
      "169.254.169.254",
      "0.0.0.0",
      "240.0.0.1",
      "::1",
      "::",
      "fdaa:0:1::3",
      "fe80::1",
      "::ffff:172.16.0.1",
      "::ffff:a9fe:a9fe",
      "64:ff9b::a00:1",
      "2002:a00:1::",
      "not-an-ip",
    ])
      expect(isPrivateAddress(ip), ip).toBe(true);
    for (const ip of ["160.79.104.10", "1.1.1.1", "2606:4700:4700::1111"])
      expect(isPrivateAddress(ip), ip).toBe(false);
  });

  it("pins the connection to the checked DNS answer (no rebinding)", async () => {
    dns.addrs = [
      { address: "1.1.1.1", family: 4 },
      { address: "10.0.0.5", family: 4 },
    ];
    const err = await new Promise((r) => safeLookup("rebind.example", {}, (e) => r(e)));
    expect(String(err)).toMatch(/not publicly reachable/);
    dns.addrs = [{ address: "1.1.1.1", family: 4 }];
    const ok = await new Promise((r) => safeLookup("ok.example", { all: true }, (e, a) => r([e, a])));
    expect(ok).toEqual([null, [{ address: "1.1.1.1", family: 4 }]]);
  });

  it("compares the redirect with the client's own domain", () => {
    const c = {
      clientId: "x",
      name: "X",
      redirectUris: [],
      kind: "cimd" as const,
      host: "claude.ai",
      known: true,
    };
    expect(redirectMatchesClient(c, "https://claude.ai/api/mcp/auth_callback")).toBe(true);
    expect(redirectMatchesClient(c, "https://app.claude.ai/cb")).toBe(true);
    expect(redirectMatchesClient(c, "https://evilclaude.ai/cb")).toBe(false);
    expect(redirectMatchesClient({ ...c, kind: "dcr", host: undefined }, "https://claude.ai/cb")).toBe(false);
  });
});
