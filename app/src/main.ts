/**
 * Datawrapper chart viewer — an MCP App rendered inline by the host.
 *
 * - Always shows the PNG from the tool result (hosts such as Claude block third-party iframes,
 *   so published charts are opened via a host-mediated "Live ↗" link instead of being embedded).
 * - Buttons call the server's tools through the host, so host policies and approvals apply.
 * - Follows Claude directory layout rules: transparent background, host theme tokens, ≤ 500 px
 *   inline height, 44 px touch targets, safe-area insets, fullscreen when the host offers it.
 */
import type { McpUiHostContext } from "@modelcontextprotocol/ext-apps";
import { App, applyDocumentTheme, applyHostStyleVariables } from "@modelcontextprotocol/ext-apps";

interface ChartInfo {
  id: string;
  title: string;
  type_title: string;
  status: "draft" | "published";
  public_version: number;
  editor_url: string;
  public_url: string | null;
}

type Content = { type: string; text?: string; data?: string; mimeType?: string };
type ToolResult = { content?: Content[]; structuredContent?: Record<string, unknown>; isError?: boolean };

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const els = {
  root: $("root"),
  type: $("type"),
  id: $("chart-id"),
  status: $("status"),
  title: $("title"),
  stage: $("stage"),
  placeholder: $("placeholder"),
  preview: $<HTMLImageElement>("preview"),
  warnings: $<HTMLDetailsElement>("warnings"),
  warningsSummary: $("warnings-summary"),
  warningList: $("warning-list"),
  embed: $<HTMLDetailsElement>("embed"),
  embedCode: $<HTMLTextAreaElement>("embed-code"),
  msg: $("msg"),
  confirm: $<HTMLDialogElement>("confirm"),
  confirmText: $("confirm-text"),
  publish: $<HTMLButtonElement>("publish"),
  live: $<HTMLButtonElement>("live"),
  fullscreen: $<HTMLButtonElement>("fullscreen"),
  plain: $<HTMLButtonElement>("plain"),
};

const state = {
  chart: undefined as ChartInfo | undefined,
  width: 600,
  dark: false,
  /** Only the chart, without header (title, description) and footer (notes, source). */
  plain: false,
  busy: false,
  superseded: false,
  displayMode: "inline" as string,
  /** Pixel density of the image shown (results from create/update_chart come at 1). */
  imageZoom: 1,
};

/**
 * Renders the viewer asks for come at 2× pixel density, so the image stays sharp on high-DPI
 * screens and when fullscreen scales it up. They go only to the viewer, not into the model's
 * context, so the bigger PNG costs no tokens.
 */
const VIEWER_ZOOM = 2;

const app = new App({ name: "datawrapper-chart-viewer", version: "1.0.0" }, {}, { autoResize: true });

// ------------------------------------------------------------------ supersession
// Earlier viewers stay mounted in the transcript; a newer viewer of the same chart makes older
// ones inert so a stale click cannot publish an outdated state.
const instanceSeq = Date.now() + Math.random();
const channel =
  typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("datawrapper-chart-viewer") : undefined;
channel?.addEventListener("message", (e) => {
  const { id, seq } = (e.data ?? {}) as { id?: string; seq?: number };
  if (state.chart && id === state.chart.id && seq !== undefined && seq > instanceSeq && !state.superseded) {
    state.superseded = true;
    els.root.classList.add("superseded");
    setMsg("A newer view of this chart is shown further down.");
  }
});

function setMsg(text: string, error = false) {
  els.msg.textContent = text;
  els.msg.classList.toggle("error", error);
}

function setBusy(busy: boolean) {
  state.busy = busy;
  els.root.classList.toggle("busy", busy);
}

function showPlaceholder(text: string, loading = false) {
  els.placeholder.textContent = text;
  els.placeholder.classList.toggle("loading", loading);
  els.placeholder.hidden = false;
  els.preview.hidden = true;
}

