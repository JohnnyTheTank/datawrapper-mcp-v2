/** Input schemas shared by create_chart and update_chart. */
import * as z from "zod/v4";
import { annotationSchema } from "../catalog/annotations.js";
import { styleSchema } from "../catalog/style.js";
import { styleSignature } from "../catalog/style-support.js";
import { dataInputSchema, MAX_INPUT_COLUMNS, maxKeys } from "../data/normalize.js";
import { AREA_PATTERNS, LOCATOR_LAYERS, markerSchema } from "../maps/markers.js";

export const describeFields = {
  title: z
    .string()
    .max(500)
    .optional()
    .describe(
      "Headline: the takeaway as a sentence with a verb, e.g. 'Unemployment fell to a 20-year low'. About 80 characters fit on two phone lines.",
    ),
  intro: z
    .string()
    .max(2000)
    .optional()
    .describe(
      "Description below the title: what is shown, the unit and the time frame (HTML allowed: <b>, <i>, <a>).",
    ),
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
      .max(200)
      .optional()
      .describe(
        "Basemap id (e.g. 'world-2019', 'germany-states', 'us-states') or a search phrase ('Bavaria districts'). See find_basemap.",
      ),
    region_column: z
      .string()
      .optional()
      .describe(
        "Column with region identifiers (names or codes). Default: best-matching text or code column.",
      ),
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
      .enum(["dw-light", "dw-earth", "dw-white", "dw-white-invert"])
      .optional()
      .describe("Locator maps: basemap style (default dw-light; dw-white-invert has blue water)."),
    mini_map: z
      .union([
        z.boolean(),
        z.object({
          type: z
            .enum(["globe", "region"])
            .optional()
            .describe(
              "Choropleth/symbol maps: 'globe' (default) or 'region' (shows the visible part once readers zoom in).",
            ),
          position: z.enum(["top-left", "top-right", "bottom-left", "bottom-right"]).optional(),
          size: z.number().int().min(60).max(300).optional().describe("Width in px (default 120)."),
        }),
      ])
      .optional()
      .describe("Inset overview map (locator, choropleth and symbol maps)."),
    crop_to_data: z
      .boolean()
      .optional()
      .describe("Choropleth/symbol maps: zoom the map to the regions with data."),
    hide_empty: z
      .boolean()
      .optional()
      .describe("Choropleth maps: hide regions without data (implies crop_to_data)."),
    zoomable: z.boolean().optional().describe("Choropleth/symbol maps: let readers zoom and pan."),
    padding: z
      .number()
      .int()
      .min(0)
      .max(100)
      .optional()
      .describe("Choropleth/symbol maps: padding around the map in px."),
    labels: z
      .object({
        column: z
          .string()
          .optional()
          .describe("Choropleth maps: one label per region from this column (e.g. a 'Name<br>12 %' column)."),
        places: z
          .array(
            z.object({
              text: z.string(),
              lat: z.number().min(-90).max(90),
              lon: z.number().min(-180).max(180),
              type: z
                .enum(["point", "capital", "region", "country"])
                .optional()
                .describe("point (dot, default), capital (square), region or country (text without a dot)."),
              align: z
                .enum(["tl", "tr", "bl", "br"])
                .optional()
                .describe("Where the text sits relative to the place: top/bottom + left/right (default tr)."),
              inverted: z.boolean().optional().describe("Light text for dark map colors."),
            }),
          )
          .max(30)
          .optional()
          .describe("Up to 30 labelled places (cities) for orientation."),
        allow_overlap: z
          .boolean()
          .optional()
          .describe("Show all labels even if they overlap (default false)."),
      })
      .optional()
      .describe("Choropleth/symbol maps: map labels."),
    hemicycle: z
      .object({
        party_column: z.string().optional().describe("Column with party names (default: first text column)."),
        seats_column: z
          .string()
          .optional()
          .describe("Column with seat counts (default: first numeric column)."),
        rows: z.number().int().min(1).max(40).optional().describe("Rows of seats (default: from the total)."),
        hatch_column: z
          .string()
          .optional()
          .describe("Numeric column: how many of each party's seats to hatch, e.g. seats gained."),
        hatch_label: z
          .string()
          .optional()
          .describe("Legend text of the hatched seats (default: hatch_column)."),
      })
      .optional()
      .describe(
        "Choropleth maps: a parliament seat chart. The data has one row per party with its seats in seating order (left to right); the server draws one dot per seat on a generated basemap. Color parties with style.series_colors.",
      ),
    patterns: z
      .object({
        column: z
          .string()
          .describe(
            "Column whose values get a hatch pattern on top of the fill color (e.g. 'gain', 'no data').",
          ),
        values: z
          .record(
            z.string(),
            z.object({
              type: z
                .enum(["diagonal-up", "diagonal-down", "horizontal", "vertical"])
                .optional()
                .describe("Default diagonal-up."),
              label: z.string().optional().describe("Legend text (default: the value)."),
              gap: z.number().min(1).max(10).optional().describe("Space between the lines in px."),
            }),
          )
          .optional()
          .describe("Patterns per value. Default: every non-empty value of the column, diagonal-up."),
        opacity: z.number().min(0).max(100).optional().describe("Pattern opacity in % (default 50)."),
        color: z
          .enum(["auto-contrast", "background"])
          .optional()
          .describe("Line color: auto-contrast (default, dark or light by fill) or the background color."),
        legend: z.boolean().optional().describe("Show the pattern legend (default true)."),
      })
      .optional()
      .describe(
        "Choropleth maps: hatch regions by a second column, e.g. seats that changed party or regions without reported data.",
      ),
    symbols: z
      .object({
        shape: z
          .enum([
            "circle",
            "square",
            "diamond",
            "hexagon",
            "triangle_up",
            "triangle_down",
            "marker",
            "spike",
            "arrow",
          ])
          .optional()
          .describe("'spike' for spike maps, 'arrow' for change maps (angle from the value's sign)."),
        max_size: z.number().min(2).max(200).optional().describe("Largest symbol in px (default 40)."),
        size: z
          .number()
          .min(1)
          .max(100)
          .optional()
          .describe("Fixed size when no size column is set (default 10)."),
        opacity: z.number().min(0).max(1).optional(),
        outline: z.union([z.boolean(), z.string()]).optional().describe("Outline on/off or its color."),
        multiply: z.boolean().optional().describe("Multiply colors where symbols overlap."),
        responsive: z.boolean().optional().describe("Smaller symbols on small screens."),
        arrows: z
          .object({
            angles: z
              .enum(["symmetric", "opposite"])
              .optional()
              .describe(
                "symmetric (default): positive values lean right, negative left, both pointing up. opposite: positive up-right, negative down-left.",
              ),
            angle: z.number().min(0).max(90).optional().describe("Lean in degrees."),
            color: z.string().optional().describe("Color of positive arrows."),
            negative_color: z.string().optional().describe("Color of negative arrows."),
          })
          .optional()
          .describe("With shape 'arrow': direction and colors by the value's sign."),
      })
      .optional()
      .describe("Symbol maps: symbol look."),
    group_symbols: z
      .union([
        z.boolean(),
        z.object({
          type: z
            .enum(["overlap", "hexbin"])
            .optional()
            .describe("'overlap' merges overlapping symbols; 'hexbin' a hexagon grid."),
          size: z.number().min(4).max(100).optional(),
        }),
      ])
      .optional()
      .describe("Symbol maps: group nearby symbols (many points)."),
    scale_unit: z.enum(["metric", "imperial"]).optional().describe("Locator maps: scale bar unit."),
    place_labels: z.boolean().optional().describe("Locator maps: show the basemap's place names."),
    topojson: z
      .record(z.string(), z.unknown())
      .optional()
      .describe(
        "Choropleth maps: your own basemap as a TopoJSON Topology or GeoJSON FeatureCollection in longitude/latitude (< 2 MB, ideally < 500 KB) instead of map.basemap — e.g. constituencies or sales regions. Needs map.key_attr.",
      ),
    key_attr: z
      .string()
      .optional()
      .describe("With topojson: region property whose values match the region column (e.g. 'id', 'AGS')."),
    label_attr: z.string().optional().describe("With topojson: region property used as region name."),
    projection: z
      .enum([
        "geoAzimuthalEqualArea",
        "geoNaturalEarth1",
        "geoConicEquidistant",
        "geoConicConformal",
        "geoAlbersUsa",
        "mercator",
        "globe",
      ])
      .optional()
      .describe(
        "With topojson: map projection (default geoAzimuthalEqualArea; geoNaturalEarth1 for the world, geoConicEquidistant e.g. for Australia). Locator maps: 'mercator' (default) or 'globe' (true relative sizes; flight routes, polar regions).",
      ),
    view: z
      .object({
        bearing: z.number().min(-180).max(180).optional().describe("Rotation in degrees (0 = north up)."),
        pitch: z.number().min(0).max(60).optional().describe("Tilt in degrees for a 3D look (0 = flat)."),
        center: z
          .tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)])
          .optional()
          .describe("[lon, lat]. Default: fitted to the markers."),
        zoom: z.number().min(0).max(16).optional().describe("0 = world … 16 = street. Default: fitted."),
        height: z
          .number()
          .min(30)
          .max(200)
          .optional()
          .describe(
            "Map height in % of its width (default 75; 100 = square; taller maps work better on phones).",
          ),
      })
      .optional()
      .describe("Locator maps: camera. Unset fields keep the fitted/current values."),
    layers: z
      .partialRecord(z.enum(LOCATOR_LAYERS), z.boolean())
      .optional()
      .describe("Locator maps: show/hide basemap layers, e.g. {building3d: true, roads: false}."),
    compass: z.boolean().optional().describe("Locator maps: show a compass."),
    scale_bar: z.boolean().optional().describe("Locator maps: show a scale bar."),
    legend: z
      .union([
        z.literal(false),
        z.object({
          title: z.string().optional(),
          items: z
            .array(
              z.object({
                label: z.string(),
                type: z
                  .enum(["point", "line", "area"])
                  .optional()
                  .describe("Key symbol: point icon (default), line (routes, borders) or area (zones)."),
                icon: z
                  .string()
                  .optional()
                  .describe("Point: icon id like the point markers (default 'circle')."),
                color: z.string().optional().describe("Hex color (default '#333333')."),
                width: z.number().min(1).max(10).optional().describe("Line: stroke width in px (default 3)."),
                dashed: z
                  .union([z.boolean(), z.enum(["dashed", "dotted"])])
                  .optional()
                  .describe("Line: dashed."),
                opacity: z.number().min(0).max(1).optional().describe("Area: fill opacity (default 0.4)."),
                pattern: z.enum(AREA_PATTERNS).optional().describe("Area: hatch like the area marker."),
                stroke: z.string().optional().describe("Area: outline color (default none)."),
              }),
            )
            .max(30)
            .optional(),
          position: z.enum(["top", "bottom"]).optional().describe("Default bottom."),
          layout: z.enum(["list", "grid"]).optional().describe("Default list."),
        }),
      ])
      .optional()
      .describe("Locator maps: legend (key) below or above the map; false removes it."),
  })
  .describe("Map settings for choropleth, symbol and locator maps.");

