/**
 * Renders the README chart gallery with real Datawrapper charts and real data.
 *
 * Each chart is created through this server's own create_chart tool (so the gallery shows what
 * the server actually produces), exported as PNG into docs/assets/gallery/, and then permanently
 * deleted. The gallery table in README.md (between the gallery markers) is rewritten from GALLERY.
 * Costs ≈ 12 creates + 12 exports of the monthly API quota.
 *
 * Data lives in scripts/gallery-data/ (downloaded from the sources named in each chart).
 *
 * Usage: npx tsx scripts/gen-readme-gallery.ts [name ...]   (reads DATAWRAPPER_API_KEY from .env)
 *        npx tsx scripts/gen-readme-gallery.ts --readme      (only rewrite the README table)
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { connect } from "../test/helpers.js";

const csv = (name: string) => readFileSync(`scripts/gallery-data/${name}.csv`, "utf8");

interface Entry {
  /** Bold label under the image. */
  label: string;
  /** Features shown, under the label. */
  caption: string;
  alt: string;
  /** create_chart arguments. */
  chart: Record<string, unknown>;
  /** Extra export_chart arguments, e.g. a fixed height where the automatic one cuts the chart. */
  export?: Record<string, unknown>;
}

const EUROSTAT = "https://ec.europa.eu/eurostat/databrowser/view";

