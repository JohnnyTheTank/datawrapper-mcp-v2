/**
 * Streamable HTTP server (MCP 2026-07-28 + legacy clients) with OAuth 2.1.
 *
 *   /mcp                                         MCP endpoint (Bearer: our access token or a raw Datawrapper token)
 *   /.well-known/oauth-protected-resource/mcp    RFC 9728
 *   /.well-known/oauth-authorization-server      RFC 8414
 *   /authorize /token /register                  OAuth 2.1 AS (see oauth.ts)
 *   /server-card, /.well-known/mcp/server-card   pre-connection discovery (SEP-2127)
 *   /, /privacy                                  landing page and privacy policy
 *   /assets/*, /favicon.*, /robots.txt, ...      static files of the pages (public/)
 *   /stats                                       anonymous daily usage counts (Bearer STATS_TOKEN)
 *   /healthz                                     liveness (answers for any Host)
 */
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { dirname, resolve } from "node:path";
import { serve } from "@hono/node-server";
import {
  type AuthInfo,
  createMcpHandler,
  DEFAULT_MAX_REQUEST_BODY_SIZE,
  getOAuthProtectedResourceMetadataUrl,
  OAuthError,
  OAuthErrorCode,
  oauthMetadataResponse,
  originValidationResponse,
  requireBearerAuth,
} from "@modelcontextprotocol/server";
import { Hono, type MiddlewareHandler } from "hono";
import { bodyLimit } from "hono/body-limit";
import type { Config } from "../config.js";
import { createServer, SERVER_NAME } from "../server.js";
import { type Asset, loadAssets } from "./assets.js";
import { deriveKeys, looksLikeJwe } from "./crypto.js";
import { type CountryLookup, loadCountryLookup } from "./geo.js";
import { GitHubStars } from "./github.js";
import { HOME_CSS, homePage } from "./home.js";
import { clientIp, isAnthropicEgress } from "./ip.js";
import {
  ACCESS_TTL,
  authorizationServerMetadata,
  mountOAuth,
  type OAuthOptions,
  SCOPE,
  tokenGrantUser,
  verifyAccessToken,
} from "./oauth.js";
import { type LegalLinks, privacyPage } from "./pages.js";
import { ipRateKey, RateLimiter } from "./rate-limit.js";
import { type DrainableServer, gracefulShutdown } from "./shutdown.js";
import { pageCsp, SITE_CSS, setAssetVersion } from "./site.js";
import { handOver, importLegacyCounts, UsageStats } from "./stats.js";
import { statsStoreFromEnv } from "./stats-store.js";
import { loadToolCatalog, type ToolCatalog } from "./tool-catalog.js";

export interface HttpOptions {
  publicUrl: URL;
  oauthSecret?: string;
  /** Earlier secrets: tokens and client ids sealed with them stay valid; new ones use `oauthSecret`. */
  oauthSecretPrevious?: string[];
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
  /** A header the platform in front sets to the client's address on every request (Fly: Fly-Client-IP). */
  trustClientIpHeader?: string;
  /** Local single-user mode: no bearer required, the server's own DATAWRAPPER_API_KEY is used. Loopback only. */
  noAuth?: boolean;
  /** Operator's legal pages (privacy policy, imprint), linked from every HTML page. */
  legal?: LegalLinks;
  /** Anonymous daily usage counts (see stats.ts). */
  stats?: UsageStats;
  /** Datawrapper user ids whose requests are left out of the usage counts. */
  statsExcludeUsers?: string[];
  /** Datawrapper user ids counted as admins (the operator's own): reported with and without them. */
  statsAdminUsers?: string[];
  /** Offline IP → country lookup for the statistics. */
  countryLookup?: CountryLookup;
  /** GitHub star count for the landing page; without it the page shows no count. */
  stars?: GitHubStars;
  /** Static files of the pages; defaults to the package's public/ folder. */
  assets?: Map<string, Asset>;
  /** Bearer token for GET /stats; the endpoint is off without it. */
  statsToken?: string;
  /**
   * Bearer token for POST /stats/handover, where a process that shuts down sends its counts to
   * its successor. Off without it and with a store that all processes share.
   */
  statsHandoverToken?: string;
  /** Further handover tokens to accept: those of a predecessor that still ran with an earlier secret. */
  statsHandoverTokensPrevious?: string[];
  fetch?: typeof fetch;
  /** Largest accepted `/mcp` request body in bytes (default `MCP_BODY_LIMIT`). */
  mcpBodyLimit?: number;
}

