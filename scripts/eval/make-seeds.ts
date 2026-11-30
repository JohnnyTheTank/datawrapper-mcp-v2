/**
 * Builds evals/seeds.json: the charts that exist before a task starts (tasks name them in
 * `seed.charts`). Each one is created with the real `create_chart` tool against the fake API, so
 * its metadata looks like what this server writes.
 *
 *   npx tsx scripts/eval/make-seeds.ts
 *
 * Regenerate on purpose only: the file is a fixed starting point for comparing variants, and
 * annotation and marker ids change with every run.
 */
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { createMcpHandler } from "@modelcontextprotocol/server";
import { loadConfig } from "../../src/config.js";
import { createServer } from "../../src/server.js";
import { createFakeApi, emptyState, type FakeChart } from "./fake-api.js";

const UNEMPLOYMENT =
  "Month,Germany,France\n2019-10,3.1,8.4\n2020-01,3.4,7.9\n2020-04,4.1,7.3\n2020-07,4.4,9.0\n2020-10,4.3,8.0\n2021-01,4.0,8.0";

/** Seed id → create_chart arguments, plus fields to set on the stored chart afterwards. */
const SEEDS: Record<string, { args: Record<string, unknown>; set?: Partial<FakeChart> }> = {
  // A finished line chart with a highlight and one shaded period.
  line1: {
    args: {
      type: "d3-lines",
      title: "Unemployment in Germany and France",
      source_name: "Eurostat",
      alt_text:
        "Line chart of the unemployment rate in Germany and France from October 2019 to January 2021.",
      data: { csv: UNEMPLOYMENT },
      style: { highlight: ["Germany"], y_range: [0, null] },
      annotations: [{ type: "range", axis: "x", from: "2020-03", to: "2020-06" }],
    },
  },
  // The same data without annotations, both series colored.
  line2: {
    args: {
      type: "d3-lines",
      title: "Unemployment rose in Germany during the pandemic",
      source_name: "Eurostat",
      data: { csv: UNEMPLOYMENT },
      style: { series_colors: { Germany: "#1d81a2", France: "#c71e1d" } },
    },
  },
  tabl1: {
    args: {
      type: "tables",
      title: "GDP growth in five EU countries",
      source_name: "Eurostat",
      data: {
        csv: "Country,2022,2023,2024\nGermany,1.8,-0.3,-0.2\nFrance,2.6,0.9,1.1\nItaly,4.7,0.7,0.7\nSpain,6.2,2.7,3.2\nPoland,5.3,0.1,2.9",
      },
    },
  },
  chor1: {
    args: {
      type: "d3-maps-choropleth",
      title: "Unemployment is highest in Bremen and Berlin",
      source_name: "Bundesagentur für Arbeit",
      map: { basemap: "germany-states" },
      data: {
        csv: "Bundesland,Quote\nBaden-Württemberg,3.9\nBayern,3.4\nBerlin,9.1\nBrandenburg,5.9\nBremen,10.9\nHamburg,7.4\nHessen,5.3\nMecklenburg-Vorpommern,7.6\nNiedersachsen,5.8\nNordrhein-Westfalen,7.3\nRheinland-Pfalz,5.1\nSaarland,6.8\nSachsen,6.2\nSachsen-Anhalt,7.5\nSchleswig-Holstein,5.5\nThüringen,5.9",
      },
    },
  },
  loca1: {
    args: {
      type: "locator-map",
      title: "Two landmarks in the centre of Berlin",
      markers: [
        { type: "point", title: "Brandenburger Tor", lat: 52.5163, lon: 13.3777 },
        { type: "point", title: "Fernsehturm", lat: 52.5208, lon: 13.4094 },
      ],
    },
  },
  // A draft that is ready to publish or export.
  bars1: {
    args: {
      type: "d3-bars",
      title: "Leipzig grew fastest",
      intro: "Population growth 2010–2023 in percent",
      source_name: "Statistische Ämter",
      alt_text: "Bar chart of population growth in five German cities; Leipzig leads with 31 percent.",
      data: { csv: "City,Growth\nLeipzig,31\nBerlin,27\nMunich,22\nHamburg,18\nCologne,12" },
      style: { sort: "desc" },
    },
  },
  // The same chart, already published.
  bars2: {
    args: {
      type: "d3-bars",
      title: "Leipzig grew fastest",
      intro: "Population growth 2010–2023 in percent",
      source_name: "Statistische Ämter",
      alt_text: "Bar chart of population growth in five German cities; Leipzig leads with 31 percent.",
      data: { csv: "City,Growth\nLeipzig,31\nBerlin,27\nMunich,22\nHamburg,18\nCologne,12" },
      style: { sort: "desc" },
    },
    set: { publicVersion: 1 },
  },
  // A chart with flaws to find: 12 slices, a title that says nothing, no source, no alt text.
  pie01: {
    args: {
      type: "d3-pies",
      title: "Budget",
      data: {
        csv: "Department,Budget\nSchools,310\nRoads,180\nHealth,150\nPolice,120\nParks,60\nLibraries,35\nCulture,30\nSports,25\nIT,22\nTourism,12\nArchive,8\nOther,48",
      },
    },
  },
};

const state = emptyState();
const config = { ...loadConfig({ DW_PREVIEW: "never" }), token: "eval-token" };
const handler = createMcpHandler((ctx) =>
  createServer({ config, tokenFor: () => "eval-token", fetch: createFakeApi(state) }, ctx),
);
const client = new Client({ name: "eval-seeds", version: "1.0.0" }, { versionNegotiation: { mode: "auto" } });
await client.connect(
  new StreamableHTTPClientTransport(new URL("http://eval.local/mcp"), {
    fetch: (url, init) => handler.fetch(new Request(url, init)),
  }),
);

const charts: Record<string, FakeChart> = {};
for (const [id, seed] of Object.entries(SEEDS)) {
  const before = new Set(Object.keys(state.charts));
  const res = await client.callTool({ name: "create_chart", arguments: { ...seed.args, preview: "none" } });
  const created = Object.keys(state.charts).find((k) => !before.has(k));
  if (res.isError || !created) {
    console.error(`${id}: create_chart failed\n${JSON.stringify(res.content)}`);
    process.exit(1);
  }
  const { createdAt: _c, publicUrl: _u, ...chart } = state.charts[created]!;
  charts[id] = { ...chart, ...seed.set, id };
}
await client.close();
await handler.close();

writeFileSync(
  "evals/seeds.json",
  `${JSON.stringify(
    {
      description:
        "Charts that exist before an eval task starts; tasks name them in seed.charts. Generated by scripts/eval/make-seeds.ts — do not edit by hand.",
      charts,
    },
    null,
    2,
  )}\n`,
);
// The repository's formatter decides the final layout (CI checks it).
execFileSync("npx", ["biome", "format", "--write", "evals/seeds.json"], { stdio: "inherit" });
console.log(`evals/seeds.json: ${Object.keys(charts).join(", ")}`);
