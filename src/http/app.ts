/**
 * Streamable HTTP server (MCP 2026-07-28 + legacy clients) with OAuth 2.1.
 *
 *   /mcp                                         MCP endpoint (Bearer: our access token or a raw Datawrapper token)
 *   /.well-known/oauth-protected-resource/mcp    RFC 9728
 *   /.well-known/oauth-authorization-server      RFC 8414
 *   /authorize /token /register                  OAuth 2.1 AS (see oauth.ts)
 *   /server-card, /.well-known/mcp/server-card   pre-connection discovery (SEP-2127)
 *   /, /privacy                                  landing page and privacy policy
 *   /healthz                                     liveness (answers for any Host)
 */
import { createHash, randomBytes } from "node:crypto";
import { serve } from "@hono/node-server";
import {
  type AuthInfo,
  createMcpHandler,
  getOAuthProtectedResourceMetadataUrl,
  OAuthError,
  OAuthErrorCode,
  oauthMetadataResponse,
  originValidationResponse,
  requireBearerAuth,
} from "@modelcontextprotocol/server";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import type { Config } from "../config.js";
import { createServer, SERVER_NAME } from "../server.js";
import { deriveKeys, looksLikeJwe } from "./crypto.js";
import { clientIp, isAnthropicEgress } from "./ip.js";
import {
  ACCESS_TTL,
  authorizationServerMetadata,
  mountOAuth,
  type OAuthOptions,
  SCOPE,
  verifyAccessToken,
} from "./oauth.js";
import { homePage, type LegalLinks, privacyPage } from "./pages.js";

export interface HttpOptions {
  publicUrl: URL;
  oauthSecret?: string;
  /**
   * Accept raw Datawrapper API tokens as Bearer. Off by default: forwarding a client's token
   * upstream is token passthrough (forbidden by the MCP auth spec) and blocks directory listing.
   * Only for private deployments.
   */
  allowRawTokens?: boolean;
  /** Extra allowed Host header values (reverse proxies). */
  allowedHosts?: string[];
  rateLimitPerMinute?: number;
  /** Number of trusted reverse proxies appending to X-Forwarded-For (0 = use the socket address). */
  trustProxyHops?: number;
  /** Local single-user mode: no bearer required, the server's own DATAWRAPPER_API_KEY is used. Loopback only. */
  noAuth?: boolean;
  /** Operator's legal pages (privacy policy, imprint), linked from every HTML page. */
  legal?: LegalLinks;
  fetch?: typeof fetch;
}

/** Simple per-key token bucket. */
class RateLimiter {
  private buckets = new Map<string, { tokens: number; ts: number }>();
  constructor(private perMinute: number) {}
  take(key: string): boolean {
    const now = Date.now();
    const b = this.buckets.get(key) ?? { tokens: this.perMinute, ts: now };
    b.tokens = Math.min(this.perMinute, b.tokens + ((now - b.ts) / 60_000) * this.perMinute);
    b.ts = now;
    if (b.tokens < 1) {
      this.buckets.set(key, b);
      return false;
    }
    b.tokens -= 1;
    this.buckets.set(key, b);
    if (this.buckets.size > 10_000) this.buckets.delete(this.buckets.keys().next().value!);
    return true;
  }
}

