# Assurance case

Why we believe the security requirements of Datawrapper MCP V2 are met: the threat model, the trust
boundaries, how secure design principles are applied, how common weaknesses are countered, and how
all of this is checked. The individual measures are described in the
[security model](../SECURITY.md#security-model); this document argues why they are enough.

## Security requirements

1. **The Datawrapper token stays secret.** It never reaches the AI model, logs, other users or third
   parties.
2. **Consequential actions happen only with the user's consent.** Publishing, unpublishing, deleting,
   comments, bulk and cross-team copies or moves, one-time sign-in links and new external data URLs.
3. **Users are isolated.** On the shared hosted server, nobody can read, change or spend another
   user's charts, caches or API quota.
4. **The hosted server stays available.** One user or an anonymous caller cannot block or crash it
   for everyone else.
5. **Releases are what the repository says.** What users install from npm or run as the hosted server
   is built from the public source by CI.

## Threat model

| Actor | Can do | Wants |
|---|---|---|
| Anonymous internet caller | Send any HTTP request to the hosted server (OAuth endpoints, `/mcp`, public pages) | Steal tokens, abuse the server as a proxy (SSRF), take it down |
| Signed-in user of the hosted server | Call every tool with arbitrary input | Reach other users' data or quota, exhaust shared CPU or memory |
| Malicious MCP client | Register itself, start OAuth flows, show its own name | Phish a token, get one for another redirect URI |
| Author of untrusted content | Write chart titles, data, comments, shared charts, external CSV files the model reads | Prompt injection: make the model publish, delete, leak or link to the user's account |
| Compromised dependency or CI step | Run code at build or release time | Ship a backdoored package or image |

Out of scope: vulnerabilities in Datawrapper itself, a compromised client device, and volume-only
denial of service (see [SECURITY.md](../SECURITY.md#scope)).

## Trust boundaries

```mermaid
flowchart LR
  user(["User"]) --> client["MCP client + AI model"]
  content[/"Untrusted content<br/>chart data, comments, shared charts"/] -. read by .-> client
  client == "① HTTPS: OAuth 2.1 + /mcp" ==> server["MCP server<br/>(hosted, self-hosted or local stdio)"]
  server == "② HTTPS: REST API v3, user's token" ==> dw[("Datawrapper")]
  server -- "③ HTTPS: client metadata documents<br/>(public addresses only)" --> meta["Third-party hosts"]
  server -- "④ HTTPS" --> osm["OpenStreetMap Nominatim<br/>(boundary shapes)"]
```

1. **Client ↔ server.** Every `/mcp` request carries an access token that the server encrypted
   itself (JWE with AES-256-GCM, key derived from `OAUTH_SECRET` with HKDF; registered client ids
   are signed with HS256).
   Host and Origin are validated, bodies are size-limited and requests are rate-limited per user and
   per IP before any tool runs.
2. **Server ↔ Datawrapper.** The server calls the API only with the caller's own token, decrypted
   per request and never stored. Input is validated locally first, so invalid calls cost no quota.
3. **Server ↔ third-party metadata hosts.** Client ID Metadata Documents are fetched only from public
   addresses, with the checked DNS answer pinned for the connection (no DNS rebinding), a separate
   resolver, short timeouts and a size limit.
4. **Server ↔ Nominatim.** Only the place name the user asked for is sent, at most one request per
   second as Nominatim's usage policy asks; answers are cached.
5. **Model ↔ content.** Text the model reads is data, not instructions; consequential tools need
   confirmation that the model alone cannot give where `DW_REQUIRE_ELICITATION=true` is set.

## Secure design principles

The principles of Saltzer and Schroeder, and where they are applied:

| Principle | Applied as |
|---|---|
| Economy of mechanism | A stateless server: no database, no user accounts, no session store; everything a request needs is in its encrypted token. One validation layer (Zod schemas) for all tool input. |
| Fail-safe defaults | `create_chart` and `update_chart` reject unknown arguments; consequential actions need confirmation by default; raw token passthrough is off by default (`ALLOW_RAW_TOKENS`); metadata hosts are refused unless they resolve to public addresses. |
| Complete mediation | Every `/mcp` request is authenticated, validated and rate-limited; tokens are checked for audience and expiry on every use; refresh tokens are re-checked against Datawrapper. |
| Open design | All code, the security model and this assurance case are public; security rests on the secret key, not on hidden code. |
| Separation of privilege | Consequential actions need both the model's call and the user's confirmation (dialog, or an explicit `user_confirmed` after the user agreed); permanent deletion accepts only the dialog. |
| Least privilege | The Datawrapper token needs only four scopes; GitHub Actions run with read-only tokens except where a job must write; npm and the MCP Registry are published through OIDC without stored tokens. |
| Least common mechanism | Caches that depend on the caller (basemap lists and values) are kept per user; rate-limit buckets are per user and per IP, with a separate tier for shared egress addresses. |
| Psychological acceptability | Signing in is one OAuth flow with a consent page that names the client by its verified domain; confirmations are short dialogs that show what will happen. |

## Common weaknesses and how they are countered

| Weakness (CWE / OWASP) | Countermeasure |
|---|---|
| Sensitive data exposure (CWE-200, CWE-532) | The token never appears in tool schemas, results or logs; error messages for metadata fetches are generic, the reason goes only to the server log. |
| Broken authentication (CWE-287, CWE-384) | OAuth 2.1 with PKCE (S256), single-use codes, audience-bound one-hour access tokens, connections that end 180 days after sign-in. |
| Weak cryptography (CWE-327, CWE-330) | Only AES-256-GCM, HMAC-SHA-256, HKDF and SHA-256 from Node.js crypto and `jose`; keys from `crypto.randomBytes` or a configured secret of at least 32 bytes. |
| Cross-site scripting (CWE-79) | Hosted pages escape all dynamic values and send a strict Content Security Policy that allows only scripts by hash; the chart viewer embeds no third-party frames. |
| Open redirect, client impersonation (CWE-601) | Redirect URIs must match the client's registration or metadata document; unknown clients end on an error page instead of being redirected; self-chosen client names are marked unverified. |
| Server-side request forgery (CWE-918) | Metadata fetches go only to public addresses with the DNS answer pinned; external data URLs for Datawrapper need the user's confirmation. |
| DNS rebinding (CWE-350) | Host and Origin header validation (`ALLOWED_HOSTS`). |
| Resource exhaustion, ReDoS (CWE-400, CWE-770, CWE-1333) | Body size limits, input length and count limits in the schemas, bounded caches with byte budgets, linear-time text helpers instead of backtracking regular expressions, per-user and per-IP rate limits. |
| Prompt injection (OWASP LLM01) | Confirmation for every consequential action; one-time sign-in links are refused as tool input while they are valid; server instructions tell the model to treat content as data. |
| Vulnerable dependencies, supply chain (CWE-1104, CWE-829) | Lockfile, Dependabot for npm, Actions and Docker; actions pinned by SHA; base images pinned by digest; npm releases with provenance from CI (see [Verifying releases](../SECURITY.md#verifying-releases)). |

## Evidence

- **Tests:** about 640 unit and integration tests, including security tests for each fixed issue
  (`test/unit/security.test.ts`, `test/unit/robustness.test.ts`, `test/integration/hardening.test.ts`,
  `test/integration/security-audit.test.ts`, …); CI fails when coverage drops
  below 85% of statements or 80% of branches (`npm run coverage`, thresholds in `vitest.config.ts`).
- **Static analysis:** TypeScript strict mode and Biome on every change; GitHub CodeQL on every push,
  pull request and weekly; OpenSSF Scorecard for the repository setup.
- **Reviews:** the [November 2026 security review](security-scan-2026-11.md) (33 findings, 16 fixed in
  2.7.0, the rest tracked privately).
- **Process:** private vulnerability reporting and disclosure as described in [SECURITY.md](../SECURITY.md).
