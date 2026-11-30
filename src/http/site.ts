/**
 * Shared layout of the hosted HTML pages: design tokens and stylesheet, header with navigation and
 * GitHub button, footer, and the one small inline script of the landing page (allowed by its hash).
 */
import { createHash } from "node:crypto";
import { loadConfig } from "../config.js";
import { formatCount, REPO_URL } from "./github.js";

export const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!,
  );

/** Links to the operator's legal pages, shown in every page footer. */
export interface LegalLinks {
  /** Privacy policy URL; defaults to the server's own /privacy page. */
  privacyUrl?: string;
  /** Imprint / legal notice of the operator (required for public services in Germany). */
  imprintUrl?: string;
}

export const DOCS_URL = `${REPO_URL}#readme`;
export const VERSION = loadConfig().version;

let assetVersion = VERSION;

/**
 * Set once by the HTTP app to a hash of the stylesheet and the files in public/, so the
 * forever-cached /assets/ URLs change whenever their content does (not only on releases).
 */
export function setAssetVersion(v: string): void {
  assetVersion = v;
}

/** URL of a file in public/ (or the stylesheet), versioned so it can be cached forever. */
export const asset = (path: string) => `/assets/${path}?v=${encodeURIComponent(assetVersion)}`;

/** The font is referenced from the stylesheet itself, so its URL cannot depend on the stylesheet's hash. */
export const FONT_URL = `/assets/fonts/schibsted-grotesk.woff2?v=${encodeURIComponent(VERSION)}`;

export const icon = {
  github: `<svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M8 0c4.42 0 8 3.58 8 8a8.013 8.013 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27-.68 0-1.36.09-2 .27-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.995 7.995 0 0 1 0 8c0-4.42 3.58-8 8-8Z"/></svg>`,
  star: `<svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path fill="currentColor" d="M8 .25a.75.75 0 0 1 .673.418l1.882 3.815 4.21.612a.75.75 0 0 1 .416 1.279l-3.046 2.97.719 4.192a.751.751 0 0 1-1.088.791L8 12.347l-3.766 1.98a.75.75 0 0 1-1.088-.79l.72-4.194L.818 6.374a.75.75 0 0 1 .416-1.28l4.21-.611L7.327.668A.75.75 0 0 1 8 .25Z"/></svg>`,
  copy: `<svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path fill="currentColor" d="M0 6.75C0 5.784.784 5 1.75 5h1.5a.75.75 0 0 1 0 1.5h-1.5a.25.25 0 0 0-.25.25v7.5c0 .138.112.25.25.25h7.5a.25.25 0 0 0 .25-.25v-1.5a.75.75 0 0 1 1.5 0v1.5A1.75 1.75 0 0 1 9.25 16h-7.5A1.75 1.75 0 0 1 0 14.25Z"/><path fill="currentColor" d="M5 1.75C5 .784 5.784 0 6.75 0h7.5C15.216 0 16 .784 16 1.75v7.5A1.75 1.75 0 0 1 14.25 11h-7.5A1.75 1.75 0 0 1 5 9.25Zm1.75-.25a.25.25 0 0 0-.25.25v7.5c0 .138.112.25.25.25h7.5a.25.25 0 0 0 .25-.25v-7.5a.25.25 0 0 0-.25-.25Z"/></svg>`,
  external: `<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path fill="currentColor" d="M3.75 2h3.5a.75.75 0 0 1 0 1.5h-3.5a.25.25 0 0 0-.25.25v8.5c0 .138.112.25.25.25h8.5a.25.25 0 0 0 .25-.25v-3.5a.75.75 0 0 1 1.5 0v3.5A1.75 1.75 0 0 1 12.25 14h-8.5A1.75 1.75 0 0 1 2 12.25v-8.5C2 2.784 2.784 2 3.75 2Zm6.854-1h4.146a.25.25 0 0 1 .25.25v4.146a.25.25 0 0 1-.427.177L13.03 4.03 9.28 7.78a.751.751 0 0 1-1.042-.018.751.751 0 0 1-.018-1.042l3.75-3.75-1.543-1.543A.25.25 0 0 1 10.604 1Z"/></svg>`,
  menu: `<svg viewBox="0 0 16 16" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M1 2.75A.75.75 0 0 1 1.75 2h12.5a.75.75 0 0 1 0 1.5H1.75A.75.75 0 0 1 1 2.75Zm0 5A.75.75 0 0 1 1.75 7h12.5a.75.75 0 0 1 0 1.5H1.75A.75.75 0 0 1 1 7.75ZM1.75 12h12.5a.75.75 0 0 1 0 1.5H1.75a.75.75 0 0 1 0-1.5Z"/></svg>`,
};

