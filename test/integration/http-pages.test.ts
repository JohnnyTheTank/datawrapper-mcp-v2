import { describe, expect, it } from "vitest";
import { loadConfig } from "../../src/config.js";
import { createHttpApp } from "../../src/http/app.js";
import { consentHeaders } from "../../src/http/oauth.js";
import type { LegalLinks } from "../../src/http/pages.js";

const BASE = "https://mcp.example.com";
const IMPRINT = "https://operator.example.org/imprint";

function setup(legal?: LegalLinks) {
  const config = { ...loadConfig({ ...process.env, DW_PREVIEW: "never" }), token: undefined };
  const { app } = createHttpApp(config, { publicUrl: new URL(BASE), oauthSecret: "x".repeat(40), legal });
  return (path: string, init?: RequestInit, base = BASE) => app.fetch(new Request(`${base}${path}`, init));
}

describe("hosted pages", () => {
  it("answers /healthz for any Host (platform health checks)", async () => {
    const req = setup();
    const res = await req("/healthz", { headers: { host: "10.0.0.5:3000" } }, "http://10.0.0.5:3000");
    expect(res.status).toBe(200);
    expect((await res.json()).ok).toBe(true);
  });

  it("still rejects foreign Host headers elsewhere", async () => {
    const req = setup();
    for (const path of ["/", "/privacy", "/.well-known/oauth-authorization-server"]) {
      const res = await req(path, { headers: { host: "evil.example" } }, "https://evil.example");
      expect(res.status, path).toBe(403);
    }
  });

  it("serves a privacy policy that links the imprint, with a strict CSP", async () => {
    const req = setup({ imprintUrl: IMPRINT });
    const res = await req("/privacy");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-security-policy")).toContain("default-src 'none'");
    expect(res.headers.get("x-frame-options")).toBe("DENY");
    const html = await res.text();
    expect(html).toContain("Privacy policy");
    expect(html).toContain("mcp.example.com");
    expect(html).toContain(`href="${IMPRINT}"`);
    expect(html).not.toMatch(/<script/i);
  });

  it("redirects /privacy to an external policy when PRIVACY_URL is set", async () => {
    const req = setup({ privacyUrl: "https://operator.example.org/privacy" });
    const res = await req("/privacy");
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("https://operator.example.org/privacy");
  });

  it("shows an HTML landing page for browsers and plain text otherwise", async () => {
    const req = setup({ imprintUrl: IMPRINT });
    const html = await (await req("/", { headers: { accept: "text/html" } })).text();
    expect(html).toContain(`${BASE}/mcp`);
    expect(html).toContain('href="/privacy"');
    expect(html).toContain(`href="${IMPRINT}"`);
    const text = await (await req("/")).text();
    expect(text).toContain(`MCP endpoint: ${BASE}/mcp`);
  });

  it("links privacy and imprint from the OAuth error page", async () => {
    const req = setup({ imprintUrl: IMPRINT });
    const res = await req("/authorize");
    expect(res.status).toBe(400);
    const html = await res.text();
    expect(html).toContain('href="/privacy"');
    expect(html).toContain(`href="${IMPRINT}"`);
  });

  it("omits the imprint link when none is configured", async () => {
    const req = setup();
    const html = await (await req("/privacy")).text();
    expect(html).not.toContain(">Imprint<");
  });

  it("lets the consent form redirect back to the client (CSP form-action covers the redirect)", async () => {
    const req = setup();
    const reg = await req("/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ redirect_uris: ["https://claude.ai/api/mcp/auth_callback"], client_name: "C" }),
    });
    const { client_id } = await reg.json();
    const q = new URLSearchParams({
      response_type: "code",
      client_id,
      redirect_uri: "https://claude.ai/api/mcp/auth_callback",
      code_challenge: "x".repeat(43),
      code_challenge_method: "S256",
      state: "s",
    });
    const page = await req(`/authorize?${q}`);
    expect(page.status).toBe(200);
    expect(page.headers.get("content-security-policy")).toContain("form-action 'self' https://claude.ai;");
  });

  it("builds form-action sources for loopback and custom-scheme redirects", () => {
    const csp = (u: string) => consentHeaders(u)["Content-Security-Policy"];
    expect(csp("http://127.0.0.1:8765/callback")).toContain("form-action 'self' http://127.0.0.1:8765;");
    expect(csp("com.example.app:/oauth")).toContain("form-action 'self' com.example.app:;");
  });
});
