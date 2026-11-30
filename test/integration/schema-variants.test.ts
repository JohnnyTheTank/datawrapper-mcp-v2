/**
 * `DW_TOOL_SCHEMA=compact` shortens what tools/list shows for update_chart. It must change nothing
 * else: the same arguments give the same result and the same Datawrapper requests in both variants.
 */
import { afterEach, describe, expect, it } from "vitest";
import { applyMergePatch } from "../../src/metadata/merge.js";
import { connect, type FakeApi, fakeApi, json } from "../helpers.js";

type Session = Awaited<ReturnType<typeof connect>>;
const open: Session[] = [];
afterEach(async () => {
  for (const s of open.splice(0)) await s.close();
});

interface Seed {
  type: string;
  csv?: string;
  metadata?: Record<string, unknown>;
}

/** A Datawrapper API that holds one chart: read, PATCH (merge patch) and data up- and download. */
function chartApi(seed: Seed): FakeApi {
  let chart: Record<string, unknown> = {
    id: "abc12",
    type: seed.type,
    title: "Seed",
    theme: "datawrapper",
    language: "en-US",
    metadata: seed.metadata ?? { describe: {}, visualize: {}, publish: {}, data: {} },
  };
  let data = seed.csv ?? "";
  return fakeApi([
    ({ method, path, body }) => {
      if (path === "/charts/abc12") {
        if (method === "PATCH") chart = applyMergePatch(chart, JSON.parse(body || "{}"));
        return json(chart);
      }
      if (path === "/charts/abc12/data") {
        if (method === "PUT") {
          data = body;
          return new Response(null, { status: 204 });
        }
        return new Response(data, { status: 200 });
      }
      return undefined;
    },
  ]);
}

async function run(variant: "full" | "compact", seed: Seed, args: Record<string, unknown>) {
  const api = chartApi(seed);
  const session = await connect(api, { DW_TOOL_SCHEMA: variant });
  open.push(session);
  const res = await session.call("update_chart", { chart_id: "abc12", ...args });
  return stableIds({
    isError: !!res.isError,
    text: res.text,
    structuredContent: res.structuredContent,
    calls: api.calls,
  });
}

/** Annotations and markers get random ids; everything else must match to the character. */
function stableIds<T>(value: T): T {
  return JSON.parse(
    JSON.stringify(value).replace(/(\\*"id\\*":\\*")[A-Za-z0-9_-]{8,12}(\\*")/g, "$1ID$2"),
  ) as T;
}

const BARS = "Country,Value,Group\nIndia,1428,Asia\nChina,1425,Asia\nUSA,340,America";
const LINES = "Year,A,B,Low,High\n2020,1,2,0.5,2.5\n2021,2,3,1.5,3.5\n2022,3,5,2.5,5.5";
const TABLE = "Country,Change,Trend\nA,1.2,up\nB,-0.4,down\nC,0.3,up";

