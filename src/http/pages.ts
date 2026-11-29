/** Server-rendered HTML for the OAuth consent flow (no scripts, strict CSP). */

const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!,
  );

const STYLE = `
:root{color-scheme:light dark;--bg:#f6f6f4;--card:#fff;--fg:#1c1c1c;--muted:#666;--border:#ddd;--accent:#1d81a2;--err:#c71e1d}
@media (prefers-color-scheme:dark){:root{--bg:#161615;--card:#222221;--fg:#eee;--muted:#aaa;--border:#3a3a38;--accent:#4fb3d4;--err:#ff7b7b}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;display:flex;justify-content:center;padding:40px 16px}
.card{background:var(--card);border:1px solid var(--border);border-radius:12px;width:100%;padding:28px}
h1{font-size:20px;margin:0 0 4px}p{margin:8px 0}.muted{color:var(--muted);font-size:13px}
ol{padding-left:20px;margin:12px 0}li{margin:6px 0}code{font-size:13px;background:var(--bg);padding:1px 5px;border-radius:4px}
label{display:block;font-weight:600;margin:16px 0 6px}input[type=password]{width:100%;padding:10px;border:1px solid var(--border);border-radius:8px;background:var(--bg);color:var(--fg);font:14px ui-monospace,Menlo,monospace}
.row{display:flex;flex-direction:row-reverse;gap:10px;margin-top:18px}button{flex:1;padding:10px;border-radius:8px;border:1px solid var(--border);background:var(--card);color:var(--fg);font:inherit;cursor:pointer}
button.primary{background:var(--accent);border-color:transparent;color:#fff;font-weight:600}.err{color:var(--err);font-weight:600}
.badge{display:inline-block;font-size:12px;padding:1px 8px;border-radius:999px;border:1px solid var(--border)}a{color:var(--accent)}
.wrap{max-width:480px;width:100%}.wide{max-width:680px}footer{text-align:center;margin-top:14px;font-size:13px;color:var(--muted)}footer a{color:var(--muted);margin:0 8px}
h2{font-size:16px;margin:20px 0 4px}ul{padding-left:20px;margin:8px 0}`;

/** Links to the operator's legal pages, shown in every page footer. */
export interface LegalLinks {
  /** Privacy policy URL; defaults to the server's own /privacy page. */
  privacyUrl?: string;
  /** Imprint / legal notice of the operator (required for public services in Germany). */
  imprintUrl?: string;
}

function footer(l: LegalLinks): string {
  const links = [
    `<a href="https://github.com/JohnnyTheTank/datawrapper-mcp-v2#readme">Docs</a>`,
    `<a href="${esc(l.privacyUrl ?? "/privacy")}">Privacy</a>`,
    l.imprintUrl ? `<a href="${esc(l.imprintUrl)}">Imprint</a>` : "",
  ];
  return `<footer>${links.filter(Boolean).join("")}</footer>`;
}

function shell(title: string, body: string, legal: LegalLinks = {}, wide = false): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>${STYLE}</style></head><body><div class="wrap${wide ? " wide" : ""}"><main class="card">${body}</main>${footer(legal)}</div></body></html>`;
}

export function consentPage(p: {
  clientName: string;
  redirectHost: string;
  ticket: string;
  error?: string;
  verified?: boolean;
  legal?: LegalLinks;
}): string {
  return shell(
    "Connect Datawrapper",
    `<h1>Connect Datawrapper</h1>
<p><strong>${esc(p.clientName)}</strong> ${p.verified ? '<span class="badge">verified client</span>' : ""} wants to create and edit charts in your Datawrapper account.</p>
<p class="muted">You will be sent back to <code>${esc(p.redirectHost)}</code>.</p>
<ol>
<li>Open <a href="https://app.datawrapper.de/account/api-tokens" target="_blank" rel="noopener noreferrer">Datawrapper → Settings → API tokens</a> and create a token.</li>
<li>Give it the scopes <code>chart:read</code> <code>chart:write</code> <code>folder:read</code> <code>folder:write</code> <code>auth:read</code> <code>auth:write</code> (add <code>team:read</code> for team folders).</li>
<li>Paste it below. It is stored only inside your encrypted connection tokens — never shown to the AI.</li>
</ol>
<form method="post" action="/authorize">
<input type="hidden" name="ticket" value="${esc(p.ticket)}">
<label for="token">Datawrapper API token</label>
<input id="token" name="token" type="password" autocomplete="off" spellcheck="false" placeholder="Paste your token" required>
${p.error ? `<p class="err" role="alert">${esc(p.error)}</p>` : ""}
<div class="row"><button type="submit" name="action" value="allow" class="primary">Connect</button><button type="submit" name="action" value="deny" formnovalidate>Cancel</button></div>
</form>
<p class="muted">Revoke access any time by deleting the token in Datawrapper.</p>`,
    p.legal,
  );
}

export function errorPage(message: string, legal?: LegalLinks): string {
  return shell(
    "Connection error",
    `<h1>Can't connect</h1><p class="err">${esc(message)}</p><p class="muted">Close this window and try connecting again from your app.</p>`,
    legal,
  );
}

