/**
 * Release 1.4.0: fixes and features from rebuilding 51 complex charts of the Datawrapper River.
 * Behaviour marked "verified live" was checked against the real API with rendered previews.
 */
import { describe, expect, it } from "vitest";
import { buildChart, resolveTypeOrThrow } from "../../src/charts/service.js";
import { canonicalizeNumbers, checkDataForType } from "../../src/data/analyze.js";
import { normalizeData, profileColumn } from "../../src/data/normalize.js";

type Meta = Record<string, Record<string, unknown> | undefined>;
const build = (type: string, input: Record<string, unknown>) =>
  buildChart({} as never, resolveTypeOrThrow(type), input as never, {}) as Promise<{
    metadata: Meta;
    warnings: string[];
    notes: string[];
  }>;

describe("data: decades and codes", () => {
  it("keeps decades as labels instead of numbers with the unit ' s'", () => {
    for (const values of [
      ["1920s", "1930s", "1940s"],
      ["’80s", "’90s", "’00s"],
      ["80s", "90s"],
      ["1990er", "2000er"],
    ]) {
      expect(profileColumn("Decade", values, { first: true }).type, values[0]).toBe("text");
    }
    const data = normalizeData({ csv: "Decade,A,B\n1920s,63.5,36.5\n1930s,57.5,39.2\n1940s,0,64.2" });
    const canon = canonicalizeNumbers(data);
    expect(canon.rows.map((r) => r[0])).toEqual(["1920s", "1930s", "1940s"]);
    expect(canon.warnings.join(" ")).not.toMatch(/unit "s"/);
    const check = checkDataForType(resolveTypeOrThrow("d3-bars-stacked"), data);
    expect(check.errors).toEqual([]);
  });

  it("still reads seconds as a unit when written with a space", () => {
    expect(profileColumn("Time", ["12 s", "15 s", "9 s"]).type).toBe("number");
  });

  it("keeps leading zeros of FIPS/ZIP codes and pins them to text", async () => {
    const data = normalizeData({ csv: "fips,v\n01001,1\n01003,2\n06037,3" });
    expect(data.columns[0]).toMatchObject({ type: "text", code: true });
    expect(canonicalizeNumbers(data).rows.map((r) => r[0])).toEqual(["01001", "01003", "06037"]);
    const { metadata } = await build("d3-bars", { data: { csv: "Label,fips,v\nA,01001,1\nB,01003,2" } });
    expect((metadata.data as Record<string, unknown>)["column-format"]).toMatchObject({
      fips: { type: "text" },
    });
    // Plain integers without a leading zero stay numbers.
    expect(normalizeData({ csv: "id,v\n101,1\n102,2" }).columns[0]!.type).toBe("number");
  });
});

describe("data: durations and times of day", () => {
  it("uploads h:mm:ss durations as seconds and formats them as h:mm:ss", async () => {
    const data = normalizeData({ csv: "Athlete,Time,Year\nA,2:21:33,2000\nB,2:22:19,2001\nC,2:09:56,2024" });
    expect(data.columns[1]).toMatchObject({ type: "number", duration: true, min: 7796, max: 8539 });
    expect(canonicalizeNumbers(data).rows.map((r) => r[1])).toEqual(["8493", "8539", "7796"]);
    const scatter = await build("d3-scatter-plot", {
      data: { csv: "Athlete,Time,Year\nA,2:21:33,2000\nB,2:22:19,2001\nC,2:09:56,2024" },
      axes: { x: "Time", y: "Year" },
    });
    expect(scatter.metadata.visualize!["x-format"]).toBe("00:00:00");
    expect(
      (scatter.metadata.data as Record<string, Record<string, unknown>>)["column-format"]!.Time,
    ).toMatchObject({
      "number-format": "00:00:00",
    });
    const bars = await build("d3-bars", { data: { csv: "Athlete,Time\nA,2:21:33\nB,2:22:19" } });
    expect(bars.metadata.visualize!["value-label-format"]).toBe("00:00:00");
    // Clock times with two parts stay text (14:30 is not a duration).
    expect(profileColumn("Start", ["14:30", "15:45"]).type).toBe("text");
  });

  it("labels a line chart within one day with hours", async () => {
    const csv = "Minute,A\n2025-01-01 02:00,1\n2025-01-01 02:30,3\n2025-01-01 03:00,2";
    const { metadata } = await build("d3-lines", { data: { csv } });
    expect(metadata.visualize!["x-grid-format"]).toBe("H:mm");
    expect(metadata.visualize!["tooltip-x-format"]).toBe("H:mm");
    const days = await build("d3-lines", {
      data: { csv: "Day,A\n2025-01-01,1\n2025-01-02,2\n2025-01-03,3" },
    });
    expect(days.metadata.visualize?.["x-grid-format"]).toBeUndefined();
  });
});

