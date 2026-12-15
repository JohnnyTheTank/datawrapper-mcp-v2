/**
 * The catalog of every Datawrapper visualization type, with the knowledge an agent needs to
 * pick one and shape data for it. Axes come from Datawrapper's live /v3/visualizations
 * definition (snapshot in visualizations.snapshot.json).
 */
import type { VisualizationAxis } from "../dw/types.js";
import { didYouMean, fold } from "../lib/text.js";
import visSnapshot from "./visualizations.snapshot.json" with { type: "json" };

export type Family = "bars" | "columns" | "lines" | "pies" | "dots" | "scatter" | "maps" | "tables";

export interface ChartTypeInfo {
  id: string;
  title: string;
  family: Family;
  aliases: string[];
  useFor: string;
  avoidWhen?: string;
  /** How the data table should look. */
  dataShape: string;
  example: string;
  /** "markers" = JSON markers instead of a CSV table (locator maps). */
  dataFormat: "csv" | "markers";
  axes: Record<string, VisualizationAxis>;
  tips?: string[];
}

type Base = Omit<ChartTypeInfo, "axes">;

const T = (x: Base): Base => x;

const TYPES: Base[] = [
  T({
    id: "d3-bars",
    title: "Bar chart",
    family: "bars",
    aliases: ["bar", "bars", "horizontal bar", "bar chart", "balken", "balkendiagramm", "ranking"],
    useFor:
      "Comparing one value across categories, rankings, long category labels. Default choice for categorical comparisons.",
    dataShape: "First column: category labels (text). Second column: one numeric value.",
    example: "Country,Population (millions)\nIndia,1428\nChina,1425\nUSA,340",
    dataFormat: "csv",
    tips: [
      "Sort bars by value (sort-bars) unless the categories have a natural order.",
      "Readable up to ~25 bars; beyond that use a table.",
    ],
  }),
  T({
    id: "d3-bars-split",
    title: "Split bars",
    family: "bars",
    aliases: ["split bars", "split bar", "side by side bars", "small multiple bars"],
    useFor:
      "Comparing several values per category in side-by-side columns of bars (one shared scale by default; population pyramids with mirror-bars).",
    dataShape: "First column: labels. Further columns: one numeric column per split.",
    example: "Party,Men,Women\nA,34,29\nB,21,27\nC,12,15",
    dataFormat: "csv",
  }),
  T({
    id: "d3-bars-stacked",
    title: "Stacked bars",
    family: "bars",
    aliases: ["stacked bar", "stacked bars", "100% bar", "survey bars", "likert", "gestapelte balken"],
    useFor:
      "Parts of a whole per category, survey results (agree/neutral/disagree), composition comparisons.",
    dataShape: "First column: labels. Further columns: the parts (numbers), ideally summing to 100 per row.",
    example: "Question,Agree,Neutral,Disagree\nQ1,55,20,25\nQ2,40,30,30",
    dataFormat: "csv",
    tips: ["Use at most ~6 segments.", "Set stack-percentages to show values as share of the row total."],
  }),
  T({
    id: "d3-bars-grouped",
    title: "Grouped bars",
    family: "bars",
    aliases: ["grouped bar", "grouped bars", "clustered bars"],
    useFor: "Comparing 2–4 series across categories horizontally.",
    dataShape: "First column: labels. Further columns: one numeric column per series.",
    example: "City,2010,2020\nBerlin,3.4,3.7\nHamburg,1.8,1.9",
    dataFormat: "csv",
  }),
  T({
    id: "d3-bars-bullet",
    title: "Bullet bars",
    family: "bars",
    aliases: ["bullet", "bullet chart", "target vs actual", "bullet bars"],
    useFor: "Actual value against a target or benchmark per category.",
    dataShape:
      "First column: labels. Second: target/benchmark (drawn as the wide background bar, base-color). Third: actual value (thin bar in front, base-color2).",
    example: "Region,Target,Actual\nNorth,100,82\nSouth,90,95",
    tips: [
      "The server sets hex colors (grey target, blue actual) and a color key; style.series_colors with the two column names overrides them.",
    ],
    dataFormat: "csv",
  }),
  T({
    id: "d3-dot-plot",
    title: "Dot plot",
    family: "dots",
    aliases: ["dot plot", "dots", "dumbbell", "cleveland dot plot", "punktdiagramm"],
    useFor:
      "Comparing two or more values per category on one shared scale (e.g. men vs. women, 2010 vs. 2020).",
    dataShape: "First column: labels. Two or more numeric columns.",
    example: "Country,2010,2020\nGermany,71,75\nFrance,68,74",
    dataFormat: "csv",
  }),
  T({
    id: "d3-range-plot",
    title: "Range plot",
    family: "dots",
    aliases: ["range plot", "range", "min max", "gap chart", "spanne"],
    useFor: "Showing the gap/range between two values per category (min–max, before–after, gender gaps).",
    dataShape: "First column: labels. Two numeric columns: start and end.",
    example: "Job,Women,Men\nNurse,41,45\nEngineer,62,70",
    dataFormat: "csv",
  }),
  T({
    id: "d3-arrow-plot",
    title: "Arrow plot",
    family: "dots",
    aliases: ["arrow plot", "arrows", "change plot", "before after", "pfeildiagramm"],
    useFor: "Direction and size of change between two points in time per category.",
    dataShape: "First column: labels. Two numeric columns: start value and end value.",
    example: "Country,2000,2020\nGermany,82,83\nItaly,57,59",
    dataFormat: "csv",
  }),
  T({
    id: "column-chart",
    title: "Column chart",
    family: "columns",
    aliases: ["column", "columns", "vertical bar", "column chart", "säulendiagramm", "histogram"],
    useFor: "One value over a limited number of time periods (≤ ~30) or a distribution (histogram).",
    avoidWhen: "Many time points (use a line chart) or long category names (use bars).",
    dataShape:
      "First column: labels or dates. Second column: one numeric value. Extra numeric columns can serve as overlays (targets, error ranges) or tooltips; use grouped columns to compare series.",
    example: "Year,Unemployment rate\n2019,5.0\n2020,5.9\n2021,5.7",
    dataFormat: "csv",
  }),
  T({
    id: "grouped-column-chart",
    title: "Grouped columns",
    family: "columns",
    aliases: ["grouped column", "grouped columns", "clustered columns", "gruppierte säulen"],
    useFor: "Comparing 2–4 series over a few time periods or categories.",
    dataShape: "First column: x labels/dates. Further columns: one numeric column per series.",
    example: "Year,Exports,Imports\n2021,1.3,1.1\n2022,1.6,1.5",
    dataFormat: "csv",
  }),
  T({
    id: "stacked-column-chart",
    title: "Stacked columns",
    family: "columns",
    aliases: ["stacked column", "stacked columns", "gestapelte säulen"],
    useFor: "Composition over time for a few periods (energy mix per year).",
    dataShape: "First column: x labels/dates. Further columns: the stacked parts.",
    example: "Year,Coal,Gas,Renewables\n2010,40,15,17\n2020,24,16,45",
    dataFormat: "csv",
  }),
  T({
    id: "multiple-columns",
    title: "Multiple column charts",
    family: "columns",
    aliases: ["small multiple columns", "multiple columns", "column small multiples"],
    useFor: "Small multiples: one column chart per series with shared or separate scales.",
    dataShape: "First column: x labels/dates. One numeric column per small chart.",
    example: "Year,Berlin,Hamburg,Munich\n2020,3.7,1.9,1.5\n2021,3.7,1.9,1.5",
    dataFormat: "csv",
  }),
  T({
    id: "d3-lines",
    title: "Line chart",
    family: "lines",
    aliases: ["line", "lines", "line chart", "time series", "trend", "liniendiagramm", "zeitreihe"],
    useFor: "Change over time with many data points; comparing up to ~8 series over time.",
    avoidWhen: "Categories without order (use bars) or very few points (use columns).",
    dataShape:
      "First column: dates or numbers (x axis). Further columns: one numeric column per line. Column headers become line labels.",
    example: "Date,Germany,France\n2020-01,4.1,3.9\n2020-02,4.3,4.0",
    dataFormat: "csv",
    tips: [
      "Rename columns to readable labels before uploading — headers are shown as line labels.",
      "Line charts do not need to start at zero; set custom-range-y only when it helps.",
      "More than ~8 lines: highlight a few (highlighted-series) or use multiple-lines.",
    ],
  }),
  T({
    id: "multiple-lines",
    title: "Multiple line charts",
    family: "lines",
    aliases: ["small multiple lines", "multiple lines", "small multiples", "line small multiples"],
    useFor:
      "Many series over time that would overlap in one chart: one small line chart per series. Also several lines per panel: the same series for several regions or measures, with confidence bands and units per panel.",
    dataShape:
      "One line per panel: first column dates/numbers (x), one numeric column per panel. Several lines per panel (grouped): date column, panel column (text; dates repeat for each panel), then one numeric column per line, e.g. 'Year,Panel,Men,Women\\n2020,Spain,14,17\\n2020,Italy,9,10'; detected automatically.",
    example: "Year,Spain,Italy,Greece\n2008,11,7,8\n2013,26,12,27",
    dataFormat: "csv",
  }),
  T({
    id: "d3-area",
    title: "Area chart",
    family: "lines",
    aliases: ["area", "area chart", "stacked area", "flächendiagramm"],
    useFor: "Volume over time; stacked areas for composition over time.",
    dataShape: "First column: dates/numbers (x). Further numeric columns: one area each.",
    example: "Year,Solar,Wind\n2015,38,79\n2020,50,132",
    dataFormat: "csv",
  }),
  T({
    id: "d3-pies",
    title: "Pie chart",
    family: "pies",
    aliases: ["pie", "pie chart", "kreisdiagramm", "tortendiagramm"],
    useFor: "Parts of a whole with 2–5 clearly different shares that sum to 100%.",
    avoidWhen: "More than ~6 slices or similar-sized slices (use bars).",
    dataShape: "First column: slice labels. Second column: numeric shares.",
    example: "Answer,Share\nYes,62\nNo,30\nDon't know,8",
    dataFormat: "csv",
  }),
  T({
    id: "d3-donuts",
    title: "Donut chart",
    family: "pies",
    aliases: ["donut", "doughnut", "donut chart", "ring chart", "ringdiagramm"],
    useFor: "Like a pie, with room for a total in the center. 2–5 shares summing to 100%.",
    dataShape: "First column: labels. Second column: numeric shares.",
    example: "Source,Share\nWind,45\nSolar,30\nHydro,25",
    dataFormat: "csv",
  }),
  T({
    id: "d3-multiple-pies",
    title: "Multiple pies",
    family: "pies",
    aliases: ["multiple pies", "small multiple pies"],
    useFor: "Comparing composition across a few groups, one pie per row.",
    dataShape:
      "First column: group labels (one pie each). Further numeric columns: the slices. The server transposes the data so each row becomes a pie.",
    example: "Year,Yes,No\n2010,40,60\n2020,55,45",
    dataFormat: "csv",
  }),
  T({
    id: "d3-multiple-donuts",
    title: "Multiple donuts",
    family: "pies",
    aliases: ["multiple donuts", "small multiple donuts"],
    useFor: "Comparing composition across a few groups, one donut per row.",
    dataShape:
      "First column: group labels (one donut each). Further numeric columns: the slices. The server transposes the data so each row becomes a donut.",
    example: "Region,Online,Store\nNorth,35,65\nSouth,48,52",
    dataFormat: "csv",
  }),
  T({
    id: "election-donut-chart",
    title: "Election donut",
    family: "pies",
    aliases: ["election donut", "parliament", "seat chart", "sitzverteilung", "half donut"],
    useFor: "Seat distribution in a parliament (half donut).",
    dataShape: "First column: party names. Second column: seats.",
    example: "Party,Seats\nSPD,206\nCDU/CSU,197\nGreens,118",
    dataFormat: "csv",
  }),
  T({
    id: "d3-scatter-plot",
    title: "Scatter plot",
    family: "scatter",
    aliases: [
      "scatter",
      "scatterplot",
      "scatter plot",
      "bubble",
      "bubble chart",
      "correlation",
      "streudiagramm",
    ],
    useFor:
      "Relationship/correlation between two numeric variables; bubbles add a third (size) and color a fourth.",
    dataShape:
      "One row per point: label column, x numeric, y numeric, optional size (numeric) and color (text) columns.",
    example:
      "Country,GDP per capita,Life expectancy,Population,Continent\nJapan,39000,84,125,Asia\nNigeria,2100,53,218,Africa",
    dataFormat: "csv",
  }),
  T({
    id: "d3-maps-choropleth",
    title: "Choropleth map",
    family: "maps",
    aliases: ["choropleth", "choropleth map", "map", "region map", "heat map", "flächenkarte", "karte"],
    useFor: "Values per region (countries, states, counties, districts) as colored areas.",
    dataShape:
      "One row per region: a key column that matches the basemap (ISO codes, names, AGS/FIPS…) and a value column (number for gradients, text for categories).",
    example: "ISO3,Unemployment\nDEU,3.0\nFRA,7.3\nESP,12.1",
    dataFormat: "csv",
    tips: [
      "Use find_basemap to pick the basemap and match_regions to verify the key column before creating.",
      "Normalize values (per capita, rates) — raw totals mostly show population.",
    ],
  }),
  T({
    id: "d3-maps-symbols",
    title: "Symbol map",
    family: "maps",
    aliases: ["symbol map", "bubble map", "point map", "dot map", "symbolkarte", "proportional symbol"],
    useFor: "Values at point locations (cities, events) as sized/colored symbols on a basemap.",
    dataShape:
      "One row per point: lat and lon columns (Datawrapper places symbols by coordinates only), a value for size and optional color/label columns.",
    example: "City,lat,lon,Population\nBerlin,52.52,13.40,3.7\nHamburg,53.55,9.99,1.9",
    dataFormat: "csv",
  }),
  T({
    id: "locator-map",
    title: "Locator map",
    family: "maps",
    aliases: ["locator", "locator map", "location map", "pin map", "standortkarte", "lagekarte"],
    useFor: "Showing where a few places, routes or areas are (pins, lines, polygons) on a detailed basemap.",
    dataShape: "No table: a list of markers (points with coordinates, lines, areas).",
    example: '{"markers":[{"type":"point","title":"Brandenburger Tor","lat":52.5163,"lon":13.3777}]}',
    dataFormat: "markers",
  }),
  T({
    id: "tables",
    title: "Table",
    family: "tables",
    aliases: ["table", "tables", "data table", "tabelle", "leaderboard", "heatmap table"],
    useFor:
      "Exact values, many columns, look-ups, searchable lists; heatmaps, mini bars and sparklines inside cells.",
    dataShape: "Any table with a header row. Each column becomes a table column.",
    example: "Country,Capital,Population\nFrance,Paris,68\nItaly,Rome,59",
    dataFormat: "csv",
  }),
];

