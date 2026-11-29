# Multiple line charts (`multiple-lines`)

Many series over time that would overlap in one chart: one small line chart per series.

**Data:** First column: dates/numbers (x). One numeric column per panel.

```
Year,Spain,Italy,Greece
2008,11,7,8
2013,26,12,27
```

## Column roles (`metadata.axes`)

| Role | Accepts | Multiple | Optional |
|---|---|---|---|
| `groups` | text | no | yes |
| `x` | text, date, number | no | no |
| `y` | number | yes | no |

## `metadata.visualize` options

Defaults are Datawrapper's own; "Values" lists valid or commonly used values. Prefer the semantic `style` field of create_chart where it covers an option.

| Key | Type | Default | Values | Description |
|---|---|---|---|---|
| `base-color` | number \| string | `0` |  | Default color of all bars/lines/symbols. Color as hex string ('#c71e1d') or integer index into the theme palette (0 = first palette color). |
| `color-category` | object | `{"map":{}}` |  | Per-series/category colors: {map: {'<series or category>': '#hex'}, categoryLabels, categoryOrder, excludeFromKey}. Use the exact column header or category value as key. |
| `custom-area-fills` | array | `[]` |  | Fill the area between two lines (or a line and the zero line): [{from: '<column>', to: '<column>' \| '--zero-baseline--', color, opacity (0–1), useMixedColors, colorNegative, interpolation}]. |
| `custom-range-x` | array | `["",""]` |  | X axis range as [min, max]; '' for automatic. |
| `custom-range-y` | array | `["",""]` |  | Y axis range as [min, max]; use '' for automatic, e.g. [0, ''] to start at zero. |
| `custom-ticks-x` | string | `""` |  | Comma-separated explicit x ticks (numbers or dates). Empty = automatic. |
| `custom-ticks-y` | string | `""` |  | Comma-separated explicit y ticks, e.g. '0,25,50,75,100'. Empty = automatic. |
| `dark-mode-invert` | boolean |  |  | Automatically adapt custom colors for dark mode. |
| `highlighted-series` | array |  |  | Series (column names) to highlight; all others are drawn in grey. Great for focusing on 1–3 lines. |
| `highlighted-values` | array |  |  | Category values (row labels) to highlight in bar/column charts. |
| `interpolation` | string | `"linear"` | `linear`, `monotone-x`, `step`, `step-after`, `step-before`, `cardinal`, `natural` | Line curve. |
| `lines` | object | `{}` |  | Per-line styling keyed by column name: {'<column>': {width: 'style0'(2px)\|'style1'(3px)\|'style2'(4px)\|'style3'(1px)\|'invisible', dash: 'style1'\|'style2'\|'style3', interpolation, symbols: {enabled, shape, style, on: 'every'\|'last'\|'first', size}, valueLabels: {enabled, first, last}, directLabel, colorKey}}. |
| `range-annotations` | array | `[]` |  | Highlighted x/y ranges or reference lines. Prefer the `annotations` helper. Range annotations carry no text — pair them with a text annotation. |
| `scale-y` | string | `"linear"` | `linear`, `log` | Y axis scale. |
| `show-tooltips` | boolean | `true` |  | Show tooltips on hover. |
| `text-annotations` | array | `[]` |  | Text labels placed on the chart. Prefer the create/update `annotations` helper — it fills required defaults. Arrays are replaced as a whole on PATCH. |
| `x-grid` | string | `"off"` | `on`, `off`, `ticks` | Vertical grid lines / ticks. |
| `x-grid-format` | string | `"auto"` | `auto`, `YYYY` | X axis label format ('auto' or format string). numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `y-grid` | string | `"on"` | `on`, `off`, `ticks` | Horizontal grid lines. |
| `y-grid-format` | string | `"auto"` | `auto`, `0%` | Y axis label format ('auto' or numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'.) |
| `y-grid-label-align` | string | `"left"` | `left`, `right` | Alignment of y axis labels. |
| `y-grid-labels` | string | `"inside"` | `auto`, `inside`, `outside`, `off` | Where y axis labels sit. |
| `label-colors` | boolean |  |  | Color line/direct labels like their series. |
| `connector-lines` | boolean |  |  | Draw connector lines from line ends to their labels. |
| `y-grid-subdivide` | boolean |  |  | Allow intermediate grid lines between ticks. |
| `plotHeightFixed` | number |  |  | Plot height in px when plotHeightMode = 'fixed'. |
| `plotHeightMode` | string |  | `fixed`, `ratio` | How the plot height is determined. |
| `plotHeightRatio` | number |  |  | Plot height as ratio of width when plotHeightMode = 'ratio' (0.5 = half as high as wide). |
| `value-label-colors` | boolean |  |  | Color value labels like their series. |
| `stack-color-legend` | boolean | `false` |  | Stack legend items vertically instead of inline. |
| `color-by-column` | boolean |  |  | Color bars by a category column (set axes.colors to the column). |
| `show-color-key` | boolean |  |  | Show a color legend (key) above the chart. |
| `reverse-order` | boolean |  |  | Reverse the order of bars/rows. |
| `bar-padding` | number |  |  | Gap between columns in percent (0–100). |
| `custom-range` | array |  |  | Value axis range [min, max] for bar charts; '' = auto. |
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
| `tooltip-number-format` | string \| null | `null` |  | Number format in tooltips. numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `stack-to-100` | boolean |  |  | Stack areas to 100% (shares). |
| `sort-by` | string |  | `first` | Sort criterion (depends on chart type, e.g. 'end', 'start', 'difference', 'change'). |
| `range-value-labels` | string |  | `start` | Which value labels to show on ranges/arrows (e.g. 'both', 'start', 'end', 'none'). |
| `tooltip-x-format` | string \| null | `null` |  | Date/number format of the x value in tooltips, e.g. 'MMMM YYYY'. |
| `area-opacity` | number |  |  | Opacity of areas (0–1). |
| `area-separator-lines` | boolean |  |  | Draw separator lines between stacked areas. |
| `sort-areas` | string |  | `keep`, `asc`, `desc` | Area order. |
| `areaFill` | object | `{"enabled":false,"opacity":0.3,"colorNegative":"#E31A1C","to":"--ze…` |  |  |
| `chart-type-set` | boolean |  |  |  |
| `colorPanelTitles` | boolean | `false` |  |  |
| `gridColumnCount` | number | `4` |  |  |
| `gridColumnCountMobile` | number | `2` |  |  |
| `gridColumnMinWidth` | number | `200` |  |  |
| `gridLayout` | string | `"fixedCount"` | `fixedCount`, `minimumWidth` |  |
| `gridRowHeightFixed` | number | `140` |  |  |
| `gridRowHeightMode` | string | `"fixed"` | `fixed`, `ratio` |  |
| `gridRowHeightRatio` | number | `1` |  |  |
| `independentYScales` | boolean \| object | `false` |  |  |
| `overlays` | array |  |  |  |
| `panels` | object | `{}` |  |  |
| `panelSortIndexes` | object | `{}` |  |  |
| `sort` | object | `{"enabled":false,"reverse":false,"by":"end","series":null}` |  |  |
| `symbols` | object | `{"enabled":false,"on":"both","size":3.5,"opacity":1,"shape":"circle…` |  |  |
| `syncMultipleTooltips` | boolean | `true` |  |  |
| `xGridLabelAllColumns` | boolean | `false` |  |  |
| `yGridLabelAllColumns` | boolean | `false` |  |  |
| `independentYScalesRounded` | boolean | `true` |  |  |
| `label-margin` | number |  |  |  |
| `negativeColor` | object |  |  |  |
| `variate-colors` | boolean |  |  |  |
| `rotate-labels` | string |  | `auto` |  |
| `valueLabels` | object |  |  |  |
| `xGridAlignment` | string |  | `baseline` |  |
| `compact-group-labels` | boolean |  |  |  |
| `date-label-format` | string |  | `YYYY` |  |
| `force-grid` | boolean |  |  |  |
| `reverse-color-legend` | boolean |  |  |  |
| `value-label-visibility` | string |  | `always` |  |
| `highlights` | array |  |  |  |
| `x-grid-labels` | string |  | `on` |  |
| `totalsLabels` | boolean |  |  |  |
| `absolute-scale` | boolean |  |  |  |
| `category` | string |  | `direct` |  |
| `categoryLabels` | object |  |  |  |
| `color-key` | boolean |  |  |  |
| `custom-ticks` | string |  |  |  |
| `grid-lines` | string \| boolean |  | `show` |  |
| `grid-lines-x` | object |  |  |  |
| `label-space` | number |  |  |  |
| `series-padding` | number |  |  |  |
| `sort-values` | boolean |  |  |  |
| `yAxisLabels` | object |  |  |  |
| `base-color2` | number |  |  |  |
| `highlight-range` | boolean |  |  |  |
| `sort-range` | object |  |  |  |
| `area-separator-color` | number |  |  |  |
| `compare` | object |  |  |  |
| `disable-tabs` | boolean |  |  |  |
| `fixed-range-color` | string |  | `#cccccc` |  |
| `range-color` | string |  | `fixed` |  |
| `range-ends` | object |  |  |  |
| `datasetType` | string | `"auto"` |  |  |
| `custom-colors` |  |  |  |  |

_Generated from Datawrapper's defaultMetadata and 3000 public charts (2026-11-29)._
