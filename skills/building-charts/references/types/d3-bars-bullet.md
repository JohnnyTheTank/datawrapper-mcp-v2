# Bullet bars (`d3-bars-bullet`)

Actual value against a target or benchmark per category.

**Data:** First column: labels. Second: actual value. Third: target/benchmark value.

```
Region,Actual,Target
North,82,100
South,95,90
```

## Column roles (`metadata.axes`)

| Role | Accepts | Multiple | Optional |
|---|---|---|---|
| `bars` | number | no | no |
| `bars2` | number | no | no |
| `groups` | text | no | yes |
| `labels` | text, date | no | no |

## `metadata.visualize` options

Defaults are Datawrapper's own; "Values" lists valid or commonly used values. Prefer the semantic `style` field of create_chart where it covers an option.

| Key | Type | Default | Values | Description |
|---|---|---|---|---|
| `background` | boolean | `false` |  | Draw a light background bar behind each bar (good for percentages). |
| `base-color` | number \| string | `0` |  | Default color of all bars/lines/symbols. Color as hex string ('#c71e1d') or integer index into the theme palette (0 = first palette color). |
| `block-labels` | boolean | `false` |  | Put category labels on their own line above the bar (good for long labels). |
| `color-by-column` | boolean | `false` |  | Color bars by a category column (set axes.colors to the column). |
| `color-category` | object | `{"map":{},"palette":[],"categoryOrder":[],"categoryLabels":{}}` |  | Per-series/category colors: {map: {'<series or category>': '#hex'}, categoryLabels, categoryOrder, excludeFromKey}. Use the exact column header or category value as key. |
| `connector-lines` | boolean |  |  | Draw connector lines from line ends to their labels. |
| `custom-area-fills` | array |  |  | Fill the area between two lines (or a line and the zero line): [{from: '<column>', to: '<column>' \| '--zero-baseline--', color, opacity (0–1), useMixedColors, colorNegative, interpolation}]. |
| `custom-grid-lines` | string | `""` |  | Comma-separated values where vertical grid lines are drawn. |
| `custom-range` | array | `["",""]` |  | Value axis range [min, max] for bar charts; '' = auto. |
| `custom-range-x` | array |  |  | X axis range as [min, max]; '' for automatic. |
| `custom-range-y` | array |  |  | Y axis range as [min, max]; use '' for automatic, e.g. [0, ''] to start at zero. |
| `custom-ticks-x` | string |  |  | Comma-separated explicit x ticks (numbers or dates). Empty = automatic. |
| `custom-ticks-y` | string |  |  | Comma-separated explicit y ticks, e.g. '0,25,50,75,100'. Empty = automatic. |
| `dark-mode-invert` | boolean |  |  | Automatically adapt custom colors for dark mode. |
| `group-by-column` | boolean | `false` |  | Group bars by a column (set axes.groups). |
| `highlighted-series` | array |  |  | Series (column names) to highlight; all others are drawn in grey. Great for focusing on 1–3 lines. |
| `highlighted-values` | array |  |  | Category values (row labels) to highlight in bar/column charts. |
| `interpolation` | string |  | `linear`, `monotone-x`, `step`, `step-after`, `step-before`, `cardinal`, `natural` | Line curve. |
| `label-alignment` | string | `"left"` | `left`, `right` | Category label alignment. |
| `label-colors` | boolean |  |  | Color line/direct labels like their series. |
| `lines` | object |  |  | Per-line styling keyed by column name: {'<column>': {width: 'style0'(2px)\|'style1'(3px)\|'style2'(4px)\|'style3'(1px)\|'invisible', dash: 'style1'\|'style2'\|'style3', interpolation, symbols: {enabled, shape, style, on: 'every'\|'last'\|'first', size}, valueLabels: {enabled, first, last}, directLabel, colorKey}}. |
| `plotHeightFixed` | number |  |  | Plot height in px when plotHeightMode = 'fixed'. |
| `plotHeightMode` | string |  | `fixed`, `ratio` | How the plot height is determined. |
| `plotHeightRatio` | number |  |  | Plot height as ratio of width when plotHeightMode = 'ratio' (0.5 = half as high as wide). |
| `range-annotations` | array | `[]` |  | Highlighted x/y ranges or reference lines. Prefer the `annotations` helper. Range annotations carry no text — pair them with a text annotation. |
| `range-extent` | string | `"nice"` | `nice`, `custom`, `data` | Axis extent. |
| `replace-flags` | object | `{"enabled":false,"style":"4x3"}` |  | Replace country names/codes in labels with flag icons: {enabled: bool, style: '4x3'\|'1x1'\|'circle'}. |
| `reverse-order` | boolean | `false` |  | Reverse the order of bars/rows. |
| `rules` | boolean | `false` |  | Draw separator rules between bars. |
| `scale-y` | string |  | `linear`, `log` | Y axis scale. |
| `show-category-labels` | boolean | `true` |  | Show category labels. |
| `show-color-key` | boolean | `true` |  | Show a color legend (key) above the chart. |
| `show-group-labels` | boolean | `true` |  | Show group headings when bars are grouped. |
| `show-tooltips` | boolean |  |  | Show tooltips on hover. |
| `show-value-labels` | boolean | `true` |  | Show value labels (bars: boolean; columns: 'always'\|'hover'\|'off'). |
| `sort-bars` | boolean | `false` |  | Sort bars by value (descending). Recommended unless categories have a natural order. |
| `stack-color-legend` | boolean | `false` |  | Stack legend items vertically instead of inline. |
| `swap-labels` | boolean | `false` |  | Swap category and value label positions. |
| `text-annotations` | array | `[]` |  | Text labels placed on the chart. Prefer the create/update `annotations` helper — it fills required defaults. Arrays are replaced as a whole on PATCH. |
| `thick` | boolean | `false` |  | Thicker bars. |
| `thick-arrows` | boolean | `false` |  | Thicker arrows in arrow plots. |
| `tick-position` | string | `"top"` | `top`, `bottom` | Axis tick position. |
| `value-label-alignment` | string | `"left"` | `left`, `right` | Value label position for bars. |
| `value-label-colors` | boolean |  |  | Color value labels like their series. |
| `value-label-format` | string | `"0,0.[00]"` | `0,0.[00]` | Format of value labels. numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `x-grid` | string |  | `on`, `off`, `ticks` | Vertical grid lines / ticks. |
| `x-grid-format` | string |  | `auto` | X axis label format ('auto' or format string). numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `y-grid` | string |  | `on`, `off`, `ticks` | Horizontal grid lines. |
| `y-grid-format` | string |  | `auto` | Y axis label format ('auto' or numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'.) |
| `y-grid-label-align` | string |  | `left`, `right` | Alignment of y axis labels. |
| `y-grid-labels` | string |  | `auto`, `inside`, `outside`, `off` | Where y axis labels sit. |
| `y-grid-subdivide` | boolean |  |  | Allow intermediate grid lines between ticks. |
| `sort-by` | string |  |  | Sort criterion (depends on chart type, e.g. 'end', 'start', 'difference', 'change'). |
| `stack-percentages` | boolean |  |  | Show stacked bars as percentages of the row total. |
| `value-label-mode` | string |  | `left`, `diverging` | Where stacked-bar value labels go. |
| `bar-padding` | number |  |  | Gap between columns in percent (0–100). |
| `area-opacity` | number |  |  | Opacity of areas (0–1). |
| `area-separator-lines` | boolean |  |  | Draw separator lines between stacked areas. |
| `sort-areas` | string |  | `keep`, `asc`, `desc` | Area order. |
| `stack-areas` | boolean |  |  | Stack the areas on top of each other. |
| `stack-to-100` | boolean |  |  | Stack areas to 100% (shares). |
| `base-color2` | number \| string | `1` | `1` |  |
| `chart-type-set` | boolean |  |  |  |
| `compact-group-labels` | boolean | `false` |  |  |
| `date-label-format` | string | `"YYYY"` | `YYYY` |  |
| `force-grid` | boolean | `false` |  |  |
| `label-margin` | number |  |  |  |
| `overlays` | array |  |  |  |
| `value-label-visibility` | string | `"always"` | `always` |  |
| `negativeColor` | object |  |  |  |
| `totals-labels` | boolean |  |  |  |
| `totals-labels-position` | string |  | `before` |  |
| `reverse-color-legend` | boolean |  |  |  |
| `rotate-labels` | string |  | `auto` |  |
| `valueLabels` | object |  |  |  |
| `xGridAlignment` | string |  | `baseline` |  |
| `sort-values` | boolean |  |  |  |
| `absolute-scale` | boolean |  |  |  |
| `area-separator-color` | number |  |  |  |
| `category` | string |  |  |  |
| `categoryLabels` | object |  |  |  |
| `color_key` | object |  |  |  |
| `color-key` | boolean |  |  |  |
| `colorPanelTitles` | boolean |  |  |  |
| `custom-ticks` | string |  |  |  |
| `donut_center_label` | object |  |  |  |
| `donut_hole_size` | number |  |  |  |
| `grid-lines` | string |  |  |  |
| `grid-lines-x` | object |  |  |  |
| `gridColumnCount` | number |  |  |  |
| `gridColumnCountMobile` | number |  |  |  |
| `gridColumnMinWidth` | number |  |  |  |
| `gridLayout` | string |  |  |  |
| `gridRowHeightFixed` | number |  |  |  |
| `gridRowHeightMode` | string |  |  |  |
| `gridRowHeightRatio` | number |  |  |  |
| `group` | object |  |  |  |
| `highlights` | array |  |  |  |
| `independentYScales` | boolean |  |  |  |
| `independentYScalesRounded` | boolean |  |  |  |
| `inside_labels` | object |  |  |  |
| `label_text_slices` | boolean |  |  |  |
| `label_values_slices` | boolean |  |  |  |
| `label-space` | number |  |  |  |
| `outside_labels` | object |  |  |  |
| `panels` | object |  |  |  |
| `panelSortIndexes` | object |  |  |  |
| `pie_size` | object |  |  |  |
| `rotation_angle` | number |  |  |  |
| `series-padding` | number |  |  |  |
| `show_percent` | boolean |  |  |  |
| `slice_order` | string |  |  |  |
| `small_multiples` | object |  |  |  |
| `sort` | object |  |  |  |
| `syncMultipleTooltips` | boolean |  |  |  |
| `totalsLabels` | boolean |  |  |  |
| `x-grid-labels` | string |  |  |  |
| `xGridLabelAllColumns` | boolean |  |  |  |
| `yAxisLabels` | object |  |  |  |
| `yGridLabelAllColumns` | boolean |  |  |  |
| `custom-colors` |  |  |  |  |

_Generated from Datawrapper's defaultMetadata and 3000 public charts (2026-11-29)._