export const GALLERY: Record<string, Entry> = {
  temperature: {
    label: "Line",
    caption: "reference line, arrow annotation with circle",
    alt: "Line chart of global temperature since 1880 crossing the 1.5 °C line in 2024",
    chart: {
      type: "d3-lines",
      title: "2024 was the first year above the 1.5 °C mark",
      intro: "Global surface temperature compared with 1880–1900, in °C",
      notes: "1880–1900 is used as a proxy for pre-industrial levels. Annual means.",
      source_name: "NASA GISTEMP v4",
      source_url: "https://data.giss.nasa.gov/gistemp/",
      data: { csv: csv("temperature") },
      style: {
        base_color: "#c71e1d",
        y_range: [-0.25, 1.75],
        y_ticks: [0, 0.5, 1, 1.5],
        number_append: " °C",
        line_symbols: "last",
      },
      annotations: [
        {
          type: "line",
          axis: "y",
          at: 1.5,
          color: "#333333",
          style: "dashed",
          label: "Paris Agreement limit",
        },
        {
          type: "text",
          text: "<b>2024:</b> +1.50 °C",
          x: "2024",
          y: 1.5,
          dx: -110,
          dy: -18,
          align: "mr",
          arrow: { curve: "curveRight", circle: true, circle_radius: 8 },
        },
      ],
    },
  },
  budget: {
    label: "Line",
    caption: "area fill between two lines with a second color, striped ranges",
    alt: "US federal receipts and outlays since 1960 with the deficit shaded red and surpluses blue",
    chart: {
      type: "d3-lines",
      title: "The US budget was balanced in only six years since 1960",
      intro:
        "Federal <b style='color:#1d81a2'>receipts</b> and <b style='color:#c71e1d'>outlays</b> in % of GDP, fiscal years",
      source_name: "OMB via FRED",
      source_url: "https://fred.stlouisfed.org/series/FYONGDA188S",
      data: { csv: csv("budget") },
      style: {
        series_colors: { Receipts: "#1d81a2", Outlays: "#c71e1d" },
        area_fills: [
          { from: "Receipts", to: "Outlays", color: "#c71e1d", negative_color: "#1d81a2", opacity: 0.25 },
        ],
        y_range: [10, 32],
        number_append: " %",
        line_symbols: "last",
      },
      annotations: [
        {
          type: "range",
          axis: "x",
          from: "2008",
          to: "2010",
          pattern: "diagonal-up",
          label: "Financial crisis",
        },
        { type: "range", axis: "x", from: "2020", to: "2021", pattern: "diagonal-up", label: "Covid" },
        {
          type: "text",
          text: "Surpluses<br>1998–2001",
          x: "2000",
          y: 19.5,
          dx: -40,
          dy: -55,
          align: "bc",
          arrow: { curve: "curveLeft" },
        },
      ],
    },
  },
  "life-expectancy": {
    label: "Small multiples",
    caption: "long data pivoted automatically, per-panel annotations",
    alt: "Eight small line charts of life expectancy since 1950 with dips in China around 1960 and Russia in the 1990s",
    chart: {
      type: "multiple-lines",
      title: "People live longer almost everywhere – after deep setbacks",
      intro: "Life expectancy at birth in years, 1950–2023",
      source_name: "UN World Population Prospects via Our World in Data",
      source_url: "https://ourworldindata.org/life-expectancy",
      data: {
        csv: csv("life-expectancy"),
        pivot: { index: "Year", columns: "Country", values: "Life expectancy" },
      },
      style: {
        base_color: "#15607a",
        panels: { per_row: 4, per_row_mobile: 2 },
        y_range: [20, 90],
        y_ticks: [30, 60, 90],
        line_symbols: "last",
      },
      annotations: [
        {
          type: "text",
          text: "Famine",
          plot: "China",
          x: "1960",
          y: 33.4,
          dx: 30,
          dy: 0,
          align: "ml",
          arrow: true,
        },
        {
          type: "text",
          text: "1990s crisis",
          plot: "Russia",
          x: "1994",
          y: 63.8,
          dx: 0,
          dy: 28,
          align: "tc",
          arrow: true,
        },
      ],
    },
  },
  renewables: {
    label: "Bars",
    caption: "flags, overlay for a second value, highlight",
    alt: "Sorted bar chart of the renewable energy share in EU countries in 2024 with a marker for 2014",
    chart: {
      type: "d3-bars",
      title: "Sweden leads the EU with 63 % renewables",
      intro: "Share of renewables in gross final energy consumption in %, 2024; black lines: 2014",
      source_name: "Eurostat",
      source_url: `${EUROSTAT}/nrg_ind_ren/default/table`,
      data: { csv: csv("renewables") },
      style: {
        flags: "4x3",
        highlight: [":de: Germany"],
        sort: "desc",
        number_format: "0.0",
        number_append: " %",
        overlays: [{ type: "value", column: "2014", title: "2014", color: "#333333" }],
      },
    },
  },
  pyramid: {
    label: "Population pyramid",
    caption: "mirrored split bars",
    alt: "Population pyramid of Germany in 2025 with the largest groups aged 55 to 64",
    chart: {
      type: "d3-bars-split",
      title: "Baby boomers are Germany's largest age group",
      intro: "Population of Germany by age, 1 January 2025, in millions",
      source_name: "Eurostat",
      source_url: `${EUROSTAT}/demo_pjangroup/default/table`,
      data: { csv: csv("pyramid") },
      style: {
        mirror: true,
        series_colors: { Men: "#15607a", Women: "#c71e1d" },
        value_labels: false,
      },
    },
  },
  electricity: {
    label: "Stacked columns",
    caption: "totals, series colors, annotation",
    alt: "Stacked column chart of German electricity generation by source from 2014 to 2025",
    chart: {
      type: "stacked-column-chart",
      title: "Wind and solar now make 45 % of Germany's electricity",
      intro: "Electricity generation by source in TWh",
      source_name: "Ember via Our World in Data",
      source_url: "https://ourworldindata.org/electricity-mix",
      data: { csv: csv("electricity") },
      style: {
        series_colors: {
          Coal: "#4d4d4d",
          Gas: "#8c8c8c",
          Nuclear: "#e0a339",
          Other: "#c8c8c8",
          "Bio & hydro": "#7bbf91",
          Wind: "#1d81a2",
          Solar: "#f2cc4a",
        },
        totals: true,
        value_labels: false,
        number_format: "0",
        y_range: [0, 700],
        y_ticks: [0, 200, 400, 600],
      },
      annotations: [
        {
          type: "text",
          text: "Nuclear phase-out<br>completed in 2023",
          x: "2024",
          y: 590,
          align: "bc",
          size: 13,
          width: 32,
        },
      ],
    },
  },
  "wealth-health": {
    label: "Scatter",
    caption: "log axis, bubble sizes, colors by region, trend line",
    alt: "Bubble chart of GDP per capita on a log scale against life expectancy for 91 countries, sized by population",
    chart: {
      type: "d3-scatter-plot",
      title: "Richer countries live longer – up to a point",
      intro:
        "GDP per capita (int.-$, log scale) and life expectancy in years, 2022. Countries with 10m+ people, size = population",
      source_name: "World Bank, UN via Our World in Data",
      source_url: "https://ourworldindata.org/grapher/life-expectancy-vs-gdp-per-capita",
      data: { csv: csv("wealth-health") },
      axes: {
        x: "GDP per capita",
        y: "Life expectancy",
        size: "Population",
        color: "Region",
        labels: "Country",
      },
      style: {
        log_scale: "x",
        trend_line: "logarithmic",
        series_colors: {
          Africa: "#c71e1d",
          Asia: "#e0a339",
          Europe: "#15607a",
          "North America": "#7bbf91",
          "South America": "#8a4c9e",
          Oceania: "#18a1cd",
        },
        symbols: { opacity: 0.75, max_size: 45 },
        labels: { always: ["China", "India", "United States", "Nigeria", "Japan", "Germany", "Brazil"] },
        size_legend: false,
        x_format: "$0,0",
      },
    },
  },
  "employment-gap": {
    label: "Range plot",
    caption: "flags, sorted by difference",
    alt: "Range plot of women's and men's employment rates in EU countries in 2024, sorted by the gap",
    export: { height: 650 },
    chart: {
      type: "d3-range-plot",
      title: "In Italy, Greece and Romania the job gap is almost 20 points",
      intro:
        "Employment rate of <b style='color:#c71e1d'>women</b> and <b style='color:#15607a'>men</b> aged 20–64 in %, 2024",
      notes: "Sorted by the gap between men and women.",
      source_name: "Eurostat",
      source_url: `${EUROSTAT}/lfsi_emp_a/default/table`,
      data: { csv: csv("employment-gap") },
      style: {
        flags: "4x3",
        series_colors: { Women: "#c71e1d", Men: "#15607a" },
        sort: "desc",
        sort_by: "difference",
      },
    },
  },
  "eu-table": {
    label: "Table",
    caption: "sparklines, mini bars, flags, heatmap, search",
    alt: "Table of the 27 EU countries with population bars, GDP growth sparklines and heatmap columns for unemployment and inflation",
    chart: {
      type: "tables",
      title: "The EU at a glance",
      intro:
        "Population 2025 in millions, real GDP growth 2015–2025 and unemployment and inflation 2025 in %",
      source_name: "Eurostat",
      source_url: `${EUROSTAT}/tec00115/default/table`,
      data: { csv: csv("eu-table") },
      style: {
        table: {
          flags: ["Country"],
          bars: ["Population"],
          sparklines: {
            columns: ["2015", "2016", "2017", "2018", "2019", "2020", "2021", "2022", "2023", "2024", "2025"],
            type: "columns",
            title: "GDP growth",
          },
          search: true,
          per_page: 8,
          min_width: { Country: 190 },
        },
        number_format: "0.0",
        number_columns: ["Unemployment", "Inflation"],
        color_scale: { colors: ["#fff5eb", "#e0a339", "#c71e1d"] },
        legend: { title: "Unemployment and inflation in %" },
      },
    },
  },
  "population-change": {
    label: "Choropleth",
    caption: "German country names matched automatically, diverging scale",
    alt: "Map of Europe colored by population change from 2015 to 2025, growth in the west and north, decline in the south-east",
    chart: {
      type: "d3-maps-choropleth",
      title: "Europe's north and west grew, the south-east shrank",
      intro: "Population change between 1 January 2015 and 2025 in %",
      notes: "Some changes include revisions after censuses.",
      source_name: "Eurostat",
      source_url: `${EUROSTAT}/demo_pjan/default/table`,
      data: { csv: csv("population-change") },
      map: { basemap: "europe-sovereign-states", crop_to_data: true },
      style: {
        color_scale: {
          colors: ["#c71e1d", "#f7f7f7", "#15607a"],
          breaks: [-10, -5, 0, 5, 10],
          center: 0,
        },
        number_append: " %",
        legend: { title: "Change 2015–2025" },
      },
    },
  },
  cities: {
    label: "Spike map",
    caption: "symbols by coordinates, sized by a column",
    alt: "Spike map of German cities with 100,000 or more inhabitants, Berlin's spike the tallest",
    chart: {
      type: "d3-maps-symbols",
      title: "Berlin has almost twice as many people as Hamburg",
      intro: "Cities with 100,000+ inhabitants, 31 December 2025",
      source_name: "Destatis via Wikidata",
      source_url:
        "https://www.destatis.de/DE/Themen/Laender-Regionen/Regionales/Gemeindeverzeichnis/_inhalt.html",
      data: { csv: csv("cities") },
      map: {
        basemap: "germany-states",
        value_column: "Population",
        symbols: { shape: "spike", max_size: 70, opacity: 0.8 },
        labels: {
          places: [
            { text: "Berlin", lat: 52.52, lon: 13.38 },
            { text: "Hamburg", lat: 53.55, lon: 10.0 },
            { text: "München", lat: 48.14, lon: 11.58 },
            { text: "Köln", lat: 50.94, lon: 6.96 },
          ],
        },
      },
      style: { base_color: "#c71e1d", number_format: "0,0" },
      visualize: {
        legends: {
          size: {
            position: "inside-left-bottom",
            values: [500000, 1000000, 3000000],
            valuesSetting: "custom",
          },
        },
      },
    },
  },
  "berlin-3d": {
    label: "Locator map",
    caption: "3D buildings, tilted camera, area, route, numbered key, inset",
    alt: "Tilted 3D locator map of Berlin's government quarter with five numbered places, the Band des Bundes and a walking route",
    chart: {
      type: "locator-map",
      title: "A walk through Berlin's government quarter",
      intro: "From the main station to the Brandenburg Gate, about 2 km",
      source_name: "OpenStreetMap contributors",
      markers: [
        {
          type: "area",
          title: "Band des Bundes",
          coordinates: [
            [
              [13.3655, 52.5214],
              [13.3792, 52.5217],
              [13.3794, 52.5199],
              [13.3657, 52.5193],
              [13.3655, 52.5214],
            ],
          ],
          fill: "#e0a339",
          opacity: 0.35,
          stroke: "#e0a339",
        },
        {
          type: "line",
          title: "Walking route",
          coordinates: [
            [13.3694, 52.5251],
            [13.3712, 52.5228],
            [13.3722, 52.5208],
            [13.3735, 52.5197],
            [13.3755, 52.5188],
            [13.3777, 52.5163],
          ],
          color: "#c71e1d",
          width: 4,
        },
        {
          type: "point",
          title: "Hauptbahnhof",
          lat: 52.5251,
          lon: 13.3694,
          icon: "circle",
          icon_text: "1",
          color: "#c71e1d",
        },
        {
          type: "point",
          title: "Chancellery",
          lat: 52.5202,
          lon: 13.3693,
          icon: "circle",
          icon_text: "2",
          color: "#333333",
          label: "left",
        },
        {
          type: "point",
          title: "Paul-Löbe-Haus",
          lat: 52.5197,
          lon: 13.3735,
          icon: "circle",
          icon_text: "3",
          color: "#333333",
        },
        {
          type: "point",
          title: "Reichstag",
          lat: 52.5186,
          lon: 13.3762,
          icon: "circle",
          icon_text: "4",
          color: "#333333",
        },
        {
          type: "point",
          title: "Brandenburg Gate",
          lat: 52.5163,
          lon: 13.3777,
          icon: "circle",
          icon_text: "5",
          color: "#c71e1d",
          label: "left",
        },
      ],
      map: {
        view: { pitch: 50, bearing: -20, height: 80, zoom: 14.6, center: [13.3742, 52.5196] },
        layers: { building3d: true },
        mini_map: true,
        legend: {
          items: [
            { label: "Walking route", icon: "circle", color: "#c71e1d" },
            { label: "Band des Bundes", icon: "circle", color: "#e0a339" },
          ],
        },
      },
    },
  },
};

