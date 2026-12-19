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
  "numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' appends % (no multiplication: 7 → 7%; for 0–1 shares multiply first, e.g. number_divisor -2), '0.0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'.";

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
      "Replace two-letter ISO codes in colons (:de:, :jp:) in labels with flag icons; country names are not replaced: {enabled: bool, style: '4x3'|'1x1'|'circle'}.",
    example: { enabled: true, style: "4x3" },
  },
  "sort-by": {
    description: "Sort criterion (depends on chart type, e.g. 'end', 'start', 'difference', 'change').",
  },
  "reverse-order": { description: "Reverse the order of bars/rows." },
  // ---- lines
  lines: {
    description:
      "Per-line styling keyed by column name: {'<column>': {width: 'style0'(2px)|'style1'(3px)|'style2'(4px)|'style3'(1px)|'invisible', dash: 'style1' (dotted)|'style2' (short dashes)|'style3' (long dashes), connectMissingPoints (draw across empty cells), repeat: {enabled, color, dash, width, showInLegend} (multiple-lines: the line in every panel), interpolation, symbols: {enabled, shape, style, on: 'every'|'last'|'first'|'both', size}, valueLabels: {enabled, first, last, maxInnerLabels, lastValueOutside}, directLabel, colorKey}}.",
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
  "show-value-labels": {
    description:
      "Show value labels (bars, dot/range/arrow plots). Column charts use valueLabels.show instead.",
  },
  "value-label-alignment": { description: "Value label position for bars.", values: ["left", "right"] },
  "label-alignment": {
    description: "Category label alignment. 'direct' (range/arrow plots) puts labels next to the ranges.",
    values: ["left", "right", "direct"],
  },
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
  "value-label-mode": {
    description: "Stacked bars: 'diverging' centers the bars on a neutral category (Likert scales).",
    values: ["left", "diverging"],
  },
  "totals-labels": { description: "Stacked bars: show the row total next to each bar." },
  "totals-labels-position": {
    description: "Stacked bars: where the total goes.",
    values: ["before", "after"],
  },
  totalsLabels: { description: "Stacked column charts: show the total above each column." },
  "mirror-bars": { description: "Split bars: mirror the first column to the left (population pyramids)." },
  "space-between-cols": { description: "Split bars: gap between the columns in px." },
  "independent-scales": {
    description:
      "Split bars: give every column its own scale (default: one shared scale; independent scales can mislead).",
  },
  overlays: {
    description:
      "Bar/column overlays: [{id, type: 'value' (one column, e.g. a target) | 'range' (from/to columns, e.g. a confidence interval), from: '<column>', to: '<column>' (range only; value overlays use `to`), title, color, opacity (0–1), pattern: 'solid'|'diagonal-up'|'diagonal-down', labelDirectly, showInColorKey}]. Prefer style.overlays.",
  },
  "negative-color": { description: `Color for negative values. ${COLOR}` },
  // ---- columns
  "bar-padding": { description: "Gap between columns in percent of the column width (default 60)." },
  "series-padding": { description: "Grouped columns: gap between the groups in percent." },
  valueLabels: {
    description:
      "Column/line value labels: {enabled, show: 'always'|'hover', placement: 'inside'|'outside'|'below', format, preventOverlap}.",
  },
  categoryLabels: {
    description:
      "Column/line charts: label series directly or in a color key: {enabled, position: 'direct'|'color-key'}.",
  },
  "rotate-labels": { description: "Rotate x-axis labels of column charts ('auto' rotates long labels)." },
  xGridAlignment: {
    description: "Column charts: x labels at the zero line or below the chart.",
    example: "baseline",
  },
  compare: {
    description: "Column charts: compare with a second column (axes.column2): {enabled, differenceLabel}.",
  },
  datasetType: {
    description:
      "Multiple lines: 'wide' = one column per panel, 'grouped' = several lines per panel (axes.groups holds the panel column), 'auto' = Datawrapper decides from the data.",
    values: ["auto", "wide", "grouped"],
  },
  gridLayout: {
    description: "Small multiples: fixed number of panels per row or a minimum panel width.",
    values: ["fixedCount", "minimumWidth"],
  },
  gridColumnCount: { description: "Small multiples: panels per row on desktop (gridLayout 'fixedCount')." },
  gridColumnCountMobile: { description: "Small multiples: panels per row on mobile." },
  gridColumnMinWidth: {
    description: "Small multiples: minimum panel width in px (gridLayout 'minimumWidth').",
  },
  gridRowHeightMode: { description: "Small multiples: panel height mode.", values: ["fixed", "ratio"] },
  gridRowHeightFixed: { description: "Small multiples: panel height in px." },
  gridRowHeightRatio: { description: "Small multiples: panel height as a share of its width." },
  sort: {
    description:
      "Small multiples: sort the panels {enabled, by: 'start'|'end'|'diff'|'change'|'range'|'title', reverse, series}. `series` is the line to sort by when panels have several lines; without it they are not sorted.",
  },
  independentYScales: {
    description:
      "Small multiples: every panel gets its own y scale (turns off custom range, ticks and log). Current form {enabled, rounded, extendToZero (lines only)}; a plain boolean still works.",
  },
  xGridLabelAllColumns: { description: "Small multiples: x-axis labels in every panel." },
  yGridLabelAllColumns: { description: "Small multiples: y-axis labels in every panel." },
  colorPanelTitles: { description: "Small multiples: color panel titles like their line." },
  areaFill: {
    description:
      "Multiple lines with one line per panel: fill below each line {enabled, to, color, opacity, useLineColor, colorNegative}.",
  },
  // ---- dots / ranges / arrows
  "thick-arrows": { description: "Thicker arrows in arrow plots." },
  "range-extent": { description: "Axis extent.", values: ["nice", "custom", "data"] },
  "sort-range": { description: "Sort rows: {enabled, by: 'start'|'end'|'diff'|'change'}." },
  "range-value-labels": {
    description: "Which values range/arrow plots label.",
    values: ["start", "end", "both", "diff", "change"],
  },
  "show-arrow-key": {
    description: "Arrow plots: label the first arrow with the column names (start → end).",
  },
  legendType: { description: "Range plots: 'labelFirstRange' labels the first range instead of a key." },
  "range-color": {
    description: "Range plots: color of the range line.",
    example: "fixed",
  },
  "fixed-range-color": { description: `Range line color with range-color 'fixed'. ${COLOR}` },
  "range-ends": { description: "Range plots: end markers {enabled, shape: 'circle'|'line'}." },
  "highlight-range": { description: "Dot plots: draw the range between the dots." },
  // ---- pies
  slice_order: { description: "Order of slices.", values: ["descending", "ascending", "original"] },
  inside_labels: {
    description:
      "Labels inside the slices: {enabled}. Text/values via label_text_slices / label_values_slices.",
  },
  outside_labels: {
    description: "Labels outside the slices {enabled, edge, color}; turns the color key off.",
  },
  donut_center_label: {
    description:
      "Donut center: {enabled, type: 'total'|'single'|'custom', total_text, single_selected_row, custom_text}.",
  },
  donut_hole_size: { description: "Donut inner radius in % (default 50)." },
  pie_size: { description: "Pie size: {inside_labels: % of width (default 75), outside_labels: %}." },
  group: {
    description:
      "Group slices into 'Other': {num_slices: maximum number of slices (default 5), text: label, color: color of the 'Other' slice (needs color-by-column: true)}.",
  },
  show_percent: { description: "Convert the values to percentages of the total." },
  color_key: {
    description:
      "Pie/donut color key: {enabled, position: 'top'|'bottom'|'left'|'right', stack, label_values}.",
  },
  small_multiples: {
    description:
      "Multiple pies/donuts: {min_col_grid_width, group_value_label: {enabled, type, total_text}}.",
  },
  // ---- scatter
  "x-axis": { description: "Scatter x axis: {range: [min, max], ticks: [], log: bool}." },
  "y-axis": { description: "Scatter y axis: {range: [min, max], ticks: [], log: bool}." },
  "x-pos": { description: "Scatter: x-axis position.", values: ["bottom", "top", "zero", "off"] },
  "y-pos": { description: "Scatter: y-axis position.", values: ["left", "zero", "off"] },
  "x-grid-lines": { description: "Scatter: x grid.", values: ["on", "off", "just-labels", "no-labels"] },
  "y-grid-lines": { description: "Scatter: y grid.", values: ["on", "off", "just-labels", "no-labels"] },
  size: { description: "Scatter: 'dynamic' sizes symbols by axes.size.", values: ["fixed", "dynamic"] },
  shape: {
    description: "Scatter: 'dynamic' shapes symbols by axes.shape (map in `symbol`).",
    values: ["fixed", "dynamic"],
  },
  opacity: { description: "Scatter: symbol opacity (0–1)." },
  outlines: { description: "Scatter: draw symbol outlines (color-outline)." },
  "hover-highlight": { description: "Scatter: fade other colors when hovering a color." },
  "x-format": { description: `X axis label format. ${FORMAT}` },
  "y-format": { description: `Y axis label format. ${FORMAT}` },
  "fixed-size": { description: "Symbol size when no size column is set." },
  "max-size": { description: "Maximum bubble size when sized by a column." },
  "fixed-symbol": {
    description: "Scatter: symbol shape when shape is 'fixed'.",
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
    description: "Trend line method (enable with 'regression': true); 'custom' uses custom-line.",
    values: ["linear", "polynomial-2", "polynomial-3", "exponential", "logarithmic", "power", "custom"],
  },
  regression: { description: "Draw a regression/trend line. Prefer style.trend_line." },
  "custom-line": { description: "Custom trend line: {pt-from: [x, y], pt-to: [x, y], unlimited: bool}." },
  "auto-labels": { description: "Automatically label some points." },
  "add-labels": { description: "Labels to always show: list of label values." },
  "highlight-labeled": { description: "Highlight labeled points." },
  "custom-lines": {
    description:
      "Scatter reference lines/areas, one per line: 'y=50', 'x=2000', 'x1,y1,x2,y2', 3+ points 'x1,y1,x2,y2,x3,y3' for an area, or 'y = 2*x + 1' (also sin/cos/tan; not on date axes). Style flags: '@color:#c71e1d @stroke:#333333 @opacity:0.5 @width:2 @dashed' (or @dotted). Prefer style.custom_lines.",
  },
  tooltip: {
    description:
      "Custom tooltip: {enabled, sticky, title: template, body: template, fields: {}}. Templates use {{ variable }}: the column name lower-cased, spaces → '_', other characters outside a-z/0-9/_ removed ('Einwohner je km²' → einwohner_je_km). Supports FORMAT(), ROUND(), CONCAT(), IF(cond, a, b) or cond ? a : b, and HTML. Links and <details> need sticky: true.",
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
      "Map color scale: {mode: 'continuous'|'discrete'|'categorical', stops (step breaks): 'equidistant'|'quantiles'|'natural'|'pretty'|'custom', customStops: [numbers], stopCount, interpolation (continuous): 'equidistant'|'natural-9'|'quantiles-2'…'quantiles-11', colors: [{color, position}], palette: <theme gradient index>, rangeMin, rangeMax, rangeCenter (diverging), map (categorical), categoryOrder, categoryLabels}. Prefer the `style.color_scale` helper.",
  },
  legends: {
    description:
      "Map legends: {color: {enabled, title, titleEnabled, position: 'above'|'below'|'inside-left-top'|…, orientation, labels: 'ranges'|'ruler'|'custom', customLabels, labelFormat, size, reverse, interactive}, size: {enabled, title, position, type: 'stacked'|'nested'}, pattern: {…}}. Prefer style.legend.",
  },
  "hide-empty-regions": { description: "Hide regions without data (only with mapView 'crop')." },
  mapView: {
    description: "Map extent: 'full' basemap or 'crop' to the regions with data.",
    values: ["full", "crop"],
  },
  zoomable: { description: "Let readers zoom the map." },
  "map-label-format": { description: `Number format in map labels/legend. ${FORMAT}` },
  "max-map-height": { description: "Maximum map height in px." },
  labels: {
    description:
      "Map labels: {enabled, type: 'places' (up to 30 places) | 'column' (choropleth: one label per region from axes.labels), places: [{text, x: lon, y: lat, type, align, inverted}], max}.",
  },
  miniMap: {
    description:
      "Inset map (choropleth/symbol: {enabled, type: 'globe'|'region', position, size, innerBorders}; locator map: {enabled, opt: 'globe', position, size} — region/boundary insets are editor-only and cannot be set via the API). Prefer map.mini_map.",
  },
  patterns: {
    description:
      "Pattern overlay from axes.pattern: {enabled, map: {'<value>': {type, label}}, order, opacity (default 50), colorType}.",
  },
  "symbol-shape": {
    description: "Symbol map shape.",
    values: [
      "circle",
      "square",
      "diamond",
      "hexagon",
      "triangle_up",
      "triangle_down",
      "marker",
      "arrow",
      "spike",
    ],
  },
  "symbol-color": { description: `Symbol color when not colored by a column. ${COLOR}` },
  "symbol-opacity": { description: "Symbol opacity (0–1)." },
  "symbol-stroke": { description: "Symbol outline {enabled, mode: 'fixed'|'same', color, opacity}." },
  "blend-multiply": { description: "Multiply the colors of overlapping symbols." },
  clustering: {
    description:
      "Group nearby symbols: {enabled, type: 'noverlap'|'hexbin', size, gridSize, iterations, tolerance, color, aggregation, aggregationColor, showCount}.",
  },
  "responsive-symbol-size": { description: "Smaller symbols on small screens." },
  // ---- locator
  view: {
    description:
      "Locator map view: {center: [lon, lat], zoom (0–16), height (map height as % of width, e.g. 75), pitch, bearing}. Use `markers` + automatic fitting instead of hand-tuning.",
    example: { center: [13.405, 52.52], zoom: 11, height: 75, pitch: 0, bearing: 0 },
  },
  style: {
    description: "Basemap style.",
    values: ["dw-light", "dw-earth", "dw-white", "dw-white-invert"],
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
      "Per-column table settings keyed by column name: {'<col>': {alignment: 'auto'|'left'|'center'|'right', alignmentVertical, width (share 0–1), fixedWidth, minWidth (px), format (number format), append, prepend, showAsBar, barColor, barColorNegative, barStyle: 'normal'|'slim', barNoBackground, barRangeMin/Max, heatmap: {enabled}, sparkline: {enabled, type: 'line'|'columns', color, colorNeg, height, stroke, area, dotFirst, dotLast, rangeMin, rangeMax, title, format}, replaceFlags, flagStyle: '4x3'|'1x1'|'circle', showOnMobile, showOnDesktop, sortable, style: {bold, italic, underline, color, background, fontSize}, borderLeft, borderRight, customColor, customColorBy, customColorText, customColorBackground}}. Prefer style.table.",
  },
  rows: {
    description:
      "Per-row styling keyed 'row-<index>' (0-based data row): {'row-0': {style: {bold, italic, color, background, fontSize}, sticky, stickTo: 'top', moveRow, moveTo, borderTop, borderBottom, borderTopColor, borderBottomColor, format, overrideFormat}}. moveTo ('top'|'bottom') only moves the row with moveRow: true (verified live). Prefer style.table.rows.",
  },
  heatmap: {
    description:
      "Table heatmap color scale (same structure as colorscale, plus hideValues and valueTooltips); enable per column with columns['<col>'].heatmap = {enabled: true}.",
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
  mobileFallback: { description: "Show a stacked card layout below 450 px width." },
  markdown: {
    description:
      "Render Markdown in cells: **bold**, _italic_, [link](url), ![image](url), ^small^, ~~~ line.",
  },
  mergeEmptyCells: {
    description: "Merge cells with an empty header into the column to their left (double headers).",
  },
  header: {
    description:
      "Header styling: {style: {bold, italic, fontSize, color, background}, borderTop, borderBottom}.",
  },
  legend: {
    description:
      "Table heatmap legend: {enabled, title, titleEnabled, position: 'above'|'below', labels, customLabels, labelFormat}.",
  },
  sharing: { description: "Social sharing buttons: {enabled}." },
};

/** Keys that mean something else in one chart type than KEY_DOCS says. */
const TYPE_KEY_DOCS: Record<string, Record<string, KeyDoc>> = {
  "election-donut-chart": {
    "donut-shape": {
      description:
        "Election donut: 'extended-arc' (default, wider than a half circle) or 'semicircle' (flat bottom).",
    },
    majorityLine: {
      description:
        "Election donut: line at the seats for an absolute majority (half of all seats + 1, computed) {enabled, label, showLabel, showValue}.",
    },
  },
};

export function keyDoc(key: string, typeId?: string): KeyDoc | undefined {
  return (typeId ? TYPE_KEY_DOCS[typeId]?.[key] : undefined) ?? KEY_DOCS[key];
}

/** Whether `key` of this type has its own meaning, so related types must not inherit it. */
export function isTypeOnlyKey(key: string, typeId: string): boolean {
  return !!TYPE_KEY_DOCS[typeId]?.[key];
}
