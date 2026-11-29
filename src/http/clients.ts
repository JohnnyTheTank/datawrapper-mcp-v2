/**
 * OAuth client resolution:
 *  - Client ID Metadata Documents (CIMD, preferred by the MCP spec): client_id is an https URL
 *    pointing at a JSON document. Fetched with SSRF protection and cached.
 *  - Dynamic Client Registration fallback: client_id is a signed token we issued.
 */
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { TtlCache } from "../lib/cache.js";
import { type TokenKeys, verifyClientId } from "./crypto.js";

export interface ResolvedClient {
  clientId: string;
  name: string;
  redirectUris: string[];
  kind: "cimd" | "dcr";
}

const cimdCache = new TtlCache<ResolvedClient>(60 * 60 * 1000, 500);

const USER_AGENT = "datawrapper-mcp (+https://github.com/JohnnyTheTank/datawrapper-mcp-v2)";

/**
 * Published metadata documents of major clients, used only when fetching the live document fails:
 * claude.ai sits behind Cloudflare, which can refuse requests from cloud hosting IPs (HTTP 403).
 * The client_id is the document's own URL on the client's domain, so this is the same trust as a
 * successful fetch.
 */
export const KNOWN_CLIENTS: Record<string, { client_name: string; redirect_uris: string[] }> = {
  "https://claude.ai/oauth/mcp-oauth-client-metadata": {
    client_name: "Claude",
    redirect_uris: ["https://claude.ai/api/mcp/auth_callback"],
  },
};

export class ClientError extends Error {}

function isPrivateAddress(ip: string): boolean {
  if (ip.includes(":")) {
    const v6 = ip.toLowerCase();
    return (
      v6 === "::1" ||
      v6.startsWith("fc") ||
      v6.startsWith("fd") ||
      v6.startsWith("fe80") ||
      v6 === "::" ||
      v6.startsWith("::ffff:127.") ||
      v6.startsWith("::ffff:10.") ||
      v6.startsWith("::ffff:192.168.")
    );
  }
  const [a, b] = ip.split(".").map(Number) as [number, number];
  return (
    a === 10 ||
    a === 127 ||
    a === 0 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127) ||
    a >= 224
  );
}

async function fetchCimd(url: URL): Promise<ResolvedClient> {
  if (url.protocol !== "https:" || url.username || url.password || url.hash)
    throw new ClientError("client_id URL must be https without credentials or fragment");
  const host = url.hostname;
  const addrs = isIP(host) ? [{ address: host }] : await lookup(host, { all: true }).catch(() => []);
  if (!addrs.length || addrs.some((a) => isPrivateAddress(a.address)))
    throw new ClientError("client_id host is not publicly reachable");
  const res = await fetch(url, {
    redirect: "error",
    signal: AbortSignal.timeout(5000),
    headers: { Accept: "application/json", "User-Agent": USER_AGENT },
  });
  if (!res.ok) throw new ClientError(`client metadata document returned HTTP ${res.status}`);
  const text = await res.text();
  if (text.length > 64 * 1024) throw new ClientError("client metadata document too large");
  let doc: { client_id?: string; client_name?: string; redirect_uris?: string[] };
  try {
    doc = JSON.parse(text);
  } catch {
    throw new ClientError("client metadata document is not JSON");
  }
  if (doc.client_id !== url.href)
    throw new ClientError("client metadata document client_id does not match its URL");
  if (!Array.isArray(doc.redirect_uris) || !doc.redirect_uris.length)
    throw new ClientError("client metadata document has no redirect_uris");
  return {
    clientId: url.href,
    name: doc.client_name ?? url.hostname,
    redirectUris: doc.redirect_uris,
    kind: "cimd",
  };
}

export async function resolveClient(keys: TokenKeys, clientId: string): Promise<ResolvedClient> {
  if (/^https:\/\//.test(clientId)) {
    return cimdCache.getOrSet(clientId, async () => {
      try {
        return await fetchCimd(new URL(clientId));
      } catch (e) {
        const known = KNOWN_CLIENTS[clientId];
        if (!known) throw e;
        console.error(
          `[oauth] client metadata fetch failed (${(e as Error).message}); using built-in document for ${clientId}`,
        );
        return { clientId, name: known.client_name, redirectUris: known.redirect_uris, kind: "cimd" };
      }
    });
  }
  const dcr = await verifyClientId(keys, clientId);
  if (!dcr) throw new ClientError("unknown client_id");
  return { clientId, name: dcr.client_name ?? "MCP client", redirectUris: dcr.redirect_uris, kind: "dcr" };
}

/** Allowed redirect URIs for DCR: https anywhere, http only on loopback, or private-use schemes (native apps). */
export function validRedirectUri(uri: string): boolean {
  try {
    const u = new URL(uri);
    if (u.hash) return false;
    if (u.protocol === "https:") return true;
    if (u.protocol === "http:") return ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname);
    return /^[a-z][a-z0-9+.-]*\.[a-z0-9+.-]+:$/.test(u.protocol); // reverse-domain custom scheme
  } catch {
    return false;
  }
}

/** Exact match, except loopback redirects may use any port (RFC 8252 §7.3). */
export function redirectAllowed(client: ResolvedClient, uri: string): boolean {
  if (client.redirectUris.includes(uri)) return true;
  try {
    const u = new URL(uri);
    if (u.protocol !== "http:" || !["localhost", "127.0.0.1", "[::1]"].includes(u.hostname)) return false;
    return client.redirectUris.some((r) => {
      const ru = new URL(r);
      return ru.protocol === "http:" && ru.hostname === u.hostname && ru.pathname === u.pathname;
    });
  } catch {
    return false;
  }
}
