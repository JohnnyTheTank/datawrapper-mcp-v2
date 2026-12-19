/** Publishing, export and deletion — the consequential actions, all with explicit confirmation. */
import { constants } from "node:fs";
import { lstat, mkdir, open, realpath } from "node:fs/promises";
import { isAbsolute, relative, resolve } from "node:path";
import type { CallToolResult } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import { buildEmbed, flagWarnings, staticImageUrls, withIframeFlags } from "../charts/embed.js";
import { renderPreview } from "../charts/preview.js";
import { chartUrls } from "../charts/service.js";
import { DatawrapperApiError } from "../dw/client.js";
import type { Chart, ExportParams } from "../dw/types.js";
import { chartHeader, chartStructured } from "./format.js";
import {
  bullet,
  chartId,
  confirmAction,
  declinedText,
  quotaNote,
  safe,
  type ToolEnv,
  text,
  userConfirmed,
} from "./util.js";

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

/**
 * A chart title as a confirmation dialog shows it: one line (control, format and bidi characters
 * removed, whitespace collapsed), at most 80 characters, quoted. Anyone who can edit a chart sets
 * its title, so the dialog states the action and chart id before it.
 */
function dialogTitle(title: string | null | undefined): string {
  const flat = (title ?? "")
    .replace(/\p{Cf}/gu, "")
    .replace(/[\s\p{Cc}]+/gu, " ")
    .trim();
  if (!flat) return "(untitled)";
  const chars = Array.from(flat);
  return JSON.stringify(chars.length > 80 ? `${chars.slice(0, 79).join("").trimEnd()}…` : flat);
}

/**
 * Write an export into the export directory. The name may contain subfolders but never leaves the
 * directory, also not through symlinks; existing files are replaced only with `overwrite`.
 */
export async function saveExport(
  exportDir: string,
  name: string,
  format: string,
  bytes: Uint8Array,
  overwrite: boolean,
): Promise<{ file: string } | { error: string }> {
  const outside = { error: "save_to must be a file name inside the export directory." };
  const inside = (base: string, p: string) => {
    const rel = relative(base, p);
    return !!rel && !rel.startsWith("..") && !isAbsolute(rel);
  };
  await mkdir(resolve(exportDir), { recursive: true });
  const dir = await realpath(resolve(exportDir));
  const target = resolve(dir, name);
  const file = target.endsWith(`.${format}`) ? target : `${target}.${format}`;
  if (!inside(dir, file)) return outside;
  const parent = resolve(file, "..");
  if (parent !== dir && !inside(dir, parent)) return outside;
  // Folders are created only below a real folder inside the directory: the nearest existing
  // ancestor is resolved first, so a symlink on the way cannot place new folders elsewhere.
  let existing = parent;
  while (existing !== dir && !(await lstat(existing).catch(() => undefined)))
    existing = resolve(existing, "..");
  const realExisting = await realpath(existing);
  if (realExisting !== dir && !inside(dir, realExisting)) return outside;
  await mkdir(parent, { recursive: true });
  const realParent = await realpath(parent);
  if (realParent !== dir && !inside(dir, realParent)) return outside;
  const present = await lstat(file).catch(() => undefined);
  if (present?.isSymbolicLink() || present?.isDirectory()) return outside;
  if (present && !overwrite)
    return { error: `${file} already exists. Pass overwrite: true to replace it, or another save_to name.` };
  // O_NOFOLLOW: a symlink put at this name after the check above is not written through.
  const flags =
    constants.O_WRONLY |
    constants.O_CREAT |
    (overwrite ? constants.O_TRUNC : constants.O_EXCL) |
    (constants.O_NOFOLLOW ?? 0);
  const handle = await open(file, flags, 0o644);
  try {
    await handle.writeFile(bytes);
  } finally {
    await handle.close();
  }
  return { file };
}