/** The logo, colored by the page's light/dark tokens. */
export const logo = (size = 36) =>
  `<svg class="logo" viewBox="0 0 128 128" width="${size}" height="${size}" aria-hidden="true"><rect class="l-bg" x="4" y="4" width="120" height="120" rx="28"/><rect class="l-b1" x="26" y="70" width="18" height="34" rx="4"/><rect class="l-b2" x="55" y="54" width="18" height="50" rx="4"/><rect class="l-b3" x="84" y="36" width="18" height="68" rx="4"/><path class="l-ln" d="M35 56 L64 40 L93 22" fill="none" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><circle class="l-dot l-ln" cx="35" cy="56" r="7" stroke-width="6"/><circle class="l-dot l-ln" cx="64" cy="40" r="7" stroke-width="6"/><circle class="l-hi l-ln" cx="93" cy="22" r="7" stroke-width="6"/></svg>`;

export const SITE_CSS = `
@font-face{font-family:"Schibsted Grotesk";font-style:normal;font-weight:400 900;font-display:swap;src:url(${FONT_URL}) format("woff2");unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}
:root{color-scheme:light dark;
--paper:#f4f7f8;--surface:#fff;--sunk:#e9f0f2;--ink:#15252c;--muted:#53656c;--line:#d5e0e4;
--petrol:#1a7393;--petrol-deep:#15607a;--petrol-soft:#dff0f6;--signal:#c71e1d;--on-petrol:#fff;
--band:#15607a;--band-ink:#f2f9fb;--band-muted:#bfe0ea;
--l-bg:#e3eef2;--l-b1:#5fc0e0;--l-b2:#1d81a2;--l-b3:#15607a;--l-ln:#1c2b33;--l-hi:#c71e1d;
--font:"Schibsted Grotesk",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;--mono:ui-monospace,"SF Mono",Menlo,Consolas,monospace;
--radius:14px;--page:1160px;--gutter:clamp(16px,4vw,40px)}
@media (prefers-color-scheme:dark){:root{
--paper:#0e191e;--surface:#15232a;--sunk:#0a1317;--ink:#e5eef1;--muted:#9bb0b8;--line:#263840;
--petrol:#62c3e3;--petrol-deep:#7fd3ee;--petrol-soft:#14313b;--signal:#ff6b5e;--on-petrol:#06222c;
--band:#123a48;--band-ink:#eef8fb;--band-muted:#a9cfdb;
--l-bg:#13232b;--l-b1:#2a7d99;--l-b2:#45a9cc;--l-b3:#7fd3ee;--l-ln:#f0f4f5;--l-hi:#ff6b5e}}
.l-bg{fill:var(--l-bg)}.l-b1{fill:var(--l-b1)}.l-b2{fill:var(--l-b2)}.l-b3{fill:var(--l-b3)}.l-ln{stroke:var(--l-ln)}.l-dot{fill:var(--l-bg)}.l-hi{fill:var(--l-hi)}
*,*::before,*::after{box-sizing:border-box}
html{scroll-behavior:smooth;scroll-padding-top:88px;-webkit-text-size-adjust:100%}
@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}*{transition:none!important;animation:none!important}}
body{margin:0;background:var(--paper);color:var(--ink);font:400 17px/1.6 var(--font);font-feature-settings:"ss01";-webkit-font-smoothing:antialiased;overflow-x:hidden}
a{color:var(--petrol);text-underline-offset:.18em;text-decoration-thickness:1px}a:hover{text-decoration-thickness:2px}
:focus-visible{outline:3px solid var(--petrol);outline-offset:3px;border-radius:6px}
img{max-width:100%;height:auto;display:block}
code,pre,kbd{font-family:var(--mono);font-size:.86em}
:not(pre)>code{background:var(--sunk);padding:.1em .4em;border-radius:5px;white-space:nowrap}
h1,h2,h3{line-height:1.1;margin:0;font-weight:800;letter-spacing:-.022em;text-wrap:balance}
p{margin:0 0 1em}ul,ol{margin:0 0 1em;padding-left:1.2em}
.wrap{max-width:var(--page);margin:0 auto;padding:0 var(--gutter)}
.skip{position:absolute;left:-999px;top:8px;z-index:100;background:var(--surface);padding:8px 14px;border-radius:8px}.skip:focus{left:12px}
.vh{position:absolute!important;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}

/* Header */
.top{position:sticky;top:0;z-index:20;background:color-mix(in srgb,var(--paper) 86%,transparent);backdrop-filter:saturate(1.4) blur(12px);-webkit-backdrop-filter:saturate(1.4) blur(12px);border-bottom:1px solid transparent}
.top.lined,.top:has(+ main .page-narrow),.top:has(+ main .article){border-bottom-color:var(--line)}
.top .wrap{display:flex;align-items:center;gap:20px;height:68px}
.brand{display:flex;align-items:center;gap:10px;color:var(--ink);text-decoration:none;font-weight:800;font-size:18px;letter-spacing:-.01em;white-space:nowrap}
.brand .v{font-size:12px;font-weight:700;color:var(--petrol);border:1.5px solid currentColor;border-radius:6px;padding:0 5px;line-height:1.5;letter-spacing:0}
.nav{display:flex;gap:4px;margin-left:auto}
.nav a{color:var(--ink);text-decoration:none;font-weight:550;font-size:15px;padding:8px 12px;border-radius:8px;display:inline-flex;align-items:center;gap:5px}
.nav a:hover{background:var(--sunk)}
.gh{display:inline-flex;align-items:stretch;border:1px solid var(--line);border-radius:10px;overflow:hidden;color:var(--ink);text-decoration:none;font-weight:650;font-size:14px;background:var(--surface);white-space:nowrap}
.gh>span{display:inline-flex;align-items:center;gap:7px;padding:7px 11px}
.gh .count{border-left:1px solid var(--line);background:var(--sunk);font-variant-numeric:tabular-nums;gap:5px}
.gh:hover{border-color:var(--petrol)}
.menu{display:none;margin-left:auto}
.menu summary{list-style:none;cursor:pointer;padding:8px;border-radius:8px;display:flex}.menu summary::-webkit-details-marker{display:none}
.menu[open] summary{background:var(--sunk)}
.menu nav{position:absolute;left:0;right:0;top:68px;background:var(--paper);border-bottom:1px solid var(--line);padding:8px var(--gutter) 16px;display:grid}
.menu nav a{color:var(--ink);text-decoration:none;font-weight:600;padding:12px 0;border-bottom:1px solid var(--line)}
.menu nav a:last-child{border:0}
@media (max-width:900px){.top .nav{display:none}.menu{display:block;margin-left:0}.top .gh{margin-left:auto}}
.menu nav a{display:flex;align-items:center;gap:8px}.menu .stars{display:inline-flex;align-items:center;gap:4px;margin-left:auto;color:var(--muted);font-variant-numeric:tabular-nums}
@media (max-width:560px){.top .gh{display:none}.menu{margin-left:auto}}

/* Buttons and URL box */
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;font:650 15px/1 var(--font);padding:13px 18px;border-radius:10px;border:1px solid var(--line);background:var(--surface);color:var(--ink);text-decoration:none;cursor:pointer;white-space:nowrap}
.btn:hover{border-color:var(--petrol)}
.btn.primary{background:var(--petrol-deep);border-color:var(--petrol-deep);color:var(--on-petrol)}
@media (prefers-color-scheme:dark){.btn.primary{background:var(--petrol);border-color:var(--petrol)}}
.btn.primary:hover{filter:brightness(1.08)}
.urlbox{display:flex;align-items:center;gap:6px;background:var(--surface);border:1.5px solid var(--petrol);border-radius:12px;padding:6px 6px 6px 16px;max-width:560px}
.urlbox code{flex:1;min-width:0;font-size:15px;overflow-x:auto;white-space:nowrap;background:none;padding:6px 0;scrollbar-width:none;color:var(--ink)}
.copy{display:inline-flex;align-items:center;gap:6px;font:650 14px/1 var(--font);padding:10px 12px;border-radius:8px;border:0;background:var(--petrol-soft);color:var(--petrol-deep);cursor:pointer;flex:none}
@media (prefers-color-scheme:dark){.copy{color:var(--petrol)}}
.copy:hover{filter:brightness(.96)}.copy[data-state=done]{background:var(--petrol-deep);color:var(--on-petrol)}
.copy[hidden]{display:none}

/* Sections */
.section{padding:clamp(64px,9vw,112px) 0}
.section+.section{border-top:1px solid var(--line)}
.section-head{max-width:680px;margin-bottom:clamp(32px,5vw,52px)}
.section-head h2{font-size:clamp(30px,4.2vw,44px);margin-bottom:14px}
.section-head p{color:var(--muted);font-size:19px;margin:0}

/* Footer */
.foot{border-top:1px solid var(--line);padding:56px 0 40px;font-size:15px;color:var(--muted)}
.foot-grid{display:grid;grid-template-columns:1.6fr repeat(3,1fr);gap:32px}
.foot h3{font-size:14px;font-weight:700;color:var(--ink);letter-spacing:0;margin-bottom:12px}
.foot ul{list-style:none;padding:0;margin:0;display:grid;gap:8px}
.foot a{color:var(--muted);text-decoration:none}.foot a:hover{color:var(--ink);text-decoration:underline}
.foot .about p{max-width:34ch;margin-top:14px}
.foot-base{display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px;margin-top:44px;padding-top:20px;border-top:1px solid var(--line);font-size:14px}
@media (max-width:760px){.foot-grid{grid-template-columns:1fr 1fr}.foot .about{grid-column:1/-1}}
.foot-min{text-align:center;padding:28px 0 40px;font-size:14px;color:var(--muted)}
.foot-min a{color:var(--muted);margin:0 10px}

/* Narrow pages (sign-in, errors) */
.page-narrow{max-width:520px;margin:48px auto 0;padding:0 16px}
.card{background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);padding:clamp(22px,4vw,32px)}
.card h1{font-size:26px;margin-bottom:10px}
.card ol{padding-left:20px;margin:14px 0}.card li{margin:8px 0}
.card label{display:block;font-weight:700;margin:18px 0 6px}
.card input[type=password]{width:100%;padding:12px;border:1px solid var(--line);border-radius:10px;background:var(--paper);color:var(--ink);font:15px var(--mono)}
.card input[type=password]:focus-visible{outline:3px solid var(--petrol);outline-offset:1px}
.row{display:flex;flex-direction:row-reverse;gap:10px;margin-top:20px}.row .btn{flex:1}
.muted{color:var(--muted);font-size:14px}.err{color:var(--signal);font-weight:650}
.badge{display:inline-block;font-size:12px;font-weight:650;padding:1px 8px;border-radius:999px;border:1px solid var(--line);vertical-align:2px}.badge.warn{border-color:var(--signal);color:var(--signal)}
.caution{border-left:3px solid var(--signal);padding:8px 12px;background:var(--sunk);border-radius:0 8px 8px 0}

/* Article pages (privacy) */
.article{max-width:740px;margin:0 auto;padding:clamp(40px,7vw,72px) var(--gutter) 24px}
.article h1{font-size:clamp(34px,5vw,48px);margin-bottom:10px}
.article h2{font-size:22px;margin:40px 0 10px}
.article li{margin:8px 0}
`;