export type MapInput = z.infer<typeof mapFields>;

export const chartContentFields = {
  ...describeFields,
  data: dataInputSchema.optional(),
  markers: z
    .array(markerSchema)
    .max(1000)
    .optional()
    .describe(
      "Locator maps only: points (max 500), lines, areas, circles, boundaries (max 30), arrows and GeoJSON shapes. Areas and circles earlier in the list are drawn on top of later ones; point markers stay above them.",
    ),
  map: mapFields.optional(),
  axes: maxKeys(
    z.record(z.string(), z.union([z.string(), z.array(z.string()).max(MAX_INPUT_COLUMNS)])),
    50,
    "axes",
  )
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
  visualize: maxKeys(z.record(z.string().max(200), z.unknown()), 500, "visualize options")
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
  transpose: z
    .boolean()
    .optional()
    .describe(
      "Swap rows and columns in Datawrapper (data.transpose). Set automatically for grouped/stacked column charts and multiple pies.",
    ),
  column_types: maxKeys(
    z.record(z.string(), z.enum(["text", "number", "date", "auto"])),
    MAX_INPUT_COLUMNS,
    "entries in column_types",
  )
    .optional()
    .describe("Override how Datawrapper reads a column, e.g. {'Year': 'text', 'ZIP': 'text'}."),
  hide_columns: z
    .array(z.string())
    .max(MAX_INPUT_COLUMNS)
    .optional()
    .describe("Columns to keep in the data but leave out of the chart (e.g. notes used only in tooltips)."),
  show_columns: z
    .array(z.string())
    .max(MAX_INPUT_COLUMNS)
    .optional()
    .describe("Columns to show again after hide_columns."),
  computed_columns: z
    .array(
      z.object({
        name: z.string().min(1).describe("New column name."),
        formula: z
          .string()
          .min(1)
          .describe(
            "Datawrapper formula over other columns (lower-cased, non-alphanumerics → '_'), e.g. 'population / area', 'ROUND(share * 100, 1)', 'IF(change > 0, \"up\", \"down\")'. Aggregates: col__sum, col__mean, col__median, col__min, col__max.",
          ),
      }),
    )
    .max(50)
    .optional()
    .describe(
      "Added columns computed by Datawrapper — useful for live data (external_url) where values cannot be precomputed. A column with the same name is replaced.",
    ),
  custom_fields: maxKeys(z.record(z.string().max(200), z.string().max(10_000)), 100, "custom fields")
    .optional()
    .describe(
      "Custom field values (metadata.custom), e.g. a CMS slug or article id defined in the team settings.",
    ),
  theme: z
    .string()
    .optional()
    .describe(
      "Theme id (see list_themes). Default: the team's or workspace's default theme (usually its custom theme).",
    ),
  language: z
    .string()
    .optional()
    .describe(
      "Output locale for number/date formatting and footer texts, e.g. 'en-US', 'en-GB', 'de-DE'. Default: the team's or workspace's locale.",
    ),
  folder_id: z.number().int().optional().describe("Folder to put the chart in (see list_folders)."),
};

