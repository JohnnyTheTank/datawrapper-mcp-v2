import { afterEach, describe, expect, it } from "vitest";
import { chartViewerUri } from "../../src/app/meta.js";
import { connect, fakeApi } from "../helpers.js";

let session: Awaited<ReturnType<typeof connect>> | undefined;
afterEach(async () => {
  await session?.close();
  session = undefined;
});

describe("MCP App (chart viewer)", () => {
  it("serves the ui:// resource with the MCP App mime type and CSP", async () => {
    session = await connect(fakeApi([]));
    const { resources } = await session.client.listResources();
    const viewer = resources.filter((r) => r.uri.startsWith("ui://"));
    expect(viewer.map((r) => r.uri)).toEqual([
      expect.stringMatching(/^ui:\/\/datawrapper\/chart-viewer-[0-9a-f]{8}\.html$/),
    ]);
    const res = await session.client.readResource({ uri: viewer[0]!.uri });
    const c = res.contents[0] as {
      mimeType?: string;
      text?: string;
      _meta?: { ui?: { csp?: { frameDomains?: string[]; resourceDomains?: string[] } } };
    };
    expect(c.mimeType).toBe("text/html;profile=mcp-app");
    expect(c.text).toContain("<html");
    // Claude blocks third-party frames, so the viewer never embeds iframes.
    expect(c._meta?.ui?.csp?.frameDomains).toBeUndefined();
    expect(c._meta?.ui?.csp?.resourceDomains).toContain("https://datawrapper.dwcdn.net");
    expect(c.text).not.toContain("<iframe");
  });

  it("links chart tools to the viewer", async () => {
    session = await connect(fakeApi([]));
    const { tools } = await session.client.listTools();
    const { resources } = await session.client.listResources();
    const uri = resources.find((r) => r.uri.startsWith("ui://"))?.uri;
    expect(uri).toBeDefined();
    const viewerOf = (name: string) => {
      const meta = tools.find((x) => x.name === name)?._meta as Record<string, unknown> | undefined;
      return [(meta?.ui as { resourceUri?: string } | undefined)?.resourceUri, meta?.["ui/resourceUri"]];
    };
    for (const name of ["create_chart", "update_chart", "preview_chart", "publish_chart"])
      expect(viewerOf(name), name).toEqual([uri, uri]);
    // get_chart is the text view: "show me chart X" with preview_chart + get_chart opened two viewers.
    expect(viewerOf("get_chart")).toEqual([undefined, undefined]);
  });

  it("puts a hash of the viewer HTML into its URI, so hosts reload a changed viewer", () => {
    const a = chartViewerUri("<html>a</html>");
    expect(a).toMatch(/^ui:\/\/datawrapper\/chart-viewer-[0-9a-f]{8}\.html$/);
    expect(chartViewerUri("<html>a</html>")).toBe(a);
    expect(chartViewerUri("<html>b</html>")).not.toBe(a);
  });

  it("exposes resources and prompts", async () => {
    session = await connect(fakeApi([]));
    const types = await session.client.readResource({ uri: "datawrapper://chart-types" });
    expect(JSON.parse((types.contents[0] as { text: string }).text)).toHaveLength(25);
    const schema = await session.client.readResource({ uri: "datawrapper://chart-types/d3-lines/schema" });
    expect((schema.contents[0] as { text: string }).text).toContain("custom-range-y");
    const { prompts } = await session.client.listPrompts();
    expect(prompts.map((p) => p.name).sort()).toEqual(["chart_from_data", "map_from_data", "review_chart"]);
  });
});
