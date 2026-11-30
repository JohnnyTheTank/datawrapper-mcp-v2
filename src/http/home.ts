/** Landing page at `/`. */
import { GALLERY } from "./gallery.js";
import { REPO_URL } from "./github.js";
import { asset, DOCS_URL, esc, githubButton, icon, type LegalLinks, layout, VERSION } from "./site.js";
import type { ToolCatalog } from "./tool-catalog.js";

export interface HomeOptions {
  /** Public base URL of this server (no trailing slash). */
  baseUrl: string;
  mcpUrl: string;
  stars?: number;
  tools?: ToolCatalog;
  legal?: LegalLinks;
}

export const HOME_CSS = `
/* Hero */
.hero{padding:clamp(40px,7vw,88px) 0 clamp(56px,8vw,96px)}
.hero-grid{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:clamp(36px,5vw,72px);align-items:center}
.pill{display:inline-flex;align-items:center;gap:8px;font-size:14px;font-weight:600;color:var(--ink);text-decoration:none;border:1px solid var(--line);background:var(--surface);border-radius:999px;padding:5px 12px 5px 6px;margin-bottom:26px}
.pill b{background:var(--petrol-soft);color:var(--petrol-deep);border-radius:999px;padding:1px 9px;font-weight:700;font-variant-numeric:tabular-nums}
@media (prefers-color-scheme:dark){.pill b{color:var(--petrol)}}
.pill:hover{border-color:var(--petrol)}
.hero h1{font-size:clamp(40px,4.3vw,58px);line-height:1.02;letter-spacing:-.035em;font-weight:850;margin-bottom:22px}
.lede{font-size:clamp(18px,1.6vw,20px);color:var(--muted);max-width:34em;margin-bottom:30px}
.hero .urlbox{margin-bottom:14px}
.ctas{display:flex;flex-wrap:wrap;gap:10px;margin-bottom:18px}
.fine{font-size:14px;color:var(--muted);margin:0}
.demo{position:relative;padding-top:8px}
.bubble{position:relative;margin:0 0 64px auto;max-width:min(430px,88%);background:var(--petrol-deep);color:var(--on-petrol);padding:16px 20px;border-radius:18px 18px 4px 18px;font-size:16.5px;line-height:1.5;box-shadow:0 12px 32px -18px rgba(10,40,52,.55)}
@media (prefers-color-scheme:dark){.bubble{background:var(--petrol);box-shadow:none}}
.bubble .who{display:block;font-size:13px;font-weight:700;opacity:.8;margin-bottom:4px}
.shot{position:relative;margin:0}
.shot picture,.shot img{border-radius:22px}
.shot img{width:100%;box-shadow:0 30px 60px -36px rgba(10,40,52,.45)}
@media (prefers-color-scheme:dark){.shot img{box-shadow:0 30px 60px -30px #000}}
.anno{position:absolute;font-size:14px;line-height:1.3;color:var(--ink);font-weight:600;margin:0}
.anno-publish{right:3.5%;bottom:calc(100% + 12px);text-align:right}
/* Leader line from the note to the Publish button (93 % across, 15.5 % down the screenshot). */
.shot::before{content:"";position:absolute;right:7%;top:-8px;height:calc(15.5% + 8px);border-left:1.5px solid var(--ink)}
.anno-publish small{display:block;font-weight:400;color:var(--muted)}
.works{margin-top:clamp(48px,6vw,72px);padding-top:22px;border-top:1px solid var(--line);color:var(--muted);font-size:16px}
.works strong{color:var(--ink);font-weight:650}
@media (max-width:960px){.hero-grid{grid-template-columns:minmax(0,1fr)}.demo{max-width:640px}}
@media (max-width:520px){.bubble{margin-bottom:58px}.anno{font-size:13px}}

/* Features */
.features{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:44px 40px;list-style:none;padding:0;margin:0}
.features li{display:grid;grid-template-columns:44px 1fr;gap:10px 16px;align-content:start}
.features svg{width:44px;height:44px;padding:10px;border-radius:12px;background:var(--petrol-soft);color:var(--petrol-deep)}
@media (prefers-color-scheme:dark){.features svg{color:var(--petrol)}}
.features h3{font-size:19px;letter-spacing:-.01em;align-self:center}
.features p{grid-column:2;color:var(--muted);margin:0;font-size:16px}
@media (max-width:900px){.features{grid-template-columns:1fr 1fr}}
@media (max-width:600px){.features{grid-template-columns:1fr;gap:28px}}

/* Steps */
.steps{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px;list-style:none;padding:0;margin:0;counter-reset:step}
.steps>li{counter-increment:step;background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);padding:26px 24px 24px;position:relative}
.steps>li::before{content:counter(step);display:grid;place-items:center;width:34px;height:34px;border-radius:50%;background:var(--ink);color:var(--paper);font-weight:800;font-size:16px;margin-bottom:18px;font-variant-numeric:tabular-nums}
.steps h3{font-size:20px;margin-bottom:8px}
.steps p{color:var(--muted);margin:0;font-size:16px}
.steps .prompt{margin-top:16px;background:var(--sunk);border-radius:12px 12px 12px 4px;padding:12px 14px;color:var(--ink);font-size:15px}
@media (max-width:900px){.steps{grid-template-columns:1fr}}

/* Gallery */
.gallery{columns:3 280px;column-gap:24px}
.gallery figure{break-inside:avoid;margin:0 0 28px}
.gallery a{display:block;border-radius:12px;overflow:hidden;border:1px solid var(--line);background:#fff}
.gallery a:hover{border-color:var(--petrol)}
.gallery figcaption{padding:10px 2px 0;font-size:15px;line-height:1.4}
.gallery figcaption strong{display:block;font-weight:700}
.gallery figcaption span{color:var(--muted)}
.gallery-note{color:var(--muted);font-size:15px;margin-top:8px}

/* Connect */
.connect{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.5fr);gap:clamp(32px,5vw,64px);align-items:start}
.connect .urlbox{margin:22px 0 14px}
.tablist{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:18px}
.tablist[hidden]{display:none}
.tablist button{font:600 15px/1 var(--font);padding:10px 14px;border-radius:999px;border:1px solid var(--line);background:var(--surface);color:var(--ink);cursor:pointer}
.tablist button:hover{border-color:var(--petrol)}
.tablist button[aria-selected=true]{background:var(--ink);border-color:var(--ink);color:var(--paper)}
.panel{background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);padding:24px}
.panel+.panel{margin-top:14px}
.js .panel+.panel{margin-top:0}
.panel h3{font-size:19px;margin-bottom:10px}
.js .panel h3{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
.panel p:last-child{margin-bottom:0}
.snippet{position:relative;margin:0 0 14px}
.snippet pre{margin:0;background:var(--sunk);border-radius:10px;padding:14px 16px;padding-right:96px;overflow-x:auto;font-size:14px;line-height:1.55}
.snippet .copy{position:absolute;top:8px;right:8px}
.deeplinks{display:flex;flex-wrap:wrap;gap:10px;margin-bottom:16px}

/* Tools */
.legend{display:flex;flex-wrap:wrap;gap:8px 22px;list-style:none;padding:0;margin:-24px 0 36px;font-size:15px;color:var(--muted)}
.legend li,.tool{display:flex;align-items:baseline;gap:10px}
.kind{flex:none;width:10px;height:10px;border-radius:50%;border:2px solid var(--petrol);transform:translateY(-1px)}
.kind.write{background:var(--petrol)}
.kind.confirm{background:var(--signal);border-color:var(--signal)}
.toolgroups{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(320px,100%),1fr));gap:20px}
.toolgroup{background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);padding:22px 24px}
.toolgroup h3{font-size:18px;margin-bottom:14px;display:flex;justify-content:space-between;gap:12px}
.toolgroup h3 span{color:var(--muted);font-weight:600;font-variant-numeric:tabular-nums}
.toolgroup ul{list-style:none;padding:0;margin:0;display:grid;gap:12px}
.tool div{min-width:0}
.tool code{display:block;font-size:14px;font-weight:600;color:var(--ink);background:none;padding:0;white-space:normal;overflow-wrap:anywhere}
.tool span{display:block;font-size:14.5px;color:var(--muted);line-height:1.45}
.tool span code{display:inline;font-weight:400;color:inherit;font-size:13px}

/* Security */
.trust{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.4fr);gap:clamp(32px,5vw,72px)}
.trust ul{list-style:none;padding:0;margin:0;display:grid;grid-template-columns:1fr 1fr;gap:28px 32px}
.trust li h3{font-size:18px;margin-bottom:6px}
.trust li p{color:var(--muted);font-size:16px;margin:0}
.links{display:flex;flex-wrap:wrap;gap:10px;margin-top:22px}
@media (max-width:900px){.connect,.trust{grid-template-columns:minmax(0,1fr)}}
@media (max-width:600px){.trust ul{grid-template-columns:1fr}}

/* FAQ */
.faq{max-width:820px}
.faq details{border-bottom:1px solid var(--line)}
.faq details:first-child{border-top:1px solid var(--line)}
.faq summary{cursor:pointer;list-style:none;display:flex;justify-content:space-between;align-items:center;gap:20px;padding:20px 0;font-weight:700;font-size:18px}
.faq summary::-webkit-details-marker{display:none}
.faq summary::after{content:"";flex:none;width:10px;height:10px;border-right:2px solid var(--muted);border-bottom:2px solid var(--muted);transform:rotate(45deg) translate(-3px,-3px);transition:transform .2s}
.faq details[open] summary::after{transform:rotate(225deg) translate(-2px,-2px)}
.faq-more{margin-top:24px}
.section-head.flush{margin-bottom:0}
.faq details>div{padding:0 0 20px;color:var(--muted);max-width:68ch}

/* Closing band */
.band{background:var(--band);color:var(--band-ink);padding:clamp(56px,8vw,96px) 0}
.band .wrap{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:32px;align-items:end}
.band h2{font-size:clamp(30px,4.2vw,46px);margin-bottom:12px}
.band p{color:var(--band-muted);margin:0;font-size:18px}
.band .urlbox{border-color:transparent;margin-bottom:12px}
.band .gh{border-color:transparent}
@media (max-width:900px){.band .wrap{grid-template-columns:minmax(0,1fr);align-items:start}}
`;

