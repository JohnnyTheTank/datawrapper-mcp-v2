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
import {
  ClientError,
  type ResolvedClient,
  redirectAllowed,
  redirectLabel,
  redirectMatchesClient,
  resolveClient,
  validRedirectUri,
} from "./clients.js";
import { seal, sha256, signClientId, type TokenKeys, unseal } from "./crypto.js";
import { consentPage, errorPage, type LegalLinks } from "./pages.js";
import { pageCsp } from "./site.js";

export const ACCESS_TTL = 60 * 60; // 1 hour
export const REFRESH_TTL = 90 * 24 * 60 * 60; // 90 days
/** Absolute connection lifetime: refreshing never extends a sign-in beyond this (then reconnect). */
export const SESSION_MAX_AGE = 180 * 24 * 60 * 60; // 180 days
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
    service_documentation: "https://github.com/JohnnyTheTank/datawrapper-mcp-v2#-self-host-a-remote-server",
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
  /** Sign-in time (unix seconds); caps the connection at SESSION_MAX_AGE. */
  ati: number;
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
 * Headers for the consent page. No `form-action`: browsers apply it to every redirect that follows
 * the form POST, including the client's own hops (www.cursor.com → cursor.com → cursor://), which the
 * server cannot predict, so "Connect" would be blocked. The form only posts to this origin, the page
 * escapes all input and the policy allows no scripts.
 */
export function consentHeaders(): Record<string, string> {
  return {
    "Cache-Control": "no-store",
    "X-Frame-Options": "DENY",
    "Content-Security-Policy": pageCsp(),
    "Referrer-Policy": "no-referrer",
  };
}

