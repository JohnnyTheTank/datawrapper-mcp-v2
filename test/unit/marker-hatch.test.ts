import { describe, expect, it } from "vitest";
import { buildMarkers, markerSchema } from "../../src/maps/markers.js";

type Props = { properties: Record<string, unknown> };

describe("locator markers: hatch spacing and circle borders", () => {
  it("passes hatch line width and gap through areas, circles and GeoJSON polygons", () => {
    const ring: [number, number][] = [
      [5, 47],
      [15, 47],
      [15, 55],
    ];
    const out = buildMarkers(
      [
        { type: "area", coordinates: [ring], pattern: "vertical", pattern_width: 1, pattern_gap: 4 },
        { type: "circle", lat: 52.5, lon: 13.4, radius_km: 20, pattern: "horizontal", pattern_gap: 6 },
        { type: "geojson", geometry: { type: "Polygon", coordinates: [ring] }, pattern_width: 2 },
      ],
      [],
    ) as unknown as Props[];
    expect(out.map((m) => [m.properties["pattern-line-width"], m.properties["pattern-line-gap"]])).toEqual([
      [1, 4],
      [3, 6],
      [2, 3],
    ]);
  });

  it("keeps the 3/3 px default and sets the circle border width", () => {
    const [c] = buildMarkers(
      [{ type: "circle", lat: 52.5, lon: 13.4, radius_km: 20, stroke: "#222", stroke_width: 2 }],
      [],
    ) as unknown as Props[];
    expect(c!.properties["stroke-width"]).toBe(2);
    expect(c!.properties["pattern-line-width"]).toBe(3);
    expect(c!.properties["pattern-line-gap"]).toBe(3);
  });

  it("rejects hatch spacing outside the supported range before calling the API", () => {
    const bad = markerSchema.safeParse({
      type: "area",
      coordinates: [
        [
          [0, 0],
          [1, 0],
          [1, 1],
        ],
      ],
      pattern_gap: 0,
    });
    expect(bad.success).toBe(false);
  });
});

describe("locator markers: pies, outlines and groups (shapes from the editor-made map CVHlg)", () => {
  it("draws a pie as a two-color custom icon in the y-up icon space", async () => {
    const { pieIcon } = await import("../../src/maps/markers.js");
    // Half a pie from 9 o'clock counterclockwise covers the lower half — exactly the editor's path.
    const half = pieIcon({ value: 0.5, start: 270, direction: "counterclockwise" }) as {
      id: string;
      path: { data: string; colorIndex: number }[];
    };
    expect(half.path[1]!.data).toBe("M 500 350 L 0.000 350.000 A 500 500 0 0 1 1000.000 350.000 Z");
    expect(half.path.map((p) => p.colorIndex)).toEqual([1, 0]);
    expect(half.id).toBe("custom:pie-500-270-ccw");
    const quarter = pieIcon({ value: 0.25 }) as { path: { data: string }[] };
    expect(quarter.path[1]!.data).toBe("M 500 350 L 500.000 850.000 A 500 500 0 0 0 1000.000 350.000 Z");
    expect((pieIcon({ value: 0 }) as { path: { data: string }[] }).path[1]!.data).toBe("M 500 350 Z");
  });

  it("builds pie points with two marker colors, an icon outline and groups", () => {
    const out = buildMarkers(
      [
        {
          type: "point",
          title: "Hamburg",
          lat: 53.55,
          lon: 10,
          pie: { value: 0.48, background: "#eeeeee" },
          color: "#222222",
          stroke: "#222222",
          icon: "city",
          group: "Cities",
        },
        { type: "point", title: "Kiel", lat: 54.3, lon: 10.1, group: "Cities" },
        {
          type: "area",
          title: "Germany",
          coordinates: [
            [
              [6, 47],
              [15, 47],
              [15, 55],
            ],
          ],
        },
      ],
      [],
    ) as Record<string, unknown>[];
    const [group, hamburg, kiel, area] = out;
    expect(group).toMatchObject({ type: "group", title: "Cities" });
    expect(hamburg!.groupId).toBe(group!.id);
    expect(kiel!.groupId).toBe(group!.id);
    expect(area!.groupId).toBeUndefined();
    expect(hamburg!.markerColor).toEqual(["#222222", "#eeeeee"]);
    expect(hamburg!.iconStroke).toEqual({ enabled: true, color: "#222222", opacity: 1, weight: "style0" });
    expect((hamburg!.icon as { id: string }).id).toBe("custom:pie-480-0-cw");
    expect((kiel!.iconStroke as { enabled: boolean }).enabled).toBe(false);
  });

  it("warns that a pie replaces the icon", () => {
    const w: string[] = [];
    buildMarkers([{ type: "point", title: "A", lat: 0, lon: 0, pie: { value: 0.2 }, icon: "city" }], w);
    expect(w.join(" ")).toMatch(/pie.*replaces.*icon/);
  });
});

describe("locator view: fit bounds match center and zoom", () => {
  it("reproduces the bounds the Datawrapper editor saved for CVHlg", async () => {
    const { fitBounds } = await import("../../src/maps/markers.js");
    expect(fitBounds([10.324307996, 51.3247581313], 5.4, 125)).toEqual({
      top: [10.324308, 55.062899],
      bottom: [10.324308, 47.255027],
      left: [5.32866, 51.324758],
      right: [15.319956, 51.324758],
    });
  });

  it("writes matching bounds for a manual view instead of dropping them", async () => {
    const { buildChart, resolveTypeOrThrow } = await import("../../src/charts/service.js");
    const { metadata } = await buildChart(
      {} as never,
      resolveTypeOrThrow("locator-map"),
      {
        markers: [{ type: "point", title: "Berlin", lat: 52.52, lon: 13.4 }],
        map: { view: { center: [10.42, 51.243], zoom: 5.35, height: 126 } },
      } as never,
      {},
    );
    const view = (metadata.visualize as Record<string, unknown>).view as {
      fit: { top: number[] };
      zoom: number;
    };
    expect(view.zoom).toBe(5.35);
    expect(view.fit.top).toEqual([10.42, 55.143689]);
  });
});