/** Copy buttons and client tabs. Everything works without it (buttons stay hidden, all tab panels show). */
export const SITE_SCRIPT = `(()=>{document.documentElement.classList.add("js");
for(const m of document.querySelectorAll(".menu"))m.addEventListener("click",e=>{if(e.target.closest("a"))m.open=false});
for(const b of document.querySelectorAll("[data-copy]")){b.hidden=false;b.addEventListener("click",async()=>{const s=document.getElementById(b.dataset.copy);const l=b.querySelector("span");try{await navigator.clipboard.writeText(s.textContent.trim());b.dataset.state="done";l.textContent="Copied";setTimeout(()=>{b.dataset.state="";l.textContent="Copy"},1800)}catch{l.textContent="Press ⌘C";const r=document.createRange();r.selectNodeContents(s);getSelection().removeAllRanges();getSelection().addRange(r)}})}
for(const list of document.querySelectorAll("[role=tablist]")){const tabs=[...list.querySelectorAll("[role=tab]")];list.hidden=false;
const pick=(t,focus)=>{for(const x of tabs){const on=x===t;x.setAttribute("aria-selected",String(on));x.tabIndex=on?0:-1;document.getElementById(x.getAttribute("aria-controls")).hidden=!on}if(focus)t.focus()};
list.addEventListener("click",e=>{const t=e.target.closest("[role=tab]");if(t)pick(t)});
list.addEventListener("keydown",e=>{const i=tabs.indexOf(document.activeElement);const n={ArrowRight:i+1,ArrowLeft:i-1,Home:0,End:tabs.length-1}[e.key];if(i<0||n===undefined)return;e.preventDefault();pick(tabs[(n+tabs.length)%tabs.length],true)});
pick(tabs.find(t=>t.getAttribute("aria-selected")==="true")||tabs[0])}})();`;

