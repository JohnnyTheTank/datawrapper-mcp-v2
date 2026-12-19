/**
 * Embed code variants with render flags, built from the codes Datawrapper returns
 * (`GET /charts/{id}/embed-codes`, which honours team templates) plus AMP.
 * Docs: datawrapper.de/developer/render-flags, /script-embed, /google-amp.
 */
import type { EmbedCode } from "../dw/types.js";

export interface RenderFlags {
  dark?: boolean | "auto";
  plain?: boolean;
  static?: boolean;
  logo?: "on" | "off";
  transparent?: boolean;
  fitchart?: boolean;
  search?: string;
  /** Logo variant of the theme (render flag logoId). */
  logoId?: string;
}

export type EmbedVariant = "responsive" | "iframe" | "script" | "amp";

/** Chart types whose layout ignores `fitchart` (per the render-flags docs). */
const NO_FITCHART = new Set([
  "tables",
  "d3-bars",
  "d3-bars-split",
  "d3-bars-stacked",
  "d3-bars-grouped",
  "d3-bars-bullet",
  "d3-dot-plot",
  "d3-range-plot",
  "d3-arrow-plot",
]);

export function flagWarnings(flags: RenderFlags, type: string): string[] {
  const w: string[] = [];
  if (flags.fitchart && NO_FITCHART.has(type))
    w.push(
      `\`fitchart\` has no effect on ${type} (not supported for tables, horizontal bars, dot, range and arrow plots).`,
    );
  if (flags.search !== undefined && type !== "tables")
    w.push("`search` only affects tables; ignored by this chart type.");
  return w;
}

function flagEntries(flags: RenderFlags): [string, string][] {
  const out: [string, string][] = [];
  for (const [k, v] of Object.entries(flags)) {
    if (v === undefined || v === "") continue;
    out.push([k, String(v)]);
  }
  return out;
}

const escapeAttr = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

/** Append render flags as query parameters to every dwcdn iframe `src`. */
export function withIframeFlags(code: string, flags: RenderFlags): string {
  const entries = flagEntries(flags);
  if (!entries.length) return code;
  return code.replace(/(<iframe\b[^>]*\bsrc=")([^"]+)(")/g, (_m, pre: string, src: string, post: string) => {
    const url = new URL(src, "https://datawrapper.dwcdn.net");
    for (const [k, v] of entries) url.searchParams.set(k, v);
    return `${pre}${escapeAttr(url.toString())}${post}`;
  });
}

/** Add render flags as `data-*` attributes to the embed.js `<script>` of the web-component embed. */
export function withScriptFlags(code: string, flags: RenderFlags): string {
  const entries = flagEntries(flags);
  if (!entries.length) return code;
  const attrs = entries.map(([k, v]) => ` data-${k}="${escapeAttr(v)}"`).join("");
  // A function, not a replacement string: flag values may contain "$1" or "$'", which a string would expand.
  return code.replace(
    /(<script\b[^>]*\bsrc="[^"]*\/embed\.js"[^>]*?)(\s*>)/,
    (_m, pre: string, post: string) => `${pre}${attrs}${post}`,
  );
}

export function ampCode(o: {
  id: string;
  version: number;
  title: string;
  width: number;
  height: number;
  flags: RenderFlags;
}): string {
  const src = withIframeFlags(
    `<iframe src="https://datawrapper.dwcdn.net/${o.id}/${o.version}/">`,
    o.flags,
  ).match(/src="([^"]+)"/)![1]!;
  return [
    `<amp-iframe width="${o.width}" height="${o.height}" title="${escapeAttr(o.title)}" layout="responsive" sandbox="allow-scripts allow-same-origin" resizable src="${src}">`,
    `  <div overflow tabindex="0" role="button" aria-label="Read more">Read more</div>`,
    "</amp-iframe>",
  ].join("\n");
}

/** Pick the API code for a variant ("script" is the web-component embed). */
export function apiCode(codes: EmbedCode[], variant: Exclude<EmbedVariant, "amp">): EmbedCode | undefined {
  const id = variant === "script" ? "web-component" : variant;
  return (
    codes.find((c) => c.id === id) ??
    (variant === "script" ? codes.find((c) => /embed\.js/.test(c.code)) : undefined)
  );
}

export function buildEmbed(
  variant: EmbedVariant,
  codes: EmbedCode[],
  flags: RenderFlags,
  chart: { id: string; version: number; title: string; width: number; height: number },
  opts: { height?: number } = {},
): string | undefined {
  if (variant === "amp") return ampCode({ ...chart, flags });
  const base = apiCode(codes, variant);
  if (!base) return undefined;
  if (variant === "script") return withScriptFlags(base.code, flags);
  let code = withIframeFlags(base.code, flags);
  // A fixed height (fitchart, print layouts): set the iframe height attribute.
  if (opts.height && variant === "iframe")
    code = code
      .replace(/\bheight="\d+"/, `height="${opts.height}"`)
      .replace(/height:\s*\d+px/, `height: ${opts.height}px`);
  return code;
}

/**
 * Static PNGs Datawrapper creates when publishing (custom formats: Image Publishing, Pro plans).
 * Not every publish has all three (API-012): check that a file exists before naming it.
 */
export function staticImageUrls(id: string): { full: string; plain: string; plain_small: string } {
  const base = `https://datawrapper.dwcdn.net/${id}`;
  return { full: `${base}/full.png`, plain: `${base}/plain.png`, plain_small: `${base}/plain_s.png` };
}
