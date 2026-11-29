/** Chart creation and editing tools. */
import type { CallToolResult, ContentBlock } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import { APP_TOOL_META } from "../app/meta.js";
import { renderPreview } from "../charts/preview.js";
import { chartUrls, createChart, editorUrl, updateChart } from "../charts/service.js";
import { chartContentFields, previewField } from "../charts/spec.js";
import type { Chart, LoginStep } from "../dw/types.js";
import { plural } from "../lib/text.js";
import { formatDiff } from "../metadata/merge.js";
import { chartHeader, chartStructured } from "./format.js";
import { bullet, quotaNote, safe, section, type ToolEnv, text } from "./util.js";

const chartId = z.string().regex(/^[A-Za-z0-9]{5}$/, "Chart ids are 5 characters, e.g. 'aBc12'.");

export function registerChartTools({ server, client, config }: ToolEnv) {
  const wantPreview = (arg: string | undefined, kind: "create" | "update") => {
    if (arg === "none") return false;
    if (arg === "png") return true;
    if (config.preview === "never") return false;
    if (config.preview === "always") return true;
    return kind === "create" || kind === "update";
  };

  async function withPreview(
    chart: Chart,
    blocks: ContentBlock[],
    structured: Record<string, unknown>,
    preview: boolean,
    signal: AbortSignal,
    opts: { dark?: boolean; width?: number } = {},
  ): Promise<CallToolResult> {
    if (preview) {
      const p = await renderPreview(client(), chart, opts, signal);
      if ("error" in p) blocks.push({ type: "text", text: p.error });
      else {
        blocks.push({ type: "image", data: p.data, mimeType: p.mimeType });
        blocks.push({
          type: "text",
          text: `Preview above (${opts.width ?? 600}px wide${opts.dark ? ", dark mode" : ""}${p.cached ? ", cached" : ""}). Check labels, colors and annotations before publishing.${p.cached ? "" : ` ${quotaNote("export")}`}`,
        });
        structured.preview = { mimeType: p.mimeType, width: opts.width ?? 600, dark: !!opts.dark };
      }
    }
    return { content: blocks, structuredContent: structured };
  }

  // ------------------------------------------------------------------ create_chart
  server.registerTool(
    "create_chart",
    {
      title: "Create chart",
      description: [
        "Datawrapper: create a chart, map or table in one call (create + upload data + style). Everything is validated before anything is sent, so a failing call costs no quota.",
        "Pass `type` (id or alias, see describe_chart_type), `data` (csv/rows/columns/external_url/google_sheet) or `markers` (locator maps), a takeaway `title`, `source_name` and `alt_text`.",
        "Use `style` for common settings (sort, colors, highlight, number format, y range, legend…) — it maps to the right option per chart type. `annotations` adds text, shaded ranges and reference lines. `visualize` is the raw escape hatch.",
        "Maps: choropleth needs `map.basemap` (id or search phrase) — regions are matched and normalized automatically; symbol maps use lat/lon columns.",
        "The chart is created as an unpublished draft and a PNG preview is returned; publishing is a separate, confirmed step (publish_chart). In clients that support MCP Apps the result opens in an interactive chart viewer.",
      ].join(" "),
      inputSchema: z.object({
        type: z.string().describe("Chart type id or alias, e.g. 'd3-lines', 'bar', 'choropleth', 'table'."),
        ...chartContentFields,
        preview: previewField,
      }),
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: true,
      },
      _meta: APP_TOOL_META,
    },
    safe(async (input, ctx): Promise<CallToolResult> => {
      const signal = ctx.mcpReq.signal;
      const res = await createChart(client(), input, signal);
      const urls = chartUrls(res.chart);
      const lines = [
        `Created ${res.failedStep ? "(partially) " : ""}draft chart \`${res.chart.id}\`.`,
        chartHeader(res.chart),
        section("Problem", res.failedStep),
        section("Warnings", res.warnings.length ? bullet(res.warnings) : undefined),
        section("Notes", res.notes.length ? bullet(res.notes) : undefined),
        `\n${quotaNote("create")} Next: review the preview, refine with update_chart (chart_id "${res.chart.id}"), then publish_chart once the user approves. Human editing: ${urls.editor_url}`,
      ];
      const structured = chartStructured(res.chart, { warnings: res.warnings });
      if (res.failedStep)
        return {
          content: [{ type: "text", text: lines.filter(Boolean).join("\n") }],
          structuredContent: structured,
          isError: true,
        };
      return withPreview(
        res.chart,
        [{ type: "text", text: lines.filter(Boolean).join("\n") }],
        structured,
        wantPreview(input.preview, "create"),
        signal,
      );
    }),
  );

  // ------------------------------------------------------------------ update_chart
  server.registerTool(
    "update_chart",
    {
      title: "Update chart",
      description: [
        "Datawrapper: change an existing chart — texts, data, type, style, annotations or raw options. Only the fields you pass change.",
        "Annotations are appended by default (annotation_mode 'replace' swaps the whole set; remove single ones via unset of visualize.text-annotations / range-annotations or replace).",
        "`unset` removes options (e.g. ['visualize.custom-range-y']). `dry_run: true` shows the exact diff without saving.",
        "Published charts change only after publish_chart is called again. In clients that support MCP Apps the result opens in an interactive chart viewer.",
      ].join(" "),
      inputSchema: z.object({
        chart_id: chartId,
        type: z.string().optional().describe("Change the chart type (id or alias)."),
        ...chartContentFields,
        annotation_mode: z
          .enum(["append", "replace"])
          .optional()
          .describe("How `annotations` combine with existing ones (default append)."),
        unset: z
          .array(z.string())
          .optional()
          .describe(
            "Dotted metadata paths to delete, e.g. 'visualize.highlighted-series', 'describe.byline'.",
          ),
        dry_run: z.boolean().optional().describe("Return the diff without saving."),
        preview: previewField,
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
      _meta: APP_TOOL_META,
    },
    safe(async (input, ctx): Promise<CallToolResult> => {
      const signal = ctx.mcpReq.signal;
      const res = await updateChart(client(), input, signal);
      const diffText = formatDiff(res.changes);
      if (res.dryRun) {
        return text(
          `Dry run for \`${res.chart.id}\` — nothing saved.\n${diffText}${res.dataChanged ? "\n- data: would be replaced" : ""}${section("Warnings", res.warnings.length ? bullet(res.warnings) : undefined)}`,
          { structuredContent: chartStructured(res.chart, { changes: res.changes, dry_run: true }) },
        );
      }
      const changed = res.changes.length > 0 || res.dataChanged;
      const lines = [
        changed ? `Updated \`${res.chart.id}\`.` : `No changes for \`${res.chart.id}\`.`,
        chartHeader(res.chart),
        changed ? `**Changes**\n${diffText}${res.dataChanged ? "\n- data replaced" : ""}` : "",
        section("Problem", res.failedStep),
        section("Warnings", res.warnings.length ? bullet(res.warnings) : undefined),
        section("Notes", res.notes.length ? bullet(res.notes) : undefined),
        res.chart.publicVersion
          ? "\nThe published version is unchanged until you call publish_chart again (with the user's approval)."
          : "",
      ];
      const structured = chartStructured(res.chart, { changes: res.changes.length, warnings: res.warnings });
      if (res.failedStep)
        return {
          content: [{ type: "text", text: lines.filter(Boolean).join("\n") }],
          structuredContent: structured,
          isError: true,
        };
      return withPreview(
        res.chart,
        [{ type: "text", text: lines.filter(Boolean).join("\n") }],
        structured,
        changed && wantPreview(input.preview, "update"),
        signal,
      );
    }),
  );

  // ------------------------------------------------------------------ preview_chart
  server.registerTool(
    "preview_chart",
    {
      title: "Preview chart",
      description:
        "Datawrapper: render the current state of a chart as PNG (desktop or mobile width, light or dark) to check it visually. Cached per chart version; each new render uses 1 export from the monthly quota. In clients that support MCP Apps the result opens in an interactive chart viewer.",
      inputSchema: z.object({
        chart_id: chartId,
        width: z
          .number()
          .int()
          .min(200)
          .max(1600)
          .optional()
          .describe("Width in px (default 600; ~360 to check mobile)."),
        dark: z.boolean().optional().describe("Render in dark mode."),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
      _meta: APP_TOOL_META,
    },
    safe(async ({ chart_id, width, dark }, ctx) => {
      const chart = await client().getChart(chart_id, ctx.mcpReq.signal);
      return withPreview(
        chart,
        [{ type: "text", text: chartHeader(chart) }],
        chartStructured(chart),
        true,
        ctx.mcpReq.signal,
        { width, dark },
      );
    }),
  );

  // ------------------------------------------------------------------ copy_chart
  server.registerTool(
    "copy_chart",
    {
      title: "Copy chart",
      description:
        "Datawrapper: duplicate a chart (data, settings, annotations) as a new draft, to make variants or update a chart for a new period without touching the original. `fork` copies a public forkable chart from someone else.",
      inputSchema: z.object({
        chart_id: chartId,
        mode: z
          .enum(["copy", "fork"])
          .optional()
          .describe("copy (default): your own chart. fork: a public 'forkable' chart (River)."),
        title: z.string().optional().describe("Title for the copy (default: 'Copy of …')."),
        folder_id: z.number().int().optional(),
      }),
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: true,
      },
    },
    safe(async ({ chart_id, mode, title, folder_id }, ctx) => {
      const c = client();
      const signal = ctx.mcpReq.signal;
      const original = mode === "fork" ? undefined : await c.getChart(chart_id, signal);
      let copy = mode === "fork" ? await c.forkChart(chart_id, signal) : await c.copyChart(chart_id, signal);
      const patch: Record<string, unknown> = {};
      if (title) patch.title = title;
      if (folder_id !== undefined) patch.folderId = folder_id;
      // Datawrapper's copy can reset the theme when copying into personal folders — restore it.
      if (original && copy.theme !== original.theme) patch.theme = original.theme;
      if (Object.keys(patch).length) copy = await c.patchChart(copy.id, patch, signal);
      return text(
        `Copied \`${chart_id}\` → new draft \`${copy.id}\`.\n${chartHeader(copy)}\n\n${quotaNote("create")}`,
        {
          structuredContent: chartStructured(copy),
        },
      );
    }),
  );

  // ------------------------------------------------------------------ move_charts
  server.registerTool(
    "move_charts",
    {
      title: "Move charts",
      description:
        "Datawrapper: move one or more charts into a folder, team or workspace (bulk, up to 1,000).",
      inputSchema: z.object({
        chart_ids: z.array(chartId).min(1).max(1000),
        folder_id: z.number().int().nullable().optional().describe("Target folder id; null = root."),
        team_id: z.string().nullable().optional(),
        workspace: z.string().optional(),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    safe(async ({ chart_ids, folder_id, team_id, workspace }, ctx) => {
      const patch: Record<string, unknown> = {};
      if (folder_id !== undefined) patch.folderId = folder_id;
      if (team_id !== undefined) patch.teamId = team_id;
      if (workspace) patch.workspace = workspace;
      if (!Object.keys(patch).length)
        return text("Nothing to do: pass folder_id, team_id or workspace.", { isError: true });
      await client().moveCharts(chart_ids, patch, ctx.mcpReq.signal);
      const target = [
        folder_id !== undefined ? (folder_id === null ? "the root folder" : `folder ${folder_id}`) : "",
        team_id !== undefined ? (team_id === null ? "your personal charts" : `team ${team_id}`) : "",
        workspace ? `workspace ${workspace}` : "",
      ]
        .filter(Boolean)
        .join(", ");
      return text(`Moved ${plural(chart_ids.length, "chart")} to ${target}.`);
    }),
  );

  // ------------------------------------------------------------------ create_folder
  server.registerTool(
    "create_folder",
    {
      title: "Create folder",
      description:
        "Datawrapper: create a folder (optionally inside another folder or a team) to organise charts.",
      inputSchema: z.object({
        name: z.string().min(1).max(200),
        parent_id: z.number().int().optional(),
        team_id: z.string().optional(),
        workspace: z.string().optional(),
      }),
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: true,
      },
    },
    safe(async ({ name, parent_id, team_id, workspace }, ctx) => {
      const f = await client().createFolder(
        { name, parentId: parent_id, teamId: team_id, workspace },
        ctx.mcpReq.signal,
      );
      return text(
        `Created folder "${f.name ?? name}" with id ${f.id}. Pass folder_id: ${f.id} to create_chart or move_charts.`,
        {
          structuredContent: { folder_id: f.id, name: f.name ?? name },
        },
      );
    }),
  );

  // ------------------------------------------------------------------ open_in_editor
  server.registerTool(
    "open_in_editor",
    {
      title: "Open in Datawrapper editor",
      description:
        "Datawrapper: create a one-time sign-in link (valid 5 minutes, single use) that opens the chart directly in the Datawrapper editor at a given step — for fine-tuning by hand. The link is meant for the user: it signs them into their own account.",
      inputSchema: z.object({
        chart_id: chartId,
        step: z
          .enum([
            "upload",
            "describe",
            "visualize",
            "annotate",
            "design",
            "publish",
            "basemap",
            "data",
            "markers",
          ])
          .optional()
          .describe("Editor step (default visualize; maps: basemap/data; locator maps: markers)."),
      }),
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: true,
      },
    },
    safe(async ({ chart_id, step }, ctx) => {
      const res = await client().loginToken(chart_id, (step ?? "visualize") as LoginStep, ctx.mcpReq.signal);
      return text(
        `One-time editor link (expires in 5 minutes, works once):\n${res.redirect_url}\n\nWithout it: ${editorUrl(chart_id, step ?? "visualize")}`,
      );
    }),
  );
}