export const SITE_SCRIPT_HASH = `sha256-${createHash("sha256").update(SITE_SCRIPT).digest("base64")}`;

/** Content-Security-Policy of the HTML pages: own stylesheet, images and font; scripts only by hash. */
export function pageCsp(script = false): string {
  return [
    "default-src 'none'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self'",
    "font-src 'self'",
    "manifest-src 'self'",
    ...(script ? [`script-src '${SITE_SCRIPT_HASH}'`] : []),
    "frame-ancestors 'none'",
    "base-uri 'none'",
  ].join("; ");
}

export interface NavItem {
  href: string;
  label: string;
  external?: boolean;
}

/** Sections of the landing page; on other pages the links point back to it. */
export const NAV: NavItem[] = [
  { href: "#features", label: "Features" },
  { href: "#gallery", label: "Gallery" },
  { href: "#connect", label: "Connect" },
  { href: "#tools", label: "Tools" },
  { href: "#faq", label: "FAQ" },
  { href: DOCS_URL, label: "Docs", external: true },
];

function navLinks(onHome: boolean): string {
  return NAV.map((n) => {
    const href = n.external || onHome ? n.href : `/${n.href}`;
    const ext = n.external ? ` rel="noopener"` : "";
    return `<a href="${esc(href)}"${ext}>${esc(n.label)}${n.external ? icon.external : ""}</a>`;
  }).join("");
}

