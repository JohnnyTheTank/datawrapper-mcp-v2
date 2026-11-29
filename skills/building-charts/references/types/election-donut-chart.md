# Election donut (`election-donut-chart`)

Seat distribution in a parliament (half donut).

**Data:** First column: party names. Second column: seats.

```
Party,Seats
SPD,206
CDU/CSU,197
Greens,118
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
| `color-category` | object | `{"map":{}}` |  | Per-series/category colors: {map: {'<series or category>': '#hex'}, categoryLabels, categoryOrder, excludeFromKey}. Use the exact column header or category value as key. |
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
| `lines` | object |  |  | Per-line styling keyed by column name: {'<column>': {width: 'style0'(2px)\|'style1'(3px)\|'style2'(4px)\|'style3'(1px)\|'invisible', dash: 'style1'\|'style2'\|'style3', interpolation, symbols: {enabled, shape, style, on: 'every'\|'last'\|'first', size}, valueLabels: {enabled, first, last}, directLabel, colorKey}}. |
| `plotHeightFixed` | number |  |  | Plot height in px when plotHeightMode = 'fixed'. |
| `plotHeightMode` | string |  | `fixed`, `ratio` | How the plot height is determined. |
| `plotHeightRatio` | number |  |  | Plot height as ratio of width when plotHeightMode = 'ratio' (0.5 = half as high as wide). |
| `range-annotations` | array |  |  | Highlighted x/y ranges or reference lines. Prefer the `annotations` helper. Range annotations carry no text — pair them with a text annotation. |
| `scale-y` | string |  | `linear`, `log` | Y axis scale. |
| `show-tooltips` | boolean |  |  | Show tooltips on hover. |
| `text-annotations` | array |  |  | Text labels placed on the chart. Prefer the create/update `annotations` helper — it fills required defaults. Arrays are replaced as a whole on PATCH. |
| `value-label-colors` | boolean |  |  | Color value labels like their series. |
| `x-grid` | string |  | `on`, `off`, `ticks` | Vertical grid lines / ticks. |
| `x-grid-format` | string |  | `auto` | X axis label format ('auto' or format string). numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `y-grid` | string |  | `on`, `off`, `ticks` | Horizontal grid lines. |
| `y-grid-format` | string |  | `auto` | Y axis label format ('auto' or numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'.) |
| `y-grid-label-align` | string |  | `left`, `right` | Alignment of y axis labels. |
| `y-grid-labels` | string |  | `auto`, `inside`, `outside`, `off` | Where y axis labels sit. |
| `y-grid-subdivide` | boolean |  |  | Allow intermediate grid lines between ticks. |
| `color-by-column` | boolean |  |  | Color bars by a category column (set axes.colors to the column). |
| `custom-range` | array |  |  | Value axis range [min, max] for bar charts; '' = auto. |
| `reverse-order` | boolean |  |  | Reverse the order of bars/rows. |
| `show-color-key` | boolean |  |  | Show a color legend (key) above the chart. |
| `stack-color-legend` | boolean |  |  | Stack legend items vertically instead of inline. |
| `value-label-format` | string |  | `0,0.[00]` | Format of value labels. numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `background` | boolean |  |  | Draw a light background bar behind each bar (good for percentages). |
| `block-labels` | boolean |  |  | Put category labels on their own line above the bar (good for long labels). |
| `custom-grid-lines` | string |  |  | Comma-separated values where vertical grid lines are drawn. |
| `group-by-column` | boolean |  |  | Group bars by a column (set axes.groups). |
| `label-alignment` | string |  | `left`, `right` | Category label alignment. |
| `range-extent` | string |  | `nice`, `custom`, `data` | Axis extent. |
| `replace-flags` | object |  |  | Replace country names/codes in labels with flag icons: {enabled: bool, style: '4x3'\|'1x1'\|'circle'}. |
| `rules` | boolean |  |  | Draw separator rules between bars. |
| `show-category-labels` | boolean |  |  | Show category labels. |
| `show-group-labels` | boolean |  |  | Show group headings when bars are grouped. |
| `show-value-labels` | boolean |  |  | Show value labels (bars: boolean; columns: 'always'\|'hover'\|'off'). |
| `sort-bars` | boolean |  |  | Sort bars by value (descending). Recommended unless categories have a natural order. |
| `swap-labels` | boolean |  |  | Swap category and value label positions. |
| `thick` | boolean |  |  | Thicker bars. |
| `thick-arrows` | boolean |  |  | Thicker arrows in arrow plots. |
| `tick-position` | string |  | `top`, `bottom` | Axis tick position. |
| `value-label-alignment` | string |  | `left`, `right` | Value label position for bars. |
| `bar-padding` | number |  |  | Gap between columns in percent (0–100). |
| `stack-percentages` | boolean |  |  | Show stacked bars as percentages of the row total. |
| `value-label-mode` | string |  | `left`, `diverging` | Where stacked-bar value labels go. |
| `add-labels` | array |  |  | Labels to always show: list of label values. |
| `auto-labels` | boolean |  |  | Automatically label some points. |
| `custom-lines` | string |  |  | Reference lines, one per line: 'x1,y1,x2,y2' (e.g. '0,0,100,100' for a diagonal). |
| `fixed-size` | number |  |  | Symbol size when no size column is set. |
| `highlight-labeled` | boolean |  |  | Highlight labeled points. |
| `max-size` | number |  |  | Maximum bubble size when sized by a column. |
| `regression` | boolean |  |  | Draw a regression/trend line. |
| `regression-method` | string |  | `linear`, `quadratic`, `cubic`, `exponential`, `logarithmic`, `power` | Trend line method (enable with 'regression': true). |
| `sort-by` | string |  |  | Sort criterion (depends on chart type, e.g. 'end', 'start', 'difference', 'change'). |
| `stack-to-100` | boolean |  |  | Stack areas to 100% (shares). |
| `tooltip` | object |  |  | Custom tooltip: {enabled, sticky, title: template, body: template, fields: {}}. Templates use {{ column_name }} with column names lower-cased and non-alphanumerics replaced by '_'. Supports FORMAT(), ROUND(), IF() and HTML. |
| `x-format` | string |  |  | X axis label format. numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `y-format` | string |  |  | Y axis label format. numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `chart-type-set` | boolean |  |  |  |
| `group` | object | `{"num_slices":5,"text":null}` |  |  |
| `label-margin` | number |  |  |  |
| `number-format` | string | `"0,0.[00]"` | `0,0.[00]` |  |
| `overlays` | array |  |  |  |
| `sort-values` | boolean | `true` |  |  |
| `compact-group-labels` | boolean |  |  |  |
| `date-label-format` | string |  | `YYYY` |  |
| `force-grid` | boolean |  |  |  |
| `negativeColor` | object |  |  |  |
| `value-label-visibility` | string |  | `always` |  |
| `color_key` | object |  |  |  |
| `colorPanelTitles` | boolean |  |  |  |
| `donut_center_label` | object |  |  |  |
| `donut_hole_size` | number |  |  |  |
| `gridColumnCount` | number |  |  |  |
| `gridColumnCountMobile` | number |  |  |  |
| `gridColumnMinWidth` | number |  |  |  |
| `gridLayout` | string |  | `fixedCount` |  |
| `gridRowHeightFixed` | number |  |  |  |
| `gridRowHeightMode` | string |  | `fixed` |  |
| `gridRowHeightRatio` | number |  |  |  |
| `highlights` | array |  |  |  |
| `independentYScales` | boolean |  |  |  |
| `independentYScalesRounded` | boolean |  |  |  |
| `inside_labels` | object |  |  |  |
| `label_text_slices` | boolean |  |  |  |
| `label_values_slices` | boolean |  |  |  |
| `outside_labels` | object |  |  |  |
| `panels` | object |  |  |  |
| `panelSortIndexes` | object |  |  |  |
| `pie_size` | object |  |  |  |
| `rotate-labels` | string |  | `auto` |  |
| `rotation_angle` | number |  |  |  |
| `show_percent` | boolean |  |  |  |
| `slice_order` | string |  | `descending` |  |
| `small_multiples` | object |  |  |  |
| `sort` | object |  |  |  |
| `syncMultipleTooltips` | boolean |  |  |  |
| `totals-labels` | boolean |  |  |  |
| `totals-labels-position` | string |  | `before` |  |
| `valueLabels` | object |  |  |  |
| `x-grid-labels` | string |  | `on` |  |
| `xGridAlignment` | string |  | `baseline` |  |
| `xGridLabelAllColumns` | boolean |  |  |  |
| `yGridLabelAllColumns` | boolean |  |  |  |
| `absolute-scale` | boolean |  |  |  |
| `category` | string |  |  |  |
| `categoryLabels` | object |  |  |  |
| `color-key` | boolean |  |  |  |
| `color-outline` | string |  |  |  |
| `custom-ticks` | string |  |  |  |
| `fixed-symbol` | string |  |  |  |
| `grid-lines` | string |  |  |  |
| `grid-lines-x` | object |  |  |  |
| `hover-highlight` | boolean |  |  |  |
| `label-format` | string |  |  |  |
| `label-space` | number |  |  |  |
| `legend-offset-x` | number |  |  |  |
| `legend-offset-y` | number |  |  |  |
| `opacity` | number |  |  |  |
| `outlines` | boolean |  |  |  |
| `responsive-symbol-size` | boolean |  |  |  |
| `reverse-color-legend` | boolean |  |  |  |
| `series-padding` | number |  |  |  |
| `shape` | string |  |  |  |
| `shape-size-version` | number |  |  |  |
| `show-size-legend` | boolean |  |  |  |
| `size` | string |  |  |  |
| `size-legend-label-format` | string |  |  |  |
| `size-legend-label-position` | string |  |  |  |
| `size-legend-position` | string |  |  |  |
| `size-legend-title-enabled` | boolean |  |  |  |
| `size-legend-title-position` | string |  |  |  |
| `size-legend-title-width` | number |  |  |  |
| `size-legend-type` | string |  |  |  |
| `size-legend-values-setting` | string |  |  |  |
| `symbol` | object |  |  |  |
| `totalsLabels` | boolean |  |  |  |
| `x-axis` | object |  |  |  |
| `x-grid-lines` | string |  |  |  |
| `x-pos` | string |  |  |  |
| `y-axis` | object |  |  |  |
| `y-grid-lines` | string |  |  |  |
| `y-pos` | string |  |  |  |
| `yAxisLabels` | object |  |  |  |
| `custom-colors` |  |  |  |  |

_Generated from Datawrapper's defaultMetadata and 3000 public charts (2026-11-29)._
