/** Publishing, export and deletion — the consequential actions, all with explicit confirmation. */
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import type { CallToolResult } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import { APP_TOOL_META } from "../app/meta.js";
import { renderPreview } from "../charts/preview.js";
import { chartUrls } from "../charts/service.js";
import type { Chart, ExportParams } from "../dw/types.js";
import { chartHeader, chartStructured } from "./format.js";
import { bullet, confirmAction, quotaNote, safe, type ToolEnv, text } from "./util.js";

const chartId = z.string().regex(/^[A-Za-z0-9]{5}$/, "Chart ids are 5 characters, e.g. 'aBc12'.");
const userConfirmed = z
  .boolean()
  .optional()
  .describe(
    "Confirmation flag for clients without a confirmation dialog: true means the user approved this exact action in the conversation. Ignored when the client shows its own dialog.",
  );

/** Pre-publish checklist: things readers notice. */
function checklist(c: Chart): string[] {
  const d = c.metadata.describe ?? {};
  const issues: string[] = [];
  if (!c.title?.trim()) issues.push("No title.");
  if (!String(d["source-name"] ?? "").trim()) issues.push("No data source (describe.source-name).");
  if (!String(d["aria-description"] ?? "").trim()) issues.push("No alt text for screen readers (alt_text).");
  if (/^(untitled|chart|neues diagramm|new chart)/i.test(c.title ?? ""))
    issues.push(`Generic title "${c.title}".`);
  return issues;
}