const FEATURE_ICONS = {
  types: `<path d="M4 20V10M10 20V4M16 20v-7M22 20H2" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/>`,
  oneCall: `<rect x="3" y="4" width="18" height="16" rx="3" stroke="currentColor" stroke-width="2" fill="none"/><path d="m8 12 3 3 5-6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`,
  styling: `<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="16" cy="6" r="2" stroke="currentColor" stroke-width="2" fill="none"/><circle cx="10" cy="12" r="2" stroke="currentColor" stroke-width="2" fill="none"/><circle cx="18" cy="18" r="2" stroke="currentColor" stroke-width="2" fill="none"/>`,
  maps: `<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Z" stroke="currentColor" stroke-width="2" fill="none" stroke-linejoin="round"/><circle cx="12" cy="9.5" r="2.5" stroke="currentColor" stroke-width="2" fill="none"/>`,
  safe: `<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.3 7.5 9.5 4.3-1.2 7.5-4.9 7.5-9.5V6L12 3Z" stroke="currentColor" stroke-width="2" fill="none" stroke-linejoin="round"/><path d="m9 12 2 2 4-4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`,
  mcp: `<path d="M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0V8ZM12 17v4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`,
};

const FEATURES: [keyof typeof FEATURE_ICONS, string, string][] = [
  [
    "types",
    "Every chart type",
    "All 25 Datawrapper visualizations: bars, columns, lines, areas, pies, scatter plots, tables, and choropleth, symbol and locator maps.",
  ],
  [
    "oneCall",
    "Finished in one call",
    "Data, title, source, alt text, styling and annotations go in together. The assistant gets a PNG preview back and checks its own work.",
  ],
  [
    "styling",
    "Styling that fits each type",
    "Ask to sort, highlight or format numbers. The server translates that into the option each chart type really uses.",
  ],
  [
    "maps",
    "Maps without the fiddling",
    "Search 4,700+ basemaps in any language. Region names are matched to the map automatically, typos included.",
  ],
  [
    "safe",
    "Asks before anything goes public",
    "Input is validated before it reaches the API, so mistakes cost no quota. Publishing and deleting wait for your OK, and deleted charts can be restored.",
  ],
  [
    "mcp",
    "Built on the newest MCP",
    "Spec 2026-07-28 with skills, an interactive chart viewer inside the chat and OAuth sign-in. Self-host it or use the hosted server.",
  ],
];