describe("scatter: year axes", () => {
  it("reads a year axis as numbers (dates give month or repeated year ticks)", async () => {
    const { metadata } = await build("d3-scatter-plot", {
      data: { csv: "Name,Time,Year\nA,8000,2022\nB,8100,2023\nC,8200,2024" },
      axes: { x: "Time", y: "Year" },
    });
    expect(metadata.visualize!["y-format"]).toBe("0");
    expect((metadata.data!["column-format"] as Record<string, unknown>).Year).toEqual({ type: "number" });
    expect(metadata.visualize!["y-axis"]).toMatchObject({ ticks: [2022, 2023, 2024] });
    expect(metadata.visualize!["x-format"]).toBeUndefined();
  });
});

describe("maps: region column", () => {
  it("keys the map by the column that matches the basemap best, not the first text column", async () => {
    const client = {
      baseUrl: "https://fake.river.test/v3",
      cacheScope: "river-region-column",
      basemaps: async () => [
        {
          id: "brazil-municipalities",
          label: "Brazil municipalities",
          keys: [{ value: "CD_GEOCMU", label: "Code" }],
        },
      ],
      basemapKeyValues: async () => ({ values: ["1100015", "1100023", "1100031", "1100049"] }),
    };
    const r = (await buildChart(
      client as never,
      resolveTypeOrThrow("d3-maps-choropleth"),
      {
        data: {
          csv: "SG_UF,CD_MUNICIPIO_IBGE,Winner,Votes\nRO,1100015,Lula,10\nRO,1100023,Bolsonaro,20\nRO,1100031,Lula,30\nRO,1100049,Bolsonaro,40",
        },
        map: { basemap: "brazil-municipalities" },
      } as never,
      {},
    )) as { metadata: Meta; notes: string[] };
    expect(r.metadata.axes).toMatchObject({ keys: "CD_MUNICIPIO_IBGE", values: "Votes" });
    expect(r.notes.join(" ")).toMatch(/Region column: "CD_MUNICIPIO_IBGE"/);
    // Numeric keys only match as text (the map stays grey otherwise, verified live).
    expect((r.metadata.data!["column-format"] as Record<string, unknown>).CD_MUNICIPIO_IBGE).toEqual({
      type: "text",
    });
  });
});

const mapClient = {
  baseUrl: "https://fake.patterns.test/v3",
  cacheScope: "river-patterns",
  basemaps: async () => [
    { id: "test-states", label: "Test states", keys: [{ value: "name", label: "Name" }] },
  ],
  basemapKeyValues: async () => ({ values: ["A", "B", "C", "D"] }),
};
const buildMap = (input: Record<string, unknown>) =>
  buildChart(
    mapClient as never,
    resolveTypeOrThrow("d3-maps-choropleth"),
    { ...input, map: { basemap: "test-states", ...(input.map as object) } } as never,
    {},
  ) as Promise<{ metadata: Meta; warnings: string[]; notes: string[] }>;

describe("maps: patterns", () => {
  it("hatches regions by a second column", async () => {
    const { metadata, warnings } = await buildMap({
      data: { csv: "State,Change,Note\nA,10,\nB,-20,no data\nC,5,gain\nD,7," },
      map: {
        patterns: { column: "Note", values: { gain: { type: "horizontal", gap: 2 }, "no data": {} } },
      },
    });
    expect(metadata.axes!.pattern).toBe("Note");
    expect(metadata.visualize!.patterns).toEqual({
      enabled: true,
      map: {
        gain: { type: "horizontal", label: "gain", gap: 2 },
        "no data": { type: "diagonal-up", label: "no data" },
      },
      order: ["gain", "no data"],
      opacity: 50,
      colorType: "auto-contrast",
    });
    expect((metadata.visualize!.legends as Record<string, Record<string, unknown>>).pattern!.enabled).toBe(
      true,
    );
    expect(warnings.join(" ")).not.toMatch(/patterns/);
  });

  it("defaults to every value of the column and reports unknown values", async () => {
    const r = await buildMap({
      data: { csv: "State,Change,Note\nA,10,\nB,-20,zero\nC,5,zero" },
      map: { patterns: { column: "Note" } },
    });
    expect(Object.keys((r.metadata.visualize!.patterns as { map: object }).map)).toEqual(["zero"]);
    const w = await buildMap({
      data: { csv: "State,Change,Note\nA,10,\nB,-20,zero" },
      map: { patterns: { column: "Note", values: { gain: {} } } },
    });
    expect(w.warnings.join(" ")).toMatch(/"gain" not found in "Note"/);
    await expect(
      buildMap({ data: { csv: "State,Change\nA,1" }, map: { patterns: { column: "X" } } }),
    ).rejects.toThrow(/not a column/);
  });
});