const names = (shape: Record<string, unknown>) => Object.keys(shape).join(", ");
const byType = (options: readonly { shape: Record<string, z.ZodType> }[]) =>
  options
    .map((o) => {
      const { type, ...rest } = o.shape;
      const tag = (z.toJSONSchema(type!) as { const?: string }).const ?? "?";
      return `'${tag}' (${names(rest)})`;
    })
    .join("; ");

/**
 * Three fields of `chartContentFields`, described for `tools/list` without their nested schemas:
 * the names of their fields (for `style` with the enum values) and where the details are.
 * update_chart advertises these in the compact tool schema (`DW_TOOL_SCHEMA=compact`); arguments
 * are validated against the full schemas either way, so both variants accept and reject exactly
 * the same input.
 *
 * `markers` keeps its full schema in both variants: with a loose one, agent evals showed a
 * cautious dry run before every marker update (one more call), and markers are replaced as a list.
 */
export const compactContentFields = {
  map: z
    .record(z.string(), z.unknown())
    .optional()
    .describe(
      `Map settings, the same fields as create_chart's \`map\`: ${names(mapFields.shape)}. Details: create_chart or get_guide('choropleth-and-symbol-maps').`,
    ),
  style: z
    .record(z.string(), z.unknown())
    .optional()
    .describe(
      `Styling, the same fields as create_chart's \`style\` (objects list their own fields in braces; arrays and per-series objects hold such objects): ${styleSignature()}. describe_chart_type lists the fields the chart's type supports with their descriptions; a field that does not exist is rejected with the closest names.`,
    ),
  annotations: z
    .array(z.record(z.string(), z.unknown()))
    .max(100)
    .optional()
    .describe(
      `Text labels, shaded ranges and reference lines, in the same form as create_chart's \`annotations\`. One object per annotation, by \`type\`: ${byType(annotationSchema.options)}. Details: create_chart or get_guide('annotations-and-highlights').`,
    ),
};

export const previewField = z
  .enum(["auto", "png", "none"])
  .optional()
  .describe(
    "Render a PNG preview so you can check the result (uses 1 of 3,000 free monthly exports). 'auto' follows the server setting.",
  );
