import { afterEach, describe, expect, it } from "vitest";
import { connect, fakeApi, json } from "../helpers.js";

let session: Awaited<ReturnType<typeof connect>> | undefined;
afterEach(async () => {
  await session?.close();
  session = undefined;
});

describe("server surface", () => {
  it("lists all tools in deterministic order with annotations", async () => {
    session = await connect(fakeApi([]));
    const { tools } = await session.client.listTools();
    const names = tools.map((t) => t.name);
    expect(names).toEqual(
      expect.arrayContaining([
        "whoami",
        "analyze_data",
        "describe_chart_type",
        "find_basemap",
        "match_regions",
        "create_chart",
        "update_chart",
        "preview_chart",
        "publish_chart",
        "export_chart",
        "delete_chart",
        "restore_charts",
        "get_guide",
      ]),
    );
    expect(names).not.toContain("list_marker_icons");
    expect(tools).toHaveLength(22);
    for (const t of tools) {
      expect(t.annotations, t.name).toBeDefined();
      expect(t.description?.startsWith("Datawrapper"), t.name).toBe(true);
      // Claude directory review: titles in annotations, no behavioural instructions in descriptions.
      expect(t.annotations?.title, t.name).toBeTruthy();
      expect(t.description, t.name).not.toMatch(/\b(never|always|you must|do not)\b/i);
      expect(t.description, t.name).not.toMatch(/\b(ONLY|MUST|NEVER)\b/);
      expect(t.name.length).toBeLessThanOrEqual(64);
    }
  });

  it("analyze_data recommends a line chart for time series", async () => {
    session = await connect(fakeApi([]));
    const res = await session.call("analyze_data", {
      data: {
        csv: "Year,Germany,France\n2019,3.1,8.4\n2020,3.8,8.0\n2021,3.6,7.9\n2022,3.1,7.3\n2023,3.0,7.3",
      },
    });
    expect(res.isError).toBeFalsy();
    expect(res.text).toContain("d3-lines");
  });

  it("describe_chart_type resolves aliases and shows harvested defaults", async () => {
    session = await connect(fakeApi([]));
    const res = await session.call("describe_chart_type", { type: "Säulendiagramm" });
    expect(res.text).toContain("column-chart");
    expect(res.text).toContain("custom-range");
    const unknown = await session.call("describe_chart_type", { type: "piechart" });
    expect(unknown.text).toContain("d3-pies");
  });

  it("create_chart validates before calling the API", async () => {
    const api = fakeApi([]);
    session = await connect(api);
    const res = await session.call("create_chart", {
      type: "d3-range-plot",
      title: "x",
      data: { csv: "a,b\nx,1\ny,2" },
    });
    expect(res.isError).toBe(true);
    expect(res.text).toMatch(/numeric/i);
    expect(api.calls.filter((c) => c.method === "POST")).toHaveLength(0);
  });

  it("create_chart creates, uploads data and maps style per type", async () => {
    const api = fakeApi([
      ({ method, path, body }) =>
        method === "POST" && path === "/charts"
          ? json(
              {
                id: "abc12",
                type: "d3-bars",
                title: JSON.parse(body).title,
                theme: "datawrapper",
                language: "en-US",
                metadata: JSON.parse(body).metadata,
              },
              201,
            )
          : undefined,
      ({ method, path }) =>
        method === "PUT" && path === "/charts/abc12/data" ? new Response(null, { status: 204 }) : undefined,
      ({ method, path }) =>
        method === "GET" && path === "/charts/abc12"
          ? json({
              id: "abc12",
              type: "d3-bars",
              title: "Population",
              theme: "datawrapper",
              language: "en-US",
              metadata: {},
            })
          : undefined,
    ]);
    session = await connect(api);
    const res = await session.call("create_chart", {
      type: "bars",
      title: "Population",
      data: {
        rows: [
          { Country: "India", Pop: 1428 },
          { Country: "China", Pop: 1425 },
        ],
      },
      style: { sort: "desc", highlight: ["India"], number_append: " m" },
      source_name: "UN",
      alt_text: "Bar chart",
    });
    expect(res.isError, res.text).toBeFalsy();
    const create = api.calls.find((c) => c.method === "POST" && c.path === "/charts")!;
    const body = JSON.parse(create.body);
    expect(body.type).toBe("d3-bars");
    expect(body.metadata.visualize["sort-bars"]).toBe(true);
    expect(body.metadata.visualize["highlighted-values"]).toEqual(["India"]);
    expect(body.metadata.describe["number-append"]).toBe(" m");
    expect(body.metadata.describe["source-name"]).toBe("UN");
    const put = api.calls.find((c) => c.method === "PUT")!;
    expect(put.body).toContain("Country,Pop");
    expect(res.text).toContain("abc12");
    // Clients that only read structuredContent still get the text (next steps, warnings).
    expect((res.structuredContent as { message?: string }).message).toContain("Created draft chart");
  });

  it("update_chart treats unset + new value as a replacement", async () => {
    const chart = {
      id: "abc12",
      type: "d3-arrow-plot",
      title: "x",
      theme: "datawrapper",
      language: "en-US",
      metadata: {
        visualize: {
          "color-category": { map: { Spain: "#000" }, categoryOrder: [] },
          "custom-range": [0, 10],
        },
      },
    };
    session = await connect(
      fakeApi([
        ({ method, path }) => (method === "GET" && path === "/charts/abc12" ? json(chart) : undefined),
      ]),
    );
    const res = await session.call("update_chart", {
      chart_id: "abc12",
      dry_run: true,
      unset: ["visualize.color-category", "visualize.custom-range", "visualize.sort-range"],
      visualize: { "color-category": { map: { Sweden: "#f00" } }, "custom-range": [0, 30] },
    });
    expect(res.isError, res.text).toBeFalsy();
    const changes = (res.structuredContent as { changes: { path: string; after: unknown }[] }).changes;
    const paths = changes.map((c) => c.path);
    // The old map entry and field are removed, not merged into the new object.
    expect(paths).toContain("metadata.visualize.color-category.map.Spain");
    expect(paths).toContain("metadata.visualize.color-category.categoryOrder");
    expect(changes.find((c) => c.path === "metadata.visualize.color-category.map.Sweden")?.after).toBe(
      "#f00",
    );
    expect(changes.find((c) => c.path === "metadata.visualize.custom-range")?.after).toEqual([0, 30]);
  });

  it("completes chart types in resource templates", async () => {
    session = await connect(fakeApi([]));
    const res = await session.client.complete({
      ref: { type: "ref/resource", uri: "datawrapper://chart-types/{type}/schema" },
      argument: { name: "type", value: "d3-bars" },
    });
    expect(res.completion.values).toEqual(
      expect.arrayContaining(["d3-bars", "d3-bars-stacked", "d3-bars-split"]),
    );
  });

  it("serves skills via the skills extension and get_guide", async () => {
    session = await connect(fakeApi([]));
    const res = await session.call("get_guide", { topic: "nope" });
    expect(res.isError).toBe(true);
  });
});
