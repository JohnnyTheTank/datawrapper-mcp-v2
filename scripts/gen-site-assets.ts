/**
 * Builds the static files of the hosted landing page into public/ from docs/assets:
 * favicons, app icons, the Open Graph image, WebP versions of the gallery and viewer
 * screenshots, and the self-hosted font.
 * Needs rsvg-convert, magick (ImageMagick 7) and cwebp on the PATH.
 * Usage: npx tsx scripts/gen-site-assets.ts
 */
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { GALLERY } from "../src/http/gallery.js";

const root = resolve(import.meta.dirname, "..");
const src = join(root, "docs/assets");
const out = join(root, "public");
const tmp = mkdtempSync(join(tmpdir(), "site-assets-"));
const run = (cmd: string, args: string[]) =>
  execFileSync(cmd, args, { stdio: ["ignore", "ignore", "inherit"] });

rmSync(out, { recursive: true, force: true });
for (const dir of ["", "gallery", "fonts"]) mkdirSync(join(out, dir), { recursive: true });

// Favicon: the logo, switching to the dark variant with the browser's color scheme.
const light = readFileSync(join(src, "logo-light.svg"), "utf8");
const favicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" role="img" aria-label="Datawrapper MCP"><title>Datawrapper MCP</title>
<style>.bg{fill:#f2f7f9}.b1{fill:#5fc0e0}.b2{fill:#1d81a2}.b3{fill:#15607a}.ln{stroke:#1c2b33}.dot{fill:#f2f7f9}.hi{fill:#c71e1d}
@media (prefers-color-scheme:dark){.bg{fill:#13232b}.b1{fill:#2a7d99}.b2{fill:#45a9cc}.b3{fill:#7fd3ee}.ln{stroke:#f0f4f5}.dot{fill:#13232b}.hi{fill:#ff6b5e}}</style>
<rect class="bg" x="4" y="4" width="120" height="120" rx="28"/>
<rect class="b1" x="26" y="70" width="18" height="34" rx="4"/>
<rect class="b2" x="55" y="54" width="18" height="50" rx="4"/>
<rect class="b3" x="84" y="36" width="18" height="68" rx="4"/>
<path class="ln" d="M35 56 L64 40 L93 22" fill="none" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
<circle class="dot ln" cx="35" cy="56" r="7" stroke-width="5"/>
<circle class="dot ln" cx="64" cy="40" r="7" stroke-width="5"/>
<circle class="hi ln" cx="93" cy="22" r="7" stroke-width="5"/>
</svg>
`;
writeFileSync(join(out, "favicon.svg"), favicon);

// Raster icons. Home-screen icons are full-bleed squares (the platform rounds the corners).
const square = light.replace(
  /<rect x="4" y="4" width="120" height="120" rx="28"/,
  '<rect x="0" y="0" width="128" height="128"',
);
writeFileSync(join(tmp, "square.svg"), square);
writeFileSync(join(tmp, "logo.svg"), light);
for (const size of [16, 32, 48])
  run("rsvg-convert", [
    "-w",
    `${size}`,
    "-h",
    `${size}`,
    join(tmp, "logo.svg"),
    "-o",
    join(tmp, `ico-${size}.png`),
  ]);
run("magick", [16, 32, 48].map((s) => join(tmp, `ico-${s}.png`)).concat(join(out, "favicon.ico")));
run("rsvg-convert", [
  "-w",
  "180",
  "-h",
  "180",
  join(tmp, "square.svg"),
  "-o",
  join(out, "apple-touch-icon.png"),
]);
for (const size of [192, 512])
  run("rsvg-convert", [
    "-w",
    `${size}`,
    "-h",
    `${size}`,
    join(tmp, "square.svg"),
    "-o",
    join(out, `icon-${size}.png`),
  ]);
copyFileSync(join(src, "logo-light.svg"), join(out, "logo.svg"));

// Gallery and viewer screenshots as WebP.
const webp = (input: string, output: string, width: number) => {
  const png = join(tmp, "resized.png");
  run("magick", [input, "-resize", `${width}x>`, png]);
  run("cwebp", ["-quiet", "-q", "82", "-m", "6", png, "-o", output]);
};
for (const g of GALLERY)
  webp(join(src, "gallery", `${g.file}.png`), join(out, "gallery", `${g.file}.webp`), 760);
for (const scheme of ["light", "dark"]) {
  // Drop the screenshot's outer page margin so the viewer card sits on our own background.
  const trimmed = join(tmp, `viewer-${scheme}.png`);
  run("magick", [join(src, `viewer-${scheme}.png`), "-crop", "1366x782+39+39", "+repage", trimmed]);
  webp(trimmed, join(out, `viewer-${scheme}.webp`), 1366);
}

// Open Graph image (1200×630): logo, name, claim, URL and three gallery charts.
const thumb = (file: string, x: number, y: number, w: number, h: number) => {
  const small = join(tmp, `og-${file}.png`);
  run("magick", [join(src, "gallery", `${file}.png`), "-resize", `${w * 2}x`, small]);
  const data = readFileSync(small).toString("base64");
  return `<g><rect x="${x - 1}" y="${y - 1}" width="${w + 2}" height="${h + 2}" rx="10" fill="#d4e0e5"/><clipPath id="c-${file}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="9"/></clipPath><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="9" fill="#fff"/><image href="data:image/png;base64,${data}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMinYMin slice" clip-path="url(#c-${file})"/></g>`;
};
const og = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<rect width="1200" height="630" fill="#f5f8f9"/>
<g transform="translate(72 72) scale(0.75)">${light.replace(/<\/?svg[^>]*>/g, "")}</g>
<text x="72" y="270" font-family="Helvetica Neue, Helvetica, Arial, sans-serif" font-size="64" font-weight="700" fill="#17262d">Datawrapper MCP</text>
<text x="72" y="330" font-family="Helvetica Neue, Helvetica, Arial, sans-serif" font-size="30" fill="#4d5f66">Ask your AI assistant for a chart.</text>
<text x="72" y="372" font-family="Helvetica Neue, Helvetica, Arial, sans-serif" font-size="30" fill="#4d5f66">Get a real Datawrapper chart, map or table.</text>
<text x="72" y="540" font-family="Menlo, monospace" font-size="24" fill="#15607a">datawrapper-mcp.alpacatools.org/mcp</text>
${thumb("temperature", 700, 60, 220, 250)}${thumb("population-change", 940, 60, 200, 250)}${thumb("renewables", 700, 330, 220, 240)}${thumb("eu-table", 940, 330, 200, 240)}
</svg>`;
writeFileSync(join(tmp, "og.svg"), og);
run("rsvg-convert", ["-w", "1200", "-h", "630", join(tmp, "og.svg"), "-o", join(out, "og.png")]);

// Self-hosted font (SIL Open Font License).
const font = join(root, "node_modules/@fontsource-variable/schibsted-grotesk");
copyFileSync(
  join(font, "files/schibsted-grotesk-latin-wght-normal.woff2"),
  join(out, "fonts/schibsted-grotesk.woff2"),
);
copyFileSync(join(font, "LICENSE"), join(out, "fonts/OFL.txt"));

rmSync(tmp, { recursive: true, force: true });
console.log("public/ written");
