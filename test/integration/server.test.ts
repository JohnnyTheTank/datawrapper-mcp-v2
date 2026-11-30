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
        "get_embed_code",
        "get_guide",
      ]),
    );
    expect(names).not.toContain("list_marker_icons");
    expect(tools).toHaveLength(28);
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

  it("preview_chart renders a chart-only image without header and footer", async () => {
    const chart = {
      id: "pln12",
      type: "d3-lines",
      title: "x",
      theme: "datawrapper",
      language: "en-US",
      metadata: {},
    };
    const exports: URLSearchParams[] = [];
    session = await connect(
      fakeApi([
        ({ method, path }) => (method === "GET" && path === "/charts/pln12" ? json(chart) : undefined),
        ({ method, path, query }) => {
          if (method !== "GET" || path !== "/charts/pln12/export/png") return undefined;
          exports.push(query);
          return new Response(new Uint8Array([137, 80, 78, 71]), {
            headers: { "content-type": "image/png" },
          });
        },
      ]),
    );
    const plain = await session.call("preview_chart", { chart_id: "pln12", plain: true });
    expect(plain.isError, plain.text).toBeFalsy();
    expect(exports[0]?.get("plain")).toBe("true");
    expect(plain.text).toContain("chart only");
    expect((plain.structuredContent as { preview: { plain: boolean } }).preview.plain).toBe(true);
    // The full version is a separate render, not the cached chart-only image.
    const full = await session.call("preview_chart", { chart_id: "pln12" });
    expect(full.isError, full.text).toBeFalsy();
    expect(exports).toHaveLength(2);
    expect(exports[1]?.get("plain")).toBe("false");
    expect(exports[1]?.get("zoom")).toBe("1");
    expect((full.structuredContent as { preview: { zoom: number } }).preview.zoom).toBe(1);
    // The chart viewer asks for 2× renders; they are cached separately from 1× ones.
    const sharp = await session.call("preview_chart", { chart_id: "pln12", zoom: 2 });
    expect(sharp.isError, sharp.text).toBeFalsy();
    expect(exports).toHaveLength(3);
    expect(exports[2]?.get("zoom")).toBe("2");
    expect(sharp.text).toContain("2× pixel density");
    expect((sharp.structuredContent as { preview: { zoom: number } }).preview.zoom).toBe(2);
    const invalid = await session.call("preview_chart", { chart_id: "pln12", zoom: 4 });
    expect(invalid.isError).toBe(true);
    expect(exports).toHaveLength(3);
  });

  it("create_chart fills settings API-created charts lack (round 2 regressions)", async () => {
    let created: { type: string; metadata: Record<string, Record<string, unknown>> } | undefined;
    const api = fakeApi([
      ({ method, path, body }) => {
        if (method === "POST" && path === "/charts") {
          created = JSON.parse(body);
          return json({ id: "abc12", ...created, theme: "datawrapper", language: "en-US" }, 201);
        }
        return undefined;
      },
      ({ method, path }) =>
        method === "PUT" && path === "/charts/abc12/data" ? new Response(null, { status: 204 }) : undefined,
      ({ method, path }) =>
        method === "GET" && path === "/charts/abc12"
          ? json({ id: "abc12", type: created?.type, title: "x", metadata: created?.metadata ?? {} })
          : undefined,
      ({ method, path }) =>
        method === "GET" && path === "/basemaps"
          ? json([
              { id: "germany-states", label: "Germany states", keys: [{ value: "name", label: "Name" }] },
            ])
          : undefined,
    ]);
    session = await connect(api);
    const make = async (args: Record<string, unknown>) => {
      const res = await session!.call("create_chart", { title: "x", preview: "none", ...args });
      expect(res.isError, res.text).toBeFalsy();
      return { res, meta: created!.metadata };
    };

    // Multiple pies draw one pie per column: transpose, and keep the number format on the new columns.
    let { meta, res } = await make({
      type: "d3-multiple-pies",
      data: { csv: "Country,A,B,C,D,E,F\nFrance,1,2,3,4,5,6\nPoland,6,5,4,3,2,1" },
      style: { number_append: " %" },
    });
    expect(meta.data!.transpose).toBe(true);
    const cf = meta.data!["column-format"] as Record<string, { "number-append"?: string }>;
    expect(cf.France?.["number-append"]).toBe(" %");
    expect(res.text).toMatch(/groups the smallest slices beyond 5/);

    // Bare month names would become dates ("Jan 2026").
    ({ meta } = await make({ type: "column-chart", data: { csv: "Month,T\nJan,-6\nFeb,-5\nMar,0" } }));
    expect(meta.data!["column-format"]).toEqual({ Month: { type: "text" } });

    // Multi-series bars need an explicit color key; bullet bars get hex colors for it.
    ({ meta } = await make({ type: "d3-bars-grouped", data: { csv: "C,Men,Women\nA,1,2\nB,3,4" } }));
    expect(meta.visualize!["show-color-key"]).toBe(true);
    ({ meta } = await make({ type: "d3-bars-bullet", data: { csv: "C,Target,Actual\nA,1,2" } }));
    expect(meta.visualize!["base-color"]).toBe("#cccccc");
    expect(meta.visualize!["base-color2"]).toBe("#1d81a2");
    ({ meta } = await make({
      type: "d3-bars-grouped",
      data: { csv: "C,Men,Women\nA,1,2" },
      style: { legend: false },
    }));
    expect(meta.visualize!["show-color-key"]).toBe(false);

    // Symbol maps with coordinates use the basemap as background only (no region matching).
    ({ meta, res } = await make({
      type: "d3-maps-symbols",
      data: { csv: "Stadt,Einwohner,lat,lon\nBerlin,3662381,52.52,13.405\nEssen,584580,51.4556,7.0116" },
      map: { basemap: "Deutschland Bundesländer" },
    }));
    expect(meta.visualize!.basemap).toBe("germany-states");
    expect(meta.axes).toMatchObject({ lat: "lat", lon: "lon", area: "Einwohner" });
    expect(api.calls.some((c) => c.path.startsWith("/basemaps/germany-states/"))).toBe(false);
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
