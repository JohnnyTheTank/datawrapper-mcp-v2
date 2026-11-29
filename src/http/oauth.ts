/**
 * OAuth 2.1 authorization server for remote MCP clients (claude.ai connectors, ChatGPT, VS Code…).
 *
 * Datawrapper has no OAuth provider, so the user links their account by pasting a Datawrapper
 * API token once on our consent page — the token never passes through the model. We then issue
 * our own short-lived access tokens (and rotating refresh tokens) that carry it encrypted.
 *
 * Implements: RFC 8414 metadata, PKCE (S256 only), RFC 8707 resource indicators, RFC 9207 `iss`,
 * Client ID Metadata Documents + RFC 7591 dynamic registration (stateless, signed client ids).
 */
import type { OAuthMetadata } from "@modelcontextprotocol/server";
import type { Context, Hono } from "hono";
import { DatawrapperClient } from "../dw/client.js";
import { TtlCache } from "../lib/cache.js";
import { type ClientError, redirectAllowed, resolveClient, validRedirectUri } from "./clients.js";
import { seal, sha256, signClientId, type TokenKeys, unseal } from "./crypto.js";
import { consentPage, errorPage, type LegalLinks } from "./pages.js";

export const ACCESS_TTL = 60 * 60; // 1 hour
export const REFRESH_TTL = 90 * 24 * 60 * 60; // 90 days
const CODE_TTL = 5 * 60;
const AUTHREQ_TTL = 15 * 60;
export const SCOPE = "datawrapper";

const usedCodes = new TtlCache<boolean>(CODE_TTL * 1000 + 60_000, 50_000);

export interface OAuthOptions {
  keys: TokenKeys;
  baseUrl: URL;
  resourceUrl: URL;
  /** Override for tests. */
  fetch?: typeof fetch;
  apiBaseUrl?: string;
  legal?: LegalLinks;
  /**
   * Country (ISO code) of the browser that submits the consent form, for the anonymous usage
   * statistics. Only the code is kept, inside the user's own encrypted tokens.
   */
  countryOf?: (c: Context) => string | undefined;
}

export function authorizationServerMetadata(o: OAuthOptions): OAuthMetadata {
  const base = o.baseUrl.href.replace(/\/$/, "");
  return {
    issuer: base,
    authorization_endpoint: `${base}/authorize`,
    token_endpoint: `${base}/token`,
    registration_endpoint: `${base}/register`,
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: ["none"],
    scopes_supported: [SCOPE],
    service_documentation: "https://github.com/JohnnyTheTank/datawrapper-mcp-v2#remote-server-oauth",
    authorization_response_iss_parameter_supported: true,
    client_id_metadata_document_supported: true,
  } as OAuthMetadata;
}

type TokenGrant = {
  dwt: string;
  uid: number;
  cid: string;
  /** Client display name (statistics only). */
  cnm?: string;
  /** Sign-in country, ISO code (statistics only). */
  ctry?: string;
};

interface AuthRequest {
  client_id: string;
  redirect_uri: string;
  state?: string;
  code_challenge: string;
  scope: string;
  resource: string;
}

/**
 * Headers for the consent page. Browsers apply `form-action` to the redirect that follows the
 * form POST too, so the client's redirect target must be allowed or "Connect" is silently blocked.
 */
export function consentHeaders(redirectUri: string): Record<string, string> {
  const u = new URL(redirectUri);
  const target = u.protocol === "http:" || u.protocol === "https:" ? u.origin : u.protocol; // custom scheme: "vscode:"
  return {
    "Cache-Control": "no-store",
    "X-Frame-Options": "DENY",
    "Content-Security-Policy": `default-src 'none'; style-src 'unsafe-inline'; form-action 'self' ${target}; frame-ancestors 'none'`,
    "Referrer-Policy": "no-referrer",
  };
}

function oauthError(c: Context, status: 400 | 401, error: string, description: string) {
  return c.json({ error, error_description: description }, status, { "Cache-Control": "no-store" });
}

function redirectWith(
  c: Context,
  redirectUri: string,
  params: Record<string, string | undefined>,
  iss: string,
) {
  const u = new URL(redirectUri);
  for (const [k, v] of Object.entries(params)) if (v !== undefined) u.searchParams.set(k, v);
  u.searchParams.set("iss", iss);
  return c.redirect(u.href, 302);
}

/** Validate a Datawrapper token by calling /me; returns a display name. */
async function checkDatawrapperToken(
  o: OAuthOptions,
  token: string,
): Promise<{ ok: true; user: string; id: number } | { ok: false; message: string }> {
  try {
    const me = await new DatawrapperClient({ token, baseUrl: o.apiBaseUrl, fetch: o.fetch, retries: 0 }).me(
      AbortSignal.timeout(8000),
    );
    return { ok: true, user: me.name || `user ${me.id}`, id: me.id };
  } catch (e) {
    return {
      ok: false,
      message: (e as Error).message.includes("401")
        ? "This token was rejected by Datawrapper. Check that you copied it completely."
        : "Could not verify the token with Datawrapper. Please try again.",
    };
  }
}

