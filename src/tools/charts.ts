/** Chart creation and editing tools. */
import type { CallToolResult, ContentBlock, InputRequiredResult } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import { APP_TOOL_META } from "../app/meta.js";
import { renderPreview } from "../charts/preview.js";
import { chartUrls, createChart, editorUrl, updateChart } from "../charts/service.js";
import { chartContentFields, compactContentFields, previewField } from "../charts/spec.js";
import { isGoogleSheetUrl } from "../data/normalize.js";
import { DatawrapperApiError } from "../dw/client.js";
import type { Chart, LoginStep } from "../dw/types.js";
import { plural } from "../lib/text.js";
import { formatDiff } from "../metadata/merge.js";
import { chartHeader, chartStructured, variableLines } from "./format.js";
import { type ToolInputOptions, toolInput } from "./schema.js";
import {
  BULK_COPY_CONFIRM_ABOVE,
  bullet,
  chartId,
  confirmAction,
  declinedText,
  entersOtherTeam,
  notConfirmed,
  quotaNote,
  rememberSignInSecrets,
  safe,
  section,
  type ToolEnv,
  teamTarget,
  text,
  userConfirmed,
} from "./util.js";

/** Where the fields of the big argument objects are listed, added to "unknown field" errors. */
const INPUT_OPTIONS: ToolInputOptions = {
  hints: {
    style: "describe_chart_type lists the style fields a chart type supports.",
    map: "get_guide('choropleth-and-symbol-maps') explains the map fields.",
    markers: "get_guide('locator-maps') explains the marker fields.",
    annotations: "get_guide('annotations-and-highlights') explains the annotation fields.",
  },
};

const externalConfirmed = z
  .boolean()
  .optional()
  .describe(
    "Only used when the call sets a new external_url or external_metadata_url: true means the user explicitly approved letting Datawrapper fetch that exact URL. Without it, clients with elicitation show a confirmation dialog.",
  );

/**
 * URLs Datawrapper's servers would fetch for this call (live data and live metadata), incl. raw
 * metadata. The raw sheet field takes any URL, so it counts unless it is a real Google Sheets link
 * (data.google_sheet accepts nothing else and needs no entry here).
 */
function externalUrls(input: { data?: unknown; metadata?: Record<string, unknown> }): string[] {
  const d = (input.data ?? {}) as Record<string, unknown>;
  const raw = (input.metadata?.data ?? {}) as Record<string, unknown>;
  const sheet = raw["google-spreadsheet-src"];
  const urls = [
    d.external_url,
    d.external_metadata_url,
    raw["external-data"],
    raw["external-metadata"],
    typeof sheet === "string" && !isGoogleSheetUrl(sheet) ? sheet : undefined,
  ];
  return [...new Set(urls.filter((u): u is string => typeof u === "string" && u.trim() !== ""))];
}

