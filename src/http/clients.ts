/**
 * OAuth client resolution:
 *  - Client ID Metadata Documents (CIMD, preferred by the MCP spec): client_id is an https URL
 *    pointing at a JSON document. Fetched with SSRF protection and cached.
 *  - Dynamic Client Registration fallback: client_id is a signed token we issued.
 */
import { Resolver } from "node:dns/promises";
import { request } from "node:https";
import { BlockList, isIP } from "node:net";
import { TtlCache } from "../lib/cache.js";
import { type TokenKeys, verifyClientId } from "./crypto.js";
import { ipv6Groups } from "./rate-limit.js";

export interface ResolvedClient {
  clientId: string;
  name: string;
  redirectUris: string[];
  kind: "cimd" | "dcr";
  /** CIMD: host of the client_id URL, i.e. the domain that published the metadata document. */
  host?: string;
  /** One of the well-known clients in KNOWN_CLIENTS (the only ones shown as verified). */
  known: boolean;
}

const cimdCache = new TtlCache<ResolvedClient>(60 * 60 * 1000, 500);
/** Failed metadata fetches are remembered briefly, so retries of a broken client_id fetch nothing. */
export const CIMD_FAILURE_TTL_MS = 60_000;
const cimdFailures = new TtlCache<string>(CIMD_FAILURE_TTL_MS, 1000);

const USER_AGENT = "datawrapper-mcp (+https://github.com/JohnnyTheTank/datawrapper-mcp-v2)";
const CIMD_MAX_BYTES = 64 * 1024;

/**
 * Published metadata documents of major clients. They are the only clients shown as "verified" on
 * the consent page, and they are used when fetching the live document fails: claude.ai sits behind
 * Cloudflare, which can refuse requests from cloud hosting IPs (HTTP 403). The client_id is the
 * document's own URL on the client's domain, so this is the same trust as a successful fetch.
 */
export const KNOWN_CLIENTS: Record<string, { client_name: string; redirect_uris: string[] }> = {
  "https://claude.ai/oauth/mcp-oauth-client-metadata": {
    client_name: "Claude",
    redirect_uris: ["https://claude.ai/api/mcp/auth_callback"],
  },
};

/** Own entries only: a client_id is caller input and must not match anything inherited. */
const knownClient = (clientId: string) =>
  Object.hasOwn(KNOWN_CLIENTS, clientId) ? KNOWN_CLIENTS[clientId] : undefined;

export class ClientError extends Error {}

/**
 * Addresses a metadata fetch must not reach: private, loopback, link-local and reserved ranges.
 * BlockList also applies the IPv4 rules to IPv4-mapped IPv6 addresses (::ffff:10.0.0.1, ::ffff:a00:1).
 */
const BLOCKED = new BlockList();
for (const [net, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 3],
] as const)
  BLOCKED.addSubnet(net, prefix, "ipv4");
for (const [net, prefix] of [
  ["::", 127], // :: and ::1
  ["2001:10::", 28], // ORCHID
  ["2001:20::", 28], // ORCHIDv2
  ["64:ff9b::", 96], // NAT64
  ["64:ff9b:1::", 48],
  ["100::", 64], // discard
  ["2001::", 32], // Teredo
  ["2001:db8::", 32], // documentation
  ["2002::", 16], // 6to4
  ["fc00::", 7], // unique local (incl. Fly's fdaa:: private network)
  ["fe80::", 10], // link-local
  ["fec0::", 10], // site-local
  ["ff00::", 8], // multicast
] as const)
  BLOCKED.addSubnet(net, prefix, "ipv6");

/**
 * IPv6 forms that carry an IPv4 address without being IPv4-mapped: IPv4-compatible (::127.0.0.1)
 * and IPv4-translated (::ffff:0:127.0.0.1). Checked on the address groups, because a BlockList
 * subnet ::/96 would also match every plain IPv4 address.
 */
function embedsIpv4(v6: string): boolean {
  const g = ipv6Groups(v6);
  const zero = (from: number, to: number) => g.slice(from, to).every((x) => x === "0");
  return zero(0, 6) || (zero(0, 4) && g[4] === "ffff" && g[5] === "0");
}