const axesSnapshot = visSnapshot as Record<string, { axes?: Record<string, VisualizationAxis> }>;

export const CHART_TYPES: ChartTypeInfo[] = TYPES.map((t) => ({
  ...t,
  axes: axesSnapshot[t.id]?.axes ?? {},
}));

export const CHART_TYPE_IDS = CHART_TYPES.map((t) => t.id);

const byId = new Map(CHART_TYPES.map((t) => [t.id, t]));
const byAlias = new Map<string, ChartTypeInfo>();
for (const t of CHART_TYPES) {
  for (const a of [t.id, t.title, ...t.aliases]) byAlias.set(fold(a), t);
}

export function getChartType(id: string): ChartTypeInfo | undefined {
  return byId.get(id);
}

/** Resolve an id, title or alias ("stacked bars", "Kreisdiagramm") to a chart type. */
export function resolveChartType(input: string): { type?: ChartTypeInfo; suggestions: string[] } {
  const direct = byId.get(input) ?? byAlias.get(fold(input));
  if (direct) return { type: direct, suggestions: [] };
  const suggestions = didYouMean(input, [...byAlias.keys()], 5)
    .map((a) => byAlias.get(a)!.id)
    .filter((v, i, arr) => arr.indexOf(v) === i);
  return { suggestions };
}
