/** Compact, high-signal text renderings of Datawrapper objects for tool output. */

import { getChartType } from "../catalog/registry.js";
import { chartUrls } from "../charts/service.js";
import { surprisingVariables } from "../charts/variables.js";
import type { Chart } from "../dw/types.js";
import type { ChartSummary } from "./output.js";

export function chartStatus(c: Chart): string {
  if (c.publishedAt || c.publicVersion) {
    return `published v${c.publicVersion ?? "?"}${c.lastModifiedAt && c.publishedAt && c.lastModifiedAt > c.publishedAt ? " (has unpublished changes)" : ""}`;
  }
  return "draft (not published)";
}

export function chartLine(c: Chart): string {
  const t = getChartType(c.type)?.title ?? c.type;
  const date = (c.lastModifiedAt ?? c.createdAt ?? "").slice(0, 10);
  return `${c.id} · ${c.title || "(untitled)"} · ${t} · ${chartStatus(c)}${date ? ` · edited ${date}` : ""}${c.folderId ? ` · folder ${c.folderId}` : ""}`;
}

export function chartHeader(c: Chart): string {
  const urls = chartUrls(c);
  return [
    `**${c.title || "(untitled)"}** — ${getChartType(c.type)?.title ?? c.type} \`${c.id}\``,
    `- Status: ${chartStatus(c)}`,
    `- Editor: ${urls.editor_url}`,
    urls.public_url ? `- Public URL: ${urls.public_url}` : undefined,
    `- Theme: ${c.theme} · Language: ${c.language}${c.folderId ? ` · Folder: ${c.folderId}` : ""}`,
    c.openComments ? `- Open comments: ${c.openComments} (get_comments)` : undefined,
  ]
    .filter(Boolean)
    .join("\n");
}

/**
 * Structured chart summary used by the MCP App and machine consumers. Its fields are the output
 * schema `chartSummary` (src/tools/output.ts): `satisfies` keeps the two from drifting apart.
 */
export function chartStructured(c: Chart, extra: Record<string, unknown> = {}) {
  const urls = chartUrls(c);
  return {
    chart: {
      id: c.id,
      title: c.title,
      type: c.type,
      type_title: getChartType(c.type)?.title ?? c.type,
      status: c.publishedAt || c.publicVersion ? "published" : "draft",
      public_version: c.publicVersion ?? 0,
      editor_url: urls.editor_url,
      public_url: urls.public_url,
      embed_url: c.publicVersion ? `https://datawrapper.dwcdn.net/${c.id}/${c.publicVersion}/` : null,
      theme: c.theme,
      language: c.language,
      folder_id: c.folderId ?? null,
      embed_height:
        (c.metadata?.publish as { "embed-height"?: number } | undefined)?.["embed-height"] ?? null,
    } satisfies ChartSummary,
    ...extra,
  };
}

/**
 * Columns whose tooltip/formula variable is not simply the lower-cased name ("Einwohner je km²" →
 * `einwohner_je_km`), as bullet lines; undefined when there are none.
 */
export function variableLines(variables: Record<string, string> | undefined): string | undefined {
  const odd = variables ? surprisingVariables(new Map(Object.entries(variables))) : [];
  if (!odd.length) return undefined;
  const shown = odd.slice(0, 15).map(([name, v]) => `- "${name}" → \`${v}\``);
  if (odd.length > 15) shown.push(`- … ${odd.length - 15} more (structuredContent.column_variables)`);
  return shown.join("\n");
}
