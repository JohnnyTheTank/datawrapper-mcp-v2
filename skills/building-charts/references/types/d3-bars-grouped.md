# Grouped bars (`d3-bars-grouped`)

Comparing 2–4 series across categories horizontally.

**Data:** First column: labels. Further columns: one numeric column per series.

```
City,2010,2020
Berlin,3.4,3.7
Hamburg,1.8,1.9
```

## Column roles (`metadata.axes`)

| Role | Accepts | Multiple | Optional |
|---|---|---|---|
| `bars-multiple` | number | yes | no |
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
| `color-category` | object | `{"map":{},"categoryLabels":{},"categoryOrder":[]}` |  | Per-series/category colors: {map: {'<series or category>': '#hex'}, categoryLabels, categoryOrder, excludeFromKey}. Use the exact column header or category value as key. |
| `custom-area-fills` | array |  |  | Fill the area between two lines (or a line and the zero line): [{from: '<column>', to: '<column>' \| '--zero-baseline--', color, opacity (0–1), useMixedColors, colorNegative, interpolation}]. |
| `custom-grid-lines` | string | `""` |  | Comma-separated values where vertical grid lines are drawn. |
| `custom-range` | array | `["",""]` |  | Value axis range [min, max] for bar charts; '' = auto. |
| `custom-range-x` | array |  |  | X axis range as [min, max]; '' for automatic. |
| `custom-ticks-x` | string |  |  | Comma-separated explicit x ticks (numbers or dates). Empty = automatic. |
| `dark-mode-invert` | boolean |  |  | Automatically adapt custom colors for dark mode. |
| `group-by-column` | boolean | `false` |  | Group bars by a column (set axes.groups). |
| `highlighted-series` | array |  |  | Series (column names) to highlight; all others are drawn in grey. Great for focusing on 1–3 lines. |
| `highlighted-values` | array |  |  | Category values (row labels) to highlight in bar/column charts. |
| `interpolation` | string |  | `linear`, `monotone-x`, `step`, `step-after`, `step-before`, `cardinal`, `natural` | Line curve. |
| `label-alignment` | string | `"left"` | `left`, `right` | Category label alignment. |
| `label-colors` | boolean |  |  | Color line/direct labels like their series. |
| `plotHeightFixed` | number |  |  | Plot height in px when plotHeightMode = 'fixed'. |
| `plotHeightMode` | string |  | `fixed`, `ratio` | How the plot height is determined. |
| `plotHeightRatio` | number |  |  | Plot height as ratio of width when plotHeightMode = 'ratio' (0.5 = half as high as wide). |
| `range-annotations` | array | `[]` |  | Highlighted x/y ranges or reference lines. Prefer the `annotations` helper. Range annotations carry no text — pair them with a text annotation. |
| `replace-flags` | object | `{"enabled":false,"style":"4x3"}` |  | Replace country names/codes in labels with flag icons: {enabled: bool, style: '4x3'\|'1x1'\|'circle'}. |
| `reverse-order` | boolean | `false` |  | Reverse the order of bars/rows. |
| `rules` | boolean | `false` |  | Draw separator rules between bars. |
| `scale-y` | string |  | `linear`, `log` | Y axis scale. |
| `show-color-key` | boolean | `true` |  | Show a color legend (key) above the chart. |
| `show-group-labels` | boolean | `true` |  | Show group headings when bars are grouped. |
| `show-tooltips` | boolean |  |  | Show tooltips on hover. |
| `show-value-labels` | boolean | `true` |  | Show value labels (bars: boolean; columns: 'always'\|'hover'\|'off'). |
| `stack-color-legend` | boolean | `false` |  | Stack legend items vertically instead of inline. |
| `text-annotations` | array | `[]` |  | Text labels placed on the chart. Prefer the create/update `annotations` helper — it fills required defaults. Arrays are replaced as a whole on PATCH. |
| `thick` | boolean | `false` |  | Thicker bars. |
| `tick-position` | string | `"top"` | `top`, `bottom` | Axis tick position. |
| `value-label-alignment` | string | `"left"` | `left`, `right` | Value label position for bars. |
| `value-label-format` | string | `"0,0.[00]"` | `0,0.[00]`, `0%` | Format of value labels. numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `x-grid` | string |  | `on`, `off`, `ticks` | Vertical grid lines / ticks. |
| `x-grid-format` | string |  | `auto` | X axis label format ('auto' or format string). numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `y-grid` | string |  | `on`, `off`, `ticks` | Horizontal grid lines. |
| `y-grid-format` | string |  | `auto` | Y axis label format ('auto' or numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'.) |
| `y-grid-labels` | string |  | `auto`, `inside`, `outside`, `off` | Where y axis labels sit. |
| `y-grid-subdivide` | boolean |  |  | Allow intermediate grid lines between ticks. |
| `connector-lines` | boolean |  |  | Draw connector lines from line ends to their labels. |
| `custom-range-y` | array |  |  | Y axis range as [min, max]; use '' for automatic, e.g. [0, ''] to start at zero. |
| `custom-ticks-y` | string |  |  | Comma-separated explicit y ticks, e.g. '0,25,50,75,100'. Empty = automatic. |
| `lines` | object |  |  | Per-line styling keyed by column name: {'<column>': {width: 'style0'(2px)\|'style1'(3px)\|'style2'(4px)\|'style3'(1px)\|'invisible', dash: 'style1'\|'style2'\|'style3', interpolation, symbols: {enabled, shape, style, on: 'every'\|'last'\|'first', size}, valueLabels: {enabled, first, last}, directLabel, colorKey}}. |
| `sort-bars` | boolean |  |  | Sort bars by value (descending). Recommended unless categories have a natural order. |
| `value-label-colors` | boolean |  |  | Color value labels like their series. |
| `y-grid-label-align` | string |  | `left`, `right` | Alignment of y axis labels. |
| `sort-by` | string |  |  | Sort criterion (depends on chart type, e.g. 'end', 'start', 'difference', 'change'). |
| `show-category-labels` | boolean |  |  | Show category labels. |
| `swap-labels` | boolean |  |  | Swap category and value label positions. |
| `value-label-mode` | string |  | `left`, `diverging` | Where stacked-bar value labels go. |
| `range-extent` | string |  | `nice`, `custom`, `data` | Axis extent. |
| `thick-arrows` | boolean |  |  | Thicker arrows in arrow plots. |
| `bar-padding` | number |  |  | Gap between columns in percent (0–100). |
| `axis-label-format` | string \| null | `null` |  | Axis label format. numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `stack-percentages` | boolean |  |  | Show stacked bars as percentages of the row total. |
| `chart-type-set` | boolean |  |  |  |
| `date-label-format` | string | `"YYYY"` | `YYYY` |  |
| `force-grid` | boolean | `false` |  |  |
| `label-margin` | number |  |  |  |
| `negativeColor` | object |  |  |  |
| `overlays` | array |  |  |  |
| `value-label-visibility` | string | `"always"` | `always` |  |
| `compact-group-labels` | boolean |  |  |  |
| `rotate-labels` | string |  | `auto` |  |
| `valueLabels` | object |  |  |  |
| `xGridAlignment` | string |  | `baseline` |  |
| `label_text_slices` | boolean |  |  |  |
| `label_values_slices` | boolean |  |  |  |
| `reverse-color-legend` | boolean |  |  |  |
| `absolute-scale` | boolean |  |  |  |
| `category` | string |  | `direct` |  |
| `categoryLabels` | object |  |  |  |
| `custom-ticks` | string |  |  |  |
| `grid-lines` | string \| boolean |  | `show` |  |
| `grid-lines-x` | object |  |  |  |
| `label-space` | number |  |  |  |
| `sort-values` | boolean |  |  |  |
| `totalsLabels` | boolean |  |  |  |
| `yAxisLabels` | object |  |  |  |
| `color-key` | boolean |  |  |  |
| `series-padding` | number |  |  |  |
| `totals-labels` | boolean |  |  |  |
| `totals-labels-position` | string |  | `before` |  |
| `base-color2` | number \| string |  |  |  |
| `independent-scales` | boolean |  |  |  |
| `mirror-bars` | boolean |  |  |  |
| `space-between-cols` | number |  |  |  |
| `colorPanelTitles` | boolean |  |  |  |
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
| `panels` | object |  |  |  |
| `panelSortIndexes` | object |  |  |  |
| `sort` | object |  |  |  |
| `syncMultipleTooltips` | boolean |  |  |  |
| `x-grid-labels` | string |  | `on` |  |
| `xGridLabelAllColumns` | boolean |  |  |  |
| `yGridLabelAllColumns` | boolean |  |  |  |
| `compare` | object |  |  |  |
| `disable-tabs` | boolean |  |  |  |
| `custom-colors` |  |  |  |  |

_Generated from Datawrapper's defaultMetadata and 3000 public charts (2026-11-29)._