describe("maps: annotations", () => {
  it("anchors text annotations on maps by longitude/latitude", async () => {
    const { metadata, warnings } = await buildMap({
      data: { csv: "State,Change\nA,1\nB,2" },
      annotations: [
        {
          type: "text",
          text: "Mexico City",
          lon: -99.13,
          lat: 19.43,
          align: "tl",
          arrow: true,
          dx: 40,
          dy: -40,
        },
        { type: "text", text: "Old style", x: -100.3, y: 25.7 },
        { type: "line", axis: "y", at: 10 },
      ],
    });
    const texts = metadata.visualize!["text-annotations"] as { position: Record<string, unknown> }[];
    expect(texts[0]!.position).toEqual({ x: -99.13, y: 19.43, yAxis: "y" });
    expect(texts[1]!.position).toEqual({ x: -100.3, y: 25.7, yAxis: "y" });
    expect(metadata.visualize!["range-annotations"] ?? []).toEqual([]);
    expect(warnings.join(" ")).toMatch(/Maps only take text annotations/);
    expect(warnings.join(" ")).not.toMatch(/above the plot/);
  });
});

describe("locator maps: patterns, screens and legend keys", () => {
  it("hatches areas, shows markers per screen and boxes labels (verified live)", async () => {
    const { buildMarkers } = await import("../../src/maps/markers.js");
    const w: string[] = [];
    const built = buildMarkers(
      [
        {
          type: "area",
          coordinates: [
            [
              [0, 0],
              [1, 0],
              [1, 1],
            ],
          ],
          pattern: "diagonal-up",
        },
        { type: "circle", lat: 1, lon: 1, radius_km: 5, pattern: "vertical", show_on: "desktop" },
        { type: "point", title: "Long name", lat: 1, lon: 1, label_style: "box", show_on: "desktop" },
        { type: "point", title: "Short", lat: 1, lon: 1, show_on: "mobile" },
        {
          type: "line",
          coordinates: [
            [0, 0],
            [1, 1],
          ],
        },
      ] as never,
      w,
    ) as Record<string, Record<string, unknown>>[];
    expect(built[0]!.properties!.pattern).toBe("diagonal-up");
    expect(built[1]!.properties!.pattern).toBe("vertical");
    expect(built[1]!.visibility).toEqual({ enabled: true, viewport: "desktop" });
    expect(built[2]).toMatchObject({ labelStyle: "box", visibility: { enabled: true, viewport: "desktop" } });
    expect(built[3]!.visibility).toEqual({ enabled: true, viewport: "mobile" });
    expect(built[4]!.visibility).toEqual({ enabled: true, viewport: false });
    expect(w).toEqual([]);
  });

  it("builds line and area legend keys", async () => {
    const { buildLegend } = await import("../../src/maps/markers.js");
    const w: string[] = [];
    const key = buildLegend(
      {
        items: [
          { label: "Disputed", type: "area", color: "#fa8c00", pattern: "diagonal-up", stroke: "#888" },
          { label: "Route", type: "line", color: "#15607a", dashed: "dotted", width: 2 },
          { label: "City", width: 3 },
        ],
      },
      w,
    ) as { items: Record<string, unknown>[] };
    expect(key.items[0]).toMatchObject({
      type: "area",
      markerPattern: "diagonal-up",
      stroke: "#888",
      fillOpacity: 0.4,
    });
    expect(key.items[1]).toMatchObject({
      type: "line",
      strokeWidth: 2,
      strokeDasharray: "1,2.2",
      markerColor: "#15607a",
    });
    expect(key.items[2]).toMatchObject({ type: "point" });
    expect(w.join(" ")).toMatch(/apply to type 'line' or 'area'/);
  });
});

