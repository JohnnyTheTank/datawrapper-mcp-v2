import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { loadConfig } from "../../src/config.js";
import { createHttpApp, type HttpOptions } from "../../src/http/app.js";
import { formatCount, GitHubStars } from "../../src/http/github.js";
import type { LegalLinks } from "../../src/http/pages.js";
import { SITE_SCRIPT } from "../../src/http/site.js";

const BASE = "https://mcp.example.com";
const IMPRINT = "https://operator.example.org/imprint";
const HTML = { headers: { accept: "text/html" } };

function setup(legal?: LegalLinks, extra: Partial<HttpOptions> = {}) {
  const config = { ...loadConfig({ ...process.env, DW_PREVIEW: "never" }), token: undefined };
  const { app } = createHttpApp(config, {
    publicUrl: new URL(BASE),
    oauthSecret: "x".repeat(40),
    legal,
    ...extra,
  });
  return (path: string, init?: RequestInit, base = BASE) => app.fetch(new Request(`${base}${path}`, init));
}

/** A GitHubStars whose count is already loaded from a fake API. */
async function fakeStars(count: number | "fail") {
  const stars = new GitHubStars({
    fetch: (async () =>
      count === "fail"
        ? new Response("rate limited", { status: 403 })
        : Response.json({ stargazers_count: count })) as typeof fetch,
  });
  await stars.refresh();
  return stars;
}