export function isPrivateAddress(ip: string): boolean {
  const v = ip.replace(/^\[|\]$/g, "");
  const family = isIP(v);
  if (family === 4) return BLOCKED.check(v, "ipv4");
  if (family === 6) return BLOCKED.check(v, "ipv6") || embedsIpv4(v);
  return true;
}

type LookupCallback = (
  err: NodeJS.ErrnoException | null,
  address: string | { address: string; family: number }[],
  family?: number,
) => void;

/**
 * Resolver for metadata hosts, which anyone can name in a client_id. It queries DNS from the event
 * loop (c-ares) instead of getaddrinfo: a getaddrinfo call holds one of the few libuv threadpool
 * slots for DNS until the system resolver gives up and cannot be cancelled, so lookups of hosts
 * whose nameserver never answers would stall every other lookup in the process (the connections
 * to the Datawrapper API included). One try with a short timeout bounds each query.
 */
const cimdResolver = new Resolver({ timeout: 3000, tries: 1 });

/** A and AAAA records of a host (IPv4 first); fails only if neither query returns an address. */
async function resolveHost(hostname: string): Promise<{ address: string; family: number }[]> {
  const [v4, v6] = await Promise.allSettled([
    cimdResolver.resolve4(hostname),
    cimdResolver.resolve6(hostname),
  ]);
  const addrs = [
    ...(v4.status === "fulfilled" ? v4.value.map((address) => ({ address, family: 4 })) : []),
    ...(v6.status === "fulfilled" ? v6.value.map((address) => ({ address, family: 6 })) : []),
  ];
  if (!addrs.length && v4.status === "rejected") throw v4.reason;
  return addrs;
}

/**
 * DNS lookup for metadata requests that refuses private addresses. The socket connects to the
 * address checked here, so a second (rebinding) DNS answer cannot redirect the request.
 * Its refusals are plain Errors, not ClientErrors: like a failed DNS lookup they go to the log and
 * the page shows the generic fetch error, so the page does not tell which names resolve to
 * private addresses from the server's point of view.
 */
export function safeLookup(hostname: string, options: { all?: boolean }, callback: LookupCallback): void {
  resolveHost(hostname)
    .then((addrs) => {
      if (!addrs.length) throw new Error("client_id host does not resolve");
      if (addrs.some((a) => isPrivateAddress(a.address)))
        throw new Error("client_id host is not publicly reachable");
      if (options.all) callback(null, addrs);
      else callback(null, addrs[0]!.address, addrs[0]!.family);
    })
    .catch((e: NodeJS.ErrnoException) => callback(e, ""));
}

/** GET over https with the checked lookup, no redirects, a size cap and an overall timeout. */
function pinnedGet(url: URL, headers: Record<string, string>): Promise<{ status: number; text: string }> {
  return new Promise((resolve, reject) => {
    const req = request(
      url,
      { method: "GET", headers, lookup: safeLookup as never, signal: AbortSignal.timeout(5000) },
      (res) => {
        const chunks: Buffer[] = [];
        let size = 0;
        res.on("data", (chunk: Buffer) => {
          size += chunk.length;
          if (size > CIMD_MAX_BYTES) {
            req.destroy(new ClientError("client metadata document too large"));
            return;
          }
          chunks.push(chunk);
        });
        res.on("end", () =>
          resolve({ status: res.statusCode ?? 0, text: Buffer.concat(chunks).toString("utf8") }),
        );
        res.on("error", reject);
      },
    );
    req.on("error", reject);
    req.end();
  });
}

/** Transport for metadata documents (replaceable in tests). */
export const cimdTransport = { get: pinnedGet };