export function mountOAuth(app: Hono, o: OAuthOptions) {
  const iss = o.baseUrl.href.replace(/\/$/, "");
  const resource = o.resourceUrl.href;

  // ------------------------------------------------------------------ registration (RFC 7591)
  app.post("/register", async (c) => {
    let body: { redirect_uris?: unknown; client_name?: unknown; token_endpoint_auth_method?: unknown };
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: "invalid_client_metadata", error_description: "Body must be JSON" }, 400);
    }
    const uris = Array.isArray(body.redirect_uris)
      ? body.redirect_uris.filter((u): u is string => typeof u === "string")
      : [];
    if (!uris.length || uris.length > 10 || !uris.every(validRedirectUri)) {
      return c.json(
        {
          error: "invalid_redirect_uri",
          error_description: "redirect_uris must be https, http://localhost or a private-use scheme",
        },
        400,
      );
    }
    if (body.token_endpoint_auth_method && body.token_endpoint_auth_method !== "none") {
      return c.json(
        {
          error: "invalid_client_metadata",
          error_description: "Only public clients (token_endpoint_auth_method 'none') are supported",
        },
        400,
      );
    }
    const name = typeof body.client_name === "string" ? body.client_name.slice(0, 100) : undefined;
    const client_id = await signClientId(o.keys, { redirect_uris: uris, client_name: name });
    return c.json(
      {
        client_id,
        client_id_issued_at: Math.floor(Date.now() / 1000),
        redirect_uris: uris,
        client_name: name,
        token_endpoint_auth_method: "none",
        grant_types: ["authorization_code", "refresh_token"],
        response_types: ["code"],
      },
      201,
    );
  });

  // ------------------------------------------------------------------ authorize (consent page)
  app.get("/authorize", async (c) => {
    const q = c.req.query();
    if (!q.client_id || !q.redirect_uri)
      return c.html(errorPage("The request is missing client_id or redirect_uri.", o.legal), 400);
    let client: Awaited<ReturnType<typeof resolveClient>>;
    try {
      client = await resolveClient(o.keys, q.client_id);
    } catch (e) {
      return c.html(errorPage(`Unknown or invalid client: ${(e as ClientError).message}`, o.legal), 400);
    }
    if (!redirectAllowed(client, q.redirect_uri))
      return c.html(errorPage("The redirect_uri is not registered for this client.", o.legal), 400);
    // From here on errors go back to the client.
    if (q.response_type !== "code")
      return redirectWith(c, q.redirect_uri, { error: "unsupported_response_type", state: q.state }, iss);
    if (!q.code_challenge || q.code_challenge_method !== "S256") {
      return redirectWith(
        c,
        q.redirect_uri,
        { error: "invalid_request", error_description: "PKCE with S256 is required", state: q.state },
        iss,
      );
    }
    if (q.resource && q.resource.replace(/\/$/, "") !== resource.replace(/\/$/, "")) {
      return redirectWith(
        c,
        q.redirect_uri,
        { error: "invalid_target", error_description: `resource must be ${resource}`, state: q.state },
        iss,
      );
    }
    const req: AuthRequest = {
      client_id: q.client_id,
      redirect_uri: q.redirect_uri,
      state: q.state,
      code_challenge: q.code_challenge,
      scope: SCOPE,
      resource,
    };
    const ticket = await seal(o.keys, "authreq", { req }, AUTHREQ_TTL);
    return c.html(
      consentPage({
        legal: o.legal,
        clientName: client.name,
        redirectHost: new URL(q.redirect_uri).host,
        ticket,
        verified: client.kind === "cimd",
      }),
      200,
      consentHeaders(q.redirect_uri),
    );
  });

  app.post("/authorize", async (c) => {
    const form = await c.req.parseBody();
    let req: AuthRequest;
    try {
      req = (await unseal<{ req: AuthRequest }>(o.keys, "authreq", String(form.ticket ?? ""))).req;
    } catch {
      return c.html(
        errorPage("This sign-in link has expired. Please start connecting again from your app.", o.legal),
        400,
      );
    }
    if (form.action === "deny")
      return redirectWith(c, req.redirect_uri, { error: "access_denied", state: req.state }, iss);
    const dwToken = String(form.token ?? "").trim();
    const client = await resolveClient(o.keys, req.client_id).catch(() => undefined);
    const name = client?.name ?? "MCP client";
    if (!/^[A-Za-z0-9]{20,}$/.test(dwToken)) {
      return c.html(
        consentPage({
          legal: o.legal,
          clientName: name,
          redirectHost: new URL(req.redirect_uri).host,
          ticket: String(form.ticket),
          error: "Please paste a valid Datawrapper API token.",
        }),
        400,
        consentHeaders(req.redirect_uri),
      );
    }
    const check = await checkDatawrapperToken(o, dwToken);
    if (!check.ok) {
      return c.html(
        consentPage({
          legal: o.legal,
          clientName: name,
          redirectHost: new URL(req.redirect_uri).host,
          ticket: String(form.ticket),
          error: check.message,
        }),
        400,
        consentHeaders(req.redirect_uri),
      );
    }
    const ctry = o.countryOf?.(c);
    const code = await seal(
      o.keys,
      "code",
      { req, dwt: dwToken, uid: check.id, unm: check.user, cnm: name.slice(0, 40), ctry },
      CODE_TTL,
    );
    return redirectWith(c, req.redirect_uri, { code, state: req.state }, iss);
  });

  // ------------------------------------------------------------------ token
  app.post("/token", async (c) => {
    const ct = c.req.header("content-type") ?? "";
    const form = ct.includes("application/json")
      ? ((await c.req.json().catch(() => ({}))) as Record<string, string>)
      : ((await c.req.parseBody()) as Record<string, string>);
    const grant = form.grant_type;

    // cnm/ctry (client name, sign-in country) only feed the anonymous usage statistics.
    const issue = async (p: TokenGrant & { resource: string }) => {
      const access_token = await seal(
        o.keys,
        "access",
        {
          dwt: p.dwt,
          sub: String(p.uid),
          cid: p.cid,
          aud: p.resource,
          scope: SCOPE,
          cnm: p.cnm,
          ctry: p.ctry,
        },
        ACCESS_TTL,
      );
      const refresh_token = await seal(
        o.keys,
        "refresh",
        { dwt: p.dwt, uid: p.uid, cid: p.cid, aud: p.resource, cnm: p.cnm, ctry: p.ctry },
        REFRESH_TTL,
      );
      return c.json(
        { access_token, token_type: "Bearer", expires_in: ACCESS_TTL, refresh_token, scope: SCOPE },
        200,
        {
          "Cache-Control": "no-store",
          Pragma: "no-cache",
        },
      );
    };

    if (grant === "authorization_code") {
      let code: { req: AuthRequest; dwt: string; uid: number; cnm?: string; ctry?: string };
      try {
        code = await unseal(o.keys, "code", String(form.code ?? ""));
      } catch {
        return oauthError(c, 400, "invalid_grant", "authorization code is invalid or expired");
      }
      if (form.client_id && form.client_id !== code.req.client_id)
        return oauthError(c, 400, "invalid_grant", "client_id mismatch");
      if (form.redirect_uri !== code.req.redirect_uri)
        return oauthError(c, 400, "invalid_grant", "redirect_uri mismatch");
      if (!form.code_verifier || (await sha256(form.code_verifier)) !== code.req.code_challenge) {
        return oauthError(c, 400, "invalid_grant", "PKCE verification failed");
      }
      if (form.resource && form.resource.replace(/\/$/, "") !== resource.replace(/\/$/, ""))
        return oauthError(c, 400, "invalid_target", "unknown resource");
      // Codes are single-use (OAuth 2.1 §4.1.3). Stateless codes are tracked per instance until they expire.
      const codeId = await sha256(String(form.code));
      if (usedCodes.get(codeId))
        return oauthError(c, 400, "invalid_grant", "authorization code was already used");
      usedCodes.set(codeId, true);
      return issue({
        dwt: code.dwt,
        uid: code.uid,
        cid: code.req.client_id,
        cnm: code.cnm,
        ctry: code.ctry,
        resource,
      });
    }

    if (grant === "refresh_token") {
      let rt: TokenGrant & { aud: string };
      try {
        rt = await unseal<TokenGrant & { aud: string }>(o.keys, "refresh", String(form.refresh_token ?? ""));
      } catch {
        return oauthError(c, 400, "invalid_grant", "refresh token is invalid or expired");
      }
      if (form.client_id && form.client_id !== rt.cid)
        return oauthError(c, 400, "invalid_grant", "client_id mismatch");
      // The Datawrapper token may have been revoked in the meantime.
      const check = await checkDatawrapperToken(o, rt.dwt);
      if (!check.ok)
        return oauthError(
          c,
          400,
          "invalid_grant",
          "the linked Datawrapper token is no longer valid; reconnect",
        );
      return issue({ dwt: rt.dwt, uid: rt.uid, cid: rt.cid, cnm: rt.cnm, ctry: rt.ctry, resource });
    }
    return oauthError(c, 400, "unsupported_grant_type", "use authorization_code or refresh_token");
  });
}

/** Verify one of our access tokens; returns the Datawrapper token and metadata. */
export async function verifyAccessToken(o: OAuthOptions, token: string) {
  const at = await unseal<{
    dwt: string;
    sub: string;
    cid: string;
    aud: string;
    scope: string;
    cnm?: string;
    ctry?: string;
  }>(o.keys, "access", token);
  return at;
}
