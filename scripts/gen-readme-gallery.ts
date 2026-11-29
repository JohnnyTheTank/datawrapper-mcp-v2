/**
 * Renders the README chart gallery with real Datawrapper charts.
 *
 * Each chart is created through this server's own create_chart tool (so the gallery shows what
 * the server actually produces), exported as PNG into docs/assets/gallery/, and then permanently
 * deleted. Costs ≈ 9 creates + 9 exports of the monthly API quota.
 *
 * Usage: npx tsx scripts/gen-readme-gallery.ts [name ...]   (reads DATAWRAPPER_API_KEY from .env)
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { connect } from "../test/helpers.js";

const token =
  process.env.DATAWRAPPER_API_KEY ??
  readFileSync(".env", "utf8")
    .match(/^DATAWRAPPER_API_KEY=(.+)$/m)?.[1]
    ?.trim();
if (!token) throw new Error("DATAWRAPPER_API_KEY is required");

const SOURCE = { source_name: "Example data" };

const CHARTS: Record<string, Record<string, unknown>> = {
  lines: {
    type: "d3-lines",
    title: "Unemployment rose during the first lockdown",
    intro: "Unemployment rate in %, example data",
    data: {
      csv: "Month,Germany,France\n2019-10,3.1,8.4\n2020-01,3.4,7.9\n2020-04,4.1,7.3\n2020-07,4.4,9.0\n2020-10,4.3,8.0\n2021-01,4.0,8.0\n2021-04,3.8,7.9",
    },
    annotations: [{ type: "range", axis: "x", from: "2020-03", to: "2020-06", label: "Lockdown" }],
    style: {
      y_range: [0, null],
      highlight: ["Germany"],
      line_symbols: "last",
      value_labels: true,
      number_append: " %",
    },
  },
  bars: {
    type: "d3-bars",
    title: "India is now the most populous country",
    intro: "Population in millions, example data",
    data: {
      csv: "Country,Population\nChina,1425\nIndia,1428\nUSA,340\nIndonesia,277\nPakistan,240\nNigeria,223",
    },
    style: { sort: "desc", highlight: ["India"], number_append: " m" },
  },
  stacked: {
    type: "stacked-column-chart",
    title: "Renewables took over the electricity mix",
    intro: "Share of electricity generation in %, example data",
    data: { csv: "Year,Coal,Gas,Renewables\n2010,40,15,17\n2015,42,9,30\n2020,24,16,45\n2024,20,14,58" },
    style: { series_colors: { Renewables: "#09bb9f", Coal: "#4d4d4d", Gas: "#a7a7a7" } },
  },
  donut: {
    type: "d3-donuts",
    title: "Most respondents say yes",
    intro: "Survey answers in %, example data",
    data: { csv: "Answer,Share\nYes,62\nNo,30\nDon't know,8" },
    style: { highlight: ["Yes"], number_append: " %" },
  },
  choropleth: {
    type: "d3-maps-choropleth",
    title: "Unemployment is highest in the north and east",
    intro: "Unemployment rate by state in %, example data",
    data: {
      csv: "State,Rate\nBerlin,9.7\nBayern,3.4\nHamburg,7.6\nBremen,11.1\nSaarland,7.0\nSachsen,6.1\nHessen,5.3\nNordrhein-Westfalen,7.3\nNiedersachsen,5.8\nBaden-Württemberg,3.9\nThüringen,5.9\nBrandenburg,5.9\nSachsen-Anhalt,7.2\nMecklenburg-Vorpommern,7.6\nSchleswig-Holstein,5.4\nRheinland-Pfalz,5.0",
    },
    map: { basemap: "Deutschland Bundesländer" },
    style: {
      color_scale: { colors: ["#fee8c8", "#e34a33"], mode: "steps", steps: 5, breaks: "rounded" },
      number_append: " %",
    },
  },
  locator: {
    type: "locator-map",
    title: "Three Berlin landmarks",
    markers: [
      { type: "point", title: "Brandenburger Tor", lat: 52.5163, lon: 13.3777 },
      { type: "point", title: "Reichstag", lat: 52.5186, lon: 13.3762, color: "#c71e1d", icon: "flag" },
      { type: "point", title: "Fernsehturm", lat: 52.5208, lon: 13.4094, icon: "city" },
      {
        type: "line",
        title: "Unter den Linden",
        coordinates: [
          [13.3777, 52.5163],
          [13.3995, 52.5175],
        ],
      },
    ],
  },
  table: {
    type: "tables",
    title: "Growth slowed almost everywhere",
    intro: "Real GDP growth in %, example data",
    data: {
      csv: "Country,2022,2023,2024\nSpain,6.2,2.7,3.2\nFrance,2.5,0.9,1.1\nItaly,4.0,0.7,0.6\nNetherlands,4.3,0.1,0.9\nGermany,1.8,-0.3,0.2",
    },
    style: {
      color_scale: { colors: ["#d7191c", "#ffffbf", "#1a9641"] },
      sort: "desc",
      sort_by: "2024",
      number_append: " %",
    },
  },
  scatter: {
    type: "d3-scatter-plot",
    title: "Richer countries live longer",
    intro: "GDP per capita (US$) and life expectancy (years), example data",
    data: {
      csv: "Country,GDP per capita,Life expectancy,Region\nJapan,34000,84,Asia\nIndia,2500,70,Asia\nChina,12700,78,Asia\nGermany,52000,81,Europe\nItaly,36000,83,Europe\nPoland,22000,77,Europe\nNigeria,1600,53,Africa\nEgypt,3500,70,Africa\nKenya,2100,62,Africa\nBrazil,10000,75,Americas\nUSA,80000,77,Americas\nMexico,13000,75,Americas",
    },
    style: { highlight: ["USA", "Japan", "Nigeria", "India", "Germany"] },
  },
  arrows: {
    type: "d3-arrow-plot",
    title: "Life expectancy rose in every country",
    intro: "Years, 2000 → 2020, example data",
    data: {
      csv: "Country,2000,2020\nNigeria,46,53\nIndia,63,70\nBrazil,70,75\nChina,71,78\nGermany,78,81\nJapan,81,84",
    },
    style: { sort: "desc", sort_by: "end" },
  },
};

const only = process.argv.slice(2);
const outDir = "docs/assets/gallery";
mkdirSync(outDir, { recursive: true });
const session = await connect(null, { DW_PREVIEW: "never" }, token);
try {
  for (const [name, args] of Object.entries(CHARTS)) {
    if (only.length && !only.includes(name)) continue;
    const created = await session.call("create_chart", { ...SOURCE, ...args, preview: "none" });
    const id = created.text.match(/`([A-Za-z0-9]{5})`/)?.[1];
    if (created.isError || !id) {
      console.error(`✗ ${name}: ${created.text.slice(0, 400)}`);
      continue;
    }
    try {
      const exp = await session.call("export_chart", { chart_id: id, format: "png", width: 600, zoom: 2 });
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