function consentFor(
  o: OAuthOptions,
  client: ResolvedClient | undefined,
  redirectUri: string,
  ticket: string,
  error?: string,
): string {
  const c = client ?? {
    name: "MCP client",
    kind: "dcr" as const,
    known: false,
    redirectUris: [],
    clientId: "",
  };
  return consentPage({
    legal: o.legal,
    client: { name: c.name, kind: c.kind, host: c.host, known: c.known },
    redirect: redirectLabel(redirectUri),
    redirectMatches: client ? redirectMatchesClient(client, redirectUri) : false,
    ticket,
    error,
  });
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
  // The URL can carry the authorization code: keep it out of caches and Referer headers.
  c.header("Cache-Control", "no-store");
  c.header("Referrer-Policy", "no-referrer");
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

/** The parameters of a /token request (form or JSON body). Hono caches the body, so it can be read twice. */
async function tokenForm(c: Context): Promise<Record<string, string>> {
  const ct = c.req.header("content-type") ?? "";
  const sent: unknown = ct.includes("application/json")
    ? await c.req.json().catch(() => ({}))
    : await c.req.parseBody();
  // Text parameters only: anything else (null, numbers, nested values, uploaded files) is dropped.
  const form: Record<string, string> = {};
  if (sent && typeof sent === "object")
    for (const [k, v] of Object.entries(sent)) if (typeof v === "string") form[k] = v;
  return form;
}

/**
 * The Datawrapper user id of a /token request whose authorization code or refresh token this
 * server sealed and that has not expired; undefined for any other request. Only the rate limit
 * uses it: the token endpoint still checks everything else.
 */
export async function tokenGrantUser(o: OAuthOptions, c: Context): Promise<string | undefined> {
  try {
    const form = await tokenForm(c);
    const grant =
      form.grant_type === "authorization_code"
        ? await unseal<{ uid?: unknown }>(o.keys, "code", form.code ?? "")
        : form.grant_type === "refresh_token"
          ? await unseal<{ uid?: unknown }>(o.keys, "refresh", form.refresh_token ?? "")
          : undefined;
    return typeof grant?.uid === "number" ? String(grant.uid) : undefined;
  } catch {
    return undefined;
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
    if (!body || typeof body !== "object" || Array.isArray(body))
      return c.json(
        { error: "invalid_client_metadata", error_description: "Body must be a JSON object" },
        400,
      );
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
      return c.html(
        errorPage("The request is missing client_id or redirect_uri.", o.legal),
        400,
        consentHeaders(),
      );
    let client: Awaited<ReturnType<typeof resolveClient>>;
    try {
      client = await resolveClient(o.keys, q.client_id);
    } catch (e) {
      return c.html(
        errorPage(
          `Unknown or invalid client: ${e instanceof ClientError ? e.message : "the client could not be verified"}`,
          o.legal,
        ),
        400,
        consentHeaders(),
      );
    }
    if (!redirectAllowed(client, q.redirect_uri))
      return c.html(
        errorPage("The redirect_uri is not registered for this client.", o.legal),
        400,
        consentHeaders(),
      );
    // From here on errors go back to the client — if it is a known one. Anyone can register a
    // client with a redirect of their choice, so for all others a broken request ends on an error
    // page: a link to this server must not forward its visitor elsewhere before they have acted.
    const reject = (error: string, description: string) =>
      client.known
        ? redirectWith(c, q.redirect_uri!, { error, error_description: description, state: q.state }, iss)
        : c.html(
            errorPage(`The app sent a sign-in request this server cannot accept: ${description}.`, o.legal),
            400,
            consentHeaders(),
          );
    if (q.response_type !== "code") return reject("unsupported_response_type", "response_type must be code");
    if (!q.code_challenge || q.code_challenge_method !== "S256")
      return reject("invalid_request", "PKCE with S256 is required");
    // An S256 challenge is the unpadded base64url of 32 bytes; anything else could never be met.
    if (!/^[A-Za-z0-9_-]{43}$/.test(q.code_challenge))
      return reject("invalid_request", "code_challenge must be the base64url SHA-256 of the code_verifier");
    if (q.resource && q.resource.replace(/\/$/, "") !== resource.replace(/\/$/, ""))
      return reject("invalid_target", `resource must be ${resource}`);
    const req: AuthRequest = {
      client_id: q.client_id,
      redirect_uri: q.redirect_uri,
      state: q.state,
      code_challenge: q.code_challenge,
      scope: SCOPE,
      resource,
    };
    const ticket = await seal(o.keys, "authreq", { req }, AUTHREQ_TTL);
    return c.html(consentFor(o, client, q.redirect_uri, ticket), 200, consentHeaders());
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
        consentHeaders(),
      );
    }
    if (form.action === "deny")
      return redirectWith(c, req.redirect_uri, { error: "access_denied", state: req.state }, iss);
    const dwToken = String(form.token ?? "").trim();
    const client = await resolveClient(o.keys, req.client_id).catch(() => undefined);
    const name = client?.name ?? "MCP client";
    if (!/^[A-Za-z0-9]{20,}$/.test(dwToken)) {
      return c.html(
        consentFor(
          o,
          client,
          req.redirect_uri,
          String(form.ticket),
          "Please paste a valid Datawrapper API token.",
        ),
        400,
        consentHeaders(),
      );
    }
    const check = await checkDatawrapperToken(o, dwToken);
    if (!check.ok) {
      return c.html(
        consentFor(o, client, req.redirect_uri, String(form.ticket), check.message),
        400,
        consentHeaders(),
      );
    }
    const ctry = o.countryOf?.(c);
    const code = await seal(
      o.keys,
      "code",
      {
        req,
        dwt: dwToken,
        uid: check.id,
        unm: check.user,
        cnm: name.slice(0, 40),
        ctry,
        ati: Math.floor(Date.now() / 1000),
      },
      CODE_TTL,
    );
    return redirectWith(c, req.redirect_uri, { code, state: req.state }, iss);
  });

  // ------------------------------------------------------------------ token
  app.post("/token", async (c) => {
    const form = await tokenForm(c);
    const grant = form.grant_type;
    // OAuth 2.1 wants public clients to send client_id here. It is checked when present; requests
    // without it are logged (client name only) to learn which clients would break if it were required.
    const noClientId = (cnm: string | undefined) => {
      if (!form.client_id)
        console.error(`[oauth] ${grant} without client_id (client: ${JSON.stringify(cnm ?? "unknown")})`);
    };

    // cnm/ctry (client name, sign-in country) only feed the anonymous usage statistics.
    const issue = async (p: TokenGrant & { resource: string }) => {
      const remaining = p.ati + SESSION_MAX_AGE - Math.floor(Date.now() / 1000);
      const accessTtl = Math.max(60, Math.min(ACCESS_TTL, remaining));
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
        accessTtl,
      );
      const refresh_token = await seal(
        o.keys,
        "refresh",
        { dwt: p.dwt, uid: p.uid, cid: p.cid, aud: p.resource, cnm: p.cnm, ctry: p.ctry, ati: p.ati },
        Math.max(60, Math.min(REFRESH_TTL, remaining)),
      );
      return c.json(
        { access_token, token_type: "Bearer", expires_in: accessTtl, refresh_token, scope: SCOPE },
        200,
        {
          "Cache-Control": "no-store",
          Pragma: "no-cache",
        },
      );
    };

    if (grant === "authorization_code") {
      let code: { req: AuthRequest; dwt: string; uid: number; cnm?: string; ctry?: string; ati?: number };
      try {
        code = await unseal(o.keys, "code", String(form.code ?? ""));
      } catch {
        return oauthError(c, 400, "invalid_grant", "authorization code is invalid or expired");
      }
      noClientId(code.cnm);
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
        ati: code.ati ?? Math.floor(Date.now() / 1000),
        resource,
      });
    }

    if (grant === "refresh_token") {
      let rt: Omit<TokenGrant, "ati"> & { aud: string; ati?: number; iat?: number };
      try {
        rt = await unseal<Omit<TokenGrant, "ati"> & { aud: string; ati?: number }>(
          o.keys,
          "refresh",
          String(form.refresh_token ?? ""),
        );
      } catch {
        return oauthError(c, 400, "invalid_grant", "refresh token is invalid or expired");
      }
      noClientId(rt.cnm);
      if (form.client_id && form.client_id !== rt.cid)
        return oauthError(c, 400, "invalid_grant", "client_id mismatch");
      // Refresh tokens issued before the lifetime cap carry no sign-in time: their own issue time starts it.
      const ati = rt.ati ?? rt.iat ?? Math.floor(Date.now() / 1000);
      if (ati + SESSION_MAX_AGE <= Math.floor(Date.now() / 1000))
        return oauthError(c, 400, "invalid_grant", "the connection has expired; reconnect to sign in again");
      // The Datawrapper token may have been revoked in the meantime.
      const check = await checkDatawrapperToken(o, rt.dwt);
      if (!check.ok)
        return oauthError(
          c,
          400,
          "invalid_grant",
          "the linked Datawrapper token is no longer valid; reconnect",
        );
      return issue({ dwt: rt.dwt, uid: rt.uid, cid: rt.cid, cnm: rt.cnm, ctry: rt.ctry, ati, resource });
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
