# Multiple pies (`d3-multiple-pies`)

Comparing composition across a few groups, one pie per row.

**Data:** First column: group labels (one pie each). Further numeric columns: the slices.

```
Year,Yes,No
2010,40,60
2020,55,45
```

## Column roles (`metadata.axes`)

| Role | Accepts | Multiple | Optional |
|---|---|---|---|
| `labels` | text, date | no | no |
| `slices` | number | yes | no |

## `metadata.visualize` options

Defaults are Datawrapper's own; "Values" lists valid or commonly used values. Prefer the semantic `style` field of create_chart where it covers an option.

| Key | Type | Default | Values | Description |
|---|---|---|---|---|
| `base-color` | number \| string | `0` |  | Default color of all bars/lines/symbols. Color as hex string ('#c71e1d') or integer index into the theme palette (0 = first palette color). |
| `color-by-column` | boolean | `false` |  | Color bars by a category column (set axes.colors to the column). |
| `color-category` | object | `{"map":{},"categoryLabels":{}}` |  | Per-series/category colors: {map: {'<series or category>': '#hex'}, categoryLabels, categoryOrder, excludeFromKey}. Use the exact column header or category value as key. |
| `connector-lines` | boolean |  |  | Draw connector lines from line ends to their labels. |
| `custom-area-fills` | array |  |  | Fill the area between two lines (or a line and the zero line): [{from: '<column>', to: '<column>' \| '--zero-baseline--', color, opacity (0–1), useMixedColors, colorNegative, interpolation}]. |
| `custom-range-x` | array |  |  | X axis range as [min, max]; '' for automatic. |
| `custom-range-y` | array |  |  | Y axis range as [min, max]; use '' for automatic, e.g. [0, ''] to start at zero. |
| `custom-ticks-x` | string |  |  | Comma-separated explicit x ticks (numbers or dates). Empty = automatic. |
| `custom-ticks-y` | string |  |  | Comma-separated explicit y ticks, e.g. '0,25,50,75,100'. Empty = automatic. |
| `dark-mode-invert` | boolean |  |  | Automatically adapt custom colors for dark mode. |
| `highlighted-series` | array |  |  | Series (column names) to highlight; all others are drawn in grey. Great for focusing on 1–3 lines. |
| `highlighted-values` | array |  |  | Category values (row labels) to highlight in bar/column charts. |
| `interpolation` | string |  | `linear`, `monotone-x`, `step`, `step-after`, `step-before`, `cardinal`, `natural` | Line curve. |
| `label-colors` | boolean |  |  | Color line/direct labels like their series. |
| `range-annotations` | array |  |  | Highlighted x/y ranges or reference lines. Prefer the `annotations` helper. Range annotations carry no text — pair them with a text annotation. |
| `scale-y` | string |  | `linear`, `log` | Y axis scale. |
| `show-tooltips` | boolean |  |  | Show tooltips on hover. |
| `text-annotations` | array |  |  | Text labels placed on the chart. Prefer the create/update `annotations` helper — it fills required defaults. Arrays are replaced as a whole on PATCH. |
| `value-label-format` | string | `"0,0.[00]"` | `0,0.[00]` | Format of value labels. numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `x-grid` | string |  | `on`, `off`, `ticks` | Vertical grid lines / ticks. |
| `y-grid` | string |  | `on`, `off`, `ticks` | Horizontal grid lines. |
| `y-grid-format` | string |  | `auto` | Y axis label format ('auto' or numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'.) |
| `y-grid-label-align` | string |  | `left`, `right` | Alignment of y axis labels. |
| `y-grid-labels` | string |  | `auto`, `inside`, `outside`, `off` | Where y axis labels sit. |
| `y-grid-subdivide` | boolean |  |  | Allow intermediate grid lines between ticks. |
| `lines` | object |  |  | Per-line styling keyed by column name: {'<column>': {width: 'style0'(2px)\|'style1'(3px)\|'style2'(4px)\|'style3'(1px)\|'invisible', dash: 'style1'\|'style2'\|'style3', interpolation, symbols: {enabled, shape, style, on: 'every'\|'last'\|'first', size}, valueLabels: {enabled, first, last}, directLabel, colorKey}}. |
| `plotHeightFixed` | number |  |  | Plot height in px when plotHeightMode = 'fixed'. |
| `plotHeightMode` | string |  | `fixed`, `ratio` | How the plot height is determined. |
| `plotHeightRatio` | number |  |  | Plot height as ratio of width when plotHeightMode = 'ratio' (0.5 = half as high as wide). |
| `value-label-colors` | boolean |  |  | Color value labels like their series. |
| `x-grid-format` | string |  | `auto` | X axis label format ('auto' or format string). numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `show-color-key` | boolean |  |  | Show a color legend (key) above the chart. |
| `stack-color-legend` | boolean |  |  | Stack legend items vertically instead of inline. |
| `background` | boolean |  |  | Draw a light background bar behind each bar (good for percentages). |
| `block-labels` | boolean |  |  | Put category labels on their own line above the bar (good for long labels). |
| `custom-grid-lines` | string |  |  | Comma-separated values where vertical grid lines are drawn. |
| `custom-range` | array |  |  | Value axis range [min, max] for bar charts; '' = auto. |
| `group-by-column` | boolean |  |  | Group bars by a column (set axes.groups). |
| `label-alignment` | string |  | `left`, `right` | Category label alignment. |
| `replace-flags` | object |  |  | Replace country names/codes in labels with flag icons: {enabled: bool, style: '4x3'\|'1x1'\|'circle'}. |
| `reverse-order` | boolean |  |  | Reverse the order of bars/rows. |
| `rules` | boolean |  |  | Draw separator rules between bars. |
| `show-category-labels` | boolean |  |  | Show category labels. |
| `show-group-labels` | boolean |  |  | Show group headings when bars are grouped. |
| `show-value-labels` | boolean |  |  | Show value labels (bars: boolean; columns: 'always'\|'hover'\|'off'). |
| `sort-bars` | boolean |  |  | Sort bars by value (descending). Recommended unless categories have a natural order. |
| `swap-labels` | boolean |  |  | Swap category and value label positions. |
| `thick` | boolean |  |  | Thicker bars. |
| `tick-position` | string |  | `top`, `bottom` | Axis tick position. |
| `value-label-alignment` | string |  | `left`, `right` | Value label position for bars. |
| `add-labels` | array |  |  | Labels to always show: list of label values. |
| `auto-labels` | boolean |  |  | Automatically label some points. |
| `custom-lines` | string |  |  | Reference lines, one per line: 'x1,y1,x2,y2' (e.g. '0,0,100,100' for a diagonal). |
| `fixed-size` | number |  |  | Symbol size when no size column is set. |
| `highlight-labeled` | boolean |  |  | Highlight labeled points. |
| `max-size` | number |  |  | Maximum bubble size when sized by a column. |
| `range-extent` | string |  | `nice`, `custom`, `data` | Axis extent. |
| `regression` | boolean |  |  | Draw a regression/trend line. |
| `regression-method` | string |  | `linear`, `quadratic`, `cubic`, `exponential`, `logarithmic`, `power` | Trend line method (enable with 'regression': true). |
| `thick-arrows` | boolean |  |  | Thicker arrows in arrow plots. |
| `tooltip` | object |  |  | Custom tooltip: {enabled, sticky, title: template, body: template, fields: {}}. Templates use {{ column_name }} with column names lower-cased and non-alphanumerics replaced by '_'. Supports FORMAT(), ROUND(), IF() and HTML. |
| `x-format` | string |  | `auto` | X axis label format. numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `y-format` | string |  | `auto` | Y axis label format. numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `chart-type-set` | boolean |  |  |  |
| `color_key` | object | `{"enabled":true,"position":"top","stack":false}` |  |  |
| `donut_center_label` | object |  |  |  |
| `group` | object | `{"num_slices":5,"text":null}` |  |  |
| `inside_labels` | object | `{"enabled":true}` |  |  |
| `label_text_slices` | boolean |  |  |  |
| `label-margin` | number |  |  |  |
| `negativeColor` | object |  |  |  |
| `outside_labels` | object |  |  |  |
| `overlays` | array |  |  |  |
| `pie_size` | object | `{"inside_labels":75}` |  |  |
| `show_percent` | boolean | `false` |  |  |
| `slice_order` | string | `"descending"` | `descending`, `original` |  |
| `small_multiples` | object | `{"min_col_grid_width":120,"group_value_label":{"enabled":false,"typ…` |  |  |
| `label_values_slices` | boolean |  |  |  |
| `donut_hole_size` | number |  |  |  |
| `rotation_angle` | number |  |  |  |
| `sort-values` | boolean |  |  |  |
| `date-label-format` | string |  | `YYYY` |  |
| `force-grid` | boolean |  |  |  |
| `number-format` | string |  | `0,0.[00]` |  |
| `color-outline` | string |  | `#fff` |  |
| `compact-group-labels` | boolean |  |  |  |
| `fixed-symbol` | string |  | `symbolCircle` |  |
| `hover-highlight` | boolean |  |  |  |
| `label-format` | string |  | `auto` |  |
| `legend-offset-x` | number |  |  |  |
| `legend-offset-y` | number |  |  |  |
| `opacity` | number |  |  |  |
| `outlines` | boolean |  |  |  |
| `responsive-symbol-size` | boolean |  |  |  |
| `reverse-color-legend` | boolean |  |  |  |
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
| `value-label-visibility` | string |  | `always` |  |
| `x-axis` | object |  |  |  |
| `x-grid-lines` | string |  | `on` |  |
| `x-pos` | string |  | `bottom` |  |
| `y-axis` | object |  |  |  |
| `y-grid-lines` | string |  | `on` |  |
| `y-pos` | string |  | `left` |  |
| `custom-colors` |  |  |  |  |

_Generated from Datawrapper's defaultMetadata and 3000 public charts (2026-11-29)._