export function createHttpApp(config: Config, opts: HttpOptions) {
  const base = new URL(opts.publicUrl.href.replace(/\/$/, ""));
  const resourceUrl = new URL(`${base.href.replace(/\/$/, "")}/mcp`);
  const metadataUrl = getOAuthProtectedResourceMetadataUrl(resourceUrl);
  const oauth: OAuthOptions | undefined = opts.oauthSecret
    ? {
        keys: deriveKeys(opts.oauthSecret, base.href.replace(/\/$/, "")),
        baseUrl: base,
        resourceUrl,
        fetch: opts.fetch,
        apiBaseUrl: config.baseUrl,
        legal: opts.legal,
      }
    : undefined;
  const allowRaw = opts.allowRawTokens ?? false;
  const trustProxyHops = opts.trustProxyHops ?? 0;
  const limiter = new RateLimiter(opts.rateLimitPerMinute ?? 240);
  const allowedHosts = [base.hostname, "localhost", "127.0.0.1", ...(opts.allowedHosts ?? [])];

  const handler = createMcpHandler(
    (ctx) =>
      createServer(
        {
          config,
          tokenFor: (c) => (c.authInfo?.extra?.datawrapperToken as string | undefined) ?? config.token,
          fetch: opts.fetch,
        },
        ctx,
      ),
    { onerror: (e) => console.error(`[mcp] ${e.message}`) },
  );

  const gate = requireBearerAuth({
    verifier: {
      async verifyAccessToken(token: string): Promise<AuthInfo> {
        if (oauth && looksLikeJwe(token)) {
          try {
            const at = await verifyAccessToken(oauth, token);
            return {
              token,
              clientId: at.cid,
              scopes: [SCOPE],
              expiresAt: at.exp,
              resource: new URL(at.aud),
              extra: { datawrapperToken: at.dwt, userId: at.sub },
            };
          } catch {
            throw new OAuthError(OAuthErrorCode.InvalidToken, "Invalid or expired access token");
          }
        }
        if (allowRaw && /^[A-Za-z0-9]{20,}$/.test(token)) {
          // A Datawrapper API token used directly; Datawrapper validates it on first use.
          return {
            token,
            clientId: "raw-datawrapper-token",
            scopes: [SCOPE],
            expiresAt: Math.floor(Date.now() / 1000) + ACCESS_TTL,
            resource: resourceUrl,
            extra: { datawrapperToken: token },
          };
        }
        throw new OAuthError(OAuthErrorCode.InvalidToken, "Unrecognised bearer token");
      },
    },
    requiredScopes: [SCOPE],
    resourceMetadataUrl: metadataUrl,
    expectedResource: resourceUrl,
  });

  const app = new Hono();

  // Liveness for platform health checks, which do not send our public Host header.
  app.get("/healthz", (c) => c.json({ ok: true, version: config.version }));

  app.use("*", async (c, next) => {
    // DNS-rebinding protection: only answer for our own host names.
    const hostHeader = c.req.header("host") ?? new URL(c.req.url).host;
    const hostname = hostHeader
      .replace(/:\d+$/, "")
      .replace(/^\[|\]$/g, "")
      .toLowerCase();
    if (!allowedHosts.includes(hostname))
      return c.json({ error: "invalid_host", error_description: `Host ${hostname} not allowed` }, 403);
    await next();
    c.header("X-Content-Type-Options", "nosniff");
  });

  const serverCard = {
    $schema: "https://static.modelcontextprotocol.io/schemas/server-card/v1.json",
    name: "io.github.JohnnyTheTank/datawrapper-mcp-v2",
    title: "Datawrapper MCP V2",
    description: "Create, style, preview and publish Datawrapper charts, maps and tables.",
    version: config.version,
    websiteUrl: "https://github.com/JohnnyTheTank/datawrapper-mcp-v2",
    supportedProtocolVersions: ["2026-07-28", "2025-11-25", "2025-06-18"],
    remotes: [
      {
        type: "streamable-http",
        url: resourceUrl.href,
        ...(oauth ? { authorization: { type: "oauth2" } } : {}),
      },
    ],
  };
  app.get("/server-card", (c) => c.json(serverCard));
  app.get("/.well-known/mcp/server-card", (c) => c.json(serverCard));
  app.get("/mcp/server-card", (c) => c.json(serverCard));

  // RFC 9728 / RFC 8414 documents (+ CORS) via the SDK helper.
  app.on(["GET", "OPTIONS"], "/.well-known/*", (c) => {
    if (!oauth) {
      return c.json({
        resource: resourceUrl.href,
        bearer_methods_supported: ["header"],
        resource_name: "Datawrapper MCP V2",
      });
    }
    const res = oauthMetadataResponse(c.req.raw, {
      oauthMetadata: authorizationServerMetadata(oauth),
      resourceServerUrl: resourceUrl,
      scopesSupported: [SCOPE],
      resourceName: "Datawrapper MCP V2",
      serviceDocumentationUrl: new URL("https://github.com/JohnnyTheTank/datawrapper-mcp-v2#readme"),
    });
    return res ?? c.notFound();
  });

  // OAuth endpoints: small bodies and a per-client-IP limit (they validate tokens against Datawrapper).
  const authLimiter = new RateLimiter(30);
  const anthropicLimiter = new RateLimiter(600);
  app.use("/authorize", bodyLimit({ maxSize: 16 * 1024 }));
  app.use("/token", bodyLimit({ maxSize: 16 * 1024 }));
  app.use("/register", bodyLimit({ maxSize: 16 * 1024 }));
  app.on("POST", ["/authorize", "/token", "/register"], async (c, next) => {
    const ip = clientIp(c, trustProxyHops);
    const allowed = isAnthropicEgress(ip)
      ? anthropicLimiter.take(`${c.req.path}:anthropic`)
      : authLimiter.take(`${c.req.path}:${ip}`);
    if (!allowed) {
      return c.json(
        { error: "slow_down", error_description: "Too many requests; try again in a minute." },
        429,
        { "Retry-After": "60" },
      );
    }
    await next();
  });
  if (oauth) mountOAuth(app, oauth);

  app.all("/mcp", async (c) => {
    const req = c.req.raw;
    const badOrigin = originValidationResponse(req, [
      base.hostname,
      "localhost",
      "127.0.0.1",
      ...(opts.allowedHosts ?? []),
    ]);
    if (badOrigin) return badOrigin;
    if (opts.noAuth) return handler.fetch(req);
    const auth = await gate(req);
    if (auth instanceof Response) return auth;
    const key = createHash("sha256").update(auth.token).digest("hex").slice(0, 32);
    if (!limiter.take(key))
      return c.json({ error: "rate_limited", error_description: "Too many requests; slow down." }, 429, {
        "Retry-After": "10",
      });
    return handler.fetch(req, { authInfo: auth });
  });

  const pageHeaders = {
    "X-Frame-Options": "DENY",
    "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'",
    "Referrer-Policy": "no-referrer",
  };
  app.get("/", (c) =>
    c.req.header("accept")?.includes("text/html")
      ? c.html(
          homePage({ mcpUrl: resourceUrl.href, version: config.version, legal: opts.legal }),
          200,
          pageHeaders,
        )
      : c.text(
          `${SERVER_NAME} MCP server ${config.version}\nMCP endpoint: ${resourceUrl.href}\nDocs: https://github.com/JohnnyTheTank/datawrapper-mcp-v2\n`,
        ),
  );
  app.get("/privacy", (c) => {
    const external = opts.legal?.privacyUrl;
    if (external && !external.startsWith("/")) return c.redirect(external, 302);
    return c.html(privacyPage({ host: base.host, legal: opts.legal }), 200, pageHeaders);
  });

  return { app, handler, resourceUrl };
}

