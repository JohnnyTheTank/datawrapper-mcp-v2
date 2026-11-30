/**
 * Renders the README chart gallery with real Datawrapper charts and real data.
 *
 * Each chart is created through this server's own create_chart tool (so the gallery shows what
 * the server actually produces), exported as PNG into docs/assets/gallery/, and then permanently
 * deleted. The gallery table in README.md (between the gallery markers) is rewritten from GALLERY.
 * Costs ≈ 12 creates + 12 exports of the monthly API quota.
 *
 * The calls live in scripts/gallery-calls.ts, their data in scripts/gallery-data/ (downloaded from
 * the sources named in each chart).
 *
 * Usage: npx tsx scripts/gen-readme-gallery.ts [name ...]   (reads DATAWRAPPER_API_KEY from .env)
 *        npx tsx scripts/gen-readme-gallery.ts --readme      (only rewrite the README table)
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { connect } from "../test/helpers.js";
import { GALLERY } from "./gallery-calls.js";

const RAW = "https://raw.githubusercontent.com/JohnnyTheTank/datawrapper-mcp-v2/main/docs/assets/gallery";
const PER_ROW = 4;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/** The README gallery table, PER_ROW charts per row. */
export function galleryTable(): string {
  const cells = Object.entries(GALLERY).map(
    ([name, e]) =>
      `    <td align="center" valign="top" width="${100 / PER_ROW}%"><img src="${RAW}/${name}.png" width="200" alt="${esc(e.alt)}"><br><sub><b>${esc(e.label)}</b> · ${esc(e.caption)}</sub></td>`,
  );
  const rows: string[] = [];
  for (let i = 0; i < cells.length; i += PER_ROW)
    rows.push(`  <tr>\n${cells.slice(i, i + PER_ROW).join("\n")}\n  </tr>`);
  return `<table>\n${rows.join("\n")}\n</table>`;
}

function writeReadme() {
  const readme = readFileSync("README.md", "utf8");
  const re = /(<!-- gallery:start -->\n)[\s\S]*?(\n<!-- gallery:end -->)/;
  if (!re.test(readme)) throw new Error("README.md has no gallery markers");
  writeFileSync("README.md", readme.replace(re, `$1${galleryTable()}$2`));
  console.error("✓ README gallery table");
}

async function render(names: string[]) {
  const token =
    process.env.DATAWRAPPER_API_KEY ??
    (existsSync(".env") ? readFileSync(".env", "utf8") : "")
      .match(/^DATAWRAPPER_API_KEY=(.+)$/m)?.[1]
      ?.trim();
  if (!token) throw new Error("DATAWRAPPER_API_KEY is required");
  const outDir = "docs/assets/gallery";
  mkdirSync(outDir, { recursive: true });
  const session = await connect(null, { DW_PREVIEW: "never" }, token);
  try {
    for (const name of names) {
      const created = await session.call("create_chart", { ...GALLERY[name]!.chart, preview: "none" });
      const id = created.text.match(/`([A-Za-z0-9]{5})`/)?.[1];
      if (created.isError || !id) {
        console.error(`✗ ${name}: ${created.text.slice(0, 600)}`);
        continue;
      }
      const warnings = created.text.split(/Warnings\**:?/)[1];
      if (warnings) console.error(`  ${name} warnings:${warnings.slice(0, 800)}`);
      try {
        const exp = await session.call("export_chart", {
          chart_id: id,
          format: "png",
          width: 600,
          zoom: 2,
          ...GALLERY[name]!.export,
        });
        const img = (exp.content as { type: string; data?: string }[]).find((c) => c.type === "image");
        if (!img?.data) throw new Error(exp.text);
        writeFileSync(`${outDir}/${name}.png`, Buffer.from(img.data, "base64"));
        console.error(`✓ ${name} (${id})`);
      } finally {
        await session.call("delete_chart", { chart_id: id, permanent: true, user_confirmed: true });
      }
    }
  } finally {
    await session.close();
  }
}

const args = process.argv.slice(2);
if (!args.includes("--readme")) {
  const unknown = args.filter((a) => !GALLERY[a]);
  if (unknown.length)
    throw new Error(`Unknown chart(s): ${unknown.join(", ")}. Known: ${Object.keys(GALLERY).join(", ")}`);
  await render(args.length ? args : Object.keys(GALLERY));
}
writeReadme();
