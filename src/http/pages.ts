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
.card{background:var(--card);border:1px solid var(--border);border-radius:12px;max-width:480px;width:100%;padding:28px}
h1{font-size:20px;margin:0 0 4px}p{margin:8px 0}.muted{color:var(--muted);font-size:13px}
ol{padding-left:20px;margin:12px 0}li{margin:6px 0}code{font-size:13px;background:var(--bg);padding:1px 5px;border-radius:4px}
label{display:block;font-weight:600;margin:16px 0 6px}input[type=password]{width:100%;padding:10px;border:1px solid var(--border);border-radius:8px;background:var(--bg);color:var(--fg);font:14px ui-monospace,Menlo,monospace}
.row{display:flex;flex-direction:row-reverse;gap:10px;margin-top:18px}button{flex:1;padding:10px;border-radius:8px;border:1px solid var(--border);background:var(--card);color:var(--fg);font:inherit;cursor:pointer}
button.primary{background:var(--accent);border-color:transparent;color:#fff;font-weight:600}.err{color:var(--err);font-weight:600}
.badge{display:inline-block;font-size:12px;padding:1px 8px;border-radius:999px;border:1px solid var(--border)}a{color:var(--accent)}`;

function shell(title: string, body: string): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>${STYLE}</style></head><body><main class="card">${body}</main></body></html>`;
}

export function consentPage(p: {
  clientName: string;
  redirectHost: string;
  ticket: string;
  error?: string;
  verified?: boolean;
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
  );
}

export function errorPage(message: string): string {
  return shell(
    "Connection error",
    `<h1>Can't connect</h1><p class="err">${esc(message)}</p><p class="muted">Close this window and try connecting again from your app.</p>`,
  );
}
