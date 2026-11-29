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
    for (const name of ["create_chart", "update_chart", "preview_chart", "get_chart", "publish_chart"]) {
      const t = tools.find((x) => x.name === name)!;
      expect((t._meta as { ui?: { resourceUri?: string } })?.ui?.resourceUri, name).toBe(
        "ui://datawrapper/chart-viewer.html",
      );
    }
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
