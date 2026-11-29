# Pie chart (`d3-pies`)

Parts of a whole with 2–5 clearly different shares that sum to 100%.

**Avoid when:** More than ~6 slices or similar-sized slices (use bars).

**Data:** First column: slice labels. Second column: numeric shares.

```
Answer,Share
Yes,62
No,30
Don't know,8
```

## Column roles (`metadata.axes`)

| Role | Accepts | Multiple | Optional |
|---|---|---|---|
| `labels` | text, date | no | no |
| `slices` | number | no | no |

## `metadata.visualize` options

Defaults are Datawrapper's own; "Values" lists valid or commonly used values. Prefer the semantic `style` field of create_chart where it covers an option.

| Key | Type | Default | Values | Description |
|---|---|---|---|---|
| `dark-mode-invert` | boolean |  |  | Automatically adapt custom colors for dark mode. |
| `highlighted-series` | array |  |  | Series (column names) to highlight; all others are drawn in grey. Great for focusing on 1–3 lines. |
| `highlighted-values` | array |  |  | Category values (row labels) to highlight in bar/column charts. |
| `base-color` | number \| string | `0` |  | Default color of all bars/lines/symbols. Color as hex string ('#c71e1d') or integer index into the theme palette (0 = first palette color). |
| `color-by-column` | boolean | `false` |  | Color bars by a category column (set axes.colors to the column). |
| `color-category` | object | `{"map":{},"categoryLabels":{}}` |  | Per-series/category colors: {map: {'<series or category>': '#hex'}, categoryLabels, categoryOrder, excludeFromKey}. Use the exact column header or category value as key. |
| `custom-area-fills` | array |  |  | Fill the area between two lines (or a line and the zero line): [{from: '<column>', to: '<column>' \| '--zero-baseline--', color, opacity (0–1), useMixedColors, colorNegative, interpolation}]. |
| `range-annotations` | array |  |  | Highlighted x/y ranges or reference lines. Prefer the `annotations` helper. Range annotations carry no text — pair them with a text annotation. |
| `text-annotations` | array |  |  | Text labels placed on the chart. Prefer the create/update `annotations` helper — it fills required defaults. Arrays are replaced as a whole on PATCH. |
| `value-label-format` | string | `"0,0.[00]"` | `0,0.[00]`, `0%` | Format of value labels. numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `connector-lines` | boolean |  |  | Draw connector lines from line ends to their labels. |
| `custom-range-x` | array |  |  | X axis range as [min, max]; '' for automatic. |
| `custom-range-y` | array |  |  | Y axis range as [min, max]; use '' for automatic, e.g. [0, ''] to start at zero. |
| `custom-ticks-x` | string |  |  | Comma-separated explicit x ticks (numbers or dates). Empty = automatic. |
| `custom-ticks-y` | string |  |  | Comma-separated explicit y ticks, e.g. '0,25,50,75,100'. Empty = automatic. |
| `interpolation` | string |  | `linear`, `monotone-x`, `step`, `step-after`, `step-before`, `cardinal`, `natural` | Line curve. |
| `label-colors` | boolean |  |  | Color line/direct labels like their series. |
| `lines` | object |  |  | Per-line styling keyed by column name: {'<column>': {width: 'style0'(2px)\|'style1'(3px)\|'style2'(4px)\|'style3'(1px)\|'invisible', dash: 'style1'\|'style2'\|'style3', interpolation, symbols: {enabled, shape, style, on: 'every'\|'last'\|'first', size}, valueLabels: {enabled, first, last}, directLabel, colorKey}}. |
| `plotHeightFixed` | number |  |  | Plot height in px when plotHeightMode = 'fixed'. |
| `plotHeightMode` | string |  | `fixed`, `ratio` | How the plot height is determined. |
| `plotHeightRatio` | number |  |  | Plot height as ratio of width when plotHeightMode = 'ratio' (0.5 = half as high as wide). |
| `scale-y` | string |  | `linear`, `log` | Y axis scale. |
| `show-tooltips` | boolean |  |  | Show tooltips on hover. |
| `value-label-colors` | boolean |  |  | Color value labels like their series. |
| `x-grid` | string |  | `on`, `off`, `ticks` | Vertical grid lines / ticks. |
| `x-grid-format` | string |  | `auto` | X axis label format ('auto' or format string). numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `y-grid` | string |  | `on`, `off`, `ticks` | Horizontal grid lines. |
| `y-grid-format` | string |  | `auto` | Y axis label format ('auto' or numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'.) |
| `y-grid-label-align` | string |  | `left`, `right` | Alignment of y axis labels. |
| `y-grid-labels` | string |  | `auto`, `inside`, `outside`, `off` | Where y axis labels sit. |
| `y-grid-subdivide` | boolean |  |  | Allow intermediate grid lines between ticks. |
| `custom-grid-lines` | string |  |  | Comma-separated values where vertical grid lines are drawn. |
| `custom-range` | array |  |  | Value axis range [min, max] for bar charts; '' = auto. |
| `group-by-column` | boolean |  |  | Group bars by a column (set axes.groups). |
| `label-alignment` | string |  | `left`, `right` | Category label alignment. |
| `range-extent` | string |  | `nice`, `custom`, `data` | Axis extent. |
| `replace-flags` | object |  |  | Replace country names/codes in labels with flag icons: {enabled: bool, style: '4x3'\|'1x1'\|'circle'}. |
| `reverse-order` | boolean |  |  | Reverse the order of bars/rows. |
| `rules` | boolean |  |  | Draw separator rules between bars. |
| `show-color-key` | boolean |  |  | Show a color legend (key) above the chart. |
| `show-group-labels` | boolean |  |  | Show group headings when bars are grouped. |
| `show-value-labels` | boolean |  |  | Show value labels (bars: boolean; columns: 'always'\|'hover'\|'off'). |
| `sort-bars` | boolean |  |  | Sort bars by value (descending). Recommended unless categories have a natural order. |
| `stack-color-legend` | boolean |  |  | Stack legend items vertically instead of inline. |
| `thick` | boolean |  |  | Thicker bars. |
| `tick-position` | string |  | `top`, `bottom` | Axis tick position. |
| `background` | boolean |  |  | Draw a light background bar behind each bar (good for percentages). |
| `block-labels` | boolean |  |  | Put category labels on their own line above the bar (good for long labels). |
| `show-category-labels` | boolean |  |  | Show category labels. |
| `swap-labels` | boolean |  |  | Swap category and value label positions. |
| `value-label-alignment` | string |  | `left`, `right` | Value label position for bars. |
| `thick-arrows` | boolean |  |  | Thicker arrows in arrow plots. |
| `sort-by` | string |  | `first` | Sort criterion (depends on chart type, e.g. 'end', 'start', 'difference', 'change'). |
| `bar-padding` | number |  |  | Gap between columns in percent (0–100). |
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
| `area-opacity` | number |  |  | Opacity of areas (0–1). |
| `area-separator-lines` | boolean |  |  | Draw separator lines between stacked areas. |
| `range-value-labels` | string |  | `start` | Which value labels to show on ranges/arrows (e.g. 'both', 'start', 'end', 'none'). |
| `sort-areas` | string |  | `keep`, `asc`, `desc` | Area order. |
| `stack-areas` | boolean |  |  | Stack the areas on top of each other. |
| `stack-percentages` | boolean |  |  | Show stacked bars as percentages of the row total. |
| `stack-to-100` | boolean |  |  | Stack areas to 100% (shares). |
| `value-label-mode` | string |  | `left`, `diverging` | Where stacked-bar value labels go. |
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
| `columns` | object |  |  | Per-column table settings keyed by column name: {'<col>': {align, width, fixedWidth, format (number format), showAsBar (mini bar), barColor, barRangeMin/Max, heatmap (bool), sparkline: {enabled, type, color}, flagStyle, append, prepend, style: {bold, italic, color, background, fontSize}, sortable, compactMode, hideOnMobile, title, borderLeft}}. |
| `color_key` | object | `{"enabled":true,"position":"top","stack":false,"label_values":false}` |  |  |
| `donut_center_label` | object |  |  |  |
| `group` | object | `{"num_slices":5,"text":null}` |  |  |
| `inside_labels` | object | `{"enabled":true}` |  |  |
| `label_text_slices` | boolean | `true` |  |  |
| `label_values_slices` | boolean | `true` |  |  |
| `negativeColor` | object |  |  |  |
| `outside_labels` | object | `{"enabled":false,"edge":false,"color":false}` |  |  |
| `overlays` | array |  |  |  |
| `pie_size` | object | `{"inside_labels":75,"outside_labels":50}` |  |  |
| `show_percent` | boolean | `false` |  |  |
| `slice_order` | string | `"descending"` | `descending`, `original` |  |
| `small_multiples` | object |  |  |  |
| `chart-type-set` | boolean |  |  |  |
| `donut_hole_size` | number |  |  |  |
| `label-margin` | number |  |  |  |
| `rotation_angle` | number |  |  |  |
| `date-label-format` | string |  | `YYYY` |  |
| `force-grid` | boolean |  |  |  |
| `value-label-visibility` | string |  | `always` |  |
| `compact-group-labels` | boolean |  |  |  |
| `sort-values` | boolean |  |  |  |
| `reverse-color-legend` | boolean |  |  |  |
| `absolute-scale` | boolean |  |  |  |
| `custom-ticks` | string |  |  |  |
| `grid-lines` | string \| boolean |  | `show` |  |
| `grid-lines-x` | object |  |  |  |
| `rotate-labels` | string |  | `auto` |  |
| `valueLabels` | object |  |  |  |
| `xGridAlignment` | string |  | `baseline` |  |
| `yAxisLabels` | object |  |  |  |
| `category` | string |  | `direct` |  |
| `categoryLabels` | object |  |  |  |
| `color-key` | boolean |  |  |  |
| `label-space` | number |  |  |  |
| `series-padding` | number |  |  |  |
| `totalsLabels` | boolean |  |  |  |
| `compare` | object |  |  |  |
| `disable-tabs` | boolean |  |  |  |
| `base-color2` | number \| string |  |  |  |
| `color-outline` | string |  | `#fff` |  |
| `fixed-symbol` | string |  | `symbolCircle` |  |
| `highlight-range` | boolean |  |  |  |
| `hover-highlight` | boolean |  |  |  |
| `independent-scales` | boolean |  |  |  |
| `label-format` | string |  | `auto` |  |
| `legend-offset-x` | number |  |  |  |
| `legend-offset-y` | number |  |  |  |
| `mirror-bars` | boolean |  |  |  |
| `number-format` | string |  | `0,0.[00]` |  |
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
| `space-between-cols` | number |  |  |  |
| `symbol` | object |  |  |  |
| `x-axis` | object |  |  |  |
| `x-grid-lines` | string |  | `on` |  |
| `x-pos` | string |  | `bottom` |  |
| `y-axis` | object |  |  |  |
| `y-grid-lines` | string |  | `on` |  |
| `y-pos` | string |  | `left` |  |
| `area-separator-color` | number |  |  |  |
| `fixed-range-color` | string |  | `#cccccc` |  |
| `range-color` | string |  | `fixed` |  |
| `range-ends` | object |  |  |  |
| `sort-range` | object |  |  |  |
| `totals-labels` | boolean |  |  |  |
| `totals-labels-position` | string |  | `before` |  |
| `firstRowIsHeader` | boolean |  |  |  |
| `mergeEmptyCells` | boolean |  |  |  |
| `showHeader` | boolean |  |  |  |
| `custom-colors` | object |  |  |  |

_Generated from Datawrapper's defaultMetadata and 3000 public charts (2026-11-29)._