/**
 * The MCP handler's own body cap (the SDK default, 4 MiB). The handler gets the same value, so the
 * app's 413 and the handler agree and no body the handler would refuse is ever parsed.
 */
export const MCP_BODY_LIMIT = DEFAULT_MAX_REQUEST_BODY_SIZE;

/** The JSON body of a POST, read from a clone (undefined when there is none or it is not valid JSON). */
async function jsonBody(req: Request): Promise<unknown> {
  if (req.method !== "POST" || !req.headers.get("content-type")?.includes("json")) return undefined;
  try {
    return (await req.clone().json()) as unknown;
  } catch {
    return undefined;
  }
}

/** Names of the tools called in a parsed JSON-RPC POST body (single message or batch). */
function calledTools(body: unknown): string[] {
  return (Array.isArray(body) ? body : [body])
    .filter((m) => m?.method === "tools/call" && typeof m.params?.name === "string")
    .map((m) => String(m.params.name));
}

function sameSecret(a: string, b: string): boolean {
  const h = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(h(a), h(b));
}

export function createHttpApp(config: Config, opts: HttpOptions) {
  const base = new URL(opts.publicUrl.href.replace(/\/$/, ""));
  const resourceUrl = new URL(`${base.href.replace(/\/$/, "")}/mcp`);
  const metadataUrl = getOAuthProtectedResourceMetadataUrl(resourceUrl);
  const trustProxyHops = opts.trustProxyHops ?? 0;
  /** Country of the caller's IP; undefined for Anthropic's egress, which does not reflect the user. */
  const countryOf = (c: Parameters<typeof clientIp>[0]) => {
    if (!opts.countryLookup) return undefined;
    const ip = clientIp(c, trustProxyHops, opts.trustClientIpHeader);
    return isAnthropicEgress(ip) ? undefined : opts.countryLookup(ip);
  };
  const oauth: OAuthOptions | undefined = opts.oauthSecret
    ? {
        keys: deriveKeys(opts.oauthSecret, base.href.replace(/\/$/, ""), opts.oauthSecretPrevious),
        baseUrl: base,
        resourceUrl,
        fetch: opts.fetch,
        apiBaseUrl: config.baseUrl,
        legal: opts.legal,
        countryOf,
      }
    : undefined;
  const allowRaw = opts.allowRawTokens ?? false;
  const limiter = new RateLimiter(opts.rateLimitPerMinute ?? 240);
  // Loopback names are served only by a local server: a public one answers for its own names.
  const bare = (h: string) => h.replace(/^\[|\]$/g, "").toLowerCase();
  const loopbackNames = ["localhost", "127.0.0.1", "::1"];
  const localNames = loopbackNames.includes(bare(base.hostname)) ? loopbackNames : [];
  const allowedHosts = [bare(base.hostname), ...localNames, ...(opts.allowedHosts ?? []).map(bare)];
  // Origin headers write IPv6 hosts in brackets.
  const allowedOrigins = [...new Set(allowedHosts.flatMap((h) => (h.includes(":") ? [h, `[${h}]`] : [h])))];

  // One body limit for the app's bodyLimit and the handler's own read.
  const mcpBodyLimit = opts.mcpBodyLimit ?? MCP_BODY_LIMIT;
  const handler = createMcpHandler(
    (ctx) =>
      createServer(
        {
          config,
          // The server's own token only serves unauthenticated local mode; every other caller uses
          // the token from its verified bearer, never the operator's.
          tokenFor: (c) =>
            opts.noAuth ? config.token : (c.authInfo?.extra?.datawrapperToken as string | undefined),
          fetch: opts.fetch,
        },
        ctx,
      ),
    { onerror: (e) => console.error(`[mcp] ${e.message}`), maxRequestBodySize: mcpBodyLimit },
  );

  const statsExclude = new Set(opts.statsExcludeUsers ?? []);
  const statsAdmins = new Set(opts.statsAdminUsers ?? []);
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
              extra: { datawrapperToken: at.dwt, userId: at.sub, clientName: at.cnm, country: at.ctry },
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
            extra: { datawrapperToken: token, clientName: "Datawrapper token" },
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
  // Browsers remember to use https only when the public URL is https (not on plain-http local servers).
  const hsts = base.protocol === "https:" ? "max-age=31536000; includeSubDomains" : undefined;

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
    if (hsts) c.header("Strict-Transport-Security", hsts);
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

  // OAuth endpoints: small bodies and a per-client-IP limit (they validate tokens against Datawrapper,
  // and GET /authorize with a new https client_id fetches its metadata document).
  const authLimiter = new RateLimiter(30);
  const anthropicLimiter = new RateLimiter(600);
  // Anyone who can make Anthropic's backend send requests can drain the shared bucket with any
  // body. A code or refresh token this server sealed that finds it empty is counted per
  // Datawrapper user instead, so token exchange and refresh keep working for claude.ai users.
  const anthropicGrantLimiter = new RateLimiter(30);
  app.use("/authorize", bodyLimit({ maxSize: 16 * 1024 }));
  app.use("/token", bodyLimit({ maxSize: 16 * 1024 }));
  app.use("/register", bodyLimit({ maxSize: 16 * 1024 }));
  const limitAuth: MiddlewareHandler = async (c, next) => {
    const ip = clientIp(c, trustProxyHops, opts.trustClientIpHeader);
    const route = `${c.req.method} ${c.req.path}`;
    const anthropic = isAnthropicEgress(ip);
    let allowed = anthropic
      ? anthropicLimiter.take(`${route}:anthropic`)
      : authLimiter.take(`${route}:${ipRateKey(ip)}`);
    if (!allowed && anthropic && oauth && route === "POST /token") {
      const user = await tokenGrantUser(oauth, c);
      allowed = user !== undefined && anthropicGrantLimiter.take(`dw:${user}`);
    }
    if (!allowed) {
      return c.json(
        { error: "slow_down", error_description: "Too many requests; try again in a minute." },
        429,
        { "Retry-After": "60" },
      );
    }
    await next();
  };
  app.on("POST", ["/authorize", "/token", "/register"], limitAuth);
  app.get("/authorize", limitAuth);
  if (oauth) mountOAuth(app, oauth);

  const limitText =
    mcpBodyLimit >= 1024 * 1024
      ? `${Math.round(mcpBodyLimit / 1024 / 1024)} MB`
      : `${Math.round(mcpBodyLimit / 1024)} KB`;
  // Origin, bearer token and rate limit need only the headers: they are checked before the body
  // limit, which reads a body sent without Content-Length into memory to measure it.
  const mcpAuth = new WeakMap<object, { auth: AuthInfo; key: string }>();
  app.use("/mcp", async (c, next) => {
    const req = c.req.raw;
    const badOrigin = originValidationResponse(req, allowedOrigins);
    if (badOrigin) return badOrigin;
    if (!opts.noAuth) {
      const auth = await gate(req);
      if (auth instanceof Response) return auth;
      const key = createHash("sha256").update(auth.token).digest("hex").slice(0, 32);
      // Per user where the token names one: a refreshed token is a new string, not a new allowance.
      if (!limiter.take(auth.extra?.userId ? `dw:${auth.extra.userId}` : key))
        return c.json({ error: "rate_limited", error_description: "Too many requests; slow down." }, 429, {
          "Retry-After": "10",
        });
      mcpAuth.set(c, { auth, key });
    }
    await next();
  });
  app.use(
    "/mcp",
    bodyLimit({
      maxSize: mcpBodyLimit,
      onError: (c) =>
        c.json(
          {
            jsonrpc: "2.0",
            id: null,
            error: {
              code: -32600,
              message: `Request body larger than ${limitText}. Send less inline data (aggregate it, or pass data.external_url).`,
            },
          },
          413,
        ),
    }),
  );
  app.all("/mcp", async (c) => {
    const req = c.req.raw;
    const checked = mcpAuth.get(c);
    if (!checked) {
      // Only the local single-user mode has no checked bearer; anywhere else that is a wiring error.
      if (opts.noAuth) return handler.fetch(req);
      return c.json({ error: "invalid_token", error_description: "Missing bearer token" }, 401);
    }
    const { auth, key } = checked;
    const extra = auth.extra ?? {};
    // Parsed once, within the handler's body limit: the statistics read it and the handler gets it.
    let parsedBody: unknown;
    if (opts.stats && !(extra.userId && statsExclude.has(String(extra.userId)))) {
      parsedBody = await jsonBody(req);
      opts.stats.record({
        userKey: extra.userId ? `dw:${extra.userId}` : `token:${key}`,
        client: extra.clientName as string | undefined,
        // Tokens issued before statistics existed carry no country: fall back to the request IP.
        country: (extra.country as string | undefined) ?? countryOf(c),
        tools: calledTools(parsedBody),
        admin: !!extra.userId && statsAdmins.has(String(extra.userId)),
      });
    }
    return handler.fetch(req, { authInfo: auth, parsedBody });
  });

  const pageHeaders = (script = false) => ({
    "X-Frame-Options": "DENY",
    "Content-Security-Policy": pageCsp(script),
    "Referrer-Policy": "no-referrer",
  });

  // Static files: everything is in memory; versioned /assets/ URLs are cached for a year.
  const assets = opts.assets ?? loadAssets(config.publicDir);
  const stylesheet = SITE_CSS + HOME_CSS;
  const contentHash = createHash("sha256").update(stylesheet);
  for (const [path, file] of assets) contentHash.update(path).update(file.body);
  setAssetVersion(contentHash.digest("base64url").slice(0, 12));
  const forever = "public, max-age=31536000, immutable";
  const oneDay = "public, max-age=86400";
  app.get("/assets/site.css", (c) =>
    c.body(stylesheet, 200, { "Content-Type": "text/css; charset=utf-8", "Cache-Control": forever }),
  );
  app.get("/assets/*", (c) => {
    const file = assets.get(c.req.path.slice("/assets/".length));
    if (!file) return c.notFound();
    return c.body(file.body, 200, { "Content-Type": file.type, "Cache-Control": forever });
  });
  for (const name of ["favicon.ico", "favicon.svg", "apple-touch-icon.png"]) {
    app.get(`/${name}`, (c) => {
      const file = assets.get(name);
      if (!file) return c.notFound();
      return c.body(file.body, 200, { "Content-Type": file.type, "Cache-Control": oneDay });
    });
  }
  app.get("/site.webmanifest", (c) =>
    c.body(
      JSON.stringify({
        name: "Datawrapper MCP",
        short_name: "Datawrapper MCP",
        start_url: "/",
        display: "browser",
        background_color: "#f4f7f8",
        theme_color: "#15607a",
        icons: [
          { src: "/assets/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "/assets/icon-512.png", sizes: "512x512", type: "image/png" },
        ],
      }),
      200,
      { "Content-Type": "application/manifest+json", "Cache-Control": oneDay },
    ),
  );
  const origin = base.href.replace(/\/$/, "");
  app.get("/robots.txt", (c) =>
    c.text(
      `User-agent: *\nAllow: /\nDisallow: /authorize\nDisallow: /mcp\nSitemap: ${origin}/sitemap.xml\n`,
      200,
      {
        "Cache-Control": oneDay,
      },
    ),
  );
  app.get("/sitemap.xml", (c) =>
    c.body(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${origin}/</loc></url>${opts.legal?.privacyUrl ? "" : `<url><loc>${origin}/privacy</loc></url>`}</urlset>\n`,
      200,
      { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": oneDay },
    ),
  );

  // The landing page lists the server's real tools, fetched once through the handler (no network).
  let toolCatalog: Promise<ToolCatalog | undefined> | undefined;
  const tools = () => {
    toolCatalog ??= loadToolCatalog((req) => handler.fetch(req)).catch((e) => {
      console.error(`[pages] could not list tools: ${(e as Error).message}`);
      toolCatalog = undefined;
      return undefined;
    });
    return toolCatalog;
  };

  app.get("/", async (c) =>
    c.req.header("accept")?.includes("text/html")
      ? c.html(
          homePage({
            baseUrl: origin,
            mcpUrl: resourceUrl.href,
            stars: opts.stars?.get(),
            tools: await tools(),
            legal: opts.legal,
          }),
          200,
          pageHeaders(true),
        )
      : c.text(
          `${SERVER_NAME} MCP server ${config.version}\nMCP endpoint: ${resourceUrl.href}\nDocs: https://github.com/JohnnyTheTank/datawrapper-mcp-v2\n`,
        ),
  );
  app.get("/privacy", (c) => {
    const external = opts.legal?.privacyUrl;
    if (external && !external.startsWith("/")) return c.redirect(external, 302);
    return c.html(
      privacyPage({ host: base.host, legal: opts.legal, stars: opts.stars?.get() }),
      200,
      pageHeaders(),
    );
  });

  app.get("/stats", async (c) => {
    const auth = c.req.header("authorization") ?? "";
    if (!opts.stats || !opts.statsToken) return c.notFound();
    if (!auth.startsWith("Bearer ") || !sameSecret(auth.slice(7).trim(), opts.statsToken))
      return c.json({ error: "unauthorized" }, 401, { "WWW-Authenticate": "Bearer" });
    const days = Number(c.req.query("days") ?? 30);
    let report: Awaited<ReturnType<UsageStats["report"]>>;
    let months: Awaited<ReturnType<UsageStats["reportMonths"]>>;
    try {
      [report, months] = await Promise.all([
        opts.stats.report(Number.isFinite(days) ? days : 30),
        opts.stats.reportMonths(),
      ]);
    } catch (e) {
      // Partial counts would replace complete ones at the collector: report nothing instead.
      console.error(`[stats] ${opts.stats.store.label} failed: ${(e as Error).message}`);
      return c.json({ error: "stats_store_unavailable" }, 503, {
        "Retry-After": "60",
        "Cache-Control": "no-store",
      });
    }
    return c.json(
      {
        timezone: "UTC",
        note: "Counts only. users = distinct users per day; countries and clients count distinct users; countries with fewer users than minCountryUsers are merged into 'other'. excludingAdmins = the same without the operator's own accounts. months = distinct users per month.",
        minCountryUsers: opts.stats.minCountryUsers,
        instance: opts.stats.instance,
        startedAt: opts.stats.startedAt,
        // true: the counts cover all server processes (shared store). false: this process and
        // the earlier ones in `includes`, whose counts were handed over to it.
        merged: opts.stats.store.durable,
        includes: opts.stats.includes,
        days: report.map(({ date, stats }) => ({ date, ...stats })),
        months,
      },
      200,
      { "Cache-Control": "no-store" },
    );
  });

  // A process that shuts down sends its counts here; the platform routes the request to its
  // successor (the old machine no longer receives requests when it gets the signal).
  // The token is checked before the body limit, so only the predecessor's body is ever read.
  app.use("/stats/handover", async (c, next) => {
    if (!opts.stats || !opts.statsHandoverToken || opts.stats.store.durable) return c.notFound();
    const auth = c.req.header("authorization") ?? "";
    const sent = auth.startsWith("Bearer ") ? auth.slice(7).trim() : undefined;
    const accepted = [opts.statsHandoverToken, ...(opts.statsHandoverTokensPrevious ?? [])];
    // Every candidate is compared, so the time taken does not tell which one matched.
    const ok = sent !== undefined && accepted.map((t) => sameSecret(sent, t)).some(Boolean);
    if (!ok) return c.json({ error: "unauthorized" }, 401, { "WWW-Authenticate": "Bearer" });
    await next();
  });
  app.use("/stats/handover", bodyLimit({ maxSize: 64 * 1024 * 1024 }));
  app.post("/stats/handover", async (c) => {
    const stats = opts.stats;
    if (!stats) return c.notFound();
    let body: unknown;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: "invalid_json" }, 400);
    }
    if ((body as { from?: unknown } | null)?.from === stats.instance)
      return c.json({ error: "same_instance" }, 409); // no successor: the request came back
    try {
      const objects = await stats.absorb(body);
      console.error(
        `[stats] took over ${objects} object(s) from instance ${String((body as { from: string }).from).slice(0, 8)}`,
      );
      return c.json({ instance: stats.instance, objects }, 200, { "Cache-Control": "no-store" });
    } catch (e) {
      return c.json({ error: (e as Error).message }, 400);
    }
  });

  return { app, handler, resourceUrl };
}

