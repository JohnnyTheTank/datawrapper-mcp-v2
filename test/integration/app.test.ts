import { afterEach, describe, expect, it } from "vitest";
import { connect, fakeApi } from "../helpers.js";

let session: Awaited<ReturnType<typeof connect>> | undefined;
afterEach(async () => {
  await session?.close();
  session = undefined;
});

describe("MCP App (chart viewer)", () => {
  it("serves the ui:// resource with the MCP App mime type and CSP", async () => {
    session = await connect(fakeApi([]));
    const res = await session.client.readResource({ uri: "ui://datawrapper/chart-viewer.html" });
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
    const viewerOf = (name: string) => {
      const meta = tools.find((x) => x.name === name)?._meta as Record<string, unknown> | undefined;
      return [(meta?.ui as { resourceUri?: string } | undefined)?.resourceUri, meta?.["ui/resourceUri"]];
    };
    for (const name of ["create_chart", "update_chart", "preview_chart", "publish_chart"])
      expect(viewerOf(name), name).toEqual([
        "ui://datawrapper/chart-viewer.html",
        "ui://datawrapper/chart-viewer.html",
      ]);
    // get_chart is the text view: "show me chart X" with preview_chart + get_chart opened two viewers.
    expect(viewerOf("get_chart")).toEqual([undefined, undefined]);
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
