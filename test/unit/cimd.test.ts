import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("node:dns/promises", () => ({ lookup: async () => [{ address: "160.79.104.10", family: 4 }] }));

const { resolveClient } = await import("../../src/http/clients.js");
const { deriveKeys } = await import("../../src/http/crypto.js");

const keys = deriveKeys("x".repeat(40), "https://mcp.example.com");
const CLAUDE = "https://claude.ai/oauth/mcp-oauth-client-metadata";

afterEach(() => vi.unstubAllGlobals());

describe("client ID metadata documents", () => {
  it("falls back to the built-in claude.ai document when the fetch is refused (Cloudflare 403)", async () => {
    const fetchMock = vi.fn(async () => new Response("forbidden", { status: 403 }));
    vi.stubGlobal("fetch", fetchMock);
    const client = await resolveClient(keys, CLAUDE);
    expect(client).toMatchObject({
      name: "Claude",
      kind: "cimd",
      redirectUris: ["https://claude.ai/api/mcp/auth_callback"],
    });
    const init = (fetchMock.mock.calls[0] as unknown as [URL, RequestInit])[1];
    expect((init.headers as Record<string, string>)["User-Agent"]).toMatch(/^datawrapper-mcp/);
  });

  it("still rejects unknown clients whose document cannot be fetched", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("forbidden", { status: 403 })),
    );
    await expect(resolveClient(keys, "https://unknown-client.example/meta.json")).rejects.toThrow(/HTTP 403/);
  });

  it("uses the live document when it can be fetched", async () => {
    const url = "https://other-client.example/oauth/meta.json";
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          client_id: url,
          client_name: "Other",
          redirect_uris: ["https://other-client.example/cb"],
        }),
      ),
    );
    expect(await resolveClient(keys, url)).toMatchObject({
      name: "Other",
      redirectUris: ["https://other-client.example/cb"],
    });
  });
});
