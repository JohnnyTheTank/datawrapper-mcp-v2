/**
 * Features and fixes from aligning the server with the Datawrapper developer docs (release 1.2.0).
 * Behaviors were checked against the live API first (see CHANGELOG 1.2.0).
 */
import { describe, expect, it } from "vitest";
import { buildEmbed, flagWarnings } from "../../src/charts/embed.js";
import { DatawrapperClient } from "../../src/dw/client.js";
import { buildLegend, buildMarkers, fitView } from "../../src/maps/markers.js";
import { prepareTopology } from "../../src/maps/topojson.js";
import { json } from "../helpers.js";

function netError(code: string) {
  return Object.assign(new TypeError("fetch failed"), { cause: Object.assign(new Error(code), { code }) });
}

describe("client retries", () => {
  const make = (code: string, calls: { n: number }) =>
    new DatawrapperClient({
      token: "t",
      fetch: async () => {
        calls.n++;
        if (calls.n === 1) throw netError(code);
        return new Response(JSON.stringify({ id: "abcde" }), {
          status: 201,
          headers: { "content-type": "application/json" },
        });
      },
    });

  it("does not resend a POST that may have reached the server (duplicate creates cost quota)", async () => {
    const calls = { n: 0 };
    await expect(make("ECONNRESET", calls).request("/charts", { method: "POST", body: {} })).rejects.toThrow(
      /Could not reach/,
    );
    expect(calls.n).toBe(1);
  });

  it("retries a POST when the connection was never made", async () => {
    const calls = { n: 0 };
    await expect(
      make("ECONNREFUSED", calls).request("/charts", { method: "POST", body: {} }),
    ).resolves.toEqual({
      id: "abcde",
    });
    expect(calls.n).toBe(2);
  });

  it("still retries GETs on any network error", async () => {
    const calls = { n: 0 };
    await expect(make("ECONNRESET", calls).request("/charts/abcde")).resolves.toEqual({ id: "abcde" });
    expect(calls.n).toBe(2);
  });
});

describe("locator maps", () => {
  it("builds line and flow arrows in Datawrapper's marker shape", () => {
    const warnings: string[] = [];
    const [line, flow] = buildMarkers(
      [
        { type: "arrow", from: [8.68, 50.11], to: [13.4, 52.52], width: 4, curve: 0.5, bidirectional: true },
        { type: "arrow", from: [11.58, 48.14], to: [9.99, 53.55], style: "flow", head: "lines", width: 20 },
      ],
      warnings,
    );
    expect(line).toMatchObject({
      type: "arrow",
      coordinates: { tail: [8.68, 50.11], tip: [13.4, 52.52] },
      arrowType: "line",
      lineWeight: "style2",
      bidirectional: true,
      curve: { angle: 135, offset: 0.5 },
    });
    expect(flow).toMatchObject({ arrowType: "flow", head: "triangle", flowWeight: 20 });
    expect(warnings.join(" ")).toMatch(/triangle/);
  });

  it("fits the view around arrow endpoints", () => {
    const v = fitView([{ type: "arrow", from: [0, 0], to: [10, 10] }]) as { center: number[] };
    expect(v.center).toEqual([5, 5]);
  });

  it("maps curve -1…1 onto the apex angle (small degree values made arrows loop off the map)", () => {
    const angle = (curve: number) =>
      (
        buildMarkers([{ type: "arrow", from: [0, 0], to: [0, 1], curve }], [])[0] as {
          curve: { angle: number };
        }
      ).curve.angle;
    expect([angle(0), angle(0.5), angle(1), angle(-1)]).toEqual([0, 135, 90, -90]);
  });

  it("widens the fitted view on the side a curved arrow bends to", () => {
    // Heading east, a positive bend goes south (right of travel direction).
    const v = fitView([{ type: "arrow", from: [8, 50], to: [9, 50], curve: 1 }]) as { center: number[] };
    expect(v.center[1]).toBeLessThan(50);
  });

  it("builds legend items with icon paths", () => {
    const key = buildLegend(
      { title: "Legende", items: [{ label: "Hotel", icon: "circle", color: "#c71e1d" }] },
      [],
    );
    expect(key).toMatchObject({ enabled: true, title: "Legende", position: "bottom", style: "list" });
    const item = (key.items as Record<string, unknown>[])[0]!;
    expect(item).toMatchObject({ type: "point", text: "Hotel", markerColor: "#c71e1d" });
    expect((item.icon as { path: string }).path).toMatch(/^M/);
  });
});

