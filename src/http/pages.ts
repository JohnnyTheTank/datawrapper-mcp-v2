/** Server-rendered HTML for the OAuth consent flow and the privacy policy (no scripts, strict CSP). */
import { esc, type LegalLinks, layout } from "./site.js";

export type { LegalLinks } from "./site.js";

/** Sign-in and error pages: logo only, no navigation that could pull people out of the flow. */
function shell(title: string, body: string, legal: LegalLinks = {}): string {
  return layout({
    title,
    body: `<div class="page-narrow"><div class="card">${body}</div></div>`,
    legal,
    nav: "minimal",
  });
}

export interface ConsentClient {
  name: string;
  kind: "cimd" | "dcr";
  /** CIMD: domain that published the client metadata. */
  host?: string;
  known: boolean;
}

/** Who is asking, as far as the server can tell. Names chosen by the client itself are never shown as fact. */
function clientIdentity(c: ConsentClient): string {
  if (c.known)
    return `<strong>${esc(c.name)}</strong> <span class="badge">verified${c.host ? ` · ${esc(c.host)}` : ""}</span>`;
  if (c.kind === "cimd" && c.host) {
    const sameName = c.name.toLowerCase() === c.host.replace(/:\d+$/, "").toLowerCase();
    return `The app from <strong>${esc(c.host)}</strong>${sameName ? "" : ` (calls itself “${esc(c.name)}”)`}`;
  }
  return `An app calling itself <strong>“${esc(c.name)}”</strong> <span class="badge warn">unverified</span>`;
}