interface Client {
  id: string;
  name: string;
  body: (url: string) => string;
}

function snippet(id: string, code: string): string {
  return `<div class="snippet"><pre id="${id}"><code>${esc(code)}</code></pre><button type="button" class="copy" data-copy="${id}" hidden>${icon.copy}<span>Copy</span></button></div>`;
}

/** One-click install links (same as in the README). */
function links(url: string) {
  const cursor = Buffer.from(JSON.stringify({ url })).toString("base64");
  const vscode = encodeURIComponent(JSON.stringify({ type: "http", url }));
  return {
    cursor: `https://cursor.com/en/install-mcp?name=datawrapper&config=${cursor}`,
    vscode: `https://vscode.dev/redirect/mcp/install?name=datawrapper&config=${vscode}`,
    insiders: `https://insiders.vscode.dev/redirect/mcp/install?name=datawrapper&config=${vscode}&quality=insiders`,
  };
}

const CLIENTS: Client[] = [
  {
    id: "claude",
    name: "Claude",
    body: () =>
      `<p>In claude.ai, Claude Desktop or the mobile apps open <strong>Settings → Connectors → Add custom connector</strong>. Name it “Datawrapper”, paste the server URL and choose <strong>Connect</strong>.</p><p>The interactive chart viewer works there too. On Team and Enterprise plans an owner can add the connector once for the whole organization.</p>`,
  },
  {
    id: "claude-code",
    name: "Claude Code",
    body: (url) =>
      `${snippet("snip-claude-code", `claude mcp add --transport http datawrapper ${url}`)}<p>Then run <code>/mcp</code> and choose <strong>Authenticate</strong>. The server's skills show up as <code>/datawrapper:&lt;skill&gt;</code>.</p>`,
  },
  {
    id: "chatgpt",
    name: "ChatGPT",
    body: () =>
      `<p>Turn on developer mode in ChatGPT's settings, then create a connector with the server URL and choose OAuth as authentication.</p>`,
  },
  {
    id: "cursor",
    name: "Cursor",
    body: (url) =>
      `<div class="deeplinks"><a class="btn" href="${esc(links(url).cursor)}" rel="noopener">Add to Cursor</a></div><p>Or add it to <code>~/.cursor/mcp.json</code>:</p>${snippet("snip-cursor", JSON.stringify({ mcpServers: { datawrapper: { url } } }, null, 2))}`,
  },
  {
    id: "vscode",
    name: "VS Code",
    body: (url) =>
      `<div class="deeplinks"><a class="btn" href="${esc(links(url).vscode)}" rel="noopener">Add to VS Code</a><a class="btn" href="${esc(links(url).insiders)}" rel="noopener">Add to VS Code Insiders</a></div><p>Or add it to <code>.vscode/mcp.json</code>:</p>${snippet("snip-vscode", JSON.stringify({ servers: { datawrapper: { type: "http", url } } }, null, 2))}`,
  },
  {
    id: "windsurf",
    name: "Windsurf",
    body: (url) =>
      `<p>Add it to <code>~/.codeium/windsurf/mcp_config.json</code>:</p>${snippet("snip-windsurf", JSON.stringify({ mcpServers: { datawrapper: { serverUrl: url } } }, null, 2))}`,
  },
  {
    id: "codex",
    name: "Codex",
    body: (url) =>
      snippet("snip-codex", `codex mcp add datawrapper --url ${url}\ncodex mcp login datawrapper`),
  },
  {
    id: "goose",
    name: "Goose",
    body: () =>
      `<p>Run <code>goose configure</code>, choose <strong>Add Extension → Remote Extension (Streamable HTTP)</strong> and paste the server URL.</p>`,
  },
  {
    id: "other",
    name: "Other clients",
    body: (url) =>
      `<p>Any client that supports remote MCP servers (Streamable HTTP) with OAuth works:</p>${snippet("snip-other", JSON.stringify({ type: "http", url }))}<p>Clients without remote servers can <a href="${REPO_URL}#-run-locally" rel="noopener">run it locally</a> with Node.js.</p>`,
  },
];

