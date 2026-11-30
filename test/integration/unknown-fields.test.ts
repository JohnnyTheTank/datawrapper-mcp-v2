/** create_chart and update_chart reject fields they do not know, before any Datawrapper request. */
import { afterEach, describe, expect, it } from "vitest";
import { connect, fakeApi } from "../helpers.js";

let session: Awaited<ReturnType<typeof connect>> | undefined;
afterEach(async () => {
  await session?.close();
  session = undefined;
});

const data = { csv: "Country,Value\nA,1\nB,2" };

describe("unknown fields", () => {
  it("create_chart names a misspelled style field and sends nothing", async () => {
    const api = fakeApi([]);
    session = await connect(api);
    const res = await session.call("create_chart", {
      type: "d3-bars",
      title: "Bars",
      data,
      style: { sortt: true },
    });
    expect(res.isError).toBe(true);
    expect(res.text).toContain('style: unknown field "sortt"');
    expect(res.text).toContain('Did you mean "sort" or "sort_by"?');
    expect(res.text).toContain("describe_chart_type");
    expect(api.calls).toEqual([]);
  });

  it("create_chart names nested fields, marker fields and top-level fields", async () => {
    const api = fakeApi([]);
    session = await connect(api);
    const nested = await session.call("create_chart", {
      type: "d3-lines",
      title: "Lines",
      data,
      style: { legend: { postion: "top" } },
    });
    expect(nested.text).toContain('style.legend: unknown field "postion"');

    const marker = await session.call("create_chart", {
      type: "locator-map",
      title: "Places",
      markers: [{ type: "point", lat: 52.5, lon: 13.4, title: "Berlin", colour: "#c00" }],
    });
    expect(marker.isError).toBe(true);
    expect(marker.text).toContain('markers.0: unknown field "colour"');
    expect(marker.text).toContain('"color"');

    const top = await session.call("create_chart", { type: "d3-bars", title: "Bars", data, subtitle: "x" });
    expect(top.isError).toBe(true);
    expect(top.text).toContain('unknown field "subtitle"');
    expect(api.calls).toEqual([]);
  });

  it("update_chart rejects an unknown annotation field without reading the chart", async () => {
    const api = fakeApi([]);
    session = await connect(api);
    const res = await session.call("update_chart", {
      chart_id: "aBc12",
      annotations: [{ type: "text", x: 1, y: 2, text: "Peak", colour: "#c00" }],
    });
    expect(res.isError).toBe(true);
    expect(res.text).toContain('annotations.0: unknown field "colour"');
    expect(api.calls).toEqual([]);
  });

  it("describe_chart_type lists the style fields of the type, as the error says", async () => {
    session = await connect(fakeApi([]));
    const bars = await session.call("describe_chart_type", { type: "bar" });
    expect(bars.text).toContain(
      "Style fields (`style` of create_chart and update_chart) this type supports:",
    );
    expect(bars.text).toContain('- `sort` ("desc" | "asc" | "none") — Sort bars');
    expect(bars.text).toContain("- `color_by` (string)");
    expect(bars.text).not.toContain("- `trend_line`");
    const scatter = await session.call("describe_chart_type", { type: "scatter" });
    expect(scatter.text).toContain("- `trend_line`");
    expect(scatter.text).not.toContain("- `sort` (");
  });

  it("keeps free-form objects free: series names, raw options, rows", async () => {
    const api = fakeApi([]);
    session = await connect(api);
    const res = await session.call("create_chart", {
      type: "d3-lines",
      title: "Lines",
      data: { rows: [{ Year: 2020, "Any name": 1 }] },
      style: { series_colors: { "Any name": "#c71e1d" } },
      visualize: { "some-new-option": { nested: true } },
      metadata: { custom: { anything: 1 } },
    });
    // The fake API has no routes: the call gets past validation and fails at the first request.
    expect(res.text).not.toContain("unknown field");
    expect(api.calls.length).toBeGreaterThan(0);
  });
});