/** Reads a whole-number env setting; an invalid value warns and falls back instead of becoming NaN. */
export function intEnv(
  name: string,
  fallback: number,
  min = 0,
  env: NodeJS.ProcessEnv = process.env,
): number {
  const raw = env[name]?.trim();
  if (!raw) return fallback;
  const n = Number(raw);
  if (Number.isInteger(n) && n >= min) return n;
  console.error(
    `[datawrapper-mcp] ${name}=${JSON.stringify(raw)} is not a whole number >= ${min}; using ${fallback}.`,
  );
  return fallback;
}

const idList = (raw: string | undefined) =>
  (raw ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

/** Everything `startHttpServer` reads from the environment, without side effects (testable). */
export interface HttpSettings {
  port: number;
  host: string;
  publicUrl: URL;
  /** HOST is a loopback address (only then are MCP_AUTH=none and an ephemeral secret allowed). */
  loopback: boolean;
  /** No OAUTH_SECRET on a loopback host: a random one was generated for this process. */
  ephemeralSecret: boolean;
  /** Key of the usage statistics' user hashes (STATS_SECRET, else derived from OAUTH_SECRET). */
  statsKey?: string | Buffer;
  minCountryUsers: number;
  shutdownTimeoutMs: number;
  /** Options for `createHttpApp`, apart from the parts with side effects (stats, stars, geo lookup). */
  options: Omit<HttpOptions, "stats" | "stars" | "countryLookup">;
}

const handoverToken = (key: string | Buffer) =>
  createHmac("sha256", key).update("datawrapper-mcp/stats/handover/v1").digest("hex");
const derivedStatsKey = (secret: string) =>
  createHmac("sha256", secret).update("datawrapper-mcp/stats/v1").digest();

export function httpSettings(env: NodeJS.ProcessEnv = process.env): HttpSettings {
  const port = intEnv("PORT", 3000, 1, env);
  const host = env.HOST ?? "127.0.0.1";
  // A wildcard address is not a URL anyone can open; an IPv6 literal needs brackets.
  const urlHost = host === "0.0.0.0" || host === "::" ? "localhost" : host.includes(":") ? `[${host}]` : host;
  const publicUrl = new URL(env.PUBLIC_URL ?? `http://${urlHost}:${port}`);
  const loopback = ["127.0.0.1", "localhost", "::1"].includes(host);
  let oauthSecret = env.OAUTH_SECRET || undefined;
  const ephemeralSecret = !oauthSecret && loopback;
  if (ephemeralSecret) oauthSecret = randomBytes(32).toString("base64url");
  const noAuth = env.MCP_AUTH === "none";
  if (noAuth && !loopback) {
    throw new Error("MCP_AUTH=none is only allowed when HOST is a loopback address.");
  }
  // The same key in every process, so a user is recognised after a restart.
  const statsKey: string | Buffer | undefined =
    env.STATS_SECRET || (oauthSecret ? derivedStatsKey(oauthSecret) : undefined);
  const previousSecrets = idList(env.OAUTH_SECRET_PREVIOUS);
  return {
    port,
    host,
    publicUrl,
    loopback,
    ephemeralSecret,
    statsKey,
    minCountryUsers: intEnv("STATS_MIN_COUNTRY_USERS", 5, 0, env),
    shutdownTimeoutMs: intEnv("SHUTDOWN_TIMEOUT_SECONDS", 25, 0, env) * 1000,
    options: {
      noAuth,
      publicUrl,
      oauthSecret,
      oauthSecretPrevious: previousSecrets,
      allowRawTokens: env.ALLOW_RAW_TOKENS === "true",
      trustProxyHops: intEnv("TRUST_PROXY_HOPS", 0, 0, env),
      trustClientIpHeader: env.TRUST_CLIENT_IP_HEADER?.trim() || undefined,
      allowedHosts: env.ALLOWED_HOSTS === undefined ? undefined : idList(env.ALLOWED_HOSTS),
      rateLimitPerMinute: intEnv("RATE_LIMIT_PER_MINUTE", 240, 1, env),
      legal: {
        privacyUrl: env.PRIVACY_URL || undefined,
        imprintUrl: env.IMPRINT_URL || undefined,
      },
      statsToken: env.STATS_TOKEN || undefined,
      statsHandoverToken: statsKey ? handoverToken(statsKey) : undefined,
      // During a rotation of OAUTH_SECRET the predecessor still signs with the earlier secret.
      statsHandoverTokensPrevious: env.STATS_SECRET
        ? []
        : previousSecrets.map((s) => handoverToken(derivedStatsKey(s))),
      statsExcludeUsers: idList(env.STATS_EXCLUDE_USERS),
      statsAdminUsers: idList(env.STATS_ADMIN_USERS),
    },
  };
}

export async function startHttpServer(config: Config): Promise<void> {
  const settings = httpSettings();
  const { port, host, publicUrl, options } = settings;
  if (settings.ephemeralSecret)
    console.error(
      "[datawrapper-mcp] OAUTH_SECRET not set — using an ephemeral secret (local only; tokens are invalid after a restart).",
    );
  else if (!options.oauthSecret)
    console.error(
      "[datawrapper-mcp] OAUTH_SECRET not set — OAuth is disabled; clients must send a Datawrapper token as Bearer.",
    );
  if (options.noAuth)
    console.error(
      "[datawrapper-mcp] MCP_AUTH=none — local single-user mode, using DATAWRAPPER_API_KEY for every request.",
    );
  const statsStore = statsStoreFromEnv(process.env);
  console.error(
    `[stats] counts are kept in ${statsStore.label}${statsStore.durable ? "" : " and handed to the next process on shutdown"}`,
  );
  // A pre-2.5 STATS_FILE: take over its counts before the first write.
  if (process.env.STATS_FILE && !process.env.STATS_DIR && statsStore.durable)
    await importLegacyCounts(statsStore, process.env.STATS_FILE);
  const statsHandoverToken = options.statsHandoverToken;
  const stats = new UsageStats({
    store: statsStore,
    secret: settings.statsKey,
    minCountryUsers: settings.minCountryUsers,
  });
  stats.start();
  // Fetch the star count now so the first visitor already sees it.
  const stars = new GitHubStars();
  void stars.refresh();
  const countryLookup = loadCountryLookup(
    process.env.GEOIP_DB || resolve(dirname(config.skillsDir), "geoip/dbip-country-lite.mmdb"),
  );
  const { app } = createHttpApp(config, { ...options, stats, stars, countryLookup });
  const server = serve({ fetch: app.fetch, port, hostname: host }, () => {
    console.error(
      `[datawrapper-mcp] ${config.version} listening on http://${host}:${port} — public URL ${publicUrl.href}mcp`,
    );
  });
  const passOn = async () => {
    await stats.flush();
    if (statsHandoverToken && !statsStore.durable)
      await handOver(stats, { url: new URL("stats/handover", publicUrl).href, token: statsHandoverToken });
  };
  // Fly sends SIGTERM and kills after kill_timeout (30 s in fly.toml): drain for a little less.
  const shutdown = gracefulShutdown(server as DrainableServer, {
    timeoutMs: settings.shutdownTimeoutMs,
    // Pass the counts on right away (the successor is already serving), and once more after the
    // last request has finished. With a shared store this only writes them.
    onDrain: () => void passOn(),
    beforeExit: () => {
      stats.logSummary("shutdown");
      return passOn();
    },
  });
  for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, () => shutdown(signal));
}
