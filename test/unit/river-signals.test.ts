import { describe, expect, it } from "vitest";
import type { Chart } from "../../scripts/lib/chart-checks.js";
import { chartFromEmbed } from "../../scripts/lib/dw-read.js";
import {
  knownMarkerPaths,
  markerPaths,
  riverSignals,
  type SignalInput,
} from "../../scripts/lib/river-signals.js";

const builtinThemes = new Set(["datawrapper", "datawrapper-high-contrast"]);
const base = (chart: Partial<Chart>, extra: Partial<SignalInput> = {}): SignalInput => ({
  status: 200,
  builtinThemes,
  chart: {
    id: "abcde",
    type: "d3-bars",
    theme: "datawrapper",
    publishedAt: "2026-12-01T10:00:00.000Z",
    metadata: { visualize: {}, publish: {} },
    ...chart,
  },
  ...extra,
});
const kinds = (input: SignalInput) => riverSignals(input).map((s) => s.kind);

describe("riverSignals", () => {
  it("reports nothing for a plain chart", () => {
    expect(riverSignals(base({}))).toEqual([]);
  });

  it("reports an unreadable chart", () => {
    expect(riverSignals({ status: 404, builtinThemes })).toEqual([
      { kind: "unreadable", detail: "GET /v3/charts/{id} answered 404, no embed page", refs: ["API-007"] },
    ]);
  });

  it("reads a chart from its embed page when the API answers 404 (API-007)", () => {
    const doc = { chart: { id: "abcde", type: "d3-lines", metadata: { visualize: {} }, authorId: 7 } };
    const chart = chartFromEmbed(doc);
    expect(chart).toEqual({ id: "abcde", type: "d3-lines", metadata: { visualize: {} } });
    expect(
      riverSignals({ status: 404, chart: chart as unknown as Chart, builtinThemes }).map((s) => s.kind),
    ).not.toContain("unreadable");
    expect(chartFromEmbed(undefined)).toBeUndefined();
  });

  it("links plan-only types to their PLAN entry", () => {
    const [s] = riverSignals(base({ type: "dual-axis", metadata: { visualize: { "y-axis-right": "B" } } }));
    expect(s).toMatchObject({ kind: "unknown-type", refs: ["PLAN-001"] });
    expect(s?.detail).toContain("y-axis-right");
  });

  it("separates keys no type knows from keys of other types", () => {
    const signals = riverSignals(
      base({ metadata: { visualize: { "vignette-xyz": true, "custom-range-y": ["", ""] } } }),
    );
    expect(signals.find((s) => s.kind === "unknown-key")?.detail).toContain("visualize.vignette-xyz");
    expect(signals.find((s) => s.kind === "other-type-keys")?.detail).toContain("custom-range-y");
  });

  it("reports custom themes, plan features and unknown publish keys", () => {
    const k = kinds(
      base({
        theme: "newsroom",
        metadata: {
          visualize: {},
          publish: {
            blocks: { "download-pdf": true, logo: { id: "main", enabled: true } },
            "export-pdf": { unit: "mm" },
            "brand-new": 1,
          },
        },
      }),
    );
    expect(k).toEqual(["publish-key", "plan-feature", "plan-feature", "plan-feature", "custom-theme"]);
  });

  it("checks the basemap and its key", () => {
    const map = {
      type: "d3-maps-choropleth",
      metadata: { visualize: { basemap: "x", "map-key-attr": "ISO3" } },
    };
    expect(kinds(base(map, { basemapKeys: null }))).toEqual(["basemap"]);
    expect(kinds(base(map, { basemapKeys: ["ISO_2"] }))).toEqual(["basemap"]);
    expect(kinds(base(map, { basemapKeys: ["ISO3"] }))).toEqual([]);
  });

  it("accepts custom basemap uploads as the server writes them", () => {
    const vis = {
      basemap: "custom_upload",
      basemapRegions: "all",
      basemapProjection: "geoAzimuthalEqualArea",
    };
    expect(
      kinds(base({ type: "d3-maps-choropleth", metadata: { visualize: vis } }, { basemapKeys: null })),
    ).toEqual([]);
  });

  it("reports marker fields the builder does not write", () => {
    const markers = [{ type: "point", title: "A", vignette: { enabled: true }, wikidata: "Q1" }];
    const s = riverSignals(base({ type: "locator-map" }, { markers })).find((x) => x.kind === "marker-key");
    expect(s?.detail).toBe("point.vignette, point.vignette.enabled");
  });

  it("compares the published chart only when the draft was not changed after publishing", () => {
    const embed = { chart: { type: "d3-bars", metadata: { visualize: { "sort-bars": true } } } };
    const unchanged = { embed, lastUpdatedAt: "2026-12-01T09:00:00.000Z" };
    expect(riverSignals(base({}, unchanged))).toEqual([
      { kind: "published-drift", detail: "visualize sort-bars" },
    ]);
    expect(riverSignals(base({}, { embed, lastUpdatedAt: "2026-12-02T09:00:00.000Z" }))).toEqual([]);
  });

  it("reports new embed fields and attribution flags", () => {
    const embed = { chart: {}, disableDatawrapperAttribution: true, newFlag: 1 };
    expect(kinds(base({}, { embed }))).toEqual(["embed-field", "attribution"]);
  });

  it("reads the older attribution field of charts published before 2026-01-29", () => {
    expect(kinds(base({}, { embed: { chart: {}, requiresAttribution: true } }))).toEqual([]);
    expect(kinds(base({}, { embed: { chart: {}, requiresAttribution: false } }))).toEqual(["attribution"]);
  });
});

describe("marker paths", () => {
  it("covers what the builder writes, including icon background and arrows", () => {
    const known = knownMarkerPaths();
    for (const p of [
      "point.iconBackground.enabled",
      "point.iconText.content",
      "arrow.curve.angle",
      "area.properties.pattern",
    ])
      expect(known.has(p)).toBe(true);
  });

  it("skips coordinates and geometries", () => {
    const paths = markerPaths([
      { type: "area", coordinates: [[1, 2]], feature: { type: "Feature", geometry: { type: "Polygon" } } },
    ]);
    expect([...paths].sort()).toEqual(["area.coordinates", "area.feature", "area.feature.type", "area.type"]);
  });
});