const CASES: { name: string; seed: Seed; args: Record<string, unknown>; ok?: boolean }[] = [
  {
    name: "bar style",
    seed: { type: "d3-bars", csv: BARS },
    args: {
      style: {
        sort: "desc",
        highlight: ["India"],
        number_format: "0,0",
        number_append: " m",
        color_by: "Group",
        series_colors: { Asia: "#c71e1d", America: "#1d81a2" },
        legend: true,
        label_position: "above",
      },
    },
  },
  {
    name: "line style with per-series settings",
    seed: { type: "d3-lines", csv: LINES },
    args: {
      style: {
        y_range: [0, null],
        line_symbols: "last",
        interpolation: "curved",
        series_styles: { B: { dash: "dashed", width: "thick" } },
        band: { lower: "Low", upper: "High" },
        connect_gaps: true,
      },
    },
  },
  {
    name: "annotations appended",
    seed: { type: "d3-lines", csv: LINES },
    args: {
      annotations: [
        { type: "text", x: "2021", y: 3, text: "Peak", bold: true },
        { type: "range", axis: "x", from: "2020", to: "2021", label: "Phase" },
        { type: "line", axis: "y", at: 2, label: "Average" },
      ],
    },
  },
  {
    name: "annotations replaced",
    seed: {
      type: "d3-lines",
      csv: LINES,
      metadata: {
        describe: {},
        publish: {},
        data: {},
        visualize: { "text-annotations": [{ text: "old", x: "2020", y: 1 }], "range-annotations": [] },
      },
    },
    args: { annotation_mode: "replace", annotations: [{ type: "line", axis: "y", at: 4 }] },
  },
  {
    name: "table cell colors",
    seed: { type: "tables", csv: TABLE },
    args: {
      style: {
        sort: "desc",
        sort_by: "Change",
        table: { cell_colors: { Change: { by: "Trend", hide_by: true, text: { up: "#15607a" } } } },
      },
    },
  },
  {
    name: "choropleth color scale",
    seed: { type: "d3-maps-choropleth", csv: "Region,Value\nA,1\nB,5\nC,9" },
    args: { style: { color_scale: { colors: ["#fee", "#900"], breaks: [3, 6] } }, map: { hide_empty: true } },
  },
  {
    name: "locator markers",
    seed: { type: "locator-map" },
    args: {
      markers: [
        { type: "point", lat: 52.52, lon: 13.4, title: "Berlin", color: "#c71e1d" },
        {
          type: "line",
          title: "Route",
          coordinates: [
            [13.4, 52.52],
            [13.38, 52.51],
          ],
        },
        { type: "circle", lat: 52.5, lon: 13.4, radius_km: 2, title: "Zone" },
      ],
    },
  },
  {
    name: "data, texts and raw options",
    seed: { type: "d3-bars", csv: BARS },
    args: {
      title: "New title",
      source_name: "UN",
      data: { csv: "Country,Value\nIndia,1430\nChina,1420" },
      visualize: { "sort-bars": true },
      unset: ["visualize.thick"],
    },
  },
  {
    name: "type change as dry run",
    seed: { type: "d3-bars", csv: BARS },
    args: { type: "column", dry_run: true, style: { value_labels: true } },
  },
  {
    name: "wrong nested type",
    seed: { type: "d3-lines", csv: LINES },
    args: { style: { y_range: "abc", series_styles: { B: { dash: "wavy" } } } },
    ok: false,
  },
  {
    name: "unknown nested fields",
    seed: { type: "d3-lines", csv: LINES },
    args: { style: { sortt: true, legend: { postion: "top" } }, annotations: [{ type: "text", txt: "x" }] },
    ok: false,
  },
  {
    name: "unknown marker type",
    seed: { type: "locator-map" },
    args: { markers: [{ type: "pin", lat: 1, lon: 2 }] },
    ok: false,
  },
];

describe("tool schema variants", () => {
  for (const c of CASES) {
    it(`update_chart behaves the same in both variants: ${c.name}`, async () => {
      const full = await run("full", c.seed, c.args);
      const compact = await run("compact", c.seed, c.args);
      expect(compact).toEqual(full);
      // The case must show what it is meant to show.
      expect(full.isError, full.text).toBe(c.ok === false);
      if (c.ok === false) expect(full.calls).toEqual([]);
      else if (!c.args.dry_run) expect(full.calls.some((call) => call.method !== "GET")).toBe(true);
    });
  }

  it("compact names the fields instead of repeating the nested schemas", async () => {
    const schemas: Record<string, { properties: Record<string, Record<string, unknown>> }> = {};
    for (const variant of ["full", "compact"] as const) {
      const session = await connect(null, { DW_TOOL_SCHEMA: variant });
      open.push(session);
      const { tools } = await session.client.listTools();
      schemas[variant] = tools.find((t) => t.name === "update_chart")!.inputSchema as never;
      // create_chart is the same in both.
      schemas[`${variant}-create`] = tools.find((t) => t.name === "create_chart")!.inputSchema as never;
    }
    expect(schemas["compact-create"]).toEqual(schemas["full-create"]);
    const full = schemas.full!.properties;
    const compact = schemas.compact!.properties;
    expect(Object.keys(compact)).toEqual(Object.keys(full));
    for (const [name, prop] of Object.entries(compact)) {
      // markers keeps its full schema: agents made a dry run first when it was loose.
      if (["style", "map", "annotations"].includes(name)) continue;
      expect(prop, name).toEqual(full[name]);
    }
    expect(compact.style!.properties).toBeUndefined();
    expect(compact.map!.properties).toBeUndefined();
    const style = String(compact.style!.description);
    for (const field of Object.keys(full.style!.properties as object)) expect(style).toContain(field);
    // Values and nested fields are named too: without them agents guessed (mode "discrete").
    expect(style).toContain('sort: "desc" | "asc" | "none"');
    expect(style).toMatch(/color_scale \{[^}]*mode: "continuous" \| "steps"[^}]*steps[^}]*\}/);
    expect(style).toMatch(/series_styles \{[^}]*dash: /);
    const map = String(compact.map!.description);
    for (const field of Object.keys(full.map!.properties as object)) expect(map).toContain(field);
    expect(String(compact.annotations!.description)).toMatch(/'text' \(.*'range' \(.*'line' \(/);
    expect(JSON.stringify(schemas.compact).length).toBeLessThan(JSON.stringify(schemas.full).length / 2);
  });
});