const FAQ: [string, string][] = [
  [
    "Does it cost anything?",
    "No. The hosted server and the code (MIT license) are free. Datawrapper's API is free for 500 chart creations, 1,000 publishes and 3,000 exports per workspace and month; previews count as exports. The server checks your input before calling the API and caches previews, so failed attempts cost nothing.",
  ],
  [
    "Do I need a paid Datawrapper plan?",
    `No, a free <a href="https://www.datawrapper.de" rel="noopener">Datawrapper</a> account is enough. Charts are created in your own workspace, with your team's theme and folders.`,
  ],
  [
    "Can the AI see my Datawrapper token?",
    "No. You paste the token on this server's sign-in page, not into the chat. It is checked against Datawrapper and then kept only inside encrypted connection tokens held by your client. The server stores nothing, logs no tokens and never shows the token to the model. Delete the token in Datawrapper to revoke access.",
  ],
  [
    "Hosted or local?",
    `The hosted server suits almost everyone: no install, works in web and mobile clients, always up to date. <a href="${REPO_URL}#-run-locally" rel="noopener">Run it locally</a> to keep the token on your machine, save exports to disk or add house rules, or <a href="${REPO_URL}#-self-host-a-remote-server" rel="noopener">self-host</a> it on your own domain.`,
  ],
  [
    "My map shows grey regions.",
    "Those regions didn't match the basemap. Ask the assistant to run <code>match_regions</code>: it lists unmatched values with suggestions. Codes (ISO, AGS, FIPS) instead of names always match.",
  ],
  [
    "The assistant doesn't publish my chart.",
    "Publishing needs your confirmation. In clients without a confirmation dialog, tell the assistant explicitly that it may publish.",
  ],
];

