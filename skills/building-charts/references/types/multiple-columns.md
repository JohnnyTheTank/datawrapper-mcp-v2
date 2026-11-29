# Multiple column charts (`multiple-columns`)

Small multiples: one column chart per series with shared or separate scales.

**Data:** First column: x labels/dates. One numeric column per small chart.

```
Year,Berlin,Hamburg,Munich
2020,3.7,1.9,1.5
2021,3.7,1.9,1.5
```

## Column roles (`metadata.axes`)

| Role | Accepts | Multiple | Optional |
|---|---|---|---|
| `colors` | text, date | no | yes |
| `x` | text, date | no | no |
| `y` | number | yes | no |

## `metadata.visualize` options

Defaults are Datawrapper's own; "Values" lists valid or commonly used values. Prefer the semantic `style` field of create_chart where it covers an option.

| Key | Type | Default | Values | Description |
|---|---|---|---|---|
| `bar-padding` | number | `60` |  | Gap between columns in percent (0–100). |
| `base-color` | number \| string | `0` |  | Default color of all bars/lines/symbols. Color as hex string ('#c71e1d') or integer index into the theme palette (0 = first palette color). |
| `color-by-column` | boolean | `false` |  | Color bars by a category column (set axes.colors to the column). |
| `color-category` | object | `{"map":{},"categoryLabels":{},"categoryOrder":[],"excludeFromKey":[]}` |  | Per-series/category colors: {map: {'<series or category>': '#hex'}, categoryLabels, categoryOrder, excludeFromKey}. Use the exact column header or category value as key. |
| `connector-lines` | boolean |  |  | Draw connector lines from line ends to their labels. |
| `custom-area-fills` | array |  |  | Fill the area between two lines (or a line and the zero line): [{from: '<column>', to: '<column>' \| '--zero-baseline--', color, opacity (0–1), useMixedColors, colorNegative, interpolation}]. |
| `custom-range-x` | array | `["",""]` |  | X axis range as [min, max]; '' for automatic. |
| `custom-range-y` | array | `["",""]` |  | Y axis range as [min, max]; use '' for automatic, e.g. [0, ''] to start at zero. |
| `custom-ticks-x` | string | `""` |  | Comma-separated explicit x ticks (numbers or dates). Empty = automatic. |
| `custom-ticks-y` | string | `""` |  | Comma-separated explicit y ticks, e.g. '0,25,50,75,100'. Empty = automatic. |
| `dark-mode-invert` | boolean |  |  | Automatically adapt custom colors for dark mode. |
| `highlighted-series` | array |  |  | Series (column names) to highlight; all others are drawn in grey. Great for focusing on 1–3 lines. |
| `highlighted-values` | array |  |  | Category values (row labels) to highlight in bar/column charts. |
| `interpolation` | string |  | `linear`, `monotone-x`, `step`, `step-after`, `step-before`, `cardinal`, `natural` | Line curve. |
| `label-colors` | boolean |  |  | Color line/direct labels like their series. |
| `lines` | object |  |  | Per-line styling keyed by column name: {'<column>': {width: 'style0'(2px)\|'style1'(3px)\|'style2'(4px)\|'style3'(1px)\|'invisible', dash: 'style1'\|'style2'\|'style3', interpolation, symbols: {enabled, shape, style, on: 'every'\|'last'\|'first', size}, valueLabels: {enabled, first, last}, directLabel, colorKey}}. |
| `plotHeightFixed` | number |  |  | Plot height in px when plotHeightMode = 'fixed'. |
| `plotHeightMode` | string |  | `fixed`, `ratio` | How the plot height is determined. |
| `plotHeightRatio` | number |  |  | Plot height as ratio of width when plotHeightMode = 'ratio' (0.5 = half as high as wide). |
| `range-annotations` | array | `[]` |  | Highlighted x/y ranges or reference lines. Prefer the `annotations` helper. Range annotations carry no text — pair them with a text annotation. |
| `reverse-order` | boolean | `false` |  | Reverse the order of bars/rows. |
| `scale-y` | string |  | `linear`, `log` | Y axis scale. |
| `show-color-key` | boolean | `false` |  | Show a color legend (key) above the chart. |
| `show-tooltips` | boolean | `true` |  | Show tooltips on hover. |
| `stack-color-legend` | boolean | `false` |  | Stack legend items vertically instead of inline. |
| `text-annotations` | array | `[]` |  | Text labels placed on the chart. Prefer the create/update `annotations` helper — it fills required defaults. Arrays are replaced as a whole on PATCH. |
| `value-label-colors` | boolean |  |  | Color value labels like their series. |
| `x-grid` | string | `"off"` | `on`, `off`, `ticks` | Vertical grid lines / ticks. |
| `x-grid-format` | string | `"auto"` | `auto`, `YYYY` | X axis label format ('auto' or format string). numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `y-grid` | string | `"on"` | `on`, `off`, `ticks` | Horizontal grid lines. |
| `y-grid-format` | string | `"auto"` | `auto`, `0%`, `0.[0]%` | Y axis label format ('auto' or numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'.) |
| `y-grid-label-align` | string | `"left"` | `left`, `right` | Alignment of y axis labels. |
| `y-grid-labels` | string | `"inside"` | `auto`, `inside`, `outside`, `off` | Where y axis labels sit. |
| `y-grid-subdivide` | boolean |  |  | Allow intermediate grid lines between ticks. |
| `custom-range` | array |  |  | Value axis range [min, max] for bar charts; '' = auto. |
| `sort-by` | string |  | `first` | Sort criterion (depends on chart type, e.g. 'end', 'start', 'difference', 'change'). |
| `value-label-format` | string |  | `0,0.[00]` | Format of value labels. numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `background` | boolean |  |  | Draw a light background bar behind each bar (good for percentages). |
| `block-labels` | boolean |  |  | Put category labels on their own line above the bar (good for long labels). |
| `custom-grid-lines` | string |  |  | Comma-separated values where vertical grid lines are drawn. |
| `group-by-column` | boolean |  |  | Group bars by a column (set axes.groups). |
| `label-alignment` | string |  | `left`, `right` | Category label alignment. |
| `replace-flags` | object |  |  | Replace country names/codes in labels with flag icons: {enabled: bool, style: '4x3'\|'1x1'\|'circle'}. |
| `rules` | boolean |  |  | Draw separator rules between bars. |
| `show-group-labels` | boolean |  |  | Show group headings when bars are grouped. |
| `show-value-labels` | boolean |  |  | Show value labels (bars: boolean; columns: 'always'\|'hover'\|'off'). |
| `sort-bars` | boolean |  |  | Sort bars by value (descending). Recommended unless categories have a natural order. |
| `swap-labels` | boolean |  |  | Swap category and value label positions. |
| `thick` | boolean |  |  | Thicker bars. |
| `tick-position` | string |  | `top`, `bottom` | Axis tick position. |
| `value-label-alignment` | string |  | `left`, `right` | Value label position for bars. |
| `range-extent` | string |  | `nice`, `custom`, `data` | Axis extent. |
| `show-category-labels` | boolean |  |  | Show category labels. |
| `thick-arrows` | boolean |  |  | Thicker arrows in arrow plots. |
| `stack-percentages` | boolean |  |  | Show stacked bars as percentages of the row total. |
| `value-label-mode` | string |  | `left`, `diverging` | Where stacked-bar value labels go. |
| `add-labels` | array |  |  | Labels to always show: list of label values. |
| `area-opacity` | number |  |  | Opacity of areas (0–1). |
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
| `area-separator-lines` | boolean |  |  | Draw separator lines between stacked areas. |
| `sort-areas` | string |  | `keep`, `asc`, `desc` | Area order. |
| `stack-areas` | boolean |  |  | Stack the areas on top of each other. |
| `stack-to-100` | boolean |  |  | Stack areas to 100% (shares). |
| `header` | object |  |  | Header styling: {style: {bold, italic, fontSize, color, background}, borderTop, borderBottom}. |
| `range-value-labels` | string |  | `start` | Which value labels to show on ranges/arrows (e.g. 'both', 'start', 'end', 'none'). |
| `tooltip-number-format` | string \| null | `null` | `0%` | Number format in tooltips. numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `tooltip-x-format` | string \| null | `null` |  | Date/number format of the x value in tooltips, e.g. 'MMMM YYYY'. |
| `chart-type-set` | boolean |  |  |  |
| `colorPanelTitles` | boolean | `false` |  |  |
| `gridColumnCount` | number | `4` |  |  |
| `gridColumnCountMobile` | number | `2` |  |  |
| `gridColumnMinWidth` | number | `200` |  |  |
| `gridLayout` | string | `"fixedCount"` | `fixedCount`, `minimumWidth` |  |
| `gridRowHeightFixed` | number | `140` |  |  |
| `gridRowHeightMode` | string | `"fixed"` | `fixed`, `ratio` |  |
| `gridRowHeightRatio` | number | `1` |  |  |
| `highlights` | array | `[]` |  |  |
| `independentYScales` | boolean | `false` |  |  |
| `independentYScalesRounded` | boolean | `true` |  |  |
| `label-margin` | number |  |  |  |
| `negativeColor` | object | `{"enabled":false,"value":null}` |  |  |
| `overlays` | array | `[]` |  |  |
| `panels` | object | `{}` |  |  |
| `panelSortIndexes` | object | `{}` |  |  |
| `rotate-labels` | string | `"auto"` | `auto`, `off` |  |
| `sort` | object | `{"enabled":false,"reverse":false,"by":"end"}` |  |  |
| `syncMultipleTooltips` | boolean | `true` |  |  |
| `valueLabels` | object | `{"enabled":false,"format":null,"placement":"outside","preventOverla…` |  |  |
| `x-grid-labels` | string | `"on"` | `on` |  |
| `xGridAlignment` | string | `"baseline"` | `baseline` |  |
| `xGridLabelAllColumns` | boolean | `false` |  |  |
| `yGridLabelAllColumns` | boolean | `false` |  |  |
| `absolute-scale` | boolean |  |  |  |
| `custom-ticks` | string |  |  |  |
| `grid-lines` | string \| boolean |  | `show` |  |
| `grid-lines-x` | object |  |  |  |
| `reverse-color-legend` | boolean |  |  |  |
| `sort-values` | boolean |  |  |  |
| `yAxisLabels` | object |  |  |  |
| `category` | string |  | `direct` |  |
| `categoryLabels` | object |  |  |  |
| `color-key` | boolean |  |  |  |
| `label-space` | number |  |  |  |
| `series-padding` | number |  |  |  |
| `totalsLabels` | boolean |  |  |  |
| `areaFill` | object |  |  |  |
| `symbols` | object |  |  |  |
| `date-label-format` | string |  | `YYYY` |  |
| `force-grid` | boolean |  |  |  |
| `compact-group-labels` | boolean |  |  |  |
| `value-label-visibility` | string |  | `always` |  |
| `compare` | object |  |  |  |
| `disable-tabs` | boolean |  |  |  |
| `independent-scales` | boolean |  |  |  |
| `mirror-bars` | boolean |  |  |  |
| `space-between-cols` | number |  |  |  |
| `base-color2` | number \| string |  |  |  |
| `group` | object |  |  |  |
| `inside_labels` | object |  |  |  |
| `color_key` | object |  |  |  |
| `outside_labels` | object |  |  |  |
| `pie_size` | object |  |  |  |
| `show_percent` | boolean |  |  |  |
| `slice_order` | string |  | `descending` |  |
| `totals-labels` | boolean |  |  |  |
| `totals-labels-position` | string |  | `before` |  |
| `color-outline` | string |  | `#fff` |  |
| `fixed-symbol` | string |  | `symbolCircle` |  |
| `hover-highlight` | boolean |  |  |  |
| `label_text_slices` | boolean |  |  |  |
| `label_values_slices` | boolean |  |  |  |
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
| `small_multiples` | object |  |  |  |
| `symbol` | object |  |  |  |
| `x-axis` | object |  |  |  |
| `x-grid-lines` | string |  | `on` |  |
| `x-pos` | string |  | `bottom` |  |
| `y-axis` | object |  |  |  |
| `y-grid-lines` | string |  | `on` |  |
| `y-pos` | string |  | `left` |  |
| `donut_center_label` | object |  |  |  |
| `donut_hole_size` | number |  |  |  |
| `rotation_angle` | number |  |  |  |
| `area-separator-color` | number |  |  |  |
| `fixed-range-color` | string |  | `#cccccc` |  |
| `highlight-range` | boolean |  |  |  |
| `connect-bars` | boolean |  |  |  |
| `normalize` | boolean |  |  |  |
| `number-format` | string |  | `0,0.[00]` |  |
| `range-color` | string |  | `fixed` |  |
| `range-ends` | object |  |  |  |
| `sort-range` | object |  |  |  |
| `custom-colors` |  |  |  |  |

_Generated from Datawrapper's defaultMetadata and 3000 public charts (2026-11-29)._