const RAW = "https://raw.githubusercontent.com/JohnnyTheTank/datawrapper-mcp-v2/main/docs/assets/gallery";
const PER_ROW = 4;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/** The README gallery table, PER_ROW charts per row. */
export function galleryTable(): string {
  const cells = Object.entries(GALLERY).map(
    ([name, e]) =>
      `    <td align="center" valign="top" width="${100 / PER_ROW}%"><img src="${RAW}/${name}.png" width="200" alt="${esc(e.alt)}"><br><sub><b>${esc(e.label)}</b> · ${esc(e.caption)}</sub></td>`,
  );
  const rows: string[] = [];
  for (let i = 0; i < cells.length; i += PER_ROW)
    rows.push(`  <tr>\n${cells.slice(i, i + PER_ROW).join("\n")}\n  </tr>`);
  return `<table>\n${rows.join("\n")}\n</table>`;
}

function writeReadme() {
  const readme = readFileSync("README.md", "utf8");
  const re = /(<!-- gallery:start -->\n)[\s\S]*?(\n<!-- gallery:end -->)/;
  if (!re.test(readme)) throw new Error("README.md has no gallery markers");
  writeFileSync("README.md", readme.replace(re, `$1${galleryTable()}$2`));
  console.error("✓ README gallery table");
}