export function githubButton(stars: number | undefined): string {
  const count =
    stars === undefined
      ? ""
      : `<span class="count" aria-label="${stars} stars on GitHub">${icon.star}${esc(formatCount(stars))}</span>`;
  return `<a class="gh" href="${REPO_URL}" rel="noopener"><span>${icon.github}<span class="label">${stars === undefined ? "Star on GitHub" : "GitHub"}</span></span>${count}</a>`;
}

function header(p: { nav: "full" | "minimal"; onHome: boolean; stars?: number }): string {
  const brand = `<a class="brand" href="/">${logo()}<span>Datawrapper MCP</span><span class="v">V2</span></a>`;
  if (p.nav === "minimal") return `<header class="top lined"><div class="wrap">${brand}</div></header>`;
  return `<header class="top"><div class="wrap">${brand}<nav class="nav" aria-label="Main">${navLinks(p.onHome)}</nav>${githubButton(p.stars)}<details class="menu"><summary aria-label="Menu">${icon.menu}</summary><nav aria-label="Main (mobile)">${navLinks(p.onHome)}<a href="${REPO_URL}" rel="noopener">${icon.github}GitHub${p.stars === undefined ? "" : `<span class="stars">${icon.star}${esc(formatCount(p.stars))}</span>`}</a></nav></details></div></header>`;
}