export function registerChartTools({ server, client, config }: ToolEnv) {
  /**
   * Setting a live-data URL makes Datawrapper's servers request it again and again, so the whole URL
   * (and anything encoded in it) reaches that site: a confirmed step, like publishing.
   */
  function confirmExternal(
    urls: string[],
    userConfirmed: boolean | undefined,
    ctx: Parameters<typeof confirmAction>[1],
  ): CallToolResult | InputRequiredResult | undefined {
    if (!urls.length) return undefined;
    const list = urls.map((u) => `- ${u}`).join("\n");
    const conf = confirmAction(
      server,
      ctx,
      `Let Datawrapper fetch live data from this address?\n${list}\nDatawrapper's servers request it regularly; the full URL is sent to that site.`,
      userConfirmed,
      config.requireElicitation,
    );
    if (conf.status === "confirmed") return undefined;
    if (conf.status === "ask") return conf.result;
    if (conf.status === "unsupported")
      return text(
        "This server requires a confirmation dialog for external data URLs, but the client does not support elicitation. Upload the data directly (data.csv) instead.",
        { isError: true },
      );
    if (conf.status === "declined")
      return text(declinedText("Nothing saved.", config.requireElicitation), { isError: true });
    return text(
      `Nothing saved. Show the user the external URL(s) Datawrapper would fetch:\n${list}\nand ask for confirmation, then call again with user_confirmed: true.`,
      { isError: true },
    );
  }

  // DW_PREVIEW: "auto" and "always" both render after create/update; "never" only on preview: "png".
  const wantPreview = (arg: string | undefined) => {
    if (arg === "none") return false;
    if (arg === "png") return true;
    return config.preview !== "never";
  };

  async function withPreview(
    chart: Chart,
    blocks: ContentBlock[],
    structured: Record<string, unknown>,
    preview: boolean,
    signal: AbortSignal,
    opts: { dark?: boolean; width?: number; plain?: boolean; zoom?: number } = {},
  ): Promise<CallToolResult> {
    if (preview) {
      const p = await renderPreview(client(), chart, opts, signal);
      if ("error" in p) blocks.push({ type: "text", text: p.error });
      else {
        blocks.push({ type: "image", data: p.data, mimeType: p.mimeType });
        blocks.push({
          type: "text",
          text: `Preview above (${opts.width ?? 600}px wide${opts.zoom && opts.zoom > 1 ? ` at ${opts.zoom}× pixel density` : ""}${opts.dark ? ", dark mode" : ""}${opts.plain ? ", chart only without header and footer" : ""}${p.cached ? ", cached" : ""}). Check labels, colors and annotations before publishing.${p.cached ? "" : ` ${quotaNote("export")}`}`,
        });
        structured.preview = {
          mimeType: p.mimeType,
          width: opts.width ?? 600,
          zoom: opts.zoom ?? 1,
          dark: !!opts.dark,
          plain: !!opts.plain,
        };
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
      inputSchema: toolInput(
        z.object({
          type: z
            .string()
            .describe(
              "Chart type id or alias, e.g. 'd3-lines', 'bar', 'choropleth', 'table'. Forms without a type of their own (forecast, confidence band, lollipop, strip plot, population pyramid, ridgeline) are recipes on these types: get_guide('building-charts', 'references/recipes.md').",
            ),
          ...chartContentFields,
          team_id: z
            .string()
            .optional()
            .describe(
              "Team that owns the new chart (see whoami). Default: your primary team, whose members see the draft.",
            ),
          workspace: z.string().optional().describe("Workspace slug for the new chart (see whoami)."),
          preview: previewField,
          user_confirmed: externalConfirmed,
        }),
        INPUT_OPTIONS,
      ),
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: true,
      },
      _meta: APP_TOOL_META,
    },
    safe(async (input, ctx): Promise<CallToolResult | InputRequiredResult> => {
      const signal = ctx.mcpReq.signal;
      const stop = confirmExternal(externalUrls(input), input.user_confirmed, ctx);
      if (stop) return stop;
      const res = await createChart(client(), input, signal);
      const urls = chartUrls(res.chart);
      const lines = [
        `Created ${res.failedStep ? "(partially) " : ""}draft chart \`${res.chart.id}\`.`,
        chartHeader(res.chart),
        section("Problem", res.failedStep),
        section("Warnings", res.warnings.length ? bullet(res.warnings) : undefined),
        section("Notes", res.notes.length ? bullet(res.notes) : undefined),
        section("Tooltip/formula variables", variableLines(res.variables)),
        `\n${quotaNote("create")} Next: review the preview, refine with update_chart (chart_id "${res.chart.id}"), then publish_chart once the user approves. Human editing: ${urls.editor_url}`,
      ];
      const structured = chartStructured(res.chart, {
        warnings: res.warnings,
        ...(res.variables ? { column_variables: res.variables } : {}),
      });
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
        wantPreview(input.preview),
        signal,
      );
    }),
  );

  // ------------------------------------------------------------------ update_chart
  const updateFields = {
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
      .describe("Dotted metadata paths to delete, e.g. 'visualize.highlighted-series', 'describe.byline'."),
    dry_run: z.boolean().optional().describe("Return the diff without saving."),
    preview: previewField,
    user_confirmed: externalConfirmed,
  };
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
      // Validated against the full schema in both variants; `compact` only shortens what
      // tools/list shows (create_chart carries the nested schemas once).
      inputSchema: toolInput(z.object(updateFields), {
        ...INPUT_OPTIONS,
        advertised:
          config.toolSchema === "compact"
            ? z.object({ ...updateFields, ...compactContentFields })
            : undefined,
      }),
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: true,
      },
      _meta: APP_TOOL_META,
    },
    safe(async (input, ctx): Promise<CallToolResult | InputRequiredResult> => {
      const signal = ctx.mcpReq.signal;
      const requested = input.dry_run ? [] : externalUrls(input);
      if (requested.length) {
        // Only URLs the chart does not use yet need a confirmation.
        const current = (await client().getChart(input.chart_id, signal)).metadata.data ?? {};
        const known = [
          current["external-data"],
          current["external-metadata"],
          current["google-spreadsheet-src"],
        ];
        const stop = confirmExternal(
          requested.filter((u) => !known.includes(u)),
          input.user_confirmed,
          ctx,
        );
        if (stop) return stop;
      }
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
        section("Tooltip/formula variables", variableLines(res.variables)),
        res.chart.publicVersion
          ? "\nThe published version is unchanged until you call publish_chart again (with the user's approval)."
          : "",
      ];
      const structured = chartStructured(res.chart, {
        changes: res.changes.length,
        warnings: res.warnings,
        ...(res.variables ? { column_variables: res.variables } : {}),
      });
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
        changed && wantPreview(input.preview),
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
        "Datawrapper: render the current state of a chart as PNG (desktop or mobile width, light or dark, optionally only the chart without title, description and footer) to check it visually. Cached per chart version; each new render uses 1 export from the monthly quota. In clients that support MCP Apps the result opens in an interactive chart viewer.",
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
        plain: z
          .boolean()
          .optional()
          .describe("Only the chart, without header (title, description) and footer (notes, source)."),
        zoom: z
          .number()
          .int()
          .min(1)
          .max(2)
          .optional()
          .describe(
            "Pixel density (default 1). 2 renders a sharp image for high-DPI screens at about 4× the size.",
          ),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
      _meta: APP_TOOL_META,
    },
    safe(async ({ chart_id, width, dark, plain, zoom }, ctx) => {
      const chart = await client().getChart(chart_id, ctx.mcpReq.signal);
      return withPreview(
        chart,
        [{ type: "text", text: chartHeader(chart) }],
        chartStructured(chart),
        true,
        ctx.mcpReq.signal,
        { width, dark, plain, zoom },
      );
    }),
  );

  // ------------------------------------------------------------------ copy_chart
  server.registerTool(
    "copy_chart",
    {
      title: "Copy chart",
      description:
        "Datawrapper: duplicate a chart (data, settings, annotations) as a new draft, to make variants or update a chart for a new period without touching the original. `chart_ids` copies up to 100 charts at once, also into another team. `fork` copies a public forkable chart from someone else. Each copy counts as a create operation; copying more than 5 charts in one call, or copying into a team or workspace the charts are not in, asks for confirmation (a client dialog, or `user_confirmed: true` after the user agreed).",
      inputSchema: z.object({
        chart_id: chartId.optional().describe("The chart to copy (or use chart_ids)."),
        chart_ids: z.array(chartId).min(1).max(100).optional().describe("Copy several charts in one call."),
        mode: z
          .enum(["copy", "fork"])
          .optional()
          .describe("copy (default): your own chart. fork: a public 'forkable' chart (River)."),
        title: z.string().optional().describe("Title for the copy (single chart only; default: '… (Copy)')."),
        folder_id: z.number().int().nullable().optional().describe("Destination folder; null = root."),
        team_id: z.string().nullable().optional().describe("Destination team; null = your personal charts."),
        workspace: z.string().optional().describe("Destination workspace slug (see whoami)."),
        mark_as_copy: z
          .boolean()
          .optional()
          .describe("chart_ids: append '(Copy)' to the titles (default true)."),
        user_confirmed: userConfirmed,
      }),
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: true,
      },
    },
    safe(
      async (
        { chart_id, chart_ids, mode, title, folder_id, team_id, workspace, mark_as_copy, user_confirmed },
        ctx,
      ): Promise<CallToolResult | InputRequiredResult> => {
        const c = client();
        const signal = ctx.mcpReq.signal;
        if (!chart_id && !chart_ids) return text("Pass chart_id or chart_ids.", { isError: true });
        if (chart_ids || team_id !== undefined || workspace) {
          if (mode === "fork")
            return text("Forking works one chart at a time (chart_id).", { isError: true });
          if (title && (chart_ids?.length ?? 0) > 1)
            return text("`title` only works when copying a single chart.", { isError: true });
          const ids = chart_ids ?? [chart_id!];
          const bulk = ids.length > BULK_COPY_CONFIRM_ABOVE;
          const shared = await entersOtherTeam(c, ids, team_id, workspace, signal);
          if (bulk || shared) {
            const what = `${plural(ids.length, "chart")}${bulk ? ` (${ids.length} create operations of the monthly API quota)` : ""}${shared ? ` into ${teamTarget(team_id, workspace)}, whose members can then see and edit the copies` : ""}`;
            const stop = notConfirmed(
              confirmAction(server, ctx, `Copy ${what}?`, user_confirmed, config.requireElicitation),
              declinedText("Nothing copied.", config.requireElicitation),
              `Nothing copied. Ask the user to confirm copying ${what}, then call again with user_confirmed: true.`,
            );
            if (stop) return stop;
          }
          const destination =
            folder_id !== undefined || team_id !== undefined || workspace
              ? {
                  folderId: folder_id ?? null,
                  ...(team_id !== undefined ? { teamId: team_id } : {}),
                  ...(workspace ? { workspace } : {}),
                }
              : undefined;
          let copies = await c.copyCharts(ids, destination, mark_as_copy ?? true, signal);
          if (title && copies[0]) copies = [await c.patchChart(copies[0].id, { title }, signal)];
          return text(
            `Copied ${plural(copies.length, "chart")}:\n${copies.map((cp, i) => `- \`${cp.forkedFrom ?? ids[i]}\` → \`${cp.id}\` "${cp.title}"`).join("\n")}\n\n${quotaNote("create", copies.length)}`,
            {
              structuredContent: {
                copies: copies.map((cp, i) => ({
                  source_id: cp.forkedFrom ?? ids[i],
                  ...chartStructured(cp).chart,
                })),
              },
            },
          );
        }
        const id = chart_id!;
        const original = mode === "fork" ? undefined : await c.getChart(id, signal);
        let copy = mode === "fork" ? await c.forkChart(id, signal) : await c.copyChart(id, signal);
        const patch: Record<string, unknown> = {};
        if (title) patch.title = title;
        if (folder_id !== undefined) patch.folderId = folder_id;
        // Datawrapper's copy can reset the theme when copying into personal folders — restore it.
        if (original && copy.theme !== original.theme) patch.theme = original.theme;
        if (Object.keys(patch).length) copy = await c.patchChart(copy.id, patch, signal);
        return text(
          `Copied \`${id}\` → new draft \`${copy.id}\`.\n${chartHeader(copy)}\n\n${quotaNote("create")}`,
          {
            structuredContent: chartStructured(copy),
          },
        );
      },
    ),
  );

  // ------------------------------------------------------------------ move_charts
  server.registerTool(
    "move_charts",
    {
      title: "Move charts",
      description:
        "Datawrapper: move one or more charts into a folder, team or workspace (bulk, up to 1,000). Moving charts into a team or workspace they are not in asks for confirmation (a client dialog, or `user_confirmed: true` after the user agreed), because its members can then see and edit them.",
      inputSchema: z.object({
        chart_ids: z.array(chartId).min(1).max(1000),
        folder_id: z.number().int().nullable().optional().describe("Target folder id; null = root."),
        team_id: z.string().nullable().optional(),
        workspace: z.string().optional(),
        user_confirmed: userConfirmed,
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    safe(async ({ chart_ids, folder_id, team_id, workspace, user_confirmed }, ctx) => {
      const patch: Record<string, unknown> = {};
      if (folder_id !== undefined) patch.folderId = folder_id;
      if (team_id !== undefined) patch.teamId = team_id;
      if (workspace) patch.workspace = workspace;
      if (!Object.keys(patch).length)
        return text("Nothing to do: pass folder_id, team_id or workspace.", { isError: true });
      const c = client();
      if (await entersOtherTeam(c, chart_ids, team_id, workspace, ctx.mcpReq.signal)) {
        const what = `${plural(chart_ids.length, "chart")} into ${teamTarget(team_id, workspace)}, whose members can then see and edit them`;
        const stop = notConfirmed(
          confirmAction(server, ctx, `Move ${what}?`, user_confirmed, config.requireElicitation),
          declinedText("Nothing moved.", config.requireElicitation),
          `Nothing moved. Ask the user to confirm moving ${what}, then call again with user_confirmed: true.`,
        );
        if (stop) return stop;
      }
      await c.moveCharts(chart_ids, patch, ctx.mcpReq.signal);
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
        "Datawrapper: create a folder (optionally inside another folder or a team) to organize charts.",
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
        "Datawrapper: create a one-time sign-in link (valid 5 minutes, single use) that opens the chart directly in the Datawrapper editor at a given step — for fine-tuning by hand. The link signs whoever opens it into the user's account, so it requires confirmation: a client dialog, or `user_confirmed: true` after the user asked for it. Without confirmation the result is the plain editor URL, which opens after a normal Datawrapper login. No tool accepts an issued sign-in link as input.",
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
        user_confirmed: z
          .boolean()
          .optional()
          .describe(
            "true means the user asked in the conversation for a link that signs them in. Without it, clients with elicitation show a confirmation dialog and other clients get the plain editor URL.",
          ),
      }),
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: true,
      },
    },
    safe(async ({ chart_id, step, user_confirmed }, ctx): Promise<CallToolResult | InputRequiredResult> => {
      const plain = editorUrl(chart_id, step ?? "visualize");
      const c = client();
      const conf = confirmAction(
        server,
        ctx,
        `Create a one-time sign-in link for chart ${chart_id}? Whoever opens it within 5 minutes is signed in to your Datawrapper account.`,
        user_confirmed,
        config.requireElicitation,
      );
      if (conf.status === "ask") return conf.result;
      if (conf.status !== "confirmed") {
        const why =
          conf.status === "declined"
            ? "No one-time sign-in link was created: the confirmation dialog was declined."
            : conf.status === "unsupported"
              ? "No one-time sign-in link was created: this server requires a confirmation dialog for it, which the client cannot show."
              : "A one-time sign-in link (no Datawrapper login needed) is created once the user asks for one: call again with user_confirmed: true.";
        return text(`Editor link (opens after signing in to Datawrapper): ${plain}\n${why}`);
      }
      let res: { token?: string; redirect_url: string };
      try {
        res = await c.loginToken(chart_id, (step ?? "visualize") as LoginStep, ctx.mcpReq.signal);
      } catch (e) {
        // Tokens without the optional auth:write scope cannot create sign-in links.
        if (e instanceof DatawrapperApiError && e.status === 403)
          return text(
            `Editor link (opens after signing in to Datawrapper): ${plain}\nA one-time sign-in link needs the optional token scope auth:write.`,
          );
        throw e;
      }
      rememberSignInSecrets(c.cacheScope, [res.token, res.redirect_url]);
      return text(
        `One-time sign-in link for the user (expires in 5 minutes, works once; it signs into their Datawrapper account, so it is for them only):\n${res.redirect_url}\n\nWithout sign-in link: ${plain}`,
      );
    }),
  );
}