describe("embed codes", () => {
  const codes = [
    {
      id: "responsive",
      code: '<iframe title="t" id="datawrapper-chart-Lu1E0" src="https://datawrapper.dwcdn.net/Lu1E0/1/" height="400"></iframe><script>x</script>',
    },
    {
      id: "web-component",
      code: '<div id="datawrapper-vis-Lu1E0"><script type="text/javascript" defer src="https://datawrapper.dwcdn.net/Lu1E0/embed.js" charset="utf-8" data-target="#datawrapper-vis-Lu1E0"></script></div>',
    },
  ];
  const chart = { id: "Lu1E0", version: 1, title: 'A "quoted" title', width: 600, height: 400 };

  it("adds render flags as iframe query parameters", () => {
    const code = buildEmbed("responsive", codes, { dark: "auto", plain: true, logo: "off" }, chart)!;
    expect(code).toContain(
      'src="https://datawrapper.dwcdn.net/Lu1E0/1/?dark=auto&amp;plain=true&amp;logo=off"',
    );
    expect(code).toContain("<script>x</script>");
  });

  it("adds render flags as data attributes of the script embed", () => {
    const code = buildEmbed("script", codes, { dark: true, static: true }, chart)!;
    expect(code).toMatch(
      /embed\.js" charset="utf-8" data-target="#datawrapper-vis-Lu1E0" data-dark="true" data-static="true">/,
    );
  });

  it("builds an AMP iframe with escaped title", () => {
    const code = buildEmbed("amp", codes, { transparent: true }, chart)!;
    expect(code).toContain('src="https://datawrapper.dwcdn.net/Lu1E0/1/?transparent=true"');
    expect(code).toContain('title="A &quot;quoted&quot; title"');
    expect(code).toContain("overflow");
  });

  it("warns about flags the chart type ignores", () => {
    expect(flagWarnings({ fitchart: true, search: "x" }, "d3-bars").length).toBe(2);
    expect(flagWarnings({ fitchart: true, search: "x" }, "d3-lines").length).toBe(1);
    expect(flagWarnings({ search: "x" }, "tables")).toEqual([]);
  });
});

describe("custom basemaps", () => {
  // A 1°×1° square wound counter-clockwise: d3-geo reads that as "the globe minus the square".
  const ccw = [
    [10, 50],
    [11, 50],
    [11, 51],
    [10, 51],
    [10, 50],
  ];
  const topo = (ring: number[][]) => ({
    type: "Topology",
    arcs: [ring],
    objects: {
      regions: {
        type: "GeometryCollection",
        geometries: [{ type: "Polygon", arcs: [[0]], properties: { id: "N" } }],
      },
    },
  });

  it("reverses rings wound the wrong way (the map rendered as a filled globe)", () => {
    const fixed = prepareTopology(topo(ccw), "id");
    expect(JSON.parse(fixed.json).objects.regions.geometries[0].arcs).toEqual([[-1]]);
    expect(fixed.warnings.join(" ")).toMatch(/Reversed 1 ring/);
  });

  it("leaves correctly wound rings alone and reads keys and the region object", () => {
    const ok = prepareTopology(topo(ccw.slice().reverse()), "id");
    expect(ok.warnings).toEqual([]);
    expect(ok).toMatchObject({ objectName: "regions", keys: ["N"] });
  });

  it("converts GeoJSON, rejects projected files and unknown key properties with a fix hint", () => {
    expect(() => prepareTopology({ type: "FeatureCollection", features: [] }, "id")).toThrow(/no Polygon/);
    const square = [
      [
        [10, 50],
        [11, 50],
        [11, 51],
        [10, 51],
        [10, 50],
      ],
    ];
    const geo = prepareTopology(
      {
        type: "FeatureCollection",
        features: [
          { type: "Feature", properties: { id: "A" }, geometry: { type: "Polygon", coordinates: square } },
        ],
      },
      "id",
    );
    expect(geo.keys).toEqual(["A"]);
    expect(geo.warnings.join()).toMatch(/Converted the GeoJSON/);
    const metres = [
      [
        [500000, 5000000],
        [510000, 5000000],
        [510000, 5010000],
        [500000, 5000000],
      ],
    ];
    expect(() =>
      prepareTopology(
        {
          type: "FeatureCollection",
          features: [
            { type: "Feature", properties: { id: "A" }, geometry: { type: "Polygon", coordinates: metres } },
          ],
        },
        "id",
      ),
    ).toThrow(/proj wgs84/);
    expect(() => prepareTopology(topo(ccw), "AGS")).toThrow(/Available properties: id/);
  });
});

describe("async export", () => {
  it("polls 425 until the file is ready and nests the border", async () => {
    const calls: { method: string; url: string; body?: string }[] = [];
    let polls = 0;
    const client = new DatawrapperClient({
      token: "t",
      fetch: async (input, init) => {
        const url = String(input);
        calls.push({ method: init?.method ?? "GET", url, body: init?.body as string | undefined });
        if (init?.method === "POST") return json({ url: "/v3/charts/abcde/export/png/async/JOB" });
        if (++polls < 3) return json({ statusCode: 425, error: "Too Early" }, 425);
        return new Response(new Uint8Array([137, 80, 78, 71]), { headers: { "content-type": "image/png" } });
      },
    });
    const out = await client.exportChartAsync(
      "abcde",
      "png",
      { width: 3000, borderWidth: 10, borderColor: "#f00" },
      undefined,
      {
        pollMs: 1,
      },
    );
    expect(out.contentType).toBe("image/png");
    expect(polls).toBe(3);
    expect(JSON.parse(calls[0]!.body!)).toEqual({ width: 3000, border: { width: 10, color: "#f00" } });
    expect(calls[1]!.url).toMatch(/\/v3\/charts\/abcde\/export\/png\/async\/JOB$/);
  });
});