export function registerPublishTools({ server, client, config }: ToolEnv) {
  // ------------------------------------------------------------------ publish_chart
  server.registerTool(
    "publish_chart",
    {
      title: "Publish chart",
      description:
        "Datawrapper: publish (or republish) a chart so it is publicly visible at its URL and embeddable. Returns the public URL, version, embed codes (responsive iframe) and a preview image. Requires confirmation: a client dialog, or `user_confirmed: true` after the user agreed. Republishing updates all embeds. In clients that support MCP Apps the result opens in an interactive chart viewer.",
      inputSchema: z.object({ chart_id: chartId, user_confirmed: userConfirmed }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
      _meta: APP_TOOL_META,
    },
    safe(async ({ chart_id, user_confirmed }, ctx) => {
      const c = client();
      const signal = ctx.mcpReq.signal;
      const chart = await c.getChart(chart_id, signal);
      const issues = checklist(chart);
      const republish = !!chart.publicVersion;
      const conf = confirmAction(
        server,
        ctx,
        `${republish ? "Republish" : "Publish"} "${chart.title || chart_id}" (${chart_id})? It will be publicly visible${republish ? " and all embeds update" : ""}.${issues.length ? ` Checklist: ${issues.join(" ")}` : ""}`,
        user_confirmed,
        config.requireElicitation,
      );
      if (conf.status === "ask") return conf.result;
      if (conf.status === "unsupported") {
        return text(
          "This server requires a confirmation dialog for this action, but the client does not support elicitation. Do it in the Datawrapper editor (open_in_editor) or use a client with confirmation support.",
          { isError: true },
        );
      }
      if (conf.status === "declined") return text("Publishing cancelled by the user.", { isError: true });
      if (conf.status === "needs_arg") {
        return text(
          `Not published. Ask the user to confirm publishing "${chart.title || chart_id}" publicly, then call publish_chart again with user_confirmed: true.${issues.length ? `\nBefore publishing consider:\n${bullet(issues)}` : ""}`,
          { isError: true },
        );
      }
      const res = await c.publish(chart_id, signal);
      const fresh = res.data ?? (await c.getChart(chart_id, signal));
      const urls = chartUrls(fresh);
      const codes = await c.embedCodes(chart_id, signal).catch(() => []);
      const responsive =
        codes.find((e) => /responsive/i.test(e.id)) ?? codes.find((e) => e.preferred) ?? codes[0];
      const body = [
        `${republish ? "Republished" : "Published"} \`${chart_id}\` as version ${res.version ?? fresh.publicVersion}.`,
        chartHeader(fresh),
        responsive
          ? `**Embed code** (${responsive.title ?? responsive.id}):\n\`\`\`html\n${responsive.code}\n\`\`\``
          : "",
        issues.length ? `Checklist items still open:\n${bullet(issues)}` : "",
        `${quotaNote("publish")} The CDN may take a few seconds to serve the new version${urls.public_url ? `: ${urls.public_url}` : ""}.`,
      ]
        .filter(Boolean)
        .join("\n\n");
      const content: CallToolResult["content"] = [{ type: "text", text: body }];
      // The chart viewer shows an image (hosts block third-party iframes); cached when unchanged.
      if (config.preview !== "never") {
        const p = await renderPreview(c, fresh, {}, signal);
        if (!("error" in p)) content.push({ type: "image", data: p.data, mimeType: p.mimeType });
      }
      return {
        content,
        structuredContent: chartStructured(fresh, {
          embed_codes: codes.map((e) => ({ id: e.id, title: e.title, code: e.code })),
        }),
      };
    }),
  );

  // ------------------------------------------------------------------ unpublish_chart
  server.registerTool(
    "unpublish_chart",
    {
      title: "Unpublish chart",
      description:
        "Datawrapper: take a published chart offline (public URL and embeds stop working). The chart itself is kept as a draft. Requires confirmation: a client dialog, or `user_confirmed: true` after the user agreed.",
      inputSchema: z.object({ chart_id: chartId, user_confirmed: userConfirmed }),
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: true },
    },
    safe(async ({ chart_id, user_confirmed }, ctx) => {
      const c = client();
      const chart = await c.getChart(chart_id, ctx.mcpReq.signal);
      if (!chart.publicVersion) return text(`\`${chart_id}\` is not published.`);
      const conf = confirmAction(
        server,
        ctx,
        `Unpublish "${chart.title || chart_id}"? Embeds on websites will stop working.`,
        user_confirmed,
        config.requireElicitation,
      );
      if (conf.status === "ask") return conf.result;
      if (conf.status === "unsupported") {
        return text(
          "This server requires a confirmation dialog for this action, but the client does not support elicitation. Do it in the Datawrapper editor (open_in_editor) or use a client with confirmation support.",
          { isError: true },
        );
      }
      if (conf.status !== "confirmed") {
        return text(
          conf.status === "declined"
            ? "Cancelled by the user."
            : "Not unpublished. Ask the user to confirm, then call again with user_confirmed: true.",
          {
            isError: true,
          },
        );
      }
      await c.unpublish(chart_id, ctx.mcpReq.signal);
      return text(`Unpublished \`${chart_id}\`. The draft is kept; publish_chart brings it back.`);
    }),
  );

  // ------------------------------------------------------------------ export_chart
  server.registerTool(
    "export_chart",
    {
      title: "Export chart",
      description:
        "Datawrapper: export a chart as PNG, SVG or PDF (print quality, CMYK, transparent background, dark mode, custom size). PNG is returned as an image; SVG/PDF as an embedded resource. In local (stdio) mode `save_to` writes the file into the configured export directory. SVG/PDF require a paid Datawrapper plan. Uses 1 export from the monthly quota.",
      inputSchema: z.object({
        chart_id: chartId,
        format: z.enum(["png", "svg", "pdf"]).optional().describe("Default png."),
        width: z.number().min(10).max(5000).optional().describe("Width in `unit` (default 600 px)."),
        height: z
          .union([z.number().min(10).max(10000), z.literal("auto")])
          .optional()
          .describe("Height or 'auto' (default)."),
        unit: z.enum(["px", "mm", "in"]).optional(),
        zoom: z.number().min(1).max(8).optional().describe("PNG pixel density (default 2 = retina)."),
        scale: z.number().min(0.1).max(10).optional().describe("PDF scale factor."),
        mode: z.enum(["rgb", "cmyk"]).optional().describe("PDF color mode (cmyk for print)."),
        plain: z.boolean().optional().describe("Only the chart, without title/description/footer."),
        transparent: z.boolean().optional(),
        dark: z.boolean().optional(),
        theme: z.string().optional().describe("Render with another theme without changing the chart."),
        border_width: z.number().min(0).max(100).optional(),
        border_color: z.string().optional(),
        logo: z.enum(["auto", "on", "off"]).optional(),
        full_vector: z.boolean().optional().describe("SVG/PDF: convert text to paths."),
        save_to: z
          .string()
          .optional()
          .describe("stdio only: file name inside DW_EXPORT_DIR (default ./exports)."),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    safe(async (a, ctx): Promise<CallToolResult> => {
      const format = a.format ?? "png";
      const params: ExportParams = {
        width: a.width ?? (a.unit && a.unit !== "px" ? undefined : 600),
        height: a.height ?? "auto",
        unit: a.unit,
        zoom: format === "png" ? (a.zoom ?? 2) : undefined,
        scale: a.scale,
        mode: a.mode,
        plain: a.plain,
        transparent: a.transparent,
        dark: a.dark,
        theme: a.theme,
        borderWidth: a.border_width,
        borderColor: a.border_color,
        logo: a.logo,
        fullVector: a.full_vector,
      };
      const { bytes, contentType } = await client().exportChart(
        a.chart_id,
        format,
        params,
        ctx.mcpReq.signal,
      );
      const mime = contentType.split(";")[0] ?? "application/octet-stream";
      const b64 = Buffer.from(bytes).toString("base64");
      const size = `${Math.round(bytes.byteLength / 1024)} KB`;
      let saved = "";
      if (a.save_to) {
        if (ctx.http)
          return text("save_to is only available when the server runs locally (stdio).", { isError: true });
        const dir = resolve(config.exportDir ?? "exports");
        const target = resolve(dir, a.save_to);
        if (!target.startsWith(`${dir}/`) && target !== dir)
          return text("save_to must be a file name inside the export directory.", { isError: true });
        await mkdir(dir, { recursive: true });
        const file = target.endsWith(`.${format}`) ? target : `${target}.${format}`;
        await writeFile(file, bytes);
        saved = ` Saved to ${file}.`;
      }
      const note = {
        type: "text" as const,
        text: `Exported \`${a.chart_id}\` as ${format.toUpperCase()} (${size}).${saved} ${quotaNote("export")}`,
      };
      if (format === "png") return { content: [{ type: "image", data: b64, mimeType: mime }, note] };
      return {
        content: [
          note,
          {
            type: "resource",
            resource: {
              uri: `datawrapper://charts/${a.chart_id}/export.${format}`,
              mimeType: mime,
              blob: b64,
            },
          },
        ],
      };
    }),
  );

  // ------------------------------------------------------------------ delete_chart
  server.registerTool(
    "delete_chart",
    {
      title: "Delete chart",
      description:
        "Datawrapper: move a chart to the trash (restorable for 30 days with restore_charts). `permanent: true` deletes it irreversibly. Published charts also disappear from websites. Requires confirmation (client dialog, or `user_confirmed: true`); the confirmation shows the chart title and id.",
      inputSchema: z.object({
        chart_id: chartId,
        permanent: z.boolean().optional().describe("Irreversible deletion instead of trash."),
        user_confirmed: userConfirmed,
      }),
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: true },
    },
    safe(async ({ chart_id, permanent, user_confirmed }, ctx) => {
      const c = client();
      const chart = await c.getChart(chart_id, ctx.mcpReq.signal);
      const what = `"${chart.title || "(untitled)"}" (${chart_id}${chart.publicVersion ? ", published" : ""})`;
      const conf = confirmAction(
        server,
        ctx,
        permanent
          ? `Permanently delete ${what}? This cannot be undone.`
          : `Move ${what} to the trash? It can be restored for 30 days.`,
        user_confirmed,
        config.requireElicitation,
      );
      if (conf.status === "ask") return conf.result;
      if (conf.status === "unsupported") {
        return text(
          "This server requires a confirmation dialog for this action, but the client does not support elicitation. Do it in the Datawrapper editor (open_in_editor) or use a client with confirmation support.",
          { isError: true },
        );
      }
      if (conf.status !== "confirmed") {
        return text(
          conf.status === "declined"
            ? "Deletion cancelled by the user."
            : `Not deleted. Show the user ${what} and ask for confirmation, then call again with user_confirmed: true.`,
          { isError: true },
        );
      }
      await c.deleteChart(chart_id, !!permanent, ctx.mcpReq.signal);
      return text(
        permanent
          ? `Permanently deleted ${what}.`
          : `Moved ${what} to the trash. Undo with restore_charts(["${chart_id}"]).`,
      );
    }),
  );

  // ------------------------------------------------------------------ restore_charts
  server.registerTool(
    "restore_charts",
    {
      title: "Restore charts",
      description:
        "Datawrapper: restore charts from the trash (deleted within the last 30 days). Find them with search_charts(deleted: true).",
      inputSchema: z.object({ chart_ids: z.array(chartId).min(1).max(100) }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    safe(async ({ chart_ids }, ctx) => {
      await client().restoreCharts(chart_ids, ctx.mcpReq.signal);
      return text(`Restored ${chart_ids.map((id) => `\`${id}\``).join(", ")}.`);
    }),
  );
}