/** Ask the host to open a URL; hosts without link support get a message instead of a silent failure. */
function openExternal(url: string) {
  if (!/^https:\/\//i.test(url)) return;
  app.openLink({ url }).catch(() => setMsg(`Open ${url} in your browser.`));
}

/**
 * Render a tool result. `keepImage` keeps the current preview (publish results carry a default
 * 600 px light image, which would not match the width/theme toggles the user picked).
 */
function render(result: ToolResult, { keepImage = false } = {}) {
  const sc = result.structuredContent ?? {};
  const chart = sc.chart as ChartInfo | undefined;
  if (result.isError && !chart) {
    const first = result.content?.find((c) => c.type === "text")?.text?.split("\n")[0];
    showPlaceholder("No chart to show.");
    setMsg(first ?? "The tool reported an error.", true);
    return;
  }
  if (!chart) return;
  state.chart = chart;
  channel?.postMessage({ id: chart.id, seq: instanceSeq });

  const published = chart.status === "published";
  els.type.textContent = chart.type_title;
  els.id.textContent = chart.id;
  els.status.textContent = published ? `published v${chart.public_version}` : "draft";
  els.status.classList.toggle("published", published);
  els.title.textContent = chart.title || "(untitled)";
  els.title.title = chart.title;
  els.publish.textContent = published ? "Republish" : "Publish";
  els.live.hidden = !(published && chart.public_url);

  const image =
    keepImage && !els.preview.hidden ? undefined : result.content?.find((c) => c.type === "image" && c.data);
  if (image) {
    // Follow the result's render flags (the model may have asked for a chart-only preview).
    const meta = sc.preview as { plain?: unknown; zoom?: unknown } | undefined;
    if (typeof meta?.plain === "boolean") setPlain(meta.plain);
    state.imageZoom = typeof meta?.zoom === "number" ? meta.zoom : 1;
    els.preview.src = `data:${image.mimeType ?? "image/png"};base64,${image.data}`;
    els.preview.alt = `Preview of the chart “${chart.title}”`;
    els.preview.hidden = false;
    els.placeholder.hidden = true;
  } else if (els.preview.hidden) {
    showPlaceholder(
      published
        ? "Published. Press Refresh for a preview or Live ↗ to open it."
        : "Press Refresh to render a preview.",
    );
  }

  const warnings = (sc.warnings as string[] | undefined) ?? [];
  els.warningList.replaceChildren(
    ...warnings.map((w) => Object.assign(document.createElement("li"), { textContent: w })),
  );
  els.warningsSummary.textContent = `${warnings.length} warning${warnings.length === 1 ? "" : "s"}`;
  els.warnings.hidden = warnings.length === 0;

  const codes = (sc.embed_codes as { id: string; code: string }[] | undefined) ?? [];
  const responsive = codes.find((c) => /responsive/i.test(c.id)) ?? codes[0];
  if (responsive) {
    els.embedCode.value = responsive.code;
    els.embed.hidden = false;
  }
  if (!state.superseded) setMsg("");
}

async function call(
  name: string,
  args: Record<string, unknown>,
  okMsg?: string,
): Promise<ToolResult | undefined> {
  if (!state.chart || state.busy || state.superseded) return;
  setBusy(true);
  setMsg("Working…");
  try {
    const res = (await app.callServerTool({ name, arguments: args })) as ToolResult;
    if (res.isError) {
      setMsg(res.content?.find((c) => c.type === "text")?.text?.split("\n")[0] ?? "Failed.", true);
      return res;
    }
    if (okMsg) setMsg(okMsg);
    return res;
  } catch (e) {
    setMsg(`Error: ${(e as Error).message}`, true);
  } finally {
    setBusy(false);
  }
}

async function refresh() {
  if (!state.chart) return;
  const args = { chart_id: state.chart.id, width: state.width, dark: state.dark, plain: state.plain };
  let res = await call("preview_chart", { ...args, zoom: VIEWER_ZOOM });
  // A 2× image can exceed the server's preview size limit; fall back to 1×.
  if (res && !res.isError && !res.content?.some((c) => c.type === "image"))
    res = await call("preview_chart", args);
  if (res && !res.isError) render(res);
}

function pressed(selector: string, active: Element) {
  for (const x of document.querySelectorAll(selector)) x.setAttribute("aria-pressed", String(x === active));
}

function setPlain(plain: boolean) {
  state.plain = plain;
  els.plain.setAttribute("aria-pressed", String(plain));
}

for (const b of document.querySelectorAll<HTMLButtonElement>("[data-width]")) {
  b.addEventListener("click", () => {
    state.width = Number(b.dataset.width);
    pressed("[data-width]", b);
    els.stage.classList.toggle("mobile", state.width < 500);
    void refresh();
  });
}
for (const b of document.querySelectorAll<HTMLButtonElement>("[data-dark]")) {
  b.addEventListener("click", () => {
    state.dark = b.dataset.dark === "true";
    pressed("[data-dark]", b);
    void refresh();
  });
}
els.plain.addEventListener("click", () => {
  setPlain(!state.plain);
  void refresh();
});
$("refresh").addEventListener("click", () => void refresh());
els.live.addEventListener("click", () => {
  if (state.chart?.public_url) openExternal(state.chart.public_url);
});
$("editor").addEventListener("click", () => {
  if (state.chart) openExternal(state.chart.editor_url);
});
$("export").addEventListener("click", async () => {
  if (!state.chart) return;
  const res = await call("export_chart", {
    chart_id: state.chart.id,
    format: "png",
    width: state.width,
    zoom: 2,
    dark: state.dark,
    plain: state.plain,
  });
  const img = res?.content?.find((c) => c.type === "image" && c.data);
  if (!img?.data) return;
  try {
    const r = await app.downloadFile({
      contents: [
        {
          type: "resource",
          resource: { uri: `file:///${state.chart.id}.png`, mimeType: "image/png", blob: img.data },
        },
      ],
    });
    if (r.isError) throw new Error("download refused");
    setMsg("PNG exported.");
  } catch {
    els.preview.src = `data:image/png;base64,${img.data}`;
    setMsg("PNG exported (shown above; save it from there).");
  }
});
els.publish.addEventListener("click", () => {
  if (!state.chart || state.superseded) return;
  const again = state.chart.status === "published";
  els.confirmText.textContent = again
    ? `Republish “${state.chart.title}”? All embeds update to the current version.`
    : `Publish “${state.chart.title}”? It becomes publicly visible at its URL.`;
  ($("confirm").querySelector('[data-answer="ok"]') as HTMLButtonElement).textContent = again
    ? "Republish"
    : "Publish";
  els.confirm.showModal();
  els.confirm.addEventListener(
    "close",
    async () => {
      if (els.confirm.returnValue !== "ok" || !state.chart) return;
      // The user confirmed in this UI, so the explicit confirmation flag is set.
      const res = await call(
        "publish_chart",
        { chart_id: state.chart.id, user_confirmed: true },
        again ? "Republished." : "Published.",
      );
      if (res && !res.isError) {
        render(res, { keepImage: true });
        // Tell the model what the user did, where the host supports it.
        if (!app.getHostCapabilities()?.updateModelContext) return;
        app
          .updateModelContext({
            content: [
              {
                type: "text",
                text: `The user ${again ? "republished" : "published"} chart ${state.chart.id} from the chart viewer. Public URL: ${state.chart.public_url ?? "(see publish result)"}`,
              },
            ],
          })
          .catch(() => undefined);
      }
    },
    { once: true },
  );
});
// Sandboxed iframes may block form submission, so the dialog is closed from script.
for (const b of els.confirm.querySelectorAll<HTMLButtonElement>("[data-answer]")) {
  b.addEventListener("click", () => els.confirm.close(b.dataset.answer));
}
$("copy-embed").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(els.embedCode.value);
    setMsg("Embed code copied.");
  } catch {
    els.embedCode.select();
    setMsg("Press ⌘C / Ctrl+C to copy the selected embed code.");
  }
});
els.fullscreen.addEventListener("click", () => {
  void app.requestDisplayMode({ mode: state.displayMode === "fullscreen" ? "inline" : "fullscreen" });
});

