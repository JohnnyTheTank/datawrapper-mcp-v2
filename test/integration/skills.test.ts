import { SkillsClient } from "@modelcontextprotocol/client/ext/skills";
import { afterEach, describe, expect, it } from "vitest";
import { connect, fakeApi } from "../helpers.js";

let session: Awaited<ReturnType<typeof connect>> | undefined;
afterEach(async () => {
  await session?.close();
  session = undefined;
});

describe("skills over MCP (SEP-2640)", () => {
  it("lists all skills with verified digests", async () => {
    session = await connect(fakeApi([]));
    const skills = new SkillsClient(session.client);
    const { skills: entries } = await skills.list();
    const names = entries.map((e) => e.frontmatter.name).sort();
    expect(names).toEqual([
      "accessibility-and-publishing",
      "annotations-and-highlights",
      "building-charts",
      "choosing-a-chart",
      "choropleth-and-symbol-maps",
      "locator-maps",
      "tables",
      "tooltips-and-number-formats",
    ]);
    for (const e of entries) expect(e.uri).toMatch(/^skill:\/\/datawrapper\/[a-z-]+\/SKILL\.md$/);
    const building = entries.find((e) => e.frontmatter.name === "building-charts")!;
    const manifest = await skills.read(building);
    expect(manifest.verified).toBe(true);
    expect(manifest.body).toContain("merge patch");
  });

  it("get_guide serves the same content and reference files", async () => {
    session = await connect(fakeApi([]));
    const guide = await session.call("get_guide", { topic: "tables" });
    expect(guide.isError).toBeFalsy();
    expect(guide.text).toContain("heatmap");
    const ref = await session.call("get_guide", {
      topic: "building-charts",
      file: "references/types/d3-lines.md",
    });
    expect(ref.text).toContain("custom-range-y");
    const traversal = await session.call("get_guide", { topic: "tables", file: "../../package.json" });
    expect(traversal.isError).toBe(true);
  });
});