async function fetchCimd(url: URL): Promise<ResolvedClient> {
  if (url.protocol !== "https:" || url.username || url.password || url.hash)
    throw new ClientError("client_id URL must be https without credentials or fragment");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  // IP literals skip DNS (and with it safeLookup), so they are checked here.
  if (isIP(host) && isPrivateAddress(host)) throw new ClientError("client_id host is not publicly reachable");
  const res = await cimdTransport.get(url, { Accept: "application/json", "User-Agent": USER_AGENT });
  if (res.status < 200 || res.status > 299)
    throw new ClientError(`client metadata document returned HTTP ${res.status}`);
  let doc: { client_id?: unknown; client_name?: unknown; redirect_uris?: unknown };
  try {
    doc = JSON.parse(res.text);
  } catch {
    throw new ClientError("client metadata document is not JSON");
  }
  if (!doc || typeof doc !== "object") throw new ClientError("client metadata document is not a JSON object");
  if (doc.client_id !== url.href)
    throw new ClientError("client metadata document client_id does not match its URL");
  const redirectUris = Array.isArray(doc.redirect_uris)
    ? doc.redirect_uris.filter((u): u is string => typeof u === "string" && validRedirectUri(u))
    : [];
  if (!redirectUris.length) throw new ClientError("client metadata document has no valid redirect_uris");
  const known = knownClient(url.href);
  return {
    clientId: url.href,
    name:
      known?.client_name ??
      (typeof doc.client_name === "string" && doc.client_name.trim()
        ? doc.client_name.slice(0, 100)
        : url.hostname),
    redirectUris,
    kind: "cimd",
    host: url.host,
    known: !!known,
  };
}

export async function resolveClient(keys: TokenKeys, clientId: string): Promise<ResolvedClient> {
  if (/^https:\/\//.test(clientId)) {
    const failed = cimdFailures.get(clientId);
    if (failed !== undefined) throw new ClientError(failed);
    return cimdCache.getOrSet(clientId, async () => {
      try {
        return await fetchCimd(new URL(clientId));
      } catch (e) {
        const known = knownClient(clientId);
        if (!known) {
          // Network errors name addresses and ports the server tried: they go to the log, not to
          // the error page, which anyone can request with a client_id of their choice.
          const ours = e instanceof ClientError;
          const message = ours ? e.message : "client metadata document could not be fetched";
          if (!ours)
            console.error(
              `[oauth] client metadata fetch failed for ${JSON.stringify(clientId.slice(0, 200))}: ${(e as Error).message}`,
            );
          cimdFailures.set(clientId, message);
          throw new ClientError(message);
        }
        console.error(
          `[oauth] client metadata fetch failed (${(e as Error).message}); using built-in document for ${clientId}`,
        );
        return {
          clientId,
          name: known.client_name,
          redirectUris: known.redirect_uris,
          kind: "cimd",
          host: new URL(clientId).host,
          known: true,
        };
      }
    });
  }
  const dcr = await verifyClientId(keys, clientId);
  if (!dcr) throw new ClientError("unknown client_id");
  return {
    clientId,
    name: dcr.client_name ?? "MCP client",
    redirectUris: dcr.redirect_uris,
    kind: "dcr",
    known: false,
  };
}

/** Allowed redirect URIs: https anywhere, http only on loopback, or private-use schemes (native apps). */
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

/** Exact match, except loopback redirects may use any port (RFC 8252 §7.3); nothing else may differ. */
export function redirectAllowed(client: ResolvedClient, uri: string): boolean {
  if (client.redirectUris.includes(uri)) return true;
  try {
    const u = new URL(uri);
    if (u.protocol !== "http:" || !["localhost", "127.0.0.1", "[::1]"].includes(u.hostname)) return false;
    if (u.username || u.password || u.hash) return false;
    return client.redirectUris.some((r) => {
      const ru = new URL(r);
      return (
        ru.protocol === "http:" &&
        ru.hostname === u.hostname &&
        ru.pathname === u.pathname &&
        ru.search === u.search
      );
    });
  } catch {
    return false;
  }
}

/** Where the browser goes after "Connect", for display: host for http(s), scheme + host for app schemes. */
export function redirectLabel(uri: string): string {
  const u = new URL(uri);
  return u.protocol === "https:" || u.protocol === "http:" ? u.host : `${u.protocol}//${u.host}`;
}

/**
 * Does an https redirect go back to the domain that published the client metadata (same host, or
 * one is a subdomain of the other)? False for DCR clients, which have no verified domain.
 */
export function redirectMatchesClient(client: ResolvedClient, uri: string): boolean {
  const u = new URL(uri);
  if (u.protocol !== "https:" || !client.host) return false;
  const a = client.host.toLowerCase();
  const b = u.host.toLowerCase();
  return a === b || a.endsWith(`.${b}`) || b.endsWith(`.${a}`);
}
