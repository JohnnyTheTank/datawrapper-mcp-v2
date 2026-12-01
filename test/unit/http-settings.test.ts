/** Environment → HTTP server settings (`httpSettings`, read once by `startHttpServer`). */
import { afterEach, describe, expect, it, vi } from "vitest";
import { httpSettings } from "../../src/http/app.js";

afterEach(() => vi.restoreAllMocks());

describe("httpSettings", () => {
  it("defaults to a loopback server on port 3000 with an ephemeral OAuth secret", () => {
    const a = httpSettings({});
    expect(a.port).toBe(3000);
    expect(a.host).toBe("127.0.0.1");
    expect(a.loopback).toBe(true);
    expect(a.publicUrl.href).toBe("http://127.0.0.1:3000/");
    expect(a.ephemeralSecret).toBe(true);
    expect(a.options.oauthSecret).toMatch(/^[\w-]{43}$/);
    expect(a.options.noAuth).toBe(false);
    expect(a.options.allowRawTokens).toBe(false);
    expect(a.options.allowedHosts).toBeUndefined();
    expect(a.options.rateLimitPerMinute).toBe(240);
    expect(a.options.trustProxyHops).toBe(0);
    expect(a.shutdownTimeoutMs).toBe(25_000);
    // A new secret per process: tokens of an earlier run are not accepted.
    expect(httpSettings({}).options.oauthSecret).not.toBe(a.options.oauthSecret);
  });

  it("a public host without OAUTH_SECRET runs without OAuth and without a stats key", () => {
    const s = httpSettings({ HOST: "0.0.0.0", PORT: "8080" });
    expect(s.loopback).toBe(false);
    expect(s.ephemeralSecret).toBe(false);
    expect(s.options.oauthSecret).toBeUndefined();
    expect(s.statsKey).toBeUndefined();
    expect(s.options.statsHandoverToken).toBeUndefined();
    // 0.0.0.0 is not a URL anyone can open.
    expect(s.publicUrl.href).toBe("http://localhost:8080/");
  });

  it("builds a valid public URL for IPv6 hosts", () => {
    expect(httpSettings({ HOST: "::1" }).publicUrl.href).toBe("http://[::1]:3000/");
    expect(httpSettings({ HOST: "::" }).publicUrl.href).toBe("http://localhost:3000/");
    expect(httpSettings({ HOST: "::" }).loopback).toBe(false);
  });

  it("an empty OAUTH_SECRET counts as unset", () => {
    expect(httpSettings({ HOST: "0.0.0.0", OAUTH_SECRET: "" }).options.oauthSecret).toBeUndefined();
    expect(httpSettings({ OAUTH_SECRET: "" }).ephemeralSecret).toBe(true);
  });

  it("MCP_AUTH=none is refused on a non-loopback host", () => {
    expect(() => httpSettings({ MCP_AUTH: "none", HOST: "0.0.0.0" })).toThrow(/loopback/);
    expect(() => httpSettings({ MCP_AUTH: "none", HOST: "192.168.1.5" })).toThrow(/loopback/);
    for (const HOST of ["127.0.0.1", "localhost", "::1"])
      expect(httpSettings({ MCP_AUTH: "none", HOST }).options.noAuth).toBe(true);
  });

  it("derives the same stats key and handover token in every process with the same secret", () => {
    const a = httpSettings({ HOST: "0.0.0.0", OAUTH_SECRET: "s1" });
    const b = httpSettings({ HOST: "0.0.0.0", OAUTH_SECRET: "s1" });
    expect(a.options.oauthSecret).toBe("s1");
    expect(a.ephemeralSecret).toBe(false);
    expect(Buffer.isBuffer(a.statsKey)).toBe(true);
    expect(a.statsKey).toEqual(b.statsKey);
    expect(a.options.statsHandoverToken).toMatch(/^[0-9a-f]{64}$/);
    expect(a.options.statsHandoverToken).toBe(b.options.statsHandoverToken);
    // The key is derived, never the secret itself.
    expect(String(a.statsKey)).not.toContain("s1");
    expect(httpSettings({ OAUTH_SECRET: "s2" }).options.statsHandoverToken).not.toBe(
      a.options.statsHandoverToken,
    );
  });

  it("accepts the handover token of a predecessor that still runs with the previous secret", () => {
    const old = httpSettings({ OAUTH_SECRET: "old" });
    const rotated = httpSettings({ OAUTH_SECRET: "new", OAUTH_SECRET_PREVIOUS: " old , older ," });
    expect(rotated.options.oauthSecretPrevious).toEqual(["old", "older"]);
    expect(rotated.options.statsHandoverTokensPrevious).toHaveLength(2);
    expect(rotated.options.statsHandoverTokensPrevious?.[0]).toBe(old.options.statsHandoverToken);
    expect(rotated.options.statsHandoverToken).not.toBe(old.options.statsHandoverToken);
  });

  it("STATS_SECRET replaces the derived key and makes previous handover tokens unnecessary", () => {
    const s = httpSettings({ OAUTH_SECRET: "new", OAUTH_SECRET_PREVIOUS: "old", STATS_SECRET: "st" });
    expect(s.statsKey).toBe("st");
    expect(s.options.statsHandoverTokensPrevious).toEqual([]);
    // Independent of OAUTH_SECRET: a rotation keeps the token.
    expect(httpSettings({ OAUTH_SECRET: "other", STATS_SECRET: "st" }).options.statsHandoverToken).toBe(
      s.options.statsHandoverToken,
    );
  });

  it("parses lists, flags and numbers", () => {
    const s = httpSettings({
      PUBLIC_URL: "https://dw.example.org/",
      ALLOW_RAW_TOKENS: "true",
      ALLOWED_HOSTS: "a.example.org, b.example.org,,",
      TRUST_PROXY_HOPS: "2",
      TRUST_CLIENT_IP_HEADER: "  Fly-Client-IP ",
      RATE_LIMIT_PER_MINUTE: "60",
      SHUTDOWN_TIMEOUT_SECONDS: "5",
      STATS_MIN_COUNTRY_USERS: "10",
      PRIVACY_URL: "https://example.org/privacy",
      IMPRINT_URL: "",
      STATS_TOKEN: "tok",
      STATS_EXCLUDE_USERS: "1, 2",
      STATS_ADMIN_USERS: "3",
    });
    expect(s.publicUrl.href).toBe("https://dw.example.org/");
    expect(s.options.publicUrl).toBe(s.publicUrl);
    expect(s.options.allowRawTokens).toBe(true);
    expect(s.options.allowedHosts).toEqual(["a.example.org", "b.example.org"]);
    expect(s.options.trustProxyHops).toBe(2);
    expect(s.options.trustClientIpHeader).toBe("Fly-Client-IP");
    expect(s.options.rateLimitPerMinute).toBe(60);
    expect(s.shutdownTimeoutMs).toBe(5000);
    expect(s.minCountryUsers).toBe(10);
    expect(s.options.legal).toEqual({ privacyUrl: "https://example.org/privacy", imprintUrl: undefined });
    expect(s.options.statsToken).toBe("tok");
    expect(s.options.statsExcludeUsers).toEqual(["1", "2"]);
    expect(s.options.statsAdminUsers).toEqual(["3"]);
    expect(httpSettings({ ALLOW_RAW_TOKENS: "1" }).options.allowRawTokens).toBe(false);
  });

  it("invalid numbers fall back with a warning instead of becoming NaN", () => {
    const warn = vi.spyOn(console, "error").mockImplementation(() => {});
    const s = httpSettings({ PORT: "0", RATE_LIMIT_PER_MINUTE: "lots", TRUST_PROXY_HOPS: "-1" });
    expect(s.port).toBe(3000);
    expect(s.options.rateLimitPerMinute).toBe(240);
    expect(s.options.trustProxyHops).toBe(0);
    expect(warn).toHaveBeenCalledTimes(3);
  });
});
