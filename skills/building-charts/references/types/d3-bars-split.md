# Split bars (`d3-bars-split`)

Comparing several values per category in separate columns of bars (each column has its own scale).

**Data:** First column: labels. Further columns: one numeric column per split.

```
Party,Men,Women
A,34,29
B,21,27
C,12,15
```

## Column roles (`metadata.axes`)

| Role | Accepts | Multiple | Optional |
|---|---|---|---|
| `bars-multiple` | number | yes | no |
| `colors` | text, date | no | yes |
| `groups` | text | no | yes |
| `labels` | text, date | no | no |

## `metadata.visualize` options

Defaults are Datawrapper's own; "Values" lists valid or commonly used values. Prefer the semantic `style` field of create_chart where it covers an option.

| Key | Type | Default | Values | Description |
|---|---|---|---|---|
| `background` | boolean | `true` |  | Draw a light background bar behind each bar (good for percentages). |
| `base-color` | number \| string | `0` |  | Default color of all bars/lines/symbols. Color as hex string ('#c71e1d') or integer index into the theme palette (0 = first palette color). |
| `color-by-column` | boolean | `false` |  | Color bars by a category column (set axes.colors to the column). |
| `color-category` | object | `{"map":{},"categoryLabels":{},"categoryOrder":[]}` |  | Per-series/category colors: {map: {'<series or category>': '#hex'}, categoryLabels, categoryOrder, excludeFromKey}. Use the exact column header or category value as key. |
| `custom-area-fills` | array |  |  | Fill the area between two lines (or a line and the zero line): [{from: '<column>', to: '<column>' \| '--zero-baseline--', color, opacity (0–1), useMixedColors, colorNegative, interpolation}]. |
| `custom-range` | array | `["",""]` |  | Value axis range [min, max] for bar charts; '' = auto. |
| `dark-mode-invert` | boolean |  |  | Automatically adapt custom colors for dark mode. |
| `group-by-column` | boolean | `false` |  | Group bars by a column (set axes.groups). |
| `highlighted-series` | array |  |  | Series (column names) to highlight; all others are drawn in grey. Great for focusing on 1–3 lines. |
| `highlighted-values` | array |  |  | Category values (row labels) to highlight in bar/column charts. |
| `label-alignment` | string | `"left"` | `left`, `right` | Category label alignment. |
| `range-annotations` | array | `[]` |  | Highlighted x/y ranges or reference lines. Prefer the `annotations` helper. Range annotations carry no text — pair them with a text annotation. |
| `replace-flags` | object | `{"enabled":false,"style":"4x3"}` |  | Replace country names/codes in labels with flag icons: {enabled: bool, style: '4x3'\|'1x1'\|'circle'}. |
| `reverse-order` | boolean | `false` |  | Reverse the order of bars/rows. |
| `rules` | boolean | `false` |  | Draw separator rules between bars. |
| `show-color-key` | boolean | `false` |  | Show a color legend (key) above the chart. |
| `show-group-labels` | boolean | `true` |  | Show group headings when bars are grouped. |
| `show-value-labels` | boolean | `true` |  | Show value labels (bars: boolean; columns: 'always'\|'hover'\|'off'). |
| `sort-bars` | boolean | `false` |  | Sort bars by value (descending). Recommended unless categories have a natural order. |
| `stack-color-legend` | boolean | `false` |  | Stack legend items vertically instead of inline. |
| `text-annotations` | array | `[]` |  | Text labels placed on the chart. Prefer the create/update `annotations` helper — it fills required defaults. Arrays are replaced as a whole on PATCH. |
| `thick` | boolean | `false` |  | Thicker bars. |
| `tick-position` | string | `"top"` | `top`, `bottom` | Axis tick position. |
| `value-label-alignment` | string | `"left"` | `left`, `right` | Value label position for bars. |
| `value-label-format` | string | `"0,0.[00]"` | `0,0.[00]`, `0%`, `0`, `0.0%`, `0.0`, `0.[0]%` | Format of value labels. numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `custom-range-x` | array |  |  | X axis range as [min, max]; '' for automatic. |
| `custom-range-y` | array |  |  | Y axis range as [min, max]; use '' for automatic, e.g. [0, ''] to start at zero. |
| `custom-ticks-x` | string |  |  | Comma-separated explicit x ticks (numbers or dates). Empty = automatic. |
| `custom-ticks-y` | string |  |  | Comma-separated explicit y ticks, e.g. '0,25,50,75,100'. Empty = automatic. |
| `show-tooltips` | boolean |  |  | Show tooltips on hover. |
| `x-grid` | string |  | `on`, `off`, `ticks` | Vertical grid lines / ticks. |
| `y-grid` | string |  | `on`, `off`, `ticks` | Horizontal grid lines. |
| `y-grid-format` | string |  | `auto` | Y axis label format ('auto' or numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'.) |
| `y-grid-label-align` | string |  | `left`, `right` | Alignment of y axis labels. |
| `y-grid-labels` | string |  | `auto`, `inside`, `outside`, `off` | Where y axis labels sit. |
| `block-labels` | boolean |  |  | Put category labels on their own line above the bar (good for long labels). |
| `connector-lines` | boolean |  |  | Draw connector lines from line ends to their labels. |
| `custom-grid-lines` | string |  |  | Comma-separated values where vertical grid lines are drawn. |
| `interpolation` | string |  | `linear`, `monotone-x`, `step`, `step-after`, `step-before`, `cardinal`, `natural` | Line curve. |
| `label-colors` | boolean |  |  | Color line/direct labels like their series. |
| `scale-y` | string |  | `linear`, `log` | Y axis scale. |
| `x-grid-format` | string |  | `auto` | X axis label format ('auto' or format string). numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `y-grid-subdivide` | boolean |  |  | Allow intermediate grid lines between ticks. |
| `plotHeightFixed` | number |  |  | Plot height in px when plotHeightMode = 'fixed'. |
| `plotHeightMode` | string |  | `fixed`, `ratio` | How the plot height is determined. |
| `plotHeightRatio` | number |  |  | Plot height as ratio of width when plotHeightMode = 'ratio' (0.5 = half as high as wide). |
| `lines` | object |  |  | Per-line styling keyed by column name: {'<column>': {width: 'style0'(2px)\|'style1'(3px)\|'style2'(4px)\|'style3'(1px)\|'invisible', dash: 'style1'\|'style2'\|'style3', interpolation, symbols: {enabled, shape, style, on: 'every'\|'last'\|'first', size}, valueLabels: {enabled, first, last}, directLabel, colorKey}}. |
| `show-category-labels` | boolean |  |  | Show category labels. |
| `swap-labels` | boolean |  |  | Swap category and value label positions. |
| `value-label-colors` | boolean |  |  | Color value labels like their series. |
| `range-extent` | string |  | `nice`, `custom`, `data` | Axis extent. |
| `thick-arrows` | boolean |  |  | Thicker arrows in arrow plots. |
| `sort-by` | string |  | `first` | Sort criterion (depends on chart type, e.g. 'end', 'start', 'difference', 'change'). |
| `bar-padding` | number |  |  | Gap between columns in percent (0–100). |
| `value-label-mode` | string |  | `left`, `diverging` | Where stacked-bar value labels go. |
| `stack-percentages` | boolean |  |  | Show stacked bars as percentages of the row total. |
| `range-value-labels` | string |  | `start` | Which value labels to show on ranges/arrows (e.g. 'both', 'start', 'end', 'none'). |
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
| `stack-to-100` | boolean |  |  | Stack areas to 100% (shares). |
| `striped` | boolean |  |  | Zebra-striped rows. |
| `area-opacity` | number |  |  | Opacity of areas (0–1). |
| `area-separator-lines` | boolean |  |  | Draw separator lines between stacked areas. |
| `sort-areas` | string |  | `keep`, `asc`, `desc` | Area order. |
| `stack-areas` | boolean |  |  | Stack the areas on top of each other. |
| `add-labels` | array |  |  | Labels to always show: list of label values. |
| `auto-labels` | boolean |  |  | Automatically label some points. |
| `custom-lines` | string |  |  | Reference lines, one per line: 'x1,y1,x2,y2' (e.g. '0,0,100,100' for a diagonal). |
| `fixed-size` | number |  |  | Symbol size when no size column is set. |
| `highlight-labeled` | boolean |  |  | Highlight labeled points. |
| `max-size` | number |  |  | Maximum bubble size when sized by a column. |
| `regression` | boolean |  |  | Draw a regression/trend line. |
| `regression-method` | string |  | `linear`, `quadratic`, `cubic`, `exponential`, `logarithmic`, `power` | Trend line method (enable with 'regression': true). |
| `tooltip` | object |  |  | Custom tooltip: {enabled, sticky, title: template, body: template, fields: {}}. Templates use {{ column_name }} with column names lower-cased and non-alphanumerics replaced by '_'. Supports FORMAT(), ROUND(), IF() and HTML. |
| `x-format` | string |  | `auto` | X axis label format. numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `y-format` | string |  | `auto` | Y axis label format. numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `compact-group-labels` | boolean | `false` |  |  |
| `date-label-format` | string | `"YYYY"` | `YYYY` |  |
| `independent-scales` | boolean | `false` |  |  |
| `mirror-bars` | boolean | `false` |  |  |
| `overlays` | array |  |  |  |
| `space-between-cols` | number | `10` |  |  |
| `negativeColor` | object |  |  |  |
| `chart-type-set` | boolean |  |  |  |
| `force-grid` | boolean |  |  |  |
| `label-margin` | number |  |  |  |
| `value-label-visibility` | string |  | `always` |  |
| `rotate-labels` | string |  | `auto` |  |
| `valueLabels` | object |  |  |  |
| `xGridAlignment` | string |  | `baseline` |  |
| `colorPanelTitles` | boolean |  |  |  |
| `gridColumnCount` | number |  |  |  |
| `gridColumnCountMobile` | number |  |  |  |
| `gridColumnMinWidth` | number |  |  |  |
| `gridLayout` | string |  | `fixedCount` |  |
| `gridRowHeightFixed` | number |  |  |  |
| `gridRowHeightMode` | string |  | `fixed`, `ratio` |  |
| `gridRowHeightRatio` | number |  |  |  |
| `independentYScales` | boolean |  |  |  |
| `independentYScalesRounded` | boolean |  |  |  |
| `panels` | object |  |  |  |
| `panelSortIndexes` | object |  |  |  |
| `sort` | object |  |  |  |
| `syncMultipleTooltips` | boolean |  |  |  |
| `xGridLabelAllColumns` | boolean |  |  |  |
| `yGridLabelAllColumns` | boolean |  |  |  |
| `highlights` | array |  |  |  |
| `x-grid-labels` | string |  | `on` |  |
| `reverse-color-legend` | boolean |  |  |  |
| `sort-values` | boolean |  |  |  |
| `totals-labels` | boolean |  |  |  |
| `totals-labels-position` | string |  | `before` |  |
| `absolute-scale` | boolean |  |  |  |
| `category` | string |  | `direct` |  |
| `categoryLabels` | object |  |  |  |
| `color-key` | boolean |  |  |  |
| `custom-ticks` | string |  |  |  |
| `grid-lines` | string |  | `show` |  |
| `grid-lines-x` | object |  |  |  |
| `label-space` | number |  |  |  |
| `series-padding` | number |  |  |  |
| `totalsLabels` | boolean |  |  |  |
| `yAxisLabels` | object |  |  |  |
| `base-color2` | number |  |  |  |
| `label_text_slices` | boolean |  |  |  |
| `label_values_slices` | boolean |  |  |  |
| `inside_labels` | object |  |  |  |
| `outside_labels` | object |  |  |  |
| `color_key` | object |  |  |  |
| `donut_center_label` | object |  |  |  |
| `donut_hole_size` | number |  |  |  |
| `group` | object |  |  |  |
| `pie_size` | object |  |  |  |
| `show_percent` | boolean |  |  |  |
| `slice_order` | string |  | `descending` |  |
| `small_multiples` | object |  |  |  |
| `rotation_angle` | number |  |  |  |
| `compare` | object |  |  |  |
| `disable-tabs` | boolean |  |  |  |
| `sort-range` | object |  |  |  |
| `areaFill` | object |  |  |  |
| `firstRowIsHeader` | boolean |  |  |  |
| `highlight-range` | boolean |  |  |  |
| `mergeEmptyCells` | boolean |  |  |  |
| `showHeader` | boolean |  |  |  |
| `symbols` | object |  |  |  |
| `area-separator-color` | number |  |  |  |
| `fixed-range-color` | string |  | `#cccccc` |  |
| `range-color` | string |  | `fixed` |  |
| `range-ends` | object |  |  |  |
| `color-outline` | string |  | `#fff` |  |
| `fixed-symbol` | string |  | `symbolCircle` |  |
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
| `x-grid-lines` | string |  | `on` |  |
| `x-pos` | string |  | `bottom` |  |
| `y-axis` | object |  |  |  |
| `y-grid-lines` | string |  | `on` |  |
| `y-pos` | string |  | `left` |  |
| `custom-colors` |  |  |  |  |

_Generated from Datawrapper's defaultMetadata and 3000 public charts (2026-11-29)._