export function consentPage(p: {
  client: ConsentClient;
  /** Where the browser is sent after connecting (host or app scheme). */
  redirect: string;
  /** The redirect goes back to the client's own verified domain. */
  redirectMatches: boolean;
  ticket: string;
  error?: string;
  legal?: LegalLinks;
}): string {
  const warning = p.client.known
    ? ""
    : `<p class="caution" role="note">Only continue if you started connecting from your own AI app just now${p.redirectMatches ? "" : ` and you recognise <code>${esc(p.redirect)}</code>`}. Whoever receives this connection can create, edit, publish and delete charts in your account.</p>`;
  return shell(
    "Connect Datawrapper",
    `<h1>Connect Datawrapper</h1>
<p>${clientIdentity(p.client)} wants to create, edit and publish charts in your Datawrapper account.</p>
<p>After connecting you will be sent to <strong><code>${esc(p.redirect)}</code></strong>.</p>
${warning}
<ol>
<li>Open <a href="https://app.datawrapper.de/account/api-tokens" target="_blank" rel="noopener noreferrer">Datawrapper → Settings → API tokens</a> and create a token.</li>
<li>Give it the scopes <code>chart:read</code> <code>chart:write</code> <code>folder:read</code> <code>folder:write</code>. Optional: <code>team:read</code> (team folders), <code>auth:read</code> (show the token's scopes), <code>auth:write</code> (one-time sign-in links to the editor).</li>
<li>Paste it below. It is stored only inside your encrypted connection tokens — never shown to the AI.</li>
</ol>
<form method="post" action="/authorize">
<input type="hidden" name="ticket" value="${esc(p.ticket)}">
<label for="token">Datawrapper API token</label>
<input id="token" name="token" type="password" autocomplete="off" spellcheck="false" placeholder="Paste your token" required>
${p.error ? `<p class="err" role="alert">${esc(p.error)}</p>` : ""}
<div class="row"><button type="submit" name="action" value="allow" class="btn primary">Connect</button><button type="submit" name="action" value="deny" class="btn" formnovalidate>Cancel</button></div>
</form>
<p class="muted">Revoke access any time by deleting the token in Datawrapper. Connections end after 180 days at the latest.</p>`,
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

/** Privacy policy for this server (what the hosted service processes). */
export function privacyPage(p: { host: string; legal?: LegalLinks; stars?: number }): string {
  const controller = p.legal?.imprintUrl
    ? `the operator named in the <a href="${esc(p.legal.imprintUrl)}">imprint</a>`
    : `the operator of <code>${esc(p.host)}</code>`;
  return layout({
    title: "Privacy policy · Datawrapper MCP",
    stars: p.stars,
    legal: p.legal,
    body: `<article class="article"><h1>Privacy policy</h1>
<p class="muted">For the Datawrapper MCP V2 server at <code>${esc(p.host)}</code>.</p>
<h2>Controller</h2>
<p>Responsible for this service is ${controller}.</p>
<h2>What this service does</h2>
<p>The server connects AI assistants (MCP clients such as Claude or ChatGPT) to your Datawrapper account. It forwards the requests your assistant makes (for example chart data, titles and styling) to the Datawrapper API and returns the results. It is a pass-through: it keeps no database and stores no chart data.</p>
<h2>Your Datawrapper API token</h2>
<ul>
<li>You enter the token once on the sign-in page. It is checked against Datawrapper and then stored only inside encrypted (AES-256-GCM) connection tokens that are handed to your MCP client.</li>
<li>The server does not save the token, does not log it and never returns it to the AI model.</li>
<li>Access tokens expire after 1 hour, refresh tokens after 90 days; a connection ends 180 days after sign-in at the latest. Delete the API token in Datawrapper to revoke access at any time.</li>
</ul>
<h2>Data processed</h2>
<ul>
<li><strong>Content of tool calls</strong> (chart data, texts, settings) — processed in memory only to fulfil the request and sent to Datawrapper.</li>
<li><strong>Technical data</strong> (IP address, time, requested path, status code) — processed by the hosting provider for delivery, security and rate limiting; kept in short-lived logs.</li>
<li><strong>Usage statistics</strong> — the server counts per day how many requests and tool calls it receives, how many different users make them, which MCP clients they use (including the requests and tool calls per client) and which countries they come from, and per month how many different users there were. To count each user once, it keeps a keyed hash of the user id instead of the id: one per day and a separate one per month. The hashes of different days and months cannot be linked to each other, so the statistics do not show on which days someone used the service, and without the key, which never leaves the server, a hash cannot be turned back into a user id. The hashes are kept in the server's memory together with the client name and the country, are passed on only from one server process to the next when the server is updated, and are deleted two days after the day or month has ended; after that only the totals remain. The country is looked up once from the IP address of the browser you sign in with, in a local database (<a href="https://db-ip.com" rel="noopener noreferrer">IP Geolocation by DB-IP</a>); the IP address is not stored and not sent anywhere, and only the two-letter country code is kept inside your encrypted connection tokens. Countries with very few users are reported as "other".</li>
<li>No cookies, no profiles, no third-party analytics.</li>
</ul>
<h2>Recipients</h2>
<ul>
<li><strong>Datawrapper GmbH</strong> (Berlin, Germany) — receives the requests you make; see <a href="https://www.datawrapper.de/privacy" rel="noopener noreferrer">Datawrapper's privacy policy</a>.</li>
<li><strong>OpenStreetMap Nominatim</strong> — only when you use <code>boundary</code> markers on a locator map, the requested region name is sent to look up its outline (no token or account data).</li>
<li><strong>Fly.io, Inc.</strong> (USA) — hosting; the server runs in Frankfurt, Germany. See <a href="https://fly.io/legal/privacy-policy" rel="noopener noreferrer">Fly.io's privacy policy</a>.</li>
<li>Your AI provider processes what you type and what the tools return under its own terms.</li>
</ul>
<h2>Legal basis and your rights</h2>
<p>Processing is necessary to provide the service you request (Art. 6(1)(b) GDPR) and, for technical logs and the usage statistics, our legitimate interest in keeping it secure and in knowing how much and where it is used (Art. 6(1)(f) GDPR). You have the right to access, rectification, erasure, restriction, objection and to lodge a complaint with a supervisory authority. Contact the controller for any request.</p>
<p class="muted">Source code: <a href="https://github.com/JohnnyTheTank/datawrapper-mcp-v2">github.com/JohnnyTheTank/datawrapper-mcp-v2</a></p></article>`,
  });
}
