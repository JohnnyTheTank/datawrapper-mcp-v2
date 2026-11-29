/** Map helper tools: basemap search and region matching. */
import * as z from "zod/v4";
import { dataInputSchema, normalizeData } from "../data/normalize.js";
import { basemapKeyValues, listBasemaps, matchRegions, searchBasemaps } from "../maps/basemaps.js";
import { ICON_IDS } from "../maps/markers.js";
import { bullet, safe, type ToolEnv, text } from "./util.js";

export function registerMapTools({ server, client }: ToolEnv) {
  server.registerTool(
    "find_basemap",
    {
      title: "Find basemap",
      description:
        "Datawrapper: search the 4,700+ basemaps for choropleth/symbol maps by place and level in any language ('Bundesländer', 'US counties', 'Bavaria districts 2024', 'world'). Returns basemap ids with their match keys and example values. Newest editions rank first.",
      inputSchema: z.object({
        query: z.string().min(2),
        limit: z.number().int().min(1).max(25).optional().describe("Default 8."),
        with_values: z
          .boolean()
          .optional()
          .describe("Include example values for each key of the top hit (1 extra API call per key)."),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    safe(async ({ query, limit, with_values }, ctx) => {
      const c = client();
      const all = await listBasemaps(c, ctx.mcpReq.signal);
      const hits = searchBasemaps(all, query, limit ?? 8);
      if (!hits.length) {
        return text(
          `No basemap matches "${query}". Try the country/region in English plus the level, e.g. "Germany states", "France departments", "world". ${all.length} basemaps exist.`,
        );
      }
      const lines = hits.map(
        (h) => `- \`${h.id}\` ${h.label} — keys: ${h.keys.map((k) => `${k.value} (${k.label})`).join(", ")}`,
      );
      if (with_values) {
        const top = hits[0]!;
        const vals = await Promise.all(
          top.keys.slice(0, 6).map(async (k) => {
            const kv = await basemapKeyValues(c, top.id, k.value, ctx.mcpReq.signal).catch(() => undefined);
            return kv
              ? `  - ${k.value}: ${kv.values.slice(0, 6).map(String).join(", ")}${kv.values.length > 6 ? ` … (${kv.values.length} regions)` : ""}`
              : "";
          }),
        );
        lines.splice(1, 0, ...vals.filter(Boolean));
      }
      return text(
        `${lines.join("\n")}\n\nNext: match_regions(basemap, your region values) to verify the key, or pass map.basemap to create_chart (matching happens automatically).`,
        {
          structuredContent: { results: hits.map(({ score: _s, ...h }) => h) },
        },
      );
    }),
  );

  server.registerTool(
    "match_regions",
    {
      title: "Match regions",
      description:
        "Datawrapper: check which region values (names or codes) match a basemap, pick the best key automatically, and list unmatched values with spelling suggestions. Pass `values`, or `data` + `region_column`. Use before creating a choropleth map.",
      inputSchema: z.object({
        basemap: z.string().describe("Basemap id from find_basemap."),
        values: z.array(z.string()).max(20_000).optional(),
        data: dataInputSchema.optional(),
        region_column: z
          .string()
          .optional()
          .describe("Column with region identifiers when `data` is given (default: first text column)."),
        key: z.string().optional().describe("Force a specific basemap key."),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    safe(async ({ basemap, values, data, region_column, key }, ctx) => {
      let vals = values;
      if (!vals && data) {
        const norm = normalizeData(data);
        const col =
          norm.columns.find((c) => c.name === region_column) ??
          norm.columns.find((c) => c.type === "text") ??
          norm.columns[0];
        if (!col) return text("The data has no columns.", { isError: true });
        const i = norm.headers.indexOf(col.name);
        vals = norm.rows.map((r) => r[i] ?? "");
      }
      if (!vals?.length) return text("Pass `values` or `data`.", { isError: true });
      const m = await matchRegions(client(), basemap, vals, key, ctx.mcpReq.signal);
      const pct = m.total ? Math.round((m.matched / m.total) * 100) : 0;
      return text(
        [
          `**${m.matched}/${m.total} (${pct}%)** values match \`${m.basemap}\` using key \`${m.key}\`.`,
          m.perKey.length > 1 ? `Per key: ${m.perKey.map((k) => `${k.key} ${k.matched}`).join(", ")}` : "",
          Object.keys(m.corrections).length
            ? `Auto-corrected spellings (applied automatically by create_chart): ${Object.entries(
                m.corrections,
              )
                .slice(0, 10)
                .map(([a, b]) => `"${a}"→"${b}"`)
                .join(", ")}`
            : "",
          m.unmatched.length
            ? `Unmatched:\n${bullet(m.unmatched.slice(0, 25).map((u) => `"${u.value}"${u.suggestions.length ? ` → ${u.suggestions.map((s) => `"${s}"`).join(" / ")}` : ""}`))}`
            : "All values match.",
          `Basemap values look like: ${m.sampleValues.join(", ")}`,
        ]
          .filter(Boolean)
          .join("\n"),
        { structuredContent: { ...m } },
      );
    }),
  );

  server.registerTool(
    "list_marker_icons",
    {
      title: "List marker icons",
      description: "Datawrapper: list icon ids available for locator-map point markers (markers[].icon).",
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    safe(async () => text(`Icons: ${ICON_IDS.join(", ")}`)),
  );
}