function toolsSection(tools: ToolCatalog | undefined): string {
  if (!tools) return "";
  const groups = tools.groups
    .map(
      (g) =>
        `<div class="toolgroup"><h3>${esc(g.title)} <span>${g.tools.length}</span></h3><ul>${g.tools
          .map(
            (t) =>
              `<li class="tool"><i class="kind ${t.kind}" aria-hidden="true"></i><div><code>${esc(t.name)}</code><span>${inlineCode(t.summary)}</span></div></li>`,
          )
          .join("")}</ul></div>`,
    )
    .join("");
  return `<section class="section" id="tools" aria-labelledby="tools-h"><div class="wrap">
<div class="section-head"><h2 id="tools-h">${tools.count} tools your assistant can use</h2><p>From analyzing a CSV to publishing and organizing charts in folders. Your assistant picks the right ones; you just describe what you need.</p></div>
<ul class="legend"><li><i class="kind read" aria-hidden="true"></i>Only reads</li><li><i class="kind write" aria-hidden="true"></i>Changes charts or folders</li><li><i class="kind confirm" aria-hidden="true"></i>Asks you first</li></ul>
<div class="toolgroups">${groups}</div></div></section>`;
}

/** Escapes text and turns `backtick` spans into <code>. */
function inlineCode(text: string): string {
  return esc(text).replace(/`([^`]+)`/g, "<code>$1</code>");
}

function urlBox(id: string, url: string): string {
  return `<div class="urlbox"><code id="${id}">${esc(url)}</code><button type="button" class="copy" data-copy="${id}" hidden>${icon.copy}<span>Copy</span></button></div>`;
}

function head(p: HomeOptions): string {
  const description =
    "Free, open-source MCP server for Datawrapper: let Claude, ChatGPT, Cursor and other AI assistants create, style, preview and publish charts, maps and tables.";
  const image = `${p.baseUrl}/assets/og.png`;
  const ld = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "Datawrapper MCP V2",
    applicationCategory: "DeveloperApplication",
    operatingSystem: "Any",
    description,
    url: `${p.baseUrl}/`,
    image,
    softwareVersion: VERSION,
    license: "https://opensource.org/licenses/MIT",
    codeRepository: REPO_URL,
    offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" },
  };
  return `<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(p.baseUrl)}/">