async function render(names: string[]) {
  const token =
    process.env.DATAWRAPPER_API_KEY ??
    (existsSync(".env") ? readFileSync(".env", "utf8") : "")
      .match(/^DATAWRAPPER_API_KEY=(.+)$/m)?.[1]
      ?.trim();
  if (!token) throw new Error("DATAWRAPPER_API_KEY is required");
  const outDir = "docs/assets/gallery";
  mkdirSync(outDir, { recursive: true });
  const session = await connect(null, { DW_PREVIEW: "never" }, token);
  try {
    for (const name of names) {
      const created = await session.call("create_chart", { ...GALLERY[name]!.chart, preview: "none" });
      const id = created.text.match(/`([A-Za-z0-9]{5})`/)?.[1];
      if (created.isError || !id) {
        console.error(`✗ ${name}: ${created.text.slice(0, 600)}`);
        continue;
      }
      const warnings = created.text.split(/Warnings\**:?/)[1];
      if (warnings) console.error(`  ${name} warnings:${warnings.slice(0, 800)}`);
      try {
        const exp = await session.call("export_chart", {
          chart_id: id,
          format: "png",
          width: 600,
          zoom: 2,
          ...GALLERY[name]!.export,
        });
        const img = (exp.content as { type: string; data?: string }[]).find((c) => c.type === "image");
        if (!img?.data) throw new Error(exp.text);
        writeFileSync(`${outDir}/${name}.png`, Buffer.from(img.data, "base64"));
        console.error(`✓ ${name} (${id})`);
      } finally {
        await session.call("delete_chart", { chart_id: id, permanent: true, user_confirmed: true });
      }
    }
  } finally {
    await session.close();
  }
}

const args = process.argv.slice(2);
if (!args.includes("--readme")) {
  const unknown = args.filter((a) => !GALLERY[a]);
  if (unknown.length)
    throw new Error(`Unknown chart(s): ${unknown.join(", ")}. Known: ${Object.keys(GALLERY).join(", ")}`);
  await render(args.length ? args : Object.keys(GALLERY));
}
writeReadme();