export async function startHttpServer(config: Config): Promise<void> {
  const port = Number(process.env.PORT ?? 3000);
  const host = process.env.HOST ?? "127.0.0.1";
  const publicUrl = new URL(
    process.env.PUBLIC_URL ?? `http://${host === "0.0.0.0" ? "localhost" : host}:${port}`,
  );
  const loopback = ["127.0.0.1", "localhost", "::1"].includes(host);
  let oauthSecret = process.env.OAUTH_SECRET;
  if (!oauthSecret && loopback) {
    oauthSecret = randomBytes(32).toString("base64url");
    console.error(
      "[datawrapper-mcp] OAUTH_SECRET not set — using an ephemeral secret (local only; tokens are invalid after a restart).",
    );
  } else if (!oauthSecret) {
    console.error(
      "[datawrapper-mcp] OAUTH_SECRET not set — OAuth is disabled; clients must send a Datawrapper token as Bearer.",
    );
  }
  const noAuth = process.env.MCP_AUTH === "none";
  if (noAuth && !loopback) {
    throw new Error("MCP_AUTH=none is only allowed when HOST is a loopback address.");
  }
  if (noAuth)
    console.error(
      "[datawrapper-mcp] MCP_AUTH=none — local single-user mode, using DATAWRAPPER_API_KEY for every request.",
    );
  const { app } = createHttpApp(config, {
    noAuth,
    publicUrl,
    oauthSecret,
    allowRawTokens: process.env.ALLOW_RAW_TOKENS === "true",
    trustProxyHops: Number(process.env.TRUST_PROXY_HOPS ?? 0),
    allowedHosts: process.env.ALLOWED_HOSTS?.split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    rateLimitPerMinute: Number(process.env.RATE_LIMIT_PER_MINUTE ?? 240),
    legal: {
      privacyUrl: process.env.PRIVACY_URL || undefined,
      imprintUrl: process.env.IMPRINT_URL || undefined,
    },
  });
  serve({ fetch: app.fetch, port, hostname: host }, () => {
    console.error(
      `[datawrapper-mcp] ${config.version} listening on http://${host}:${port} — public URL ${publicUrl.href}mcp`,
    );
  });
}
