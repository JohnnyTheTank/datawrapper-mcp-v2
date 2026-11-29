/**
 * Datawrapper chart viewer — an MCP App rendered inline by the host.
 * Drafts show the PNG preview from the tool result; published charts are embedded live.
 * Buttons call the server's tools through the host (so host policies and approvals apply).
 */
import { App, applyDocumentTheme, applyHostStyleVariables } from "@modelcontextprotocol/ext-apps";

interface ChartInfo {
  id: string;
  title: string;
  type_title: string;
  status: "draft" | "published";
  public_version: number;
  editor_url: string;
  public_url: string | null;
  embed_url: string | null;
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
  live: $<HTMLIFrameElement>("live"),
  warnings: $("warnings"),
  warningList: $("warning-list"),
  embed: $("embed"),
  embedCode: $<HTMLTextAreaElement>("embed-code"),
  msg: $("msg"),
  confirm: $<HTMLDialogElement>("confirm"),
  confirmText: $("confirm-text"),
};

const state = { chart: undefined as ChartInfo | undefined, width: 600, dark: false, busy: false };

const app = new App({ name: "datawrapper-chart-viewer", version: "1.0.0" });

function setMsg(text: string, error = false) {
  els.msg.textContent = text;
  els.msg.classList.toggle("error", error);
}

function setBusy(busy: boolean) {
  state.busy = busy;
  els.root.classList.toggle("busy", busy);
}

function render(result: ToolResult) {
  const sc = result.structuredContent ?? {};
  const chart = sc.chart as ChartInfo | undefined;
  if (result.isError && !chart) {
    setMsg(
      result.content?.find((c) => c.type === "text")?.text?.split("\n")[0] ?? "The tool reported an error.",
      true,
    );
    return;
  }
  if (!chart) return;
  state.chart = chart;
  els.type.textContent = chart.type_title;
  els.id.textContent = chart.id;
  els.status.textContent = chart.status === "published" ? `published v${chart.public_version}` : "draft";
  els.status.classList.toggle("published", chart.status === "published");
  els.title.textContent = chart.title || "(untitled)";
  ($("publish") as HTMLButtonElement).textContent = chart.status === "published" ? "Republish" : "Publish";

  const image = result.content?.find((c) => c.type === "image" && c.data);
  if (chart.status === "published" && chart.embed_url && !image) {
    showLive(chart.embed_url);
  } else if (image) {
    els.live.hidden = true;
    els.preview.src = `data:${image.mimeType ?? "image/png"};base64,${image.data}`;
    els.preview.alt = `Preview of ${chart.title}`;
    els.preview.hidden = false;
    els.placeholder.hidden = true;
  } else if (chart.embed_url) {
    showLive(chart.embed_url);
  } else if (els.preview.hidden) {
    els.placeholder.textContent = "No preview in this result — press Refresh to render one.";
  }

  const warnings = (sc.warnings as string[] | undefined) ?? [];
  els.warningList.replaceChildren(
    ...warnings.map((w) => Object.assign(document.createElement("li"), { textContent: w })),
  );
  els.warnings.hidden = warnings.length === 0;

  const codes = (sc.embed_codes as { id: string; code: string }[] | undefined) ?? [];
  const responsive = codes.find((c) => /responsive/i.test(c.id)) ?? codes[0];
  if (responsive) {
    els.embedCode.value = responsive.code;
    els.embed.hidden = false;
  }
  setMsg("");
}

function showLive(url: string) {
  const u = new URL(url);
  if (state.dark) u.searchParams.set("dark", "true");
  els.live.src = u.href;
  els.live.hidden = false;
  els.preview.hidden = true;
  els.placeholder.hidden = true;
}

// Responsive iframe height (Datawrapper posts its height to the parent).
window.addEventListener("message", (e) => {
  const h = (e.data as { "datawrapper-height"?: Record<string, number> })?.["datawrapper-height"];
  if (h && state.chart && h[state.chart.id]) els.live.style.height = `${h[state.chart.id]}px`;
});

async function call(
  name: string,
  args: Record<string, unknown>,
  okMsg?: string,
): Promise<ToolResult | undefined> {
  if (!state.chart || state.busy) return;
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
  if (state.chart.status === "published" && state.chart.embed_url && state.width === 600 && !state.dark) {
    showLive(state.chart.embed_url);
    return;
  }
  const res = await call("preview_chart", { chart_id: state.chart.id, width: state.width, dark: state.dark });
  if (res && !res.isError) render(res);
}

document.querySelectorAll<HTMLButtonElement>("[data-width]").forEach((b) => {
  b.addEventListener("click", () => {
    state.width = Number(b.dataset.width);
    document.querySelectorAll("[data-width]").forEach((x) => {
      x.setAttribute("aria-pressed", String(x === b));
    });
    els.stage.classList.toggle("mobile", state.width < 500);
    void refresh();
  });
});
document.querySelectorAll<HTMLButtonElement>("[data-dark]").forEach((b) => {
  b.addEventListener("click", () => {
    state.dark = b.dataset.dark === "true";
    document.querySelectorAll("[data-dark]").forEach((x) => {
      x.setAttribute("aria-pressed", String(x === b));
    });
    void refresh();
  });
});
$("refresh").addEventListener("click", () => void refresh());
$("editor").addEventListener("click", () => {
  if (state.chart) void app.openLink({ url: state.chart.editor_url });
});
$("export").addEventListener("click", async () => {
  if (!state.chart) return;
  const res = await call("export_chart", {
    chart_id: state.chart.id,
    format: "png",
    width: state.width,
    zoom: 2,
    dark: state.dark,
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
    setMsg("PNG exported (shown above; right-click to save).");
  }
});
$("publish").addEventListener("click", async () => {
  if (!state.chart) return;
  const again = state.chart.status === "published";
  els.confirmText.textContent = again
    ? `Republish "${state.chart.title}"? All embeds update to the current version.`
    : `Publish "${state.chart.title}"? It becomes publicly visible at its URL.`;
  els.confirm.showModal();
  els.confirm.addEventListener(
    "close",
    async () => {
      if (els.confirm.returnValue !== "ok" || !state.chart) return;
      // The user confirmed in this UI, so pass user_confirmed explicitly.
      const res = await call(
        "publish_chart",
        { chart_id: state.chart.id, user_confirmed: true },
        again ? "Republished." : "Published.",
      );
      if (res && !res.isError) {
        render(res);
        void app.updateModelContext({
          content: [
            {
              type: "text",
              text: `The user ${again ? "republished" : "published"} chart ${state.chart.id} from the chart viewer. Public URL: ${state.chart.public_url ?? "(see publish result)"}`,
            },
          ],
        });
      }
    },
    { once: true },
  );
});
// Sandboxed iframes may block form submission, so the dialog is closed from script.
els.confirm.querySelectorAll<HTMLButtonElement>("[data-answer]").forEach((b) => {
  b.addEventListener("click", () => els.confirm.close(b.dataset.answer));
});
$("copy-embed").addEventListener("click", async () => {
  await navigator.clipboard?.writeText(els.embedCode.value).catch(() => els.embedCode.select());
  setMsg("Embed code copied.");
});

app.ontoolresult = (params) => render(params as ToolResult);
app.onhostcontextchanged = (ctx) => {
  if (ctx.theme) applyDocumentTheme(ctx.theme);
  if (ctx.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
};

await app.connect();
const ctx = app.getHostContext();
if (ctx?.theme) applyDocumentTheme(ctx.theme);
if (ctx?.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