describe("locator maps: boundaries by name", () => {
  it("outlines a region found on OpenStreetMap and reports the match", async () => {
    const { resolveBoundaries } = await import("../../src/maps/boundaries.js");
    const urls: string[] = [];
    const fake = (async (url: string) => {
      urls.push(url);
      return new Response(
        JSON.stringify([
          {
            osm_type: "node",
            osm_id: 1,
            category: "place",
            display_name: "Town",
            geojson: { type: "Point", coordinates: [0, 0] },
          },
          {
            osm_type: "relation",
            osm_id: 1152717,
            category: "boundary",
            display_name: "South Ossetia, Georgia",
            geojson: {
              type: "Polygon",
              coordinates: [
                [
                  [43, 42],
                  [44, 42],
                  [44, 43],
                  [43, 42],
                ],
              ],
            },
          },
        ]),
      );
    }) as unknown as typeof fetch;
    const notes: string[] = [];
    const out = await resolveBoundaries(
      [
        { type: "boundary", name: "South Ossetia", country: "GE", fill: "#fa8c00", pattern: "diagonal-up" },
        { type: "point", title: "Tbilisi", lat: 41.7, lon: 44.8 },
      ] as never,
      notes,
      { fetch: fake },
    );
    expect(out[0]).toMatchObject({
      type: "area",
      title: "South Ossetia",
      fill: "#fa8c00",
      pattern: "diagonal-up",
    });
    expect(out[1]).toMatchObject({ type: "point" });
    expect(urls[0]).toMatch(/q=South\+Ossetia/);
    expect(urls[0]).toMatch(/countrycodes=ge/);
    expect(notes[0]).toMatch(/relation 1152717/);
  });

  it("explains when only a point or nothing is found", async () => {
    const { resolveBoundaries } = await import("../../src/maps/boundaries.js");
    const point = (async () =>
      new Response(
        JSON.stringify([{ display_name: "Smalltown", geojson: { type: "Point", coordinates: [0, 0] } }]),
      )) as unknown as typeof fetch;
    await expect(
      resolveBoundaries([{ type: "boundary", name: "Smalltown" }] as never, [], { fetch: point }),
    ).rejects.toThrow(/only has a point/);
    const none = (async () => new Response("[]")) as unknown as typeof fetch;
    await expect(
      resolveBoundaries([{ type: "boundary", name: "Nowhereland" }] as never, [], { fetch: none }),
    ).rejects.toThrow(/not found on OpenStreetMap/);
  });
});

describe("tables: row and column styles", () => {
  it("pins, highlights and separates rows by label and styles columns", async () => {
    const { metadata, warnings } = await build("tables", {
      data: { csv: "Name,Value\n<b>#1</b> Alpha,10\nBeta,20\nGamma,30\nTotal,60" },
      style: {
        table: {
          rows: [
            { row: "#1 Alpha", bold: true, background: "#f1f1f1" },
            { row: "Total", pin: "bottom", bold: true, border_top: "2px" },
            { row: 2, italic: true },
            { row: "Delta", bold: true },
          ],
          columns: { Value: { align: "right", width: 0.2, sortable: false, border_left: "1px" } },
        },
      },
    });
    const rows = metadata.visualize!.rows as Record<string, Record<string, unknown>>;
    expect(rows["row-0"]).toMatchObject({ style: { bold: true, background: "#f1f1f1" } });
    expect(rows["row-3"]).toMatchObject({
      moveTo: "bottom",
      moveRow: true,
      borderTop: "2px",
      style: { bold: true },
    });
    expect(rows["row-2"]).toMatchObject({ style: { italic: true } });
    const col = (metadata.visualize!.columns as Record<string, Record<string, unknown>>).Value!;
    expect(col).toMatchObject({
      alignment: "right",
      fixedWidth: true,
      width: 0.2,
      sortable: false,
      borderLeft: "1px",
    });
    expect(warnings.join(" ")).toMatch(/row "Delta" not found/);
  });

  it("matches row labels in linear time, also with long unclosed tags", async () => {
    const started = performance.now();
    const { metadata, warnings } = await build("tables", {
      data: { csv: "Name,Value\n<b>Alpha</b>,10\nBeta,20\nGamma,30" },
      style: {
        table: {
          rows: [
            { row: "gam", bold: true },
            ...Array.from({ length: 3 }, (_, i) => ({ row: `${"<".repeat(200_000)}${i}` })),
          ],
        },
      },
    });
    expect(performance.now() - started).toBeLessThan(2000);
    const rows = metadata.visualize!.rows as Record<string, Record<string, unknown>>;
    expect(rows["row-2"]).toMatchObject({ style: { bold: true } });
    expect(warnings.filter((w) => w.startsWith("style.table.rows:"))).toHaveLength(3);
  });
});

