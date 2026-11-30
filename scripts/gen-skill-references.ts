/**
 * Generates skills/building-charts/references/types/<type>.md from the option catalog, so the
 * skill documentation and the server's validation never drift apart.
 * Usage: npx tsx scripts/gen-skill-references.ts
 */
import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { OBSERVED_META, rankedOptions } from "../src/catalog/options.js";
import { CHART_TYPES } from "../src/catalog/registry.js";
import { styleFieldDocs } from "../src/catalog/style-support.js";

/** Escape text for a Markdown table cell: backslashes first, then the column separator. */
const cell = (s: string) => s.replace(/\\/g, "\\\\").replace(/\|/g, "\\|");

const dir = "skills/building-charts/references/types";
mkdirSync(dir, { recursive: true });
for (const f of readdirSync(dir)) rmSync(join(dir, f));

const fmt = (v: unknown) => {
  const s = JSON.stringify(v);
  return s.length > 70 ? `${s.slice(0, 67)}…` : s;
};

const index: string[] = [];
for (const t of CHART_TYPES) {
  const opts = rankedOptions(t.id);
  const axes = Object.entries(t.axes)
    .map(
      ([role, a]) =>
        `| \`${role}\` | ${a.accepts.join(", ")} | ${a.multiple ? "yes" : "no"} | ${a.optional ? "yes" : "no"} |`,
    )
    .join("\n");
  const rows = opts
    .map((o) => {
      const desc = cell(o.description ?? "").replace(/\n/g, " ");
      const values = o.values?.length
        ? o.values
            .slice(0, 8)
            .map((v) => `\`${v}\``)
            .join(", ")
        : "";
      return `| \`${o.key}\` | ${o.types.join(" \\| ")} | ${o.default !== undefined ? `\`${cell(fmt(o.default))}\`` : ""} | ${values} | ${desc} |`;
    })
    .join("\n");
  const short = (type: string) => (type.length > 70 ? `${type.slice(0, 67)}…` : type);
  // Object-valued fields get one row per field inside them (`color_scale.mode`), with its values.
  const styleRows = styleFieldDocs(t.id)
    .flatMap((f) => [
      `| \`${f.name}\` | ${cell(short(f.type))} | ${cell(f.description)} |`,
      ...(f.fields ?? []).map(
        (n) => `| \`${f.name}.${n.name}\` | ${cell(short(n.type))} | ${cell(n.description)} |`,
      ),
    ])
    .join("\n");
  const md = `# ${t.title} (\`${t.id}\`)

${t.useFor}${t.avoidWhen ? `\n\n**Avoid when:** ${t.avoidWhen}` : ""}

**Data:** ${t.dataShape}

\`\`\`
${t.example}
\`\`\`
${axes ? `\n## Column roles (\`metadata.axes\`)\n\n| Role | Accepts | Multiple | Optional |\n|---|---|---|---|\n${axes}\n` : ""}${t.tips?.length ? `\n## Tips\n\n${t.tips.map((x) => `- ${x}`).join("\n")}\n` : ""}
## \`style\` fields

The fields of \`style\` (create_chart, update_chart) that this type supports; other fields are ignored with a warning.

| Field | Type | Description |
|---|---|---|
${styleRows}

## \`metadata.visualize\` options

Defaults are Datawrapper's own; "Values" lists valid or commonly used values. Prefer the semantic \`style\` field of create_chart where it covers an option.

| Key | Type | Default | Values | Description |
|---|---|---|---|---|
${rows}

_Generated from Datawrapper's defaultMetadata and ${OBSERVED_META.charts ?? "?"} public charts (${OBSERVED_META.harvestedAt ?? ""})._
`;
  writeFileSync(join(dir, `${t.id}.md`), md);
  index.push(`- [${t.title}](types/${t.id}.md) — \`${t.id}\``);
}
writeFileSync(
  "skills/building-charts/references/chart-types.md",
  `# Chart type reference\n\nOne file per Datawrapper visualization with data shape, column roles and every visualize option.\n\n${index.join("\n")}\n`,
);
console.error(`wrote ${CHART_TYPES.length} reference files to ${dir}`);
