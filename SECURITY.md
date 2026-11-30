# Security policy

## Reporting a vulnerability

Please report security issues **privately** through GitHub:
[Report a vulnerability](https://github.com/JohnnyTheTank/datawrapper-mcp-v2/security/advisories/new)
(Security tab → *Report a vulnerability*). Do not open a public issue for them.

Include what you found, how to reproduce it and what an attacker could do with it. You will get an
answer within a few days. Fixes for the hosted server are deployed as soon as they are ready, then
disclosed in a security advisory and the [changelog](CHANGELOG.md); you are credited unless you
prefer not to be.

## Supported versions

Only the latest release receives security fixes. The hosted server at
`https://datawrapper-mcp.alpacatools.org/mcp` always runs the latest release.

## Scope

In scope:

- The hosted server and the self-hostable HTTP server: OAuth authorization server (consent page,
  `/authorize`, `/token`, `/register`, client metadata fetching), token encryption, `/mcp`, `/stats`.
- Handling of Datawrapper API tokens: anything that exposes a token to the AI model, logs, other
  users or third parties.
- Tools that act without the user's confirmation where they should ask (publish, unpublish, delete,
  comments, bulk copies of > 5 charts, external data URLs), including bypasses through prompt injection in chart data or comments.
- The local stdio server (for example writing files outside the export directory).
- The MCP App chart viewer.

Out of scope:

- Vulnerabilities in Datawrapper itself — report them to [Datawrapper](https://www.datawrapper.de/contact).
- Denial of service through volume alone, and findings that need a compromised client or device.
- The Datawrapper API quota (500 creates, 1,000 publishes, 3,000 exports per month) being used up by
  the account owner's own assistant.

## Security model

> [!IMPORTANT]
> Your Datawrapper token never appears in tool schemas, results or logs. On a remote server it exists only inside AES-256-GCM-encrypted tokens.

- **Confirmation for consequential actions** — publish, unpublish, delete (charts and folders), comments, bulk copies (> 5 charts) and new external data URLs (which Datawrapper's servers then fetch) need the user's OK: an explicit `user_confirmed` flag after they agreed in the chat, otherwise the client's confirmation dialog (MCP elicitation). Permanent deletion accepts only the dialog; deleting goes to the trash first.
- **Prompt injection** — chart data, comments and charts shared by others can contain text aimed at the AI. The `user_confirmed` flag is set by the model, so on a self-hosted server `DW_REQUIRE_ELICITATION=true` makes every consequential action wait for a human in the client's dialog (clients without dialogs can then not publish or delete).
- **Least privilege** — the token only needs `chart:read` `chart:write` `folder:read` `folder:write`; `team:read` (team folders), `auth:read` (token scopes in `whoami`) and `auth:write` (one-time sign-in links) are optional.
- **OAuth 2.1** — PKCE (S256), single-use codes, audience-bound 1 h access tokens, refresh tokens re-checked against Datawrapper, connections end 180 days after sign-in, Client ID Metadata Documents and dynamic registration. The consent page names a client by the domain that published its metadata; self-chosen names of registered clients are marked unverified.
- **Hardening** — Host/Origin validation (DNS rebinding), HSTS on https, per-user and per-IP rate limits (IPv6 per /64; claude.ai's shared egress gets its own tier), strict CSP on the consent page, no token passthrough by default, metadata documents fetched only from public addresses with the checked DNS answer pinned (failed fetches are not retried for a minute).
- **Limits of the stateless design** — refresh-token reuse is not detected, and single-use codes are tracked per instance. Revoke access any time by deleting the token in Datawrapper.

Settings that affect security (`OAUTH_SECRET` and its rotation, `ALLOW_RAW_TOKENS`, `ALLOWED_HOSTS`,
rate limits) are described in [docs/configuration.md](docs/configuration.md).
