/**
 * Dev harness: hosts the chart viewer like an MCP Apps host would (AppBridge over postMessage)
 * and replays a create_chart result. `?n=2` mounts two viewers to check supersession,
 * `?theme=dark` starts in dark mode. `?live=<chart_id>` uses the real local server instead of
 * the fixture: the initial result is a real preview_chart call and every button's tool call goes
 * to the server (see vite.config.ts), so publishing really publishes.
 */
import { AppBridge, PostMessageTransport } from "@modelcontextprotocol/ext-apps/app-bridge";
import viewerHtml from "../../dist/app/chart-viewer.html?raw";
import fixtureUrl from "./fixture.png?url";

const params = new URLSearchParams(location.search);
const live = params.get("live");

/** Forward a tool call to the local server (live mode). */
async function liveCall(name: string, args: Record<string, unknown> | undefined) {
  const res = await fetch("/__mcp/call", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name, arguments: args }),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(body.error ?? `HTTP ${res.status}`);
  return body;
}
const log = (m: string) => {
  (document.getElementById("log") as HTMLElement).textContent += `${m}\n`;
};
const png = async () => {
  const b = new Uint8Array(await (await fetch(fixtureUrl)).arrayBuffer());
  let s = "";
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s);
};
const chart = (status: "draft" | "published") => ({
  id: "AbC12",
  title: params.get("title") ?? "Unemployment rose during the first lockdown",
  type: "d3-lines",
  type_title: params.get("type") ?? "Line chart",
  status,
  public_version: status === "published" ? 1 : 0,
  editor_url: "https://app.datawrapper.de/chart/AbC12/visualize",
  public_url: status === "published" ? "https://datawrapper.dwcdn.net/AbC12/1/" : null,
  embed_url: null,
  theme: "datawrapper",
  language: "en-US",
  folder_id: null,
  embed_height: null,
});

let dark = params.get("theme") === "dark";
const bridges: AppBridge[] = [];

async function mount(iframe: HTMLIFrameElement, index: number) {
  const bridge = new AppBridge(
    null,
    { name: "harness", version: "1" },
    { openLinks: {}, serverTools: {}, logging: {}, downloadFile: {}, updateModelContext: { text: {} } },
    {
      // Passed at construction: setHostContext() before connect() throws "Not connected".
      hostContext: {
        // Harness only: lets screenshots run without the fullscreen control when ?fs=0.
        theme: dark ? "dark" : "light",
        displayMode: "inline",
        availableDisplayModes: params.get("fs") === "0" ? ["inline"] : ["inline", "fullscreen"],
        safeAreaInsets: { top: 0, right: 0, bottom: 0, left: 0 },
        // ?maxh=640 sends an inline maxHeight like a host that caps the card (diagnostics panel).
        ...(params.get("maxh")
          ? { containerDimensions: { maxWidth: 680, maxHeight: Number(params.get("maxh")) } }
          : {}),
        platform: "web",
      },
    },
  );
  bridge.onupdatemodelcontext = async ({ content }) => {
    log(`[${index}] updateModelContext ${(content?.[0] as { text?: string } | undefined)?.text ?? ""}`);
    return {};
  };
  bridges.push(bridge);
  bridge.onopenlink = async ({ url }) => {
    log(`[${index}] openLink ${url}`);
    return {};
  };
  bridge.oncalltool = async ({ name, arguments: args }) => {
    log(`[${index}] callServerTool ${name} ${JSON.stringify(args)}`);
    if (live) {
      const result = await liveCall(name, args);
      const sc = result.structuredContent?.chart;
      log(
        `[${index}] ← ${result.isError ? "isError" : "ok"}${sc ? ` status=${sc.status} v${sc.public_version}` : ""} ${(result.content ?? []).find((c: { type: string }) => c.type === "text")?.text?.split("\n")[0] ?? ""}`,
      );
      return result;
    }
    const data = await png();
    if (name === "export_chart" && (args as { format?: string } | undefined)?.format === "pdf") {
      // Minimal stand-in: the viewer only passes the bytes on to downloadFile.
      const pdf = btoa("%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\ntrailer << /Root 1 0 R >>\n%%EOF\n");
      return {
        content: [
          { type: "text", text: "Exported `AbC12` as PDF (1 KB)." },
          {
            type: "resource",
            resource: {
              uri: "datawrapper://charts/AbC12/export.pdf",
              mimeType: "application/pdf",
              blob: pdf,
            },
          },
        ],
      };
    }
    if (name === "publish_chart") {
      return {
        content: [
          { type: "text", text: "Published" },
          { type: "image", data, mimeType: "image/png" },
        ],
        structuredContent: {
          chart: chart("published"),
          embed_codes: [
            {
              id: "embed-method-responsive",
              code: '<iframe title="Unemployment" src="https://datawrapper.dwcdn.net/AbC12/1/"></iframe>',
            },
          ],
        },
      };
    }
    return {
      content: [
        { type: "text", text: "Preview" },
        { type: "image", data, mimeType: "image/png" },
      ],
      structuredContent: { chart: chart("draft") },
    };
  };
  bridge.onrequestdisplaymode = async ({ mode }) => {
    log(`[${index}] requestDisplayMode ${mode}`);
    void bridge.sendHostContextChange({ displayMode: mode });
    return { mode };
  };
  bridge.ondownloadfile = async ({ contents }) => {
    const r = contents[0] as { resource?: { uri?: string; mimeType?: string; blob?: string } } | undefined;
    log(
      `[${index}] downloadFile ${r?.resource?.uri} ${r?.resource?.mimeType} ${r?.resource?.blob?.length ?? 0} b64 chars`,
    );
    return {};
  };
  bridge.oninitialized = async () => {
    log(`[${index}] view initialized`);
    if (live) {
      await bridge.sendToolInputPartial({ arguments: { chart_id: live } });
      await bridge.sendToolResult(await liveCall("preview_chart", { chart_id: live }));
      return;
    }
    await bridge.sendToolInputPartial({ arguments: { title: "Renewables took over" } });
    await new Promise((r) => setTimeout(r, 400));
    await bridge.sendToolResult({
      content: [
        { type: "text", text: "Created draft chart" },
        { type: "image", data: await png(), mimeType: "image/png" },
      ],
      structuredContent: {
        chart: chart(params.get("published") ? "published" : "draft"),
        warnings:
          params.get("warnings") === "0"
            ? []
            : ["Only 7 data points — a column chart may communicate better than a line."],
      },
    });
  };
  await bridge.connect(new PostMessageTransport(iframe.contentWindow!, iframe.contentWindow!));
}

const container = document.getElementById("apps") as HTMLElement;
const count = Number(params.get("n") ?? 1);
for (let i = 0; i < count; i++) {
  const iframe = document.createElement("iframe");
  iframe.title = `Chart viewer ${i + 1}`;
  iframe.setAttribute("sandbox", "allow-scripts allow-same-origin allow-modals");
  iframe.srcdoc = viewerHtml;
  iframe.onload = () => void mount(iframe, i + 1);
  container.append(iframe);
  // Mount sequentially so the second viewer is newer.
  await new Promise((r) => setTimeout(r, 600));
}

(document.getElementById("dark") as HTMLButtonElement).onclick = () => {
  dark = !dark;
  document.body.classList.toggle("dark", dark);
  for (const b of bridges) void b.sendHostContextChange({ theme: dark ? "dark" : "light" });
};
document.body.classList.toggle("dark", dark);
