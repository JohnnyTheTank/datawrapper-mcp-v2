# Dot plot (`d3-dot-plot`)

Comparing two or more values per category on one shared scale (e.g. men vs. women, 2010 vs. 2020).

**Data:** First column: labels. Two or more numeric columns.

```
Country,2010,2020
Germany,71,75
France,68,74
```

## Column roles (`metadata.axes`)

| Role | Accepts | Multiple | Optional |
|---|---|---|---|
| `dots-multiple` | number, date | yes | no |
| `groups` | text | no | yes |
| `labels` | text, date | no | no |

## `metadata.visualize` options

Defaults are Datawrapper's own; "Values" lists valid or commonly used values. Prefer the semantic `style` field of create_chart where it covers an option.

| Key | Type | Default | Values | Description |
|---|---|---|---|---|
| `dark-mode-invert` | boolean |  |  | Automatically adapt custom colors for dark mode. |
| `highlighted-series` | array |  |  | Series (column names) to highlight; all others are drawn in grey. Great for focusing on 1–3 lines. |
| `highlighted-values` | array |  |  | Category values (row labels) to highlight in bar/column charts. |
| `show-color-key` | boolean | `false` |  | Show a color legend (key) above the chart. |
| `base-color` | number \| string | `0` |  | Default color of all bars/lines/symbols. Color as hex string ('#c71e1d') or integer index into the theme palette (0 = first palette color). |
| `color-by-column` | boolean | `false` |  | Color bars by a category column (set axes.colors to the column). |
| `color-category` | object | `{"map":{},"categoryLabels":{},"categoryOrder":[]}` |  | Per-series/category colors: {map: {'<series or category>': '#hex'}, categoryLabels, categoryOrder, excludeFromKey}. Use the exact column header or category value as key. |
| `custom-area-fills` | array |  |  | Fill the area between two lines (or a line and the zero line): [{from: '<column>', to: '<column>' \| '--zero-baseline--', color, opacity (0–1), useMixedColors, colorNegative, interpolation}]. |
| `custom-grid-lines` | string | `""` |  | Comma-separated values where vertical grid lines are drawn. |
| `custom-range` | array | `["",""]` |  | Value axis range [min, max] for bar charts; '' = auto. |
| `group-by-column` | boolean | `false` |  | Group bars by a column (set axes.groups). |
| `label-alignment` | string | `"left"` | `left`, `right` | Category label alignment. |
| `range-annotations` | array | `[]` |  | Highlighted x/y ranges or reference lines. Prefer the `annotations` helper. Range annotations carry no text — pair them with a text annotation. |
| `range-extent` | string | `"nice"` | `nice`, `custom`, `data` | Axis extent. |
| `replace-flags` | object | `{"enabled":false,"style":"4x3"}` |  | Replace country names/codes in labels with flag icons: {enabled: bool, style: '4x3'\|'1x1'\|'circle'}. |
| `reverse-order` | boolean | `false` |  | Reverse the order of bars/rows. |
| `show-group-labels` | boolean | `true` |  | Show group headings when bars are grouped. |
| `show-value-labels` | boolean | `true` |  | Show value labels (bars: boolean; columns: 'always'\|'hover'\|'off'). |
| `stack-color-legend` | boolean | `false` |  | Stack legend items vertically instead of inline. |
| `text-annotations` | array | `[]` |  | Text labels placed on the chart. Prefer the create/update `annotations` helper — it fills required defaults. Arrays are replaced as a whole on PATCH. |
| `tick-position` | string | `"top"` | `top`, `bottom` | Axis tick position. |
| `value-label-format` | string | `"0,0.[00]"` | `0,0.[00]`, `0` | Format of value labels. numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `interpolation` | string |  | `linear`, `monotone-x`, `step`, `step-after`, `step-before`, `cardinal`, `natural` | Line curve. |
| `scale-y` | string |  | `linear`, `log` | Y axis scale. |
| `show-tooltips` | boolean |  |  | Show tooltips on hover. |
| `x-grid` | string |  | `on`, `off`, `ticks` | Vertical grid lines / ticks. |
| `y-grid` | string |  | `on`, `off`, `ticks` | Horizontal grid lines. |
| `y-grid-format` | string |  | `auto`, `0,0.[00]` | Y axis label format ('auto' or numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'.) |
| `y-grid-label-align` | string |  | `left`, `right` | Alignment of y axis labels. |
| `y-grid-labels` | string |  | `auto`, `inside`, `outside`, `off` | Where y axis labels sit. |
| `custom-range-x` | array |  |  | X axis range as [min, max]; '' for automatic. |
| `custom-range-y` | array |  |  | Y axis range as [min, max]; use '' for automatic, e.g. [0, ''] to start at zero. |
| `custom-ticks-x` | string |  |  | Comma-separated explicit x ticks (numbers or dates). Empty = automatic. |
| `custom-ticks-y` | string |  |  | Comma-separated explicit y ticks, e.g. '0,25,50,75,100'. Empty = automatic. |
| `lines` | object |  |  | Per-line styling keyed by column name: {'<column>': {width: 'style0'(2px)\|'style1'(3px)\|'style2'(4px)\|'style3'(1px)\|'invisible', dash: 'style1'\|'style2'\|'style3', interpolation, symbols: {enabled, shape, style, on: 'every'\|'last'\|'first', size}, valueLabels: {enabled, first, last}, directLabel, colorKey}}. |
| `plotHeightFixed` | number |  |  | Plot height in px when plotHeightMode = 'fixed'. |
| `plotHeightMode` | string |  | `fixed`, `ratio` | How the plot height is determined. |
| `plotHeightRatio` | number |  |  | Plot height as ratio of width when plotHeightMode = 'ratio' (0.5 = half as high as wide). |
| `sort-bars` | boolean |  |  | Sort bars by value (descending). Recommended unless categories have a natural order. |
| `thick-arrows` | boolean |  |  | Thicker arrows in arrow plots. |
| `x-grid-format` | string |  | `auto` | X axis label format ('auto' or format string). numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `y-grid-subdivide` | boolean |  |  | Allow intermediate grid lines between ticks. |
| `label-colors` | boolean |  |  | Color line/direct labels like their series. |
| `sort-by` | string |  |  | Sort criterion (depends on chart type, e.g. 'end', 'start', 'difference', 'change'). |
| `background` | boolean |  |  | Draw a light background bar behind each bar (good for percentages). |
| `block-labels` | boolean |  |  | Put category labels on their own line above the bar (good for long labels). |
| `connector-lines` | boolean |  |  | Draw connector lines from line ends to their labels. |
| `range-value-labels` | string |  | `start` | Which value labels to show on ranges/arrows (e.g. 'both', 'start', 'end', 'none'). |
| `rules` | boolean |  |  | Draw separator rules between bars. |
| `show-category-labels` | boolean |  |  | Show category labels. |
| `swap-labels` | boolean |  |  | Swap category and value label positions. |
| `thick` | boolean |  |  | Thicker bars. |
| `value-label-alignment` | string |  | `left`, `right` | Value label position for bars. |
| `value-label-colors` | boolean |  |  | Color value labels like their series. |
| `bar-padding` | number |  |  | Gap between columns in percent (0–100). |
| `add-labels` | array |  |  | Labels to always show: list of label values. |
| `auto-labels` | boolean |  |  | Automatically label some points. |
| `axis-label-format` | string \| null | `null` | `0` | Axis label format. numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `custom-lines` | string |  |  | Reference lines, one per line: 'x1,y1,x2,y2' (e.g. '0,0,100,100' for a diagonal). |
| `fixed-size` | number |  |  | Symbol size when no size column is set. |
| `highlight-labeled` | boolean |  |  | Highlight labeled points. |
| `max-size` | number |  |  | Maximum bubble size when sized by a column. |
| `regression` | boolean |  |  | Draw a regression/trend line. |
| `regression-method` | string |  | `linear`, `quadratic`, `cubic`, `exponential`, `logarithmic`, `power` | Trend line method (enable with 'regression': true). |
| `tooltip` | object |  |  | Custom tooltip: {enabled, sticky, title: template, body: template, fields: {}}. Templates use {{ column_name }} with column names lower-cased and non-alphanumerics replaced by '_'. Supports FORMAT(), ROUND(), IF() and HTML. |
| `x-format` | string |  | `auto` | X axis label format. numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `y-format` | string |  | `auto` | Y axis label format. numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `columns` | object |  |  | Per-column table settings keyed by column name: {'<col>': {align, width, fixedWidth, format (number format), showAsBar (mini bar), barColor, barRangeMin/Max, heatmap (bool), sparkline: {enabled, type, color}, flagStyle, append, prepend, style: {bold, italic, color, background, fontSize}, sortable, compactMode, hideOnMobile, title, borderLeft}}. |
| `firstColumnIsSticky` | boolean |  |  | Keep the first column visible when scrolling horizontally. |
| `header` | object |  |  | Header styling: {style: {bold, italic, fontSize, color, background}, borderTop, borderBottom}. |
| `heatmap` | object |  |  | Table heatmap color scale (same structure as colorscale); enable per column with columns['<col>'].heatmap = true. |
| `legend` | object |  |  | Heatmap legend for tables. |
| `markdown` | boolean |  |  | Render markdown (bold, links, images) in cells. |
| `mobileFallback` | boolean |  |  | Show a stacked card layout on mobile. |
| `pagination` | object |  |  | {enabled, position: 'top'\|'bottom'}. |
| `perPage` | number |  |  | Rows per page when pagination is enabled. |
| `rows` | object |  |  | Per-row styling keyed by row index: {'<index>': {style: {bold, color, background}, sticky, borderBottom}}. |
| `searchable` | boolean |  |  | Show a search box above the table. |
| `showRank` | boolean |  |  | Show a rank number column. |
| `sortDirection` | string |  | `asc`, `desc` | Initial sort direction. |
| `sortTable` | boolean |  |  | Sort the table initially by sortBy. |
| `striped` | boolean |  |  | Zebra-striped rows. |
| `date-label-format` | string | `"YYYY"` | `YYYY` |  |
| `highlight-range` | boolean | `false` |  |  |
| `overlays` | array |  |  |  |
| `chart-type-set` | boolean |  |  |  |
| `negativeColor` | object |  |  |  |
| `label-margin` | number |  |  |  |
| `compact-group-labels` | boolean |  |  |  |
| `force-grid` | boolean |  |  |  |
| `sort-range` | object \| boolean |  |  |  |
| `value-label-visibility` | string |  | `always` |  |
| `base-color2` | number \| string |  |  |  |
| `fixed-range-color` | string |  | `#cccccc` |  |
| `range-color` | string |  | `fixed` |  |
| `range-ends` | object |  |  |  |
| `sort-values` | boolean |  |  |  |
| `absolute-scale` | boolean |  |  |  |
| `color-key` | boolean |  |  |  |
| `custom-ticks` | string |  |  |  |
| `grid-lines` | string |  | `show` |  |
| `grid-lines-x` | object |  |  |  |
| `rotate-labels` | string |  | `auto` |  |
| `series-padding` | number |  |  |  |
| `valueLabels` | object |  |  |  |
| `xGridAlignment` | string |  | `baseline` |  |
| `yAxisLabels` | object |  |  |  |
| `category` | string |  | `direct` |  |
| `categoryLabels` | object |  |  |  |
| `colorPanelTitles` | boolean |  |  |  |
| `gridColumnCount` | number |  |  |  |
| `gridColumnCountMobile` | number |  |  |  |
| `gridColumnMinWidth` | number |  |  |  |
| `gridLayout` | string |  | `fixedCount` |  |
| `gridRowHeightFixed` | number |  |  |  |
| `gridRowHeightMode` | string |  | `fixed` |  |
| `gridRowHeightRatio` | number |  |  |  |
| `independentYScales` | boolean |  |  |  |
| `independentYScalesRounded` | boolean |  |  |  |
| `label-space` | number |  |  |  |
| `panels` | object |  |  |  |
| `panelSortIndexes` | object |  |  |  |
| `reverse-color-legend` | boolean |  |  |  |
| `sort` | object |  |  |  |
| `syncMultipleTooltips` | boolean |  |  |  |
| `totalsLabels` | boolean |  |  |  |
| `xGridLabelAllColumns` | boolean |  |  |  |
| `yGridLabelAllColumns` | boolean |  |  |  |
| `color-outline` | string |  | `#fff` |  |
| `fixed-symbol` | string |  | `symbolCircle` |  |
| `highlights` | array |  |  |  |
| `hover-highlight` | boolean |  |  |  |
| `label-format` | string |  | `auto` |  |
| `legend-offset-x` | number |  |  |  |
| `legend-offset-y` | number |  |  |  |
| `opacity` | number |  |  |  |
| `outlines` | boolean |  |  |  |
| `responsive-symbol-size` | boolean |  |  |  |
| `shape` | string |  | `fixed` |  |
| `shape-size-version` | number |  |  |  |
| `show-size-legend` | boolean |  |  |  |
| `size` | string |  | `fixed` |  |
| `size-legend-label-format` | string |  | `auto` |  |
| `size-legend-label-position` | string |  | `right` |  |
| `size-legend-position` | string |  | `above` |  |
| `size-legend-title-enabled` | boolean |  |  |  |
| `size-legend-title-position` | string |  | `left` |  |
| `size-legend-title-width` | number |  |  |  |
| `size-legend-type` | string |  | `stacked` |  |
| `size-legend-values-setting` | string |  | `auto` |  |
| `symbol` | object |  |  |  |
| `x-axis` | object |  |  |  |
| `x-grid-labels` | string |  | `on` |  |
| `x-grid-lines` | string |  | `on` |  |
| `x-pos` | string |  | `bottom` |  |
| `y-axis` | object |  |  |  |
| `y-grid-lines` | string |  | `on` |  |
| `y-pos` | string |  | `left` |  |
| `firstRowIsHeader` | boolean |  |  |  |
| `legendType` | string |  | `labelFirstRange` |  |
| `mergeEmptyCells` | boolean |  |  |  |
| `showHeader` | boolean |  |  |  |
| `custom-colors` | object |  |  |  |

_Generated from Datawrapper's defaultMetadata and 3000 public charts (2026-11-29)._
