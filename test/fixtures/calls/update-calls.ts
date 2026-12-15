/**
 * Known-good update_chart calls. Each one changes the chart a create_chart call of the corpus
 * built (`on`), so the update runs against the metadata and data that call left behind.
 *
 * Calls marked "e2e" or "integration" come from test/e2e/live.test.ts and
 * test/integration/server.test.ts; the rest are written for this corpus.
 */
import type { CorpusCall } from "./types.js";

const update = (name: string, on: string, origin: string, args: Record<string, unknown>): CorpusCall => ({
  name,
  tool: "update_chart",
  on,
  origin,
  args,
});

export const UPDATE_CALLS: CorpusCall[] = [
  // ------------------------------------------------------------------ texts and style
  update("update-texts", "bars-highlight", "corpus", {
    title: "India is now the most populous country",
    intro: "Population in millions, 2023",
    notes: "USA: resident population.",
    byline: "Data desk",
    source_name: "UN World Population Prospects 2024",
    source_url: "https://population.un.org/wpp/",
    alt_text: "Bar chart of the five most populous countries; India leads narrowly ahead of China.",
  }),
  update("update-style-bars", "bars-highlight", "corpus", {
    style: {
      highlight: ["India", "China"],
      sort: "asc",
      base_color: "#15607a",
      number_format: "0,0",
      value_labels: true,
      bar_thickness: "thick",
    },
  }),
  update("update-style-lines", "gallery-budget", "corpus", {
    style: {
      series_colors: { Receipts: "#15607a", Outlays: "#e0a339" },
      line_width: "thick",
      interpolation: "step-after",
      y_range: [null, 35],
      legend: true,
    },
  }),
  update("update-style-table", "gallery-eu-table", "corpus", {
    style: {
      table: { per_page: 10, search: false, hide_on_mobile: ["Inflation"] },
      color_scale: { colors: ["#f7fbff", "#08519c"], mode: "steps", steps: 5 },
      sort: "desc",
      sort_by: "Population",
    },
  }),
  update("update-style-and-annotation", "lines-annotated", "e2e", {
    annotations: [{ type: "line", axis: "y", at: 4, label: "4% mark" }],
    style: { highlight: ["Germany"] },
  }),

  // ------------------------------------------------------------------ annotations
  update("update-annotations-append", "lines-annotated", "corpus", {
    annotation_mode: "append",
    annotations: [
      {
        type: "text",
        text: "Vaccination starts",
        x: "2021-01",
        y: 8,
        align: "tl",
        dx: 6,
        dy: 14,
        italic: true,
      },
      { type: "range", axis: "y", from: 7, to: 9, color: "#15607a", opacity: 10 },
    ],
  }),
  update("update-annotations-replace", "lines-annotated", "corpus", {
    annotation_mode: "replace",
    annotations: [
      {
        type: "text",
        text: "France",
        x: "2020-07",
        y: 9,
        align: "bc",
        dy: -8,
        bold: true,
        color: "#c71e1d",
        background: true,
        underline: false,
        width: 20,
        mobile: "show",
      },
    ],
  }),
  update("update-annotations-small-multiples", "gallery-life-expectancy", "corpus", {
    annotations: [
      { type: "line", axis: "y", at: 70, plot: "Nigeria", style: "dashed", label: "70 years" },
      { type: "range", axis: "x", from: "2020", to: "2021", plot: "United States", label: "Covid" },
    ],
  }),
  update("update-grouped-panels-style", "multiple-lines-grouped", "corpus", {
    style: { panels: { hide: ["Temperature"], titles: { Rainfall: "Rain" } }, legend: false },
  }),
  update("update-grouped-panels-to-wide", "multiple-lines-grouped", "corpus", {
    data: { csv: "Year,Spain,Italy\n2008,11,7\n2013,26,12\n2016,20,11\n2019,14,10" },
  }),
  update("update-annotations-scatter", "gallery-wealth-health", "corpus", {
    annotations: [
      {
        type: "text",
        text: "Rich but shorter lives",
        x: 58487,
        y: 78,
        dx: 0,
        dy: 30,
        align: "tc",
        arrow: { curve: "straight" },
      },
    ],
    style: { custom_lines: [{ y: 75, color: "#888888", style: "dotted" }] },
  }),
  update("update-annotations-map", "gallery-population-change", "corpus", {
    annotations: [
      {
        type: "text",
        text: "Fastest decline",
        lon: 20.2,
        lat: 41.2,
        dx: 40,
        dy: 20,
        align: "tl",
        arrow: true,
      },
    ],
  }),

  // ------------------------------------------------------------------ data
  update("update-data-replace", "lines-annotated", "corpus", {
    data: {
      csv: "Month,Germany,France\n2019-10,3.1,8.4\n2020-01,3.4,7.9\n2020-04,4.1,7.3\n2020-07,4.4,9.0\n2020-10,4.3,8.0\n2021-01,4.0,8.0\n2021-04,3.8,7.9\n2021-07,3.6,7.8\n2021-10,3.3,7.5",
    },
    title: "Unemployment is back at its pre-pandemic level",
  }),
  update("update-data-grouped-columns", "grouped-columns", "corpus", {
    data: {
      rows: [
        { Quarter: "Q1", Stores: 41.2, Online: 28.4, Wholesale: 9.1 },
        { Quarter: "Q2", Stores: 43.8, Online: 31.9, Wholesale: 9.4 },
        { Quarter: "Q3", Stores: 40.1, Online: 36.5, Wholesale: 8.8 },
        { Quarter: "Q4", Stores: 44.6, Online: 49.3, Wholesale: 10.2 },
      ],
    },
    style: { series_colors: { Wholesale: "#e0a339" } },
  }),
  update("update-data-choropleth", "choropleth-search-phrase", "corpus", {
    data: {
      csv: "State,Rate\nBerlin,9.9\nBayern,3.7\nHamburg,7.9\nBremen,11.3\nSaarland,7.2\nSachsen,6.5\nHessen,5.6\nThuringen,6.3",
    },
    // New data on a choropleth is matched again, which needs the basemap in the same call.
    map: { basemap: "germany-states" },
  }),
  update("update-data-settings", "table-heatmap", "corpus", {
    column_types: { "2022": "number" },
    hide_columns: ["2022"],
    computed_columns: [{ name: "Change", formula: "ROUND(2024 - 2023, 1)" }],
    custom_fields: { article_id: "2026-0199" },
    theme: "datawrapper-data",
    language: "en-GB",
    folder_id: 654321,
  }),
  update("update-show-columns", "bars-cleaned-cells", "corpus", {
    show_columns: ["Year"],
    transpose: false,
  }),
  update("update-live-data-same-url", "lines-live-data", "integration", {
    data: { external_url: "https://data.example.org/rhine/cologne.csv" },
  }),
  update("update-live-data-new-url", "lines-live-data", "corpus", {
    data: { external_url: "https://data.example.org/rhine/duesseldorf.csv" },
    title: "River level at Düsseldorf",
    user_confirmed: true,
  }),

  // ------------------------------------------------------------------ unset, type, raw options
  update("update-unset", "gallery-temperature", "corpus", {
    unset: ["visualize.custom-range-y", "visualize.custom-ticks-y", "annotate.notes"],
  }),
  update("update-unset-and-replace", "arrow-plot", "integration", {
    unset: ["visualize.color-category", "visualize.custom-range", "visualize.sort-range"],
    visualize: { "color-category": { map: { Sweden: "#f00" } }, "custom-range": [0, 30] },
  }),
  update("update-type-bars-to-columns", "bars-highlight", "corpus", {
    type: "column-chart",
    style: { value_labels: true },
  }),
  update("update-type-columns-to-lines", "grouped-columns", "corpus", {
    type: "lines",
  }),
  update("update-type-pie-to-donut", "pie", "corpus", {
    type: "d3-donuts",
    style: { center_label: { type: "total" }, donut_hole_size: 55 },
  }),
  update("update-raw-options", "column-chart", "corpus", {
    visualize: { "rotate-labels": "auto", "x-grid": "ticks" },
    metadata: {
      publish: { "embed-height": 480, blocks: { "download-image": true } },
      describe: { "hide-title": true },
    },
  }),

  // ------------------------------------------------------------------ maps
  update("update-choropleth-map-options", "gallery-population-change", "corpus", {
    map: {
      zoomable: true,
      hide_empty: true,
      mini_map: { type: "globe", position: "top-left" },
      labels: {
        places: [
          { text: "Berlin", lat: 52.52, lon: 13.4, type: "capital", align: "tr" },
          { text: "Türkei", lat: 39.0, lon: 35.0, type: "country" },
        ],
      },
    },
    style: { legend: { title: "Change in %", position: "top-right" } },
  }),
  update("update-choropleth-region-key", "choropleth-state-codes", "corpus", {
    map: { region_column: "AGS", key: "AGS", value_column: "Share", padding: 20 },
    style: { color_scale: { colors: ["#fff5eb", "#d94801"], breaks: "natural", steps: 4 } },
  }),
  update("update-symbol-map", "gallery-cities", "corpus", {
    map: { symbols: { shape: "circle", max_size: 30, opacity: 0.6, outline: true }, zoomable: true },
    style: { base_color: "#15607a", legend: false },
  }),
  update("update-locator-markers", "locator-landmarks", "corpus", {
    markers: [
      {
        type: "point",
        title: "Brandenburger Tor",
        lat: 52.5163,
        lon: 13.3777,
        icon: "flag",
        color: "#c71e1d",
      },
      { type: "point", title: "Reichstag", lat: 52.5186, lon: 13.3762, icon: "circle", label: "left" },
      {
        type: "circle",
        title: "1 km",
        lat: 52.5163,
        lon: 13.3777,
        radius_km: 1,
        fill: "#c71e1d",
        opacity: 0.1,
      },
    ],
    map: { legend: false, compass: false },
  }),
  update("update-locator-map-options", "gallery-berlin-3d", "corpus", {
    map: {
      style: "dw-earth",
      view: { pitch: 0, bearing: 0, zoom: 14 },
      layers: { building3d: false },
      mini_map: false,
      scale_bar: true,
      scale_unit: "imperial",
      place_labels: false,
      projection: "globe",
    },
    title: "Berlin's government quarter from above",
  }),

  // ------------------------------------------------------------------ dry runs and no-ops
  update("update-dry-run-title", "lines-annotated", "e2e", { title: "Changed", dry_run: true }),
  update("update-dry-run-full", "lines-annotated", "corpus", {
    dry_run: true,
    data: { csv: "Month,Germany,France\n2021-07,3.6,7.8\n2021-10,3.3,7.5" },
    style: { line_symbols: "every", y_range: [0, 10] },
    annotations: [{ type: "line", axis: "x", at: "2021-07", label: "Reopening" }],
    annotation_mode: "replace",
    unset: ["describe.source-name"],
  }),
  update("update-no-change", "pie", "corpus", {}),
];
