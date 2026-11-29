import { AppBridge, PostMessageTransport } from "@modelcontextprotocol/ext-apps/app-bridge";
import viewerHtml from "../../dist/app/chart-viewer.html?raw";
import fixtureUrl from "./fixture.png?url";

const log = (m: string) => ((document.getElementById("log") as HTMLElement).textContent += `${m}\n`);
const png = async () => {
  const b = new Uint8Array(await (await fetch(fixtureUrl)).arrayBuffer());
  let s = "";
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s);
};
const chart = (status: "draft" | "published") => ({
  id: "AbC12",
  title: "Renewables took over",
  type: "stacked-column-chart",
  type_title: "Stacked columns",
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

const iframe = document.getElementById("app") as HTMLIFrameElement;
iframe.srcdoc = viewerHtml;
iframe.onload = async () => {
  const bridge = new AppBridge(
    null,
    { name: "harness", version: "1" },
    { openLinks: {}, serverTools: {}, logging: {} },
  );
  let dark = false;
  bridge.onopenlink = async ({ url }) => {
    log(`openLink ${url}`);
    return {};
  };
  bridge.oncalltool = async ({ name, arguments: args }) => {
    log(`callServerTool ${name} ${JSON.stringify(args)}`);
    const data = await png();
    if (name === "publish_chart") {
      return {
        content: [{ type: "text", text: "Published" }],
        structuredContent: {
          chart: chart("published"),
          embed_codes: [
            {
              id: "embed-method-responsive",
              code: '<iframe title="Renewables took over" src="https://datawrapper.dwcdn.net/AbC12/1/" ...></iframe>',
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
  bridge.oninitialized = async () => {
    log("view initialized");
    await bridge.sendToolResult({
      content: [
        { type: "text", text: "Created draft chart" },
        { type: "image", data: await png(), mimeType: "image/png" },
      ],
      structuredContent: {
        chart: chart("draft"),
        warnings: ['2 region(s) do not match germany-states/name and will not be shown: "Bayer".'],
      },
    });
  };
  (document.getElementById("dark") as HTMLButtonElement).onclick = () => {
    dark = !dark;
    void bridge.sendHostContextChange({ theme: dark ? "dark" : "light" });
  };
  bridge.setHostContext({ theme: "light" });
  await bridge.connect(new PostMessageTransport(iframe.contentWindow!, iframe.contentWindow!));
};