describe("lines: ridgeline", () => {
  it("lifts each series onto its own baseline with fills, labels and two decimals", async () => {
    const { metadata, notes } = await build("d3-lines", {
      data: {
        csv: "Minute,2000,2001,2002\n2025-01-01 02:00,0,0,0\n2025-01-01 02:05,0.006,0.4,1.3\n2025-01-01 02:10,0.5,0.2,0",
      },
      style: { ridgeline: { overlap: 0.5 }, interpolation: "step-after" },
    });
    const v = metadata.visualize!;
    const fills = v["custom-area-fills"] as Record<string, unknown>[];
    expect(fills.map((f) => [f.from, f.to, f.interpolation])).toEqual([
      ["base 2000", "2000", "step-after"],
      ["base 2001", "2001", "step-after"],
      ["base 2002", "2002", "step-after"],
    ]);
    expect((v.lines as Record<string, Record<string, unknown>>)["base 2000"]).toMatchObject({
      width: "invisible",
    });
    expect(v).toMatchObject({ "y-grid-labels": "off", "y-grid": "off", "show-tooltips": false });
    expect((v["text-annotations"] as { text: string }[]).map((t) => t.text)).toEqual([
      "2000",
      "2001",
      "2002",
    ]);
    expect(notes.join(" ")).toMatch(/Ridgeline: 3 ridges/);
  });

  it("scales values to two decimals (more decimals hang Datawrapper's fills, verified live)", async () => {
    const r = (await buildChart(
      {} as never,
      resolveTypeOrThrow("d3-lines"),
      { data: { csv: "M,A,B\n1,0.0123,0.5\n2,0.4,0.0001" }, style: { ridgeline: {} } } as never,
      {},
    )) as { upload: string };
    const lines = r.upload.trim().split("\n");
    expect(lines[0]).toBe("M,A,base A,B,base B");
    // max 0.5 → scaled ×1000; step 250.
    expect(lines[1]).toBe("1,262.3,250,500,0");
    for (const cell of lines.slice(1).flatMap((l) => l.split(",").slice(1)))
      expect(cell).toMatch(/^-?\d+(\.\d{1,2})?$/);
  });
});

describe("maps: hemicycle", () => {
  it("expands party seats to one dot per seat on a generated basemap", async () => {
    const { hemicycleSeats } = await import("../../src/maps/hemicycle.js");
    const { seats } = hemicycleSeats(435);
    expect(seats).toHaveLength(435);
    expect(new Set(seats.map((s) => s.id)).size).toBe(435);
    // Left to right: the first seat is on the far left, the last on the right.
    expect(seats[0]!.x).toBeLessThan(0);
    expect(seats.at(-1)!.x).toBeGreaterThan(0);

    const r = (await buildChart(
      {} as never,
      resolveTypeOrThrow("d3-maps-choropleth"),
      {
        data: { csv: "Party,Seats,Gains\nDem,3,1\nRep,4,0" },
        map: { hemicycle: { hatch_column: "Gains", hatch_label: "Gain" } },
      } as never,
      {},
    )) as { metadata: Meta; upload: string; customBasemap: string; notes: string[] };
    expect(r.upload.trim().split("\n")).toEqual([
      "Seat,Party,Hatch",
      "1,Dem,Gain",
      "2,Dem,",
      "3,Dem,",
      "4,Rep,",
      "5,Rep,",
      "6,Rep,",
      "7,Rep,",
    ]);
    expect(r.metadata.axes).toMatchObject({ keys: "Seat", values: "Party", pattern: "Hatch" });
    expect((r.metadata.data!["column-format"] as Record<string, unknown>).Seat).toEqual({ type: "text" });
    expect(JSON.parse(r.customBasemap).objects.regions.geometries).toHaveLength(7);
  });

  it("rejects hemicycles on other types and without seats", async () => {
    await expect(build("d3-bars", { data: { csv: "P,S\nA,1" }, map: { hemicycle: {} } })).rejects.toThrow(
      /d3-maps-choropleth only/,
    );
    await expect(
      build("d3-maps-choropleth", { data: { csv: "P,S\nA,0\nB,1" }, map: { hemicycle: {} } }),
    ).rejects.toThrow(/between 2 and 2,000/);
  });
});