// ------------------------------------------------------------------ host context
function applyHostContext(ctx: McpUiHostContext | undefined) {
  if (!ctx) return;
  if (ctx.theme) applyDocumentTheme(ctx.theme);
  if (ctx.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
  const insets = ctx.safeAreaInsets;
  if (insets) {
    for (const side of ["top", "right", "bottom", "left"] as const) {
      document.documentElement.style.setProperty(`--safe-${side}`, `${insets[side] ?? 0}px`);
    }
  }
  if (ctx.displayMode) {
    // Fullscreen scales the image up: replace a 1× image with a sharp 2× render once.
    if (
      ctx.displayMode === "fullscreen" &&
      state.displayMode !== "fullscreen" &&
      state.imageZoom < VIEWER_ZOOM &&
      !els.preview.hidden
    )
      void refresh();
    state.displayMode = ctx.displayMode;
    document.documentElement.classList.toggle("fullscreen", ctx.displayMode === "fullscreen");
    els.fullscreen.textContent = ctx.displayMode === "fullscreen" ? "⤡" : "⤢";
  }
  const dims = ctx.containerDimensions as { height?: number; maxHeight?: number } | undefined;
  const h = dims?.height ?? dims?.maxHeight;
  // Room left for the image after header, toolbar, message line and paddings.
  if (h) document.documentElement.style.setProperty("--stage-max-h", `${Math.max(240, h - 170)}px`);
  if (ctx.availableDisplayModes) els.fullscreen.hidden = !ctx.availableDisplayModes.includes("fullscreen");
}

// Handlers are set before connect(): the result can arrive immediately afterwards.
app.ontoolinputpartial = ({ arguments: args }) => {
  const title = (args as { title?: unknown } | undefined)?.title;
  if (!state.chart)
    showPlaceholder(typeof title === "string" && title ? `Preparing “${title}”…` : "Preparing chart…", true);
};
app.ontoolinput = ({ arguments: args }) => {
  const title = (args as { title?: unknown } | undefined)?.title;
  if (!state.chart)
    showPlaceholder(typeof title === "string" && title ? `Creating “${title}”…` : "Working…", true);
};
app.ontoolcancelled = () => {
  if (!state.chart) showPlaceholder("Cancelled.");
};
app.ontoolresult = (params) => render(params as ToolResult);
// The aspect ratio lets fullscreen size the image by width without exceeding the height limit.
els.preview.addEventListener("load", () => {
  const { naturalWidth: w, naturalHeight: h } = els.preview;
  if (w && h) els.preview.style.setProperty("--ar", String(w / h));
});

// Inline cards stay within 500 px: the image gets whatever header, toolbar, warnings and
// messages leave over (more on wide hosts with a one-line toolbar, less when it wraps).
const INLINE_MAX = 500;
function fitInline() {
  const img = els.preview.hidden ? 0 : els.preview.offsetHeight;
  const chrome = els.root.offsetHeight - img;
  const room = Math.min(420, Math.max(200, INLINE_MAX - chrome));
  const value = `${Math.floor(room)}px`;
  if (document.documentElement.style.getPropertyValue("--inline-max-h") !== value)
    document.documentElement.style.setProperty("--inline-max-h", value);
}
// Changing the image height does not change `chrome`, so this settles after one round.
new ResizeObserver(fitInline).observe(els.root);
els.preview.addEventListener("load", fitInline);
app.onhostcontextchanged = (ctx) => applyHostContext(ctx);

(async () => {
  await app.connect();
  applyHostContext(app.getHostContext());
})();