const privacyHref = (l: LegalLinks) => l.privacyUrl ?? "/privacy";

function footer(p: { nav: "full" | "minimal"; legal: LegalLinks }): string {
  const { legal } = p;
  const legalLinks = [
    `<a href="${esc(privacyHref(legal))}">Privacy</a>`,
    legal.imprintUrl ? `<a href="${esc(legal.imprintUrl)}">Imprint</a>` : "",
  ].filter(Boolean);
  if (p.nav === "minimal")
    return `<footer class="foot-min"><a href="${DOCS_URL}" rel="noopener">Docs</a>${legalLinks.join("")}</footer>`;
  const li = (href: string, label: string) =>
    `<li><a href="${esc(href)}"${href.startsWith("http") ? ` rel="noopener"` : ""}>${esc(label)}</a></li>`;
  return `<footer class="foot"><div class="wrap"><div class="foot-grid">
<div class="about"><a class="brand" href="/">${logo(30)}<span>Datawrapper MCP</span></a><p>An open-source MCP server that lets AI assistants build charts, maps and tables in your Datawrapper account.</p></div>
<div><h3>Product</h3><ul>${li("/#connect", "Connect a client")}${li("/#gallery", "Gallery")}${li("/#tools", "Tools")}${li("/#faq", "FAQ")}</ul></div>
<div><h3>Project</h3><ul>${li(REPO_URL, "GitHub")}${li(DOCS_URL, "Documentation")}${li(`${REPO_URL}/blob/main/CHANGELOG.md`, "Changelog")}${li("https://www.npmjs.com/package/datawrapper-mcp", "npm package")}${li("https://registry.modelcontextprotocol.io/v0.1/servers?search=datawrapper-mcp-v2", "MCP Registry")}</ul></div>
<div><h3>Legal</h3><ul>${legalLinks.map((a) => `<li>${a}</li>`).join("")}${li(`${REPO_URL}/blob/main/SECURITY.md`, "Security policy")}${li(`${REPO_URL}/blob/main/LICENSE`, "MIT license")}</ul></div>
</div><div class="foot-base"><span>Version ${esc(VERSION)}</span><span>A community project, not affiliated with Datawrapper GmbH.</span></div></div></footer>`;
}

export interface PageOptions {
  title: string;
  body: string;
  legal?: LegalLinks;
  /** "full": navigation and GitHub button; "minimal": logo only (sign-in and error pages). */
  nav?: "full" | "minimal";
  /** The landing page itself (navigation links are in-page anchors). */
  onHome?: boolean;
  stars?: number;
  /** Extra tags for <head> (description, Open Graph, structured data). */
  head?: string;
  /** Include the inline script (the page's CSP must allow SITE_SCRIPT_HASH). */
  script?: boolean;
}

export function layout(p: PageOptions): string {
  const nav = p.nav ?? "full";
  const legal = p.legal ?? {};
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(p.title)}</title>
<meta name="theme-color" content="#f4f7f8" media="(prefers-color-scheme: light)"><meta name="theme-color" content="#0e191e" media="(prefers-color-scheme: dark)">
<link rel="icon" href="/favicon.ico" sizes="32x32"><link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/apple-touch-icon.png"><link rel="manifest" href="/site.webmanifest">
<link rel="preload" href="${FONT_URL}" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${asset("site.css")}">
${p.head ?? ""}</head><body>
<a class="skip" href="#main">Skip to content</a>
${header({ nav, onHome: p.onHome ?? false, stars: p.stars })}
<main id="main">${p.body}</main>
${footer({ nav, legal })}
${p.script ? `<script>${SITE_SCRIPT}</script>` : ""}</body></html>`;
}
