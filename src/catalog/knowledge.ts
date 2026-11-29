/**
 * Curated, human-written documentation for the most important `metadata.visualize` keys.
 * Defaults and value types come from Datawrapper's own `defaultMetadata` (harvested); this file
 * adds meaning, valid values and gotchas. Keys may be scoped per family with "family:key".
 */
export interface KeyDoc {
  description: string;
  values?: (string | number | boolean)[];
  example?: unknown;
}

const COLOR =
  "Color as hex string ('#c71e1d') or integer index into the theme palette (0 = first palette color).";
const FORMAT =
  "numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'.";

export const KEY_DOCS: Record<string, KeyDoc> = {
  // ---- shared
  "base-color": { description: `Default color of all bars/lines/symbols. ${COLOR}`, example: 0 },
  "color-category": {
    description:
      "Per-series/category colors: {map: {'<series or category>': '#hex'}, categoryLabels, categoryOrder, excludeFromKey}. Use the exact column header or category value as key.",
    example: { map: { Germany: "#c71e1d" } },
  },
  "highlighted-series": {
    description:
      "Series (column names) to highlight; all others are drawn in grey. Great for focusing on 1–3 lines.",
    example: ["Germany"],
  },
  "highlighted-values": {
    description: "Category values (row labels) to highlight in bar/column charts.",
    example: ["Germany"],
  },
  "dark-mode-invert": { description: "Automatically adapt custom colors for dark mode." },
  "text-annotations": {
    description:
      "Text labels placed on the chart. Prefer the create/update `annotations` helper — it fills required defaults. Arrays are replaced as a whole on PATCH.",
  },
  "range-annotations": {
    description:
      "Highlighted x/y ranges or reference lines. Prefer the `annotations` helper. Range annotations carry no text — pair them with a text annotation.",
  },
  "custom-range-y": {
    description: "Y axis range as [min, max]; use '' for automatic, e.g. [0, ''] to start at zero.",
    example: [0, ""],
  },
  "custom-range-x": { description: "X axis range as [min, max]; '' for automatic.", example: ["", ""] },
  "custom-ticks-y": {
    description: "Comma-separated explicit y ticks, e.g. '0,25,50,75,100'. Empty = automatic.",
  },
  "custom-ticks-x": {
    description: "Comma-separated explicit x ticks (numbers or dates). Empty = automatic.",
  },
  "y-grid": { description: "Horizontal grid lines.", values: ["on", "off", "ticks"] },
  "x-grid": { description: "Vertical grid lines / ticks.", values: ["on", "off", "ticks"] },
  "y-grid-format": { description: `Y axis label format ('auto' or ${FORMAT})` },
  "x-grid-format": { description: `X axis label format ('auto' or format string). ${FORMAT}` },
  "y-grid-labels": { description: "Where y axis labels sit.", values: ["auto", "inside", "outside", "off"] },
  "y-grid-label-align": { description: "Alignment of y axis labels.", values: ["left", "right"] },
  "scale-y": { description: "Y axis scale.", values: ["linear", "log"] },
  "y-grid-subdivide": { description: "Allow intermediate grid lines between ticks." },
  plotHeightMode: { description: "How the plot height is determined.", values: ["fixed", "ratio"] },
  plotHeightFixed: { description: "Plot height in px when plotHeightMode = 'fixed'." },
  plotHeightRatio: {
    description: "Plot height as ratio of width when plotHeightMode = 'ratio' (0.5 = half as high as wide).",
  },
  "show-tooltips": { description: "Show tooltips on hover." },
  "tooltip-number-format": { description: `Number format in tooltips. ${FORMAT}` },
  "tooltip-x-format": { description: "Date/number format of the x value in tooltips, e.g. 'MMMM YYYY'." },
  "value-labels-format": { description: `Format of value labels. ${FORMAT}` },
  "value-label-format": { description: `Format of value labels. ${FORMAT}` },
  "show-color-key": { description: "Show a color legend (key) above the chart." },
  "stack-color-legend": { description: "Stack legend items vertically instead of inline." },
  "label-colors": { description: "Color line/direct labels like their series." },
  "replace-flags": {
    description:
      "Replace country names/codes in labels with flag icons: {enabled: bool, style: '4x3'|'1x1'|'circle'}.",
    example: { enabled: true, style: "4x3" },
  },
  "sort-by": {
    description: "Sort criterion (depends on chart type, e.g. 'end', 'start', 'difference', 'change').",
  },
  "reverse-order": { description: "Reverse the order of bars/rows." },
  // ---- lines
  lines: {
    description:
      "Per-line styling keyed by column name: {'<column>': {width: 'style0'(2px)|'style1'(3px)|'style2'(4px)|'style3'(1px)|'invisible', dash: 'style1'|'style2'|'style3', interpolation, symbols: {enabled, shape, style, on: 'every'|'last'|'first', size}, valueLabels: {enabled, first, last}, directLabel, colorKey}}.",
    example: {
      Germany: {
        width: "style2",
        symbols: { enabled: true, on: "last" },
        valueLabels: { enabled: true, last: true },
      },
    },
  },
  interpolation: {
    description: "Line curve.",
    values: ["linear", "monotone-x", "step", "step-after", "step-before", "cardinal", "natural"],
  },
  "connector-lines": { description: "Draw connector lines from line ends to their labels." },
  labelMargin: { description: "Space reserved for line labels: {custom: bool, size: px, autoMobile: bool}." },
  "custom-area-fills": {
    description:
      "Fill the area between two lines (or a line and the zero line): [{from: '<column>', to: '<column>' | '--zero-baseline--', color, opacity (0–1), useMixedColors, colorNegative, interpolation}].",
  },
  "value-label-colors": { description: "Color value labels like their series." },
  // ---- area
  "area-opacity": { description: "Opacity of areas (0–1)." },
  "stack-areas": { description: "Stack the areas on top of each other." },
  "stack-to-100": { description: "Stack areas to 100% (shares)." },
  "sort-areas": { description: "Area order.", values: ["keep", "asc", "desc"] },
  "area-separator-lines": { description: "Draw separator lines between stacked areas." },
  // ---- bars
  "sort-bars": {
    description: "Sort bars by value (descending). Recommended unless categories have a natural order.",
  },
  "show-value-labels": { description: "Show value labels (bars: boolean; columns: 'always'|'hover'|'off')." },
  "value-label-alignment": { description: "Value label position for bars.", values: ["left", "right"] },
  "label-alignment": { description: "Category label alignment.", values: ["left", "right"] },
  "block-labels": {
    description: "Put category labels on their own line above the bar (good for long labels).",
  },
  "swap-labels": { description: "Swap category and value label positions." },
  "custom-range": { description: "Value axis range [min, max] for bar charts; '' = auto." },
  "custom-grid-lines": { description: "Comma-separated values where vertical grid lines are drawn." },
  "tick-position": { description: "Axis tick position.", values: ["top", "bottom"] },
  "axis-label-format": { description: `Axis label format. ${FORMAT}` },
  thick: { description: "Thicker bars." },
  background: { description: "Draw a light background bar behind each bar (good for percentages)." },
  rules: { description: "Draw separator rules between bars." },
  "color-by-column": { description: "Color bars by a category column (set axes.colors to the column)." },
  "group-by-column": { description: "Group bars by a column (set axes.groups)." },
  "show-group-labels": { description: "Show group headings when bars are grouped." },
  "show-category-labels": { description: "Show category labels." },
  "stack-percentages": { description: "Show stacked bars as percentages of the row total." },
  "value-label-mode": { description: "Where stacked-bar value labels go.", values: ["left", "diverging"] },
  "thick-bars": { description: "Thicker stacked bars." },
  "negative-color": { description: `Color for negative values. ${COLOR}` },
  // ---- columns
  "bar-padding": { description: "Gap between columns in percent (0–100)." },
  "value-labels-placement": {
    description: "Column value label placement.",
    values: ["inside", "outside", "below"],
  },
  "grid-layout": { description: "Small-multiple grid layout.", values: ["fixedCount", "minimumWidth"] },
  "grid-column": { description: "Number of small-multiple columns on desktop." },
  "grid-column-mobile": { description: "Number of small-multiple columns on mobile." },
  "grid-row-height": { description: "Height of each small-multiple panel in px." },
  // ---- dots / ranges / arrows
  "thick-arrows": { description: "Thicker arrows in arrow plots." },
  "range-extent": { description: "Axis extent.", values: ["nice", "custom", "data"] },
  "sort-ranges": { description: "Sort rows by the sort-by criterion." },
  "range-value-labels": {
    description: "Which value labels to show on ranges/arrows (e.g. 'both', 'start', 'end', 'none').",
  },
  "arrow-key": { description: "Show a key explaining arrow direction." },
  // ---- pies
  "slice-order": { description: "Order of slices (e.g. 'descending', 'original')." },
  "inside-labels": { description: "Show labels inside slices." },
  "outside-labels": { description: "Show labels outside slices." },
  "show-total": { description: "Show the total in the center of a donut." },
  "custom-total": { description: "Custom text for the donut center." },
  "group-slice-threshold": { description: "Group slices smaller than this share into 'Other'." },
  // ---- scatter
  "x-log": { description: "Logarithmic x axis." },
  "y-log": { description: "Logarithmic y axis." },
  "x-format": { description: `X axis label format. ${FORMAT}` },
  "y-format": { description: `Y axis label format. ${FORMAT}` },
  "fixed-size": { description: "Symbol size when no size column is set." },
  "max-size": { description: "Maximum bubble size when sized by a column." },
  "fixed-shape": {
    description: "Symbol shape.",
    values: [
      "symbolCircle",
      "symbolSquare",
      "symbolDiamond",
      "symbolTriangle",
      "symbolCross",
      "symbolStar",
      "symbolWye",
    ],
  },
  "regression-method": {
    description: "Trend line method (enable with 'regression': true).",
    values: ["linear", "quadratic", "cubic", "exponential", "logarithmic", "power"],
  },
  regression: { description: "Draw a regression/trend line." },
  "auto-labels": { description: "Automatically label some points." },
  "add-labels": { description: "Labels to always show: list of label values." },
  "highlight-labeled": { description: "Highlight labeled points." },
  "custom-lines": {
    description: "Reference lines, one per line: 'x1,y1,x2,y2' (e.g. '0,0,100,100' for a diagonal).",
  },
  tooltip: {
    description:
      "Custom tooltip: {enabled, sticky, title: template, body: template, fields: {}}. Templates use {{ column_name }} with column names lower-cased and non-alphanumerics replaced by '_'. Supports FORMAT(), ROUND(), IF() and HTML.",
    example: { enabled: true, title: "{{ country }}", body: "Unemployment: {{ FORMAT(rate, '0.0') }}%" },
  },
  // ---- maps
  basemap: {
    description: "Basemap id (use find_basemap), e.g. 'world-2019', 'germany-states', 'us-states'.",
  },
  "map-key-attr": {
    description:
      "Basemap key the `keys` column matches (e.g. 'DW_STATE_CODE' ISO3 for world-2019). Use match_regions.",
  },
  colorscale: {
    description:
      "Choropleth color scale: {mode: 'continuous'|'steps'|'categorical', interpolation: 'equidistant'|'quantiles'|'natural', stops, stopCount, colors: [{color, position}], palette: <theme gradient index>, rangeMin, rangeMax, rangeCenter (diverging), map (categorical), categoryOrder, categoryLabels}. Prefer the `style.color_scale` helper.",
  },
  legends: {
    description:
      "Map legends: {color: {enabled, title, titleEnabled, position, orientation, labels, size, reverse}, size: {...}}.",
  },
  "hide-empty-regions": { description: "Hide regions without data." },
  zoomable: { description: "Let readers zoom the map." },
  "map-label-format": { description: `Number format in map labels/legend. ${FORMAT}` },
  "max-map-height": { description: "Maximum map height in px." },
  labels: { description: "Place labels on the map: {enabled, type: 'places', places: [], max}." },
  miniMap: {
    description:
      "Inset locator mini map (choropleth: {enabled, type, position, size}; locator map: {enabled, opt: 'globe'|'boundary'|'custom', bounds, position, size}).",
  },
  patterns: { description: "Pattern overlays on regions from the `pattern` column." },
  "symbol-shape": { description: "Symbol map shape (e.g. 'symbolCircle', 'symbolSquare', 'spike')." },
  "symbol-color": { description: `Symbol color when not colored by a column. ${COLOR}` },
  "max-size-symbol": { description: "Maximum symbol size in px." },
  // ---- locator
  view: {
    description:
      "Locator map view: {center: [lon, lat], zoom (0–20), height (map height as % of width, e.g. 75), pitch, bearing}. Use `markers` + automatic fitting instead of hand-tuning.",
    example: { center: [13.405, 52.52], zoom: 11, height: 75, pitch: 0, bearing: 0 },
  },
  style: {
    description: "Basemap style.",
    values: ["dw-light", "dw-earth", "dw-white", "dw-white-invert", "dw-black"],
  },
  visibility: {
    description:
      "Layers shown on the locator basemap: {water, green, roads, urban, building, building3d, mountains, glaciers, boundary_country, boundary_state}.",
  },
  key: {
    description:
      "Locator map legend: {enabled, title, style: 'grid'|'list', position: 'top'|'bottom', items: [...]}.",
  },
  mapLabel: { description: "Show place labels of the basemap." },
  scale: { description: "Show a scale bar." },
  scaleUnit: { description: "Scale bar unit.", values: ["metric", "imperial"] },
  compass: { description: "Show a compass." },
  projection: { description: "Locator map projection.", values: ["mercator", "globe"] },
  defaultMapSize: { description: "Default map width in px." },
  // ---- tables
  columns: {
    description:
      "Per-column table settings keyed by column name: {'<col>': {align, width, fixedWidth, format (number format), showAsBar (mini bar), barColor, barRangeMin/Max, heatmap (bool), sparkline: {enabled, type, color}, flagStyle, append, prepend, style: {bold, italic, color, background, fontSize}, sortable, compactMode, hideOnMobile, title, borderLeft}}.",
  },
  rows: {
    description:
      "Per-row styling keyed by row index: {'<index>': {style: {bold, color, background}, sticky, borderBottom}}.",
  },
  heatmap: {
    description:
      "Table heatmap color scale (same structure as colorscale); enable per column with columns['<col>'].heatmap = true.",
  },
  perPage: { description: "Rows per page when pagination is enabled." },
  pagination: { description: "{enabled, position: 'top'|'bottom'}." },
  searchable: { description: "Show a search box above the table." },
  sortTable: { description: "Sort the table initially by sortBy." },
  sortBy: { description: "Column name to sort by initially." },
  sortDirection: { description: "Initial sort direction.", values: ["asc", "desc"] },
  showRank: { description: "Show a rank number column." },
  striped: { description: "Zebra-striped rows." },
  compactMode: { description: "Reduce row height." },
  firstColumnIsSticky: { description: "Keep the first column visible when scrolling horizontally." },
  mobileFallback: { description: "Show a stacked card layout on mobile." },
  markdown: { description: "Render markdown (bold, links, images) in cells." },
  header: {
    description:
      "Header styling: {style: {bold, italic, fontSize, color, background}, borderTop, borderBottom}.",
  },
  legend: { description: "Heatmap legend for tables." },
  sharing: { description: "Social sharing buttons: {enabled}." },
};

export function keyDoc(key: string): KeyDoc | undefined {
  return KEY_DOCS[key];
}
