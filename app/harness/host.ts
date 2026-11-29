/**
 * Dev harness: hosts the chart viewer like an MCP Apps host would (AppBridge over postMessage)
 * and replays a create_chart result. `?n=2` mounts two viewers to check supersession,
 * `?theme=dark` starts in dark mode.
 */
import { AppBridge, PostMessageTransport } from "@modelcontextprotocol/ext-apps/app-bridge";
import viewerHtml from "../../dist/app/chart-viewer.html?raw";
import fixtureUrl from "./fixture.png?url";

const params = new URLSearchParams(location.search);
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
    { openLinks: {}, serverTools: {}, logging: {} },
  );
  bridges.push(bridge);
  bridge.onopenlink = async ({ url }) => {
    log(`[${index}] openLink ${url}`);
    return {};
  };
  bridge.oncalltool = async ({ name, arguments: args }) => {
    log(`[${index}] callServerTool ${name} ${JSON.stringify(args)}`);
    const data = await png();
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
  bridge.oninitialized = async () => {
    log(`[${index}] view initialized`);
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
  bridge.setHostContext({
    // Harness only: lets screenshots run without the fullscreen control when ?fs=0.
    theme: dark ? "dark" : "light",
    displayMode: "inline",
    availableDisplayModes: params.get("fs") === "0" ? ["inline"] : ["inline", "fullscreen"],
    safeAreaInsets: { top: 0, right: 0, bottom: 0, left: 0 },
  });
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
