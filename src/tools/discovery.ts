/** Read-only discovery tools: account, data analysis, chart types, themes, folders, charts. */
import * as z from "zod/v4";
import { OBSERVED_META, rankedOptions, visualizeJsonSchema } from "../catalog/options.js";
import { CHART_TYPES, type ChartTypeInfo, resolveChartType } from "../catalog/registry.js";
import { styleFieldDocs } from "../catalog/style-support.js";
import { loadChartData, PLAN_ONLY_TYPES, resolveTypeOrThrow } from "../charts/service.js";
import { tooltipVariables } from "../charts/variables.js";
import { recommendCharts } from "../data/analyze.js";
import { dataInputSchema, describeColumns, normalizeData } from "../data/normalize.js";
import type { Chart, Folder } from "../dw/types.js";
import { compactJson, truncate } from "../lib/text.js";
import { ICON_IDS } from "../maps/markers.js";
import { chartHeader, chartLine, chartStructured } from "./format.js";
import { bullet, chartId, safe, type ToolEnv, text } from "./util.js";

const READ_ONLY = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
} as const;
const LOCAL = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
} as const;

export function registerDiscoveryTools({ server, client }: ToolEnv) {
  server.registerTool(
    "whoami",
    {
      title: "Datawrapper account",
      description:
        "Datawrapper: check the connection and show the account, workspaces, teams and API token scopes. Call this first if anything fails with an auth error.",
      inputSchema: z.object({}),
      annotations: READ_ONLY,
    },
    safe(async (_args, ctx) => {
      const c = client();
      const signal = ctx.mcpReq.signal;
      const [me, workspaces, teams, scopes] = await Promise.all([
        c.me(signal),
        c.workspaces(signal).catch(() => undefined),
        c.teams(signal).catch(() => undefined),
        c.ownTokenScopes(signal),
      ]);
      const ws = ((workspaces as { list?: { slug: string; name: string; role?: string }[] })?.list ??
        me.workspaces ??
        []) as {
        slug: string;
        name: string;
        role?: string;
      }[];
      const tm = (
        Array.isArray(teams) ? teams : ((teams as { list?: { id: string; name: string }[] })?.list ?? [])
      ) as { id: string; name: string }[];
      // Team defaults decide the theme, locale and folder of new charts (docs: team settings).
      const primary = (me as { primaryTeam?: string | { id?: string } | null }).primaryTeam;
      const primaryId = typeof primary === "string" ? primary : primary?.id;
      const details = await Promise.all(
        tm.slice(0, 5).map((t) => c.team(t.id, signal).catch(() => undefined)),
      );
      const teamLine = (t: { id: string; name: string }, i: number) => {
        const d = details[i] as
          | {
              defaultTheme?: string;
              settings?: {
                default?: { locale?: string; folder?: number | null };
                disableVisualizations?: Record<string, unknown>;
              };
              role?: string;
            }
          | undefined;
        const facts = [
          t.id === primaryId ? "primary team: new charts land here" : "",
          d?.role ? `role ${d.role}` : "",
          d?.defaultTheme ? `theme \`${d.defaultTheme}\`` : "",
          d?.settings?.default?.locale ? `locale ${d.settings.default.locale}` : "",
          d?.settings?.default?.folder ? `default folder ${d.settings.default.folder}` : "",
        ].filter(Boolean);
        return `${t.name} (\`${t.id}\`${facts.length ? `; ${facts.join(", ")}` : ""})`;
      };
      return text(
        [
          `Connected to Datawrapper as **${me.name ?? "(no name)"}** (user ${me.id}, role ${me.role ?? "?"}).`,
          `- Charts: ${me.chartCount ?? "?"}`,
          `- Workspaces: ${ws.map((w) => `${w.name} (\`${w.slug}\`${w.role ? `, ${w.role}` : ""})`).join(", ") || "none"}`,
          `- Teams: ${tm.map(teamLine).join(", ") || "none (new charts go to your personal charts)"}`,
          scopes ? `- Token scopes: ${scopes.join(" ")}` : "- Token scopes: not listable with this token",
          "",
          "API quota (per workspace and month, free tier since Oct 2026): 500 chart creations, 1,000 publishes, 3,000 exports (PNG previews count as exports). PDF/SVG export needs a paid plan.",
        ].join("\n"),
      );
    }),
  );

  server.registerTool(
    "analyze_data",
    {
      title: "Analyze data",
      description:
        "Datawrapper: profile a dataset (column types, number format, ranges) and recommend 1–4 suitable chart types with the column mapping and a reason. Runs locally — no API calls, no quota. Use before create_chart when unsure which chart fits.",
      inputSchema: z.object({
        data: dataInputSchema,
        goal: z
          .string()
          .optional()
          .describe("What the chart should show, e.g. 'change over time', 'compare countries'."),
      }),
      annotations: LOCAL,
    },
    safe(async ({ data, goal }) => {
      const norm = normalizeData(data);
      if (norm.kind !== "inline")
        return text(
          "External data sources are fetched by Datawrapper; pass the data inline (csv/rows/columns) to analyze it.",
        );
      const recs = recommendCharts(norm);
      const variables = tooltipVariables(norm.headers);
      const g = goal?.toLowerCase() ?? "";
      if (/time|trend|over the years|entwicklung|verlauf/.test(g))
        recs.sort((a, b) => Number(b.type.includes("line")) - Number(a.type.includes("line")));
      if (/map|karte|region|countr|land|länder/.test(g))
        recs.sort((a, b) => Number(b.type.includes("map")) - Number(a.type.includes("map")));
      return text(
        [
          `**${norm.rowCount} rows × ${norm.headers.length} columns**`,
          describeColumns(norm.columns, variables),
          "",
          "**Recommended charts**",
          ...recs.map(
            (r, i) =>
              `${i + 1}. \`${r.type}\` — ${r.reason}${r.axes ? ` Axes: ${JSON.stringify(r.axes)}` : ""}`,
          ),
          norm.warnings.length ? `\nWarnings:\n${bullet(norm.warnings)}` : "",
        ].join("\n"),
        {
          structuredContent: {
            rows: norm.rowCount,
            columns: norm.columns.map((c) => ({ ...c, variable: variables.get(c.name) })),
            recommendations: recs,
          },
        },
      );
    }),
  );

  server.registerTool(
    "describe_chart_type",
    {
      title: "Describe chart type",
      description:
        "Datawrapper: without `type`, list all 25 chart/map/table types with when to use each. With `type` (id or alias like 'stacked bars'), show the expected data shape, column roles, example data, the `style` fields this type supports and the most important visualize options with defaults and valid values (from Datawrapper's own defaults and ~2,500 real charts). Set detail='schema' for the full JSON Schema of metadata.visualize.",
      inputSchema: z.object({
        type: z.string().optional().describe("Chart type id or alias."),
        detail: z
          .enum(["summary", "options", "schema"])
          .optional()
          .describe("summary (default): shape + top options; options: all options; schema: JSON Schema."),
      }),
      annotations: LOCAL,
    },
    safe(async ({ type, detail }) => {
      if (!type) {
        const byFamily = new Map<string, ChartTypeInfo[]>();
        for (const t of CHART_TYPES) byFamily.set(t.family, [...(byFamily.get(t.family) ?? []), t]);
        const lines = [...byFamily].map(
          ([fam, ts]) => `**${fam}**\n${ts.map((t) => `- \`${t.id}\` ${t.title} — ${t.useFor}`).join("\n")}`,
        );
        const planOnly = Object.entries(PLAN_ONLY_TYPES)
          .map(
            ([id, p]) =>
              `- \`${id}\` ${p.title} — Business/Enterprise plans only; not created by this server. Instead: ${p.alternatives}.`,
          )
          .join("\n");
        return text(
          `${lines.join("\n\n")}\n\n**Not available here**\n${planOnly}\n\nCall describe_chart_type with a type for data shape and options.`,
        );
      }
      const t = resolveTypeOrThrow(type);
      if (detail === "schema") return text(compactJson(visualizeJsonSchema(t.id), 60_000));
      const opts = rankedOptions(t.id);
      const shown = detail === "options" ? opts : opts.filter((o) => o.description).slice(0, 18);
      const fmtOpt = (o: (typeof opts)[number]) =>
        `- \`${o.key}\` (${o.types.join("|") || "any"}${o.default !== undefined ? `, default ${truncate(JSON.stringify(o.default), 60)}` : ""})${o.values?.length ? ` values: ${o.values.slice(0, 8).join(", ")}` : ""}${o.description ? ` — ${o.description}` : ""}`;
      const axes = Object.entries(t.axes)
        .map(
          ([role, a]) =>
            `- \`${role}\`: ${a.accepts.join("/")}${a.multiple ? ", multiple columns" : ""}${a.optional ? ", optional" : ""}`,
        )
        .join("\n");
      return text(
        [
          `**${t.title}** \`${t.id}\` (${t.family})`,
          `Use for: ${t.useFor}`,
          t.avoidWhen ? `Avoid when: ${t.avoidWhen}` : "",
          `Data: ${t.dataShape}`,
          `Example:\n\`\`\`\n${t.example}\n\`\`\``,
          axes ? `Column roles (metadata.axes, auto-assigned in column order unless set):\n${axes}` : "",
          t.tips?.length ? `Tips:\n${bullet(t.tips)}` : "",
          t.id === "locator-map" ? `Marker icons (markers[].icon): ${ICON_IDS.join(", ")}` : "",
          `Style fields (\`style\` of create_chart and update_chart) this type supports:\n${styleFieldDocs(
            t.id,
          )
            .map((f) =>
              [
                `- \`${f.name}\` (${truncate(f.type, 90)}) — ${f.description}`,
                ...(f.fields ?? []).map(
                  (n) =>
                    `  - \`${n.name}\` (${truncate(n.type, 90)})${n.description ? ` — ${truncate(n.description, 160)}` : ""}`,
                ),
              ].join("\n"),
            )
            .join("\n")}`,
          `Options (metadata.visualize${detail === "options" ? "" : ", most important"}):\n${shown.map(fmtOpt).join("\n")}`,
          detail === "options"
            ? ""
            : `\n${opts.length - shown.length} more options: describe_chart_type(type, detail='options'). Prefer the semantic \`style\` field of create_chart; use \`visualize\` for anything else.`,
          `\n_Source: Datawrapper defaultMetadata + ${OBSERVED_META.charts ?? "?"} public charts (${OBSERVED_META.harvestedAt ?? ""})._`,
        ]
          .filter(Boolean)
          .join("\n"),
      );
    }),
  );

  server.registerTool(
    "list_themes",
    {
      title: "List themes",
      description:
        "Datawrapper: list available themes. With `theme_id`, show its color palette (for base_color indices) and gradients (for color_scale.palette indices).",
      inputSchema: z.object({ theme_id: z.string().optional() }),
      annotations: READ_ONLY,
    },
    safe(async ({ theme_id }, ctx) => {
      const c = client();
      if (!theme_id) {
        const res = await c.themes({}, ctx.mcpReq.signal);
        return text(
          `${res.list.map((t) => `- \`${t.id}\` ${t.title}`).join("\n")}\n\nCall list_themes with theme_id for palette colors.`,
        );
      }
      const theme = await c.theme(theme_id, true, ctx.mcpReq.signal);
      const colors = theme.data?.colors ?? {};
      const palette = (colors.palette ?? []).map((col, i) => `${i}: ${col}`).join(", ");
      const gradients = (colors.gradients ?? [])
        .map((g, i) => `${i}: ${(g as string[]).join(" → ")}`)
        .join("\n");
      return text(
        [
          `**${theme.title}** \`${theme.id}\`${theme.extend ? ` (extends ${theme.extend})` : ""}`,
          `Palette (index: color): ${palette || "?"}`,
          gradients ? `Gradients (color_scale.palette index):\n${gradients}` : "",
        ]
          .filter(Boolean)
          .join("\n"),
      );
    }),
  );

  server.registerTool(
    "list_folders",
    {
      title: "List folders",
      description:
        "Datawrapper: show the folder tree (personal, team and workspace folders) with folder ids and chart counts.",
      inputSchema: z.object({ workspace: z.string().optional().describe("Workspace slug (see whoami).") }),
      annotations: READ_ONLY,
    },
    safe(async ({ workspace }, ctx) => {
      const res = await client().folders({ workspace }, ctx.mcpReq.signal);
      const lines: string[] = [];
      const walk = (f: Folder, depth: number) => {
        const count = typeof f.charts === "number" ? f.charts : Array.isArray(f.charts) ? f.charts.length : 0;
        const label =
          depth === 0 ? `${f.type === "team" ? "Team" : "Personal"} root` : (f.name ?? "(unnamed)");
        lines.push(
          `${"  ".repeat(depth)}- ${label}${depth === 0 ? "" : ` (id ${f.id})`} — ${count} chart${count === 1 ? "" : "s"}`,
        );
        for (const child of f.folders ?? f.children ?? []) walk(child, depth + 1);
      };
      for (const root of res.list) walk(root, 0);
      return text(lines.join("\n") || "No folders.");
    }),
  );

  server.registerTool(
    "search_charts",
    {
      title: "Search charts",
      description:
        "Datawrapper: find charts by text, folder, type or publish state, newest first, or list the user's recently edited, published or viewed charts (`recent`). Returns compact lines (id · title · type · status). Paginated with `offset`.",
      inputSchema: z.object({
        query: z
          .string()
          .optional()
          .describe(
            'Search in title, description, notes, alt text, chart id and custom fields (not in data, annotations or byline). Partial words match; -word excludes, "exact phrase" matches a phrase.',
          ),
        folder_id: z.number().int().optional(),
        type: z.string().optional().describe("Chart type id or alias filter, e.g. 'd3-lines' or 'bar'."),
        published: z.boolean().optional(),
        team_id: z
          .string()
          .optional()
          .describe("Search a team's charts (see whoami). Default: your own charts."),
        workspace: z.string().optional(),
        order_by: z.enum(["lastModifiedAt", "createdAt", "publishedAt", "title"]).optional(),
        limit: z.number().int().min(1).max(100).optional().describe("Default 20."),
        offset: z.number().int().min(0).optional(),
        deleted: z.boolean().optional().describe("Search the trash (deleted charts) instead."),
        recent: z
          .enum(["edited", "published", "viewed"])
          .optional()
          .describe(
            "The user's recently edited/published/viewed charts (most recent first) instead of a search; combines with type.",
          ),
      }),
      annotations: READ_ONLY,
    },
    safe(async (a, ctx) => {
      const c = client();
      const signal = ctx.mcpReq.signal;
      const limit = a.limit ?? 20;
      const offset = a.offset ?? 0;
      if (a.recent && (a.query || a.folder_id !== undefined || a.published !== undefined || a.deleted))
        return text("`recent` cannot be combined with query, folder_id, published or deleted.", {
          isError: true,
        });
      const workspace = a.recent ? (a.workspace ?? (await c.me(signal)).workspaces?.[0]?.slug) : a.workspace;
      if (a.recent && !workspace)
        return text("No workspace found; pass `workspace` (see whoami).", { isError: true });
      const page = (off: number, n: number) =>
        a.recent
          ? c.recentCharts(a.recent, { workspace: workspace!, limit: n, offset: off }, signal)
          : c.listCharts(
              {
                search: a.query,
                folderId: a.folder_id,
                teamId: a.team_id,
                workspace: a.workspace,
                published: a.published,
                orderBy: a.order_by ?? "lastModifiedAt",
                order: a.order_by === "title" ? "ASC" : "DESC",
                limit: n,
                offset: off,
                deleted: a.deleted,
                userId: a.team_id || a.workspace ? undefined : "me",
              },
              signal,
            );
      // The API has no type filter (API-004): scan up to 2 pages of 500 (its maximum) and filter here. Aliases ("bar") resolve
      // to type ids; unknown values (e.g. plan-only types) filter literally.
      const typeId = a.type ? (resolveChartType(a.type).type?.id ?? a.type) : undefined;
      const list: Chart[] = [];
      let scanned = offset;
      let total = 0;
      scan: for (let i = 0; i < (typeId ? 2 : 1); i++) {
        const res = await page(scanned, typeId ? 500 : limit);
        total = res.total;
        if (!res.list.length) break;
        for (const ch of res.list) {
          scanned++; // next_offset resumes right after the last chart returned
          if (!typeId || ch.type === typeId) list.push(ch);
          if (list.length >= limit) break scan;
        }
        if (scanned >= total) break;
      }
      const next = scanned < total ? scanned : null;
      return text(
        list.length
          ? `${list.map((c) => `- ${chartLine(c)}`).join("\n")}\n\n${total} total${next !== null ? ` · next page: offset=${next}` : ""}`
          : `No charts found${a.query ? ` for "${a.query}"` : ""}.`,
        {
          structuredContent: {
            total,
            next_offset: next,
            charts: list.map((c) => chartStructured(c).chart),
          },
        },
      );
    }),
  );

  server.registerTool(
    "get_chart",
    {
      title: "Get chart",
      description:
        "Datawrapper: one chart's details as text (status, URLs, description, source, alt text). `include` adds sections: 'metadata' (describe/visualize/axes, capped), 'data' (first rows as CSV), 'embed' (embed codes, published charts only). The rendered chart with the interactive viewer comes from preview_chart.",
      inputSchema: z.object({
        chart_id: chartId,
        include: z.array(z.enum(["metadata", "data", "embed"])).optional(),
        max_rows: z
          .number()
          .int()
          .min(1)
          .max(500)
          .optional()
          .describe("Rows of data to include (default 25)."),
      }),
      annotations: READ_ONLY,
    },
    safe(async ({ chart_id, include, max_rows }, ctx) => {
      const c = client();
      const signal = ctx.mcpReq.signal;
      const chart = await c.getChart(chart_id, signal);
      const parts = [chartHeader(chart)];
      const d = chart.metadata.describe ?? {};
      const descr = [
        d.intro && `Intro: ${truncate(String(d.intro), 300)}`,
        d["source-name"] && `Source: ${d["source-name"]}${d["source-url"] ? ` (${d["source-url"]})` : ""}`,
        d.byline && `Byline: ${d.byline}`,
        d["aria-description"]
          ? `Alt text: ${truncate(String(d["aria-description"]), 300)}`
          : "Alt text: none (recommended for accessibility)",
      ].filter(Boolean) as string[];
      parts.push(bullet(descr));
      if (include?.includes("metadata")) {
        const { describe, visualize, axes, annotate, publish, data } = chart.metadata;
        parts.push(
          `**Metadata**\n\`\`\`json\n${compactJson({ axes, describe, annotate, data, publish, visualize }, 10_000)}\n\`\`\``,
        );
      }
      if (include?.includes("data")) {
        const data = await loadChartData(c, chart_id, signal);
        if (data?.csv) {
          const lines = data.csv.split("\n");
          const n = max_rows ?? 25;
          parts.push(
            `**Data** (${data.rowCount} rows${data.rowCount > n ? `, first ${n}` : ""})\n\`\`\`csv\n${lines.slice(0, n + 1).join("\n")}\n\`\`\``,
          );
        } else if (chart.type === "locator-map") {
          const raw = await c.getData(chart_id, signal).catch(() => undefined);
          const markers = (raw as { markers?: { type: string; title?: string }[] })?.markers ?? [];
          parts.push(
            `**Markers** (${markers.length}): ${markers
              .slice(0, 30)
              .map((m) => `${m.type}${m.title ? ` "${m.title}"` : ""}`)
              .join(", ")}`,
          );
        } else parts.push("**Data**: none or external.");
      }
      if (include?.includes("embed")) {
        if (chart.publicVersion) {
          const codes = await c.embedCodes(chart_id, signal).catch((e: Error) => e);
          parts.push(
            codes instanceof Error
              ? `**Embed codes**: unavailable (${codes.message}). Try get_embed_code.`
              : `**Embed codes**\n${codes.map((e) => `${e.title ?? e.id}:\n\`\`\`html\n${e.code}\n\`\`\``).join("\n")}`,
          );
        } else parts.push("**Embed codes**: publish the chart first.");
      }
      return text(parts.join("\n\n"), { structuredContent: chartStructured(chart) });
    }),
  );
}