<meta property="og:type" content="website"><meta property="og:site_name" content="Datawrapper MCP">
<meta property="og:title" content="Datawrapper MCP: charts, maps and tables from your AI assistant">
<meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${esc(p.baseUrl)}/">
<meta property="og:image" content="${esc(image)}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Datawrapper MCP logo next to four example charts made with it">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>
`;
}

export function homePage(p: HomeOptions): string {
  const url = p.mcpUrl;
  const tabs = CLIENTS.map(
    (c, i) =>
      `<button type="button" role="tab" id="tab-${c.id}" aria-controls="panel-${c.id}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${esc(c.name)}</button>`,
  ).join("");
  const panels = CLIENTS.map(
    (c) =>
      `<div class="panel" role="tabpanel" id="panel-${c.id}" aria-labelledby="tab-${c.id}"><h3>${esc(c.name)}</h3>${c.body(url)}</div>`,
  ).join("");
  const gallery = GALLERY.map(
    (g, i) =>
      `<figure><a href="${asset(`gallery/${g.file}.webp`)}"><img src="${asset(`gallery/${g.file}.webp`)}" width="${g.width}" height="${g.height}" alt="${esc(g.alt)}" loading="${i < 3 ? "eager" : "lazy"}" decoding="async"></a><figcaption><strong>${esc(g.type)}</strong><span>${esc(g.features)}</span></figcaption></figure>`,
  ).join("");

  const body = `
<section class="hero"><div class="wrap hero-grid">
<div>
<a class="pill" href="${REPO_URL}/blob/main/CHANGELOG.md" rel="noopener"><b>v${esc(VERSION)}</b>See what's new</a>
<h1>From a sentence to a finished Datawrapper chart</h1>
<p class="lede">Connect Claude, ChatGPT, Cursor or any other AI assistant to your Datawrapper account. Describe the chart you need; the assistant builds it, checks the preview and publishes when you say so.</p>
${urlBox("url-hero", url)}
<div class="ctas"><a class="btn primary" href="#connect">Connect your assistant</a><a class="btn" href="#gallery">See example charts</a></div>
<p class="fine">Free and open source. Works with a free Datawrapper account.</p>
</div>
<div class="demo">
<p class="bubble"><span class="who">You</span>Chart the CO₂ concentration at Mauna Loa since 1958 and show the trend in red.</p>
<figure class="shot">
<p class="anno anno-publish">Publishing waits for your OK<small>Edit in Datawrapper, export PNG, switch to dark mode</small></p>
<picture><source srcset="${asset("viewer-dark.webp")}" media="(prefers-color-scheme: dark)"><img src="${asset("viewer-light.webp")}" width="1366" height="782" alt="The chart viewer inside the chat showing a Datawrapper line chart of rising CO₂ concentration since 1958 in chart-only mode, with buttons for desktop and mobile preview, light and dark mode, chart-only toggle, editing, PNG export and publishing" fetchpriority="high"></picture>
</figure>
</div>
</div>
<div class="wrap"><p class="works"><strong>Works with</strong> Claude, ChatGPT, Cursor, VS Code, Windsurf, Codex, Goose and every client that connects to remote MCP servers with OAuth.</p></div>
</section>

<section class="section" id="features" aria-labelledby="features-h"><div class="wrap">
<div class="section-head"><h2 id="features-h">Everything Datawrapper can draw, in plain language</h2><p>You talk about the story in your data. The server knows how Datawrapper wants it.</p></div>
<ul class="features">${FEATURES.map(
    ([k, t, d]) =>
      `<li><svg viewBox="0 0 24 24" aria-hidden="true">${FEATURE_ICONS[k]}</svg><h3>${esc(t)}</h3><p>${esc(d)}</p></li>`,
  ).join("")}</ul>
</div></section>

<section class="section" id="how" aria-labelledby="how-h"><div class="wrap">
<div class="section-head"><h2 id="how-h">Set up in two minutes</h2><p>No install, no config files. You need a Datawrapper account and an AI app that supports connectors.</p></div>
<ol class="steps">
<li><h3>Add the server</h3><p>Paste the server URL into your AI app as a custom connector. <a href="#connect">Instructions for each app</a></p></li>
<li><h3>Sign in once</h3><p>Create an <a href="https://app.datawrapper.de/account/api-tokens" rel="noopener">API token in Datawrapper</a> and paste it on the sign-in page that opens. It stays encrypted, and the AI never sees it.</p></li>
<li><h3>Ask for a chart</h3><p>Describe the data and the point you want to make.</p><p class="prompt">Look up annual inflation in Germany, France and Italy since 2015 and make a line chart. Highlight Germany and shade the 2022 energy crisis.</p></li>
</ol>
</div></section>

<section class="section" id="gallery" aria-labelledby="gallery-h"><div class="wrap">
<div class="section-head"><h2 id="gallery-h">Each of these charts took one request</h2><p>Real data, rendered by Datawrapper. Every chart here was made with a single <code>create_chart</code> call.</p></div>
<div class="gallery">${gallery}</div>
<p class="gallery-note">The exact calls are in <a href="${REPO_URL}/blob/main/scripts/gen-readme-gallery.ts" rel="noopener">scripts/gen-readme-gallery.ts</a>.</p>
</div></section>

<section class="section" id="connect" aria-labelledby="connect-h"><div class="wrap connect">
<div><div class="section-head flush"><h2 id="connect-h">Connect your assistant</h2>
<p>Every app uses the same server URL. The first time, a sign-in page asks for your Datawrapper API token.</p></div>
${urlBox("url-connect", url)}
<p class="fine">Token scopes: <code>chart:read</code> <code>chart:write</code> <code>folder:read</code> <code>folder:write</code>. Optional: <code>team:read</code>, <code>auth:read</code>, <code>auth:write</code>.</p></div>
<div><div class="tablist" role="tablist" aria-label="AI apps" hidden>${tabs}</div>${panels}</div>
</div></section>

${toolsSection(p.tools)}

<section class="section" id="security" aria-labelledby="security-h"><div class="wrap trust">
<div><div class="section-head flush"><h2 id="security-h">Your account stays yours</h2>
<p>The server only passes requests through to Datawrapper. It keeps no database and no chart data.</p></div>
<div class="links"><a class="btn" href="${esc(p.legal?.privacyUrl ?? "/privacy")}">Privacy policy</a><a class="btn" href="${REPO_URL}/blob/main/SECURITY.md#security-model" rel="noopener">Security details</a></div></div>
<ul>
<li><h3>The token stays encrypted</h3><p>Checked against Datawrapper, then kept only inside AES-256-GCM-encrypted connection tokens held by your client. Never logged, never shown to the model.</p></li>
<li><h3>You decide what goes public</h3><p>Publishing, unpublishing, deleting, comments and large bulk copies wait for your confirmation. Deleted charts go to the trash first.</p></li>
<li><h3>No tracking</h3><p>No cookies, no analytics, no profiles. The server only counts totals per day and month.</p></li>
<li><h3>Hosted in Frankfurt</h3><p>Runs on Fly.io in Germany. Your charts and API quota stay in your own Datawrapper workspace.</p></li>
</ul>
</div></section>

<section class="section" id="faq" aria-labelledby="faq-h"><div class="wrap">
<div class="section-head"><h2 id="faq-h">Questions</h2></div>
<div class="faq">${FAQ.map(([q, a]) => `<details><summary>${esc(q)}</summary><div><p>${a}</p></div></details>`).join("")}</div>
<p class="fine faq-more">More answers in the <a href="${DOCS_URL}" rel="noopener">documentation</a>.</p>
</div></section>

<section class="band" aria-labelledby="band-h"><div class="wrap">
<div><h2 id="band-h">Make your next chart by asking for it</h2><p>Add the server to your assistant and sign in with your Datawrapper token.</p></div>
<div>${urlBox("url-band", url)}${githubButton(p.stars)}</div>
</div></section>`;

  return layout({
    title: "Datawrapper MCP: charts, maps and tables from your AI assistant",
    body,
    legal: p.legal,
    onHome: true,
    stars: p.stars,
    head: head(p),
    script: true,
  });
}
