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

## Design notes

How tokens are stored, what is confirmed and the known limits of the stateless design are described
in the README's [Security section](README.md#-security).