export function registerPublishTools({ server, client, config, appMeta }: ToolEnv) {
  // ------------------------------------------------------------------ publish_chart
  server.registerTool(
    "publish_chart",
    {
      title: "Publish chart",
      description:
        "Datawrapper: publish (or republish) a chart so it is publicly visible at its URL and embeddable. Returns the public URL, version, embed codes (responsive iframe) and a preview image. Requires confirmation: a client dialog, or `user_confirmed: true` after the user agreed. Republishing updates all embeds. In clients that support MCP Apps the result opens in an interactive chart viewer.",
      inputSchema: z.object({
        chart_id: chartId,
        notify_webhooks: z
          .boolean()
          .optional()
          .describe("Call the workspace's publish webhooks (default true; false for silent test publishes)."),
        user_confirmed: userConfirmed,
      }),
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: true,
      },
      _meta: appMeta,
    },
    safe(async ({ chart_id, notify_webhooks, user_confirmed }, ctx) => {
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
      if (conf.status === "declined")
        return text(declinedText("Not published.", config.requireElicitation), { isError: true });
      if (conf.status === "needs_arg") {
        return text(
          `Not published. Ask the user to confirm publishing "${chart.title || chart_id}" publicly, then call publish_chart again with user_confirmed: true.${issues.length ? `\nBefore publishing consider:\n${bullet(issues)}` : ""}`,
          { isError: true },
        );
      }
      const res = await c.publish(
        chart_id,
        signal,
        notify_webhooks === undefined ? {} : { callWebhooks: notify_webhooks },
      );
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
        "Other variants (script embed, AMP, oEmbed) and render flags such as dark mode: get_embed_code.",
        `${quotaNote("publish")} The CDN may take a few seconds to serve the new version${urls.public_url ? `: ${urls.public_url}` : ""}.`,
      ]
        .filter(Boolean)
        .join("\n\n");
      const content: CallToolResult["content"] = [{ type: "text", text: body }];
      // The chart viewer shows an image (hosts block third-party iframes). Publishing bumps
      // lastModifiedAt without changing the chart, so the pre-publish state hits the preview cache.
      if (config.preview !== "never") {
        const p = await renderPreview(c, chart, {}, signal);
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

  // ------------------------------------------------------------------ get_embed_code
  server.registerTool(
    "get_embed_code",
    {
      title: "Get embed code",
      description:
        "Datawrapper: embed codes for a published chart — responsive iframe, fixed iframe, script embed (web component, no iframe), Google AMP or oEmbed — optionally with render flags (dark mode, plain without header/footer, static without interactivity, logo on/off, transparent background, fitchart, table search). Also returns the shareable standalone URL. Uses no API quota.",
      inputSchema: z.object({
        chart_id: chartId,
        variant: z
          .enum(["responsive", "iframe", "script", "amp", "oembed", "all"])
          .optional()
          .describe(
            "responsive (default): iframe that resizes itself. script: web component. all: every variant.",
          ),
        flags: z
          .object({
            dark: z
              .union([z.boolean(), z.literal("auto")])
              .optional()
              .describe("true/false forces, 'auto' follows the reader's system."),
            plain: z.boolean().optional().describe("Hide header (title, description) and footer."),
            static: z
              .boolean()
              .optional()
              .describe("Disable interactivity (tooltips, hover); links become text."),
            logo: z.enum(["on", "off"]).optional().describe("Show or hide the theme logo."),
            transparent: z.boolean().optional().describe("Transparent instead of the theme background."),
            fitchart: z
              .boolean()
              .optional()
              .describe("Fit the chart into the iframe's height (use with variant 'iframe' and `height`)."),
            search: z.string().max(200).optional().describe("Tables: pre-fill the search box."),
            logo_id: z
              .string()
              .max(100)
              .optional()
              .describe("Theme logo variant to show (render flag logoId)."),
          })
          .optional()
          .describe("Render flags, added to the iframe URL or as data attributes of the script embed."),
        height: z
          .number()
          .int()
          .min(100)
          .max(5000)
          .optional()
          .describe("iframe variant: fixed height in px (e.g. with fitchart)."),
        max_width: z
          .number()
          .int()
          .min(100)
          .max(5000)
          .optional()
          .describe("oembed only: maximum width in px."),
        max_height: z
          .number()
          .int()
          .min(100)
          .max(10000)
          .optional()
          .describe("oembed only: maximum height in px."),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    safe(
      async (
        { chart_id, variant = "responsive", flags: rawFlags = {}, height, max_width, max_height },
        ctx,
      ) => {
        const { logo_id, ...rest } = rawFlags;
        const flags = { ...rest, ...(logo_id ? { logoId: logo_id } : {}) };
        const c = client();
        const signal = ctx.mcpReq.signal;
        const chart = await c.getChart(chart_id, signal);
        const urls = chartUrls(chart);
        if (!urls.public_url || !chart.publicVersion) {
          return text(
            `\`${chart_id}\` is not published, so it has no embed code yet. Publish it first (publish_chart, after the user agrees).`,
            { isError: true },
          );
        }
        const [codes, display] = await Promise.all([
          c.embedCodes(chart_id, signal).catch(() => []),
          c.displayUrls(chart_id, signal).catch(() => []),
        ]);
        const warnings = flagWarnings(flags, chart.type);
        const pub = (chart.metadata.publish ?? {}) as Record<string, unknown>;
        const info = {
          id: chart_id,
          version: chart.publicVersion,
          title: chart.title ?? "",
          width: Number(pub["embed-width"]) || 600,
          height: Number(pub["embed-height"]) || 400,
        };
        const wanted: Exclude<typeof variant, "all">[] =
          variant === "all" ? ["responsive", "iframe", "script", "amp", "oembed"] : [variant];
        const out: { variant: string; code: string }[] = [];
        for (const v of wanted) {
          if (v === "oembed") {
            const o = await c.oembed(
              `https://datawrapper.dwcdn.net/${chart_id}/${chart.publicVersion}/`,
              { maxwidth: max_width, maxheight: max_height },
              signal,
            );
            out.push({ variant: "oembed", code: withIframeFlags(o.html, flags) });
            continue;
          }
          const code = buildEmbed(v, codes, flags, info, { height });
          if (code) out.push({ variant: v, code });
          else warnings.push(`Datawrapper returned no ${v} embed code for this chart.`);
        }
        if (flags.fitchart && wanted.includes("responsive"))
          warnings.push(
            "`fitchart` fits the chart into the iframe's height: use variant 'iframe' with `height`; the responsive variant resizes the iframe to the chart instead.",
          );
        if (flags.dark !== undefined && flags.dark !== false)
          warnings.push(
            "Embeds have a transparent background: in dark mode the text is light, so place the chart on a dark page. If the iframe shows a white box in dark mode, set the CSS `color-scheme: dark` on the iframe or its parent.",
          );
        if (wanted.includes("script") && chart.publishedAt && chart.publishedAt < "2023-03-03")
          warnings.push(
            "The script embed needs a chart published after 2023-03-03; republish the chart first.",
          );
        const share = display.find((d) => d.id === "standalone")?.url;
        // Publishing usually puts PNGs next to the chart, but not always (API-012: none for a test
        // chart on 2026-12-19, `plain_s.png` missing for River charts): list only those that exist.
        const all = staticImageUrls(chart_id);
        const exists = await Promise.all(Object.values(all).map((u) => c.publicFileExists(u, signal)));
        const images = Object.fromEntries(Object.entries(all).filter((_, i) => exists[i])) as Partial<
          typeof all
        >;
        const hasImages = images.full !== undefined || images.plain !== undefined;
        const imageList = [
          images.full,
          images.plain && `${images.plain} (without header/footer)`,
          images.plain_small && `${images.plain_small} (small)`,
        ].filter(Boolean);
        const body = [
          `Embed code${out.length > 1 ? "s" : ""} for \`${chart_id}\` (version ${chart.publicVersion}):`,
          ...out.map((o) => `**${o.variant}**\n\`\`\`html\n${o.code}\n\`\`\``),
          `Public URL: ${urls.public_url}${share ? `\nShare page: ${share}` : ""}`,
          hasImages
            ? `Static images (for newsletters, RSS, social posts and print fallbacks; they follow each republish): ${imageList.join(" · ")}`
            : "",
          warnings.length ? `Notes:\n${bullet(warnings)}` : "",
        ]
          .filter(Boolean)
          .join("\n\n");
        return text(body, {
          structuredContent: {
            chart_id,
            public_version: chart.publicVersion,
            public_url: urls.public_url,
            share_url: share ?? null,
            static_images: hasImages ? images : null,
            embed_codes: out,
            warnings,
          },
        });
      },
    ),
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
            ? declinedText("Not unpublished.", config.requireElicitation)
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
        "Datawrapper: export a chart as PNG, SVG or PDF (print quality, CMYK, transparent background, dark mode, custom size), or as a ZIP with index.html and the scripts to host the published chart yourself. PNG is returned as an image; SVG/PDF/ZIP as an embedded resource. In local (stdio) mode `save_to` writes the file into the configured export directory. SVG/PDF require a paid Datawrapper plan. Uses 1 export from the monthly quota.",
      inputSchema: z.object({
        chart_id: chartId,
        format: z
          .enum(["png", "svg", "pdf", "zip"])
          .optional()
          .describe(
            "Default png. zip: self-hosting package of the published chart (size options do not apply).",
          ),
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
        full_vector: z
          .boolean()
          .optional()
          .describe(
            "SVG/PDF: export everything as vectors, including the basemap of locator maps (otherwise raster). Tilted maps, basemap labels and 3D buildings stay raster.",
          ),
        ligatures: z.boolean().optional().describe("Typographic ligatures (default true)."),
        logo_id: z.string().optional().describe("Which logo to show when the theme defines several."),
        save_to: z
          .string()
          .optional()
          .describe("stdio only: file name inside DW_EXPORT_DIR (default ./exports)."),
        overwrite: z.boolean().optional().describe("stdio only: replace an existing file at save_to."),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    safe(async (a, ctx): Promise<CallToolResult> => {
      // Checked before the export, which counts against the monthly quota.
      if (a.save_to && ctx.http)
        return text("save_to is only available when the server runs locally (stdio).", { isError: true });
      const format = a.format ?? "png";
      const params: ExportParams =
        format === "zip"
          ? {}
          : {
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
              ligatures: a.ligatures,
              logoId: a.logo_id,
            };
      const c = client();
      const signal = ctx.mcpReq.signal;
      // Big renders go through the async export (no request held open for 10 s+); small PNGs stay sync.
      const pxWidth = (params.width ?? 600) * (params.zoom ?? 1);
      const useAsync =
        format !== "zip" &&
        (format !== "png" || params.unit === "mm" || params.unit === "in" || pxWidth > 2000);
      const { bytes, contentType } = useAsync
        ? await c.exportChartAsync(a.chart_id, format, params, signal).catch((e: unknown) => {
            // Fall back to the sync endpoint if the async one is unavailable; keep real errors.
            if (e instanceof DatawrapperApiError && [404, 405, 501].includes(e.status))
              return c.exportChart(a.chart_id, format, params, signal);
            throw e;
          })
        : await c.exportChart(a.chart_id, format, params, signal).catch((e: unknown) => {
            // The self-hosting package needs extra token scopes (docs: chart:read, chart:write,
            // visualization:read, theme:read); a token without them gets a bare 403.
            if (format === "zip" && e instanceof DatawrapperApiError && e.status === 403)
              throw new DatawrapperApiError(
                403,
                e.path,
                "ZIP export was refused (HTTP 403). It needs a published chart and an API token with the scopes chart:read, chart:write, visualization:read and theme:read — create a token with these scopes at https://app.datawrapper.de/account/api-tokens.",
              );
            throw e;
          });
      const mime = contentType.split(";")[0] ?? "application/octet-stream";
      const b64 = Buffer.from(bytes).toString("base64");
      const size = `${Math.round(bytes.byteLength / 1024)} KB`;
      let saved = "";
      if (a.save_to) {
        const out = await saveExport(config.exportDir ?? "exports", a.save_to, format, bytes, !!a.overwrite);
        if ("error" in out) return text(out.error, { isError: true });
        saved = ` Saved to ${out.file}.`;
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
        "Datawrapper: move a chart to the trash (restorable for 30 days with restore_charts). `permanent: true` deletes it irreversibly and is only confirmed through a client dialog (`user_confirmed` does not apply to it). Published charts also disappear from websites. Requires confirmation (client dialog, or `user_confirmed: true` for the trash); the confirmation shows the chart title and id.",
      inputSchema: z.object({
        chart_id: chartId,
        permanent: z
          .boolean()
          .optional()
          .describe("Irreversible deletion instead of trash; needs a client confirmation dialog."),
        user_confirmed: userConfirmed,
      }),
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: true },
    },
    safe(async ({ chart_id, permanent, user_confirmed }, ctx) => {
      const c = client();
      const chart = await c.getChart(chart_id, ctx.mcpReq.signal);
      const what = `"${chart.title || "(untitled)"}" (${chart_id}${chart.publicVersion ? ", published" : ""})`;
      // Irreversible: only a human answering the dialog counts, never a flag the model can set.
      const dialogOnly = !!permanent || config.requireElicitation;
      // The dialog names action, id and consequence first; the sanitized title follows.
      const dialogChart = `chart ${chart_id}${chart.publicVersion ? " (published)" : ""}`;
      const titled = `Title: ${dialogTitle(chart.title)}`;
      const conf = confirmAction(
        server,
        ctx,
        permanent
          ? `Permanently delete ${dialogChart}? This cannot be undone. ${titled}`
          : `Move ${dialogChart} to the trash? It can be restored for 30 days. ${titled}`,
        user_confirmed,
        dialogOnly,
      );
      if (conf.status === "ask") return conf.result;
      if (conf.status === "unsupported") {
        return text(
          permanent && !config.requireElicitation
            ? `Not deleted. Permanent deletion needs a confirmation dialog, which this client cannot show. Move ${what} to the trash instead (permanent: false, after the user agrees); it can be emptied in Datawrapper.`
            : "This server requires a confirmation dialog for this action, but the client does not support elicitation. Do it in the Datawrapper editor (open_in_editor) or use a client with confirmation support.",
          { isError: true },
        );
      }
      if (conf.status !== "confirmed") {
        return text(
          conf.status === "declined"
            ? permanent && !config.requireElicitation
              ? `Not deleted. The confirmation dialog for permanent deletion was declined. Moving ${what} to the trash instead works with user_confirmed: true after the user agrees.`
              : declinedText("Not deleted.", config.requireElicitation)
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
