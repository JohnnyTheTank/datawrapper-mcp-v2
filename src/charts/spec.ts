/** Input schemas shared by create_chart and update_chart. */
import * as z from "zod/v4";
import { annotationSchema } from "../catalog/annotations.js";
import { styleSchema } from "../catalog/style.js";
import { dataInputSchema } from "../data/normalize.js";
import { markerSchema } from "../maps/markers.js";

export const describeFields = {
  title: z
    .string()
    .max(500)
    .optional()
    .describe("Headline. State the takeaway, e.g. 'Unemployment fell to a 20-year low'."),
  intro: z
    .string()
    .max(2000)
    .optional()
    .describe("Description below the title (HTML allowed: <b>, <i>, <a>)."),
  notes: z.string().max(2000).optional().describe("Footnote below the chart (methodology, definitions)."),
  byline: z.string().max(300).optional().describe("Author credit."),
  source_name: z.string().max(300).optional().describe("Data source name, e.g. 'Eurostat'."),
  source_url: z.string().max(1000).optional().describe("Link to the data source."),
  alt_text: z
    .string()
    .max(2000)
    .optional()
    .describe(
      "Screen-reader description (aria-description): what the chart shows and its main finding. Strongly recommended.",
    ),
};

export const mapFields = z
  .object({
    basemap: z
      .string()
      .optional()
      .describe(
        "Basemap id (e.g. 'world-2019', 'germany-states', 'us-states') or a search phrase ('Bavaria districts'). See find_basemap.",
      ),
    region_column: z
      .string()
      .optional()
      .describe("Column with region identifiers (names or codes). Default: first text column."),
    value_column: z
      .string()
      .optional()
      .describe("Column with the values to color/size by. Default: first numeric column."),
    key: z
      .string()
      .optional()
      .describe(
        "Basemap key the region column matches (e.g. 'DW_STATE_CODE'). Default: auto-detected (see match_regions).",
      ),
    lat_column: z.string().optional().describe("Symbol maps: latitude column (default: auto-detect 'lat')."),
    lon_column: z
      .string()
      .optional()
      .describe("Symbol maps: longitude column (default: auto-detect 'lon'/'lng')."),
    style: z
      .enum(["dw-light", "dw-earth", "dw-white", "dw-white-invert", "dw-black"])
      .optional()
      .describe("Locator maps: basemap style (default dw-light)."),
    mini_map: z.boolean().optional().describe("Locator maps: show an inset globe/overview map."),
  })
  .describe("Map settings for choropleth, symbol and locator maps.");

export const chartContentFields = {
  ...describeFields,
  data: dataInputSchema.optional(),
  markers: z.array(markerSchema).max(500).optional().describe("Locator maps only: points, lines and areas."),
  map: mapFields.optional(),
  axes: z
    .record(z.string(), z.union([z.string(), z.array(z.string())]))
    .optional()
    .describe(
      "Explicit column roles, e.g. {x: 'Year', y: ['A','B']} or {labels: 'Country', bars: 'GDP'}. Usually auto-detected; see describe_chart_type for roles.",
    ),
  style: styleSchema.optional(),
  annotations: z
    .array(annotationSchema)
    .max(100)
    .optional()
    .describe("Text labels, shaded ranges and reference lines."),
  visualize: z
    .record(z.string(), z.unknown())
    .optional()
    .describe(
      "Raw metadata.visualize options (escape hatch). Validated against the chart type; see describe_chart_type and https://www.datawrapper.de/developer/visualization-properties. Applied after `style`.",
    ),
  metadata: z
    .record(z.string(), z.unknown())
    .optional()
    .describe(
      "Raw metadata sections to merge (describe, publish, data, annotate, axes, custom). Expert use; see https://www.datawrapper.de/developer/visualization-properties.",
    ),
  theme: z.string().optional().describe("Theme id (see list_themes). Default: the account's default theme."),
  language: z.string().optional().describe("Locale for number/date formatting, e.g. 'en-US', 'de-DE'."),
  folder_id: z.number().int().optional().describe("Folder to put the chart in (see list_folders)."),
};

export const previewField = z
  .enum(["auto", "png", "none"])
  .optional()
  .describe(
    "Render a PNG preview so you can check the result (uses 1 of 3,000 free monthly exports). 'auto' follows the server setting.",
  );