describe("landing page", () => {
  it("has navigation, the MCP URL, a GitHub link with the star count and the real tool list", async () => {
    const req = setup({ imprintUrl: IMPRINT }, { stars: await fakeStars(1234) });
    const html = await (await req("/", HTML)).text();
    for (const anchor of ["#features", "#gallery", "#connect", "#tools", "#faq"]) {
      expect(html).toContain(`href="${anchor}"`);
      expect(html).toContain(`id="${anchor.slice(1)}"`);
    }
    expect(html).toContain('href="https://github.com/JohnnyTheTank/datawrapper-mcp-v2"');
    expect(html).toContain("1.2k");
    expect(html).toContain(`${BASE}/mcp`);
    expect(html).toContain("28 tools");
    expect(html).toContain("<code>create_chart</code>");
    expect(html).toContain('rel="icon" href="/favicon.svg"');
    expect(html).toContain(`property="og:image" content="${BASE}/assets/og.png"`);
    expect(html).toContain('href="/privacy"');
    expect(html).toContain(`href="${IMPRINT}"`);
  });

  it("leaves out the star count when GitHub is unavailable", async () => {
    const req = setup(undefined, { stars: await fakeStars("fail") });
    const html = await (await req("/", HTML)).text();
    expect(html).toContain("Star on GitHub");
    expect(html).not.toContain('class="count"');
  });

  it("allows exactly its one inline script by hash; the other pages allow none", async () => {
    const req = setup();
    const res = await req("/", HTML);
    const html = await res.text();
    // The served script is exactly SITE_SCRIPT, and the only executable script on the page.
    expect(html).toContain(`<script>${SITE_SCRIPT}</script>`);
    const lower = html.toLowerCase();
    const scriptTags = lower.split("<script").length - 1;
    const dataBlocks = lower.split('<script type="application/ld+json">').length - 1;
    expect(scriptTags - dataBlocks).toBe(1);
    const hash = createHash("sha256").update(SITE_SCRIPT).digest("base64");
    const csp = res.headers.get("content-security-policy") ?? "";
    expect(csp).toContain(`script-src 'sha256-${hash}'`);
    expect(csp).toContain("default-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    // Structured data is a data block, not a script the browser runs.
    expect(html).toContain('<script type="application/ld+json">');

    const privacy = await req("/privacy");
    expect(privacy.headers.get("content-security-policy")).not.toContain("script-src");
    expect(await privacy.text()).not.toMatch(/<script/i);
  });
});

describe("static files", () => {
  it("serves the stylesheet, images, font and icons with long-lived caching", async () => {
    const req = setup();
    const html = await (await req("/", HTML)).text();
    const css = html.match(/href="(\/assets\/site\.css\?v=[^"]+)"/)?.[1];
    expect(css).toBeDefined();
    const cases: [string, string][] = [
      [css!, "text/css"],
      ["/assets/gallery/temperature.webp", "image/webp"],
      ["/assets/fonts/schibsted-grotesk.woff2", "font/woff2"],
      ["/assets/og.png", "image/png"],
      ["/favicon.ico", "image/x-icon"],
      ["/favicon.svg", "image/svg+xml"],
      ["/apple-touch-icon.png", "image/png"],
    ];
    for (const [path, type] of cases) {
      const res = await req(path);
      expect(res.status, path).toBe(200);
      expect(res.headers.get("content-type"), path).toContain(type);
      expect(res.headers.get("cache-control"), path).toMatch(/max-age=\d+/);
    }
    expect((await req(css!)).headers.get("cache-control")).toContain("immutable");
  });

  it("versions asset URLs by content", async () => {
    const one = await (await setup()("/", HTML)).text();
    const other = await (
      await setup(undefined, {
        assets: new Map([["og.png", { body: new Uint8Array([1, 2, 3]), type: "image/png" }]]),
      })("/", HTML)
    ).text();
    const version = (html: string) => html.match(/site\.css\?v=([^"]+)"/)?.[1];
    expect(version(one)).toBeDefined();
    expect(version(one)).not.toBe(version(other));
  });

  it("answers only for known files", async () => {
    const req = setup();
    for (const path of ["/assets/nope.png", "/assets/../package.json", "/assets/%2e%2e/package.json"]) {
      expect((await req(path)).status, path).toBe(404);
    }
    const evil = await req("/favicon.ico", { headers: { host: "evil.example" } }, "https://evil.example");
    expect(evil.status).toBe(403);
  });

  it("serves a manifest, robots.txt and a sitemap", async () => {
    const req = setup();
    const manifest = await (await req("/site.webmanifest")).json();
    expect(manifest.icons).toHaveLength(2);
    expect(await (await req("/robots.txt")).text()).toContain(`Sitemap: ${BASE}/sitemap.xml`);
    const sitemap = await (await req("/sitemap.xml")).text();
    expect(sitemap).toContain(`<loc>${BASE}/</loc>`);
    expect(sitemap).toContain(`<loc>${BASE}/privacy</loc>`);
  });
});

describe("GitHub stars", () => {
  it("formats counts compactly", () => {
    expect([5, 999, 1000, 1234, 9950, 12_500].map(formatCount)).toEqual([
      "5",
      "999",
      "1k",
      "1.2k",
      "9.9k",
      "13k",
    ]);
  });

  it("keeps the last count when a refresh fails and refreshes only after the TTL", async () => {
    let now = 0;
    let calls = 0;
    let fail = false;
    const stars = new GitHubStars({
      now: () => now,
      ttlMs: 1000,
      fetch: (async () => {
        calls++;
        return fail ? new Response("", { status: 500 }) : Response.json({ stargazers_count: 42 });
      }) as typeof fetch,
    });
    expect(stars.get()).toBeUndefined(); // starts the first fetch
    await stars.refresh();
    expect(stars.get()).toBe(42);
    const before = calls;
    stars.get();
    expect(calls).toBe(before); // still fresh
    fail = true;
    now = 5000;
    stars.get();
    await stars.refresh();
    expect(stars.get()).toBe(42);
  });
});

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

  it("does not restrict form-action, so client redirect chains (www.cursor.com → cursor.com) work", async () => {
    const req = setup();
    const reg = await req("/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        redirect_uris: ["https://www.cursor.com/oauth/callback"],
        client_name: "Cursor",
      }),
    });
    const { client_id } = await reg.json();
    const q = new URLSearchParams({
      response_type: "code",
      client_id,
      redirect_uri: "https://www.cursor.com/oauth/callback",
      code_challenge: "x".repeat(43),
      code_challenge_method: "S256",
      state: "s",
    });
    const page = await req(`/authorize?${q}`);
    expect(page.status).toBe(200);
    const csp = page.headers.get("content-security-policy") ?? "";
    expect(csp).not.toContain("form-action");
    expect(csp).toContain("default-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
  });
});