/** Landing page at `/`. */
export function homePage(p: { mcpUrl: string; version: string; legal?: LegalLinks }): string {
  return shell(
    "Datawrapper MCP V2",
    `<h1>Datawrapper MCP V2</h1>
<p>An MCP server for <a href="https://www.datawrapper.de" rel="noopener noreferrer">Datawrapper</a>: create, style, preview and publish charts, maps and tables from Claude, ChatGPT and other MCP clients.</p>
<label for="url">MCP server URL</label>
<p><code id="url">${esc(p.mcpUrl)}</code></p>
<h2>Connect</h2>
<ol>
<li>In your client, add a custom connector (claude.ai: <em>Settings → Connectors → Add custom connector</em>) with the URL above.</li>
<li>Sign in: paste a Datawrapper API token on the consent page that opens.</li>
</ol>
<p class="muted">Version ${esc(p.version)} · open source under the MIT license.</p>`,
    p.legal,
  );
}

/** Privacy policy for this server (what the hosted service processes). */
export function privacyPage(p: { host: string; legal?: LegalLinks }): string {
  const controller = p.legal?.imprintUrl
    ? `the operator named in the <a href="${esc(p.legal.imprintUrl)}">imprint</a>`
    : `the operator of <code>${esc(p.host)}</code>`;
  return shell(
    "Privacy policy · Datawrapper MCP V2",
    `<h1>Privacy policy</h1>
<p class="muted">For the Datawrapper MCP V2 server at <code>${esc(p.host)}</code>.</p>
<h2>Controller</h2>
<p>Responsible for this service is ${controller}.</p>
<h2>What this service does</h2>
<p>The server connects AI assistants (MCP clients such as Claude or ChatGPT) to your Datawrapper account. It forwards the requests your assistant makes (for example chart data, titles and styling) to the Datawrapper API and returns the results. It is a pass-through: it keeps no database and stores no chart data.</p>
<h2>Your Datawrapper API token</h2>
<ul>
<li>You enter the token once on the sign-in page. It is checked against Datawrapper and then stored only inside encrypted (AES-256-GCM) connection tokens that are handed to your MCP client.</li>
<li>The server does not save the token, does not log it and never returns it to the AI model.</li>
<li>Access tokens expire after 1 hour, refresh tokens after 90 days. Delete the API token in Datawrapper to revoke access at any time.</li>
</ul>
<h2>Data processed</h2>
<ul>
<li><strong>Content of tool calls</strong> (chart data, texts, settings) — processed in memory only to fulfil the request and sent to Datawrapper.</li>
<li><strong>Technical data</strong> (IP address, time, requested path, status code) — processed by the hosting provider for delivery, security and rate limiting; kept in short-lived logs.</li>
<li><strong>Anonymous usage statistics</strong> — the server counts per day how many requests and tool calls it receives, how many different users make them, which MCP clients they use and which countries they come from. Only these totals are stored. To count users without recognising them, the user id is hashed with a random key that is kept in memory only and replaced every day; the hashes are discarded at the end of the day. The country is looked up once from the IP address of the browser you sign in with, in a local database (<a href="https://db-ip.com" rel="noopener noreferrer">IP Geolocation by DB-IP</a>); the IP address is not stored and not sent anywhere, and only the two-letter country code is kept inside your encrypted connection tokens. Countries with very few users are reported as "other".</li>
<li>No cookies, no tracking across days, no profiles, no third-party analytics.</li>
</ul>
<h2>Recipients</h2>
<ul>
<li><strong>Datawrapper GmbH</strong> (Berlin, Germany) — receives the requests you make; see <a href="https://www.datawrapper.de/privacy" rel="noopener noreferrer">Datawrapper's privacy policy</a>.</li>
<li><strong>Fly.io, Inc.</strong> (USA) — hosting; the server runs in Frankfurt, Germany. See <a href="https://fly.io/legal/privacy-policy" rel="noopener noreferrer">Fly.io's privacy policy</a>.</li>
<li>Your AI provider processes what you type and what the tools return under its own terms.</li>
</ul>
<h2>Legal basis and your rights</h2>
<p>Processing is necessary to provide the service you request (Art. 6(1)(b) GDPR) and, for technical logs and the anonymous usage statistics, our legitimate interest in keeping it secure and in knowing how much and where it is used (Art. 6(1)(f) GDPR). You have the right to access, rectification, erasure, restriction, objection and to lodge a complaint with a supervisory authority. Contact the controller for any request.</p>
<p class="muted">Source code: <a href="https://github.com/JohnnyTheTank/datawrapper-mcp-v2">github.com/JohnnyTheTank/datawrapper-mcp-v2</a></p>`,
    p.legal,
    true,
  );
}
