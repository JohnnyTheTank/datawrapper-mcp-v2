/**
 * Client IP resolution and rate-limit tiering.
 *
 * X-Forwarded-For is attacker-controlled unless a known number of trusted proxies append to it,
 * so it is only read when TRUST_PROXY_HOPS > 0 (and then counted from the right). Otherwise the
 * socket address is used.
 *
 * claude.ai reaches remote MCP servers through Anthropic's egress ranges, so all of its users share
 * a few IPs. Those requests get a large shared bucket instead of the strict per-IP one.
 */
import { BlockList, isIPv4, isIPv6 } from "node:net";
import type { Context } from "hono";

const ANTHROPIC = new BlockList();
ANTHROPIC.addSubnet("160.79.104.0", 21, "ipv4");
ANTHROPIC.addSubnet("2607:6bc0::", 48, "ipv6");

function normalize(ip: string): string {
  const v = ip.trim().replace(/^\[|\]$/g, "");
  return v.startsWith("::ffff:") && isIPv4(v.slice(7)) ? v.slice(7) : v;
}

export function clientIp(c: Context, trustProxyHops: number): string {
  if (trustProxyHops > 0) {
    const chain = (c.req.header("x-forwarded-for") ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const candidate = chain[chain.length - trustProxyHops];
    if (candidate) return normalize(candidate);
  }
  const socketAddr = (c.env as { incoming?: { socket?: { remoteAddress?: string } } } | undefined)?.incoming
    ?.socket?.remoteAddress;
  return socketAddr ? normalize(socketAddr) : "unknown";
}

export function isAnthropicEgress(ip: string): boolean {
  if (isIPv4(ip)) return ANTHROPIC.check(ip, "ipv4");
  if (isIPv6(ip)) return ANTHROPIC.check(ip, "ipv6");
  return false;
}
