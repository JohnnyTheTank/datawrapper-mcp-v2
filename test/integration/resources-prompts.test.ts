/** MCP resources, prompts and argument completion (besides the tools). */
import { afterEach, describe, expect, it } from "vitest";
import { CHART_TYPES } from "../../src/catalog/registry.js";
import { connect, fakeApi, json } from "../helpers.js";

let session: Awaited<ReturnType<typeof connect>> | undefined;
afterEach(async () => {
  await session?.close();
  session = undefined;
});

const chart = {
  id: "Res01",
  type: "d3-bars",
  title: "Rents",
  theme: "datawrapper",
  language: "en-US",
  metadata: {},
};
const textOf = (r: { contents: unknown[] }) => (r.contents[0] as { text: string }).text;
const mimeOf = (r: { contents: unknown[] }) => (r.contents[0] as { mimeType: string }).mimeType;

describe("resources", () => {
  it("lists one options schema per chart type", async () => {
    session = await connect(null);
    const { resources } = await session.client.listResources();
    const schemas = resources.filter((r) => r.uri.endsWith("/schema"));
    expect(schemas).toHaveLength(CHART_TYPES.length);
    expect(schemas[0]).toMatchObject({ mimeType: "application/schema+json" });
    expect(resources.some((r) => r.uri === "datawrapper://chart-types")).toBe(true);
  });

  it("an unknown chart type schema is an error", async () => {
    session = await connect(null);
    await expect(
      session.client.readResource({ uri: "datawrapper://chart-types/no-such-type/schema" }),
    ).rejects.toThrow(/Unknown chart type/);
  });

  it("reads a chart and its data (CSV, or JSON for locator maps)", async () => {
    const api = fakeApi([
      ({ path }) => (path === "/charts/Res01" ? json(chart) : undefined),
      ({ path }) =>
        path === "/charts/Res01/data"
          ? new Response("City,Rent\nLeipzig,8", { headers: { "content-type": "text/csv" } })
          : undefined,
      ({ path }) => (path === "/charts/Map01/data" ? json({ markers: [{ type: "point" }] }) : undefined),
    ]);
    session = await connect(api);
    const c = await session.client.readResource({ uri: "datawrapper://charts/Res01" });
    expect(mimeOf(c)).toBe("application/json");
    expect(JSON.parse(textOf(c))).toMatchObject({ id: "Res01", title: "Rents" });
    const csv = await session.client.readResource({ uri: "datawrapper://charts/Res01/data" });
    expect(mimeOf(csv)).toBe("text/csv");
    expect(textOf(csv)).toBe("City,Rent\nLeipzig,8");
    const markers = await session.client.readResource({ uri: "datawrapper://charts/Map01/data" });
    expect(mimeOf(markers)).toBe("application/json");
    expect(JSON.parse(textOf(markers))).toEqual({ markers: [{ type: "point" }] });
  });
});

describe("chart id completion", () => {
  const searches: (string | null)[] = [];
  const listApi = () =>
    fakeApi([
      ({ path, query }) => {
        if (path !== "/charts") return undefined;
        searches.push(query.get("search"));
        return json({ list: [{ id: "AbC12" }, { id: "abX99" }, { id: "Zzz00" }], total: 3 });
      },
    ]);
  afterEach(() => {
    searches.length = 0;
  });

  it("completes recent chart ids by prefix, case-insensitively", async () => {
    const api = listApi();
    session = await connect(api);
    const res = await session.client.complete({
      ref: { type: "ref/resource", uri: "datawrapper://charts/{id}" },
      argument: { name: "id", value: "ab" },
    });
    expect(res.completion.values).toEqual(["AbC12", "abX99"]);
    expect(api.calls[0]!.path).toBe("/charts");
    expect(searches).toEqual([null]);
  });

  it("searches by text once the input is longer than a chart id", async () => {
    session = await connect(listApi());
    const res = await session.client.complete({
      ref: { type: "ref/resource", uri: "datawrapper://charts/{id}/data" },
      argument: { name: "id", value: "rents in leipzig" },
    });
    expect(res.completion.values).toEqual(["AbC12", "abX99", "Zzz00"]);
    expect(searches).toEqual(["rents in leipzig"]);
  });

  it("completes the chart id of the review_chart prompt and returns nothing when the API fails", async () => {
    session = await connect(listApi());
    const ok = await session.client.complete({
      ref: { type: "ref/prompt", name: "review_chart" },
      argument: { name: "chart_id", value: "Zz" },
    });
    expect(ok.completion.values).toEqual(["Zzz00"]);
    await session.close();
    session = await connect(
      fakeApi([({ path }) => (path === "/charts" ? json({ message: "x" }, 401) : undefined)]),
    );
    const failed = await session.client.complete({
      ref: { type: "ref/prompt", name: "review_chart" },
      argument: { name: "chart_id", value: "Zz" },
    });
    expect(failed.completion.values).toEqual([]);
  });
});

describe("prompts", () => {
  const promptText = (r: { messages: { content: unknown }[] }) =>
    (r.messages[0]!.content as { text: string }).text;

  it("chart_from_data puts the message and the data into the workflow", async () => {
    session = await connect(null);
    const plain = await session.client.getPrompt({
      name: "chart_from_data",
      arguments: { data: "a,b\n1,2" },
    });
    expect(promptText(plain)).toMatch(/^Create a Datawrapper chart from this data\./);
    expect(promptText(plain)).toMatch(/Data:\na,b\n1,2$/);
    const withMsg = await session.client.getPrompt({
      name: "chart_from_data",
      arguments: { data: "a,b", message: "rents doubled" },
    });
    expect(promptText(withMsg)).toContain("that shows: rents doubled.");
  });

  it("map_from_data names the area and the map workflow", async () => {
    session = await connect(null);
    const res = await session.client.getPrompt({
      name: "map_from_data",
      arguments: { data: "Bayern,3", area: "German states" },
    });
    expect(promptText(res)).toMatch(/^Create a Datawrapper map of German states from this data\./);
    expect(promptText(res)).toContain("find_basemap");
    const noArea = await session.client.getPrompt({ name: "map_from_data", arguments: { data: "x" } });
    expect(promptText(noArea)).toMatch(/^Create a Datawrapper map from this data\./);
  });

  it("review_chart asks for a review without applying changes", async () => {
    session = await connect(null);
    const res = await session.client.getPrompt({ name: "review_chart", arguments: { chart_id: "Res01" } });
    expect(res.messages[0]!.role).toBe("user");
    expect(promptText(res)).toMatch(/^Review Datawrapper chart Res01\./);
    expect(promptText(res)).toContain("Do not apply changes without my OK");
  });
});
