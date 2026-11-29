# Line chart (`d3-lines`)

Change over time with many data points; comparing up to ~8 series over time.

**Avoid when:** Categories without order (use bars) or very few points (use columns).

**Data:** First column: dates or numbers (x axis). Further columns: one numeric column per line. Column headers become line labels.

```
Date,Germany,France
2020-01,4.1,3.9
2020-02,4.3,4.0
```

## Column roles (`metadata.axes`)

| Role | Accepts | Multiple | Optional |
|---|---|---|---|
| `x` | text, date, number | no | no |
| `y` | number | yes | no |

## Tips

- Rename columns to readable labels before uploading — headers are shown as line labels.
- Line charts do not need to start at zero; set custom-range-y only when it helps.
- More than ~8 lines: highlight a few (highlighted-series) or use multiple-lines.

## `metadata.visualize` options

Defaults are Datawrapper's own; "Values" lists valid or commonly used values. Prefer the semantic `style` field of create_chart where it covers an option.

| Key | Type | Default | Values | Description |
|---|---|---|---|---|
| `dark-mode-invert` | boolean |  |  | Automatically adapt custom colors for dark mode. |
| `highlighted-series` | array |  |  | Series (column names) to highlight; all others are drawn in grey. Great for focusing on 1–3 lines. |
| `highlighted-values` | array |  |  | Category values (row labels) to highlight in bar/column charts. |
| `custom-range-y` | array | `["",""]` |  | Y axis range as [min, max]; use '' for automatic, e.g. [0, ''] to start at zero. |
| `y-grid-format` | string | `"auto"` | `auto`, `0%`, `0`, `0.00%`, `0.0%`, `0.00`, `0,0`, `0.[0]a` | Y axis label format ('auto' or numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'.) |
| `base-color` | number \| string | `0` |  | Default color of all bars/lines/symbols. Color as hex string ('#c71e1d') or integer index into the theme palette (0 = first palette color). |
| `color-category` | object | `{"map":{}}` |  | Per-series/category colors: {map: {'<series or category>': '#hex'}, categoryLabels, categoryOrder, excludeFromKey}. Use the exact column header or category value as key. |
| `connector-lines` | boolean | `true` |  | Draw connector lines from line ends to their labels. |
| `custom-area-fills` | array | `[]` |  | Fill the area between two lines (or a line and the zero line): [{from: '<column>', to: '<column>' \| '--zero-baseline--', color, opacity (0–1), useMixedColors, colorNegative, interpolation}]. |
| `custom-range-x` | array | `["",""]` |  | X axis range as [min, max]; '' for automatic. |
| `custom-ticks-x` | string | `""` |  | Comma-separated explicit x ticks (numbers or dates). Empty = automatic. |
| `custom-ticks-y` | string | `""` |  | Comma-separated explicit y ticks, e.g. '0,25,50,75,100'. Empty = automatic. |
| `interpolation` | string | `"linear"` | `linear`, `monotone-x`, `step`, `step-after`, `step-before`, `cardinal`, `natural` | Line curve. |
| `label-colors` | boolean | `false` |  | Color line/direct labels like their series. |
| `lines` | object | `{}` |  | Per-line styling keyed by column name: {'<column>': {width: 'style0'(2px)\|'style1'(3px)\|'style2'(4px)\|'style3'(1px)\|'invisible', dash: 'style1'\|'style2'\|'style3', interpolation, symbols: {enabled, shape, style, on: 'every'\|'last'\|'first', size}, valueLabels: {enabled, first, last}, directLabel, colorKey}}. |
| `plotHeightFixed` | number | `300` |  | Plot height in px when plotHeightMode = 'fixed'. |
| `plotHeightMode` | string | `"fixed"` | `fixed`, `ratio` | How the plot height is determined. |
| `plotHeightRatio` | number | `0.5` |  | Plot height as ratio of width when plotHeightMode = 'ratio' (0.5 = half as high as wide). |
| `range-annotations` | array | `[]` |  | Highlighted x/y ranges or reference lines. Prefer the `annotations` helper. Range annotations carry no text — pair them with a text annotation. |
| `scale-y` | string | `"linear"` | `linear`, `log` | Y axis scale. |
| `show-tooltips` | boolean | `true` |  | Show tooltips on hover. |
| `text-annotations` | array | `[]` |  | Text labels placed on the chart. Prefer the create/update `annotations` helper — it fills required defaults. Arrays are replaced as a whole on PATCH. |
| `value-label-colors` | boolean | `true` |  | Color value labels like their series. |
| `x-grid` | string | `"off"` | `on`, `off`, `ticks` | Vertical grid lines / ticks. |
| `x-grid-format` | string | `"auto"` | `auto`, `YYYY`, `MMM` | X axis label format ('auto' or format string). numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `y-grid` | string | `"on"` | `on`, `off`, `ticks` | Horizontal grid lines. |
| `y-grid-label-align` | string | `"left"` | `left`, `right` | Alignment of y axis labels. |
| `y-grid-labels` | string | `"auto"` | `auto`, `inside`, `outside`, `off` | Where y axis labels sit. |
| `y-grid-subdivide` | boolean | `true` |  | Allow intermediate grid lines between ticks. |
| `stack-color-legend` | boolean |  |  | Stack legend items vertically instead of inline. |
| `show-color-key` | boolean |  |  | Show a color legend (key) above the chart. |
| `color-by-column` | boolean |  |  | Color bars by a category column (set axes.colors to the column). |
| `custom-range` | array |  |  | Value axis range [min, max] for bar charts; '' = auto. |
| `reverse-order` | boolean |  |  | Reverse the order of bars/rows. |
| `value-label-format` | string |  | `0,0.[00]` | Format of value labels. numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `area-opacity` | number \| string |  |  | Opacity of areas (0–1). |
| `label-alignment` | string |  | `left`, `right` | Category label alignment. |
| `rules` | boolean |  |  | Draw separator rules between bars. |
| `stack-to-100` | boolean |  |  | Stack areas to 100% (shares). |
| `value-label-alignment` | string |  | `left`, `right` | Value label position for bars. |
| `area-separator-lines` | boolean |  |  | Draw separator lines between stacked areas. |
| `background` | boolean |  |  | Draw a light background bar behind each bar (good for percentages). |
| `bar-padding` | number |  |  | Gap between columns in percent (0–100). |
| `block-labels` | boolean |  |  | Put category labels on their own line above the bar (good for long labels). |
| `custom-grid-lines` | string |  |  | Comma-separated values where vertical grid lines are drawn. |
| `group-by-column` | boolean |  |  | Group bars by a column (set axes.groups). |
| `range-extent` | string |  | `nice`, `custom`, `data` | Axis extent. |
| `replace-flags` | object |  |  | Replace country names/codes in labels with flag icons: {enabled: bool, style: '4x3'\|'1x1'\|'circle'}. |
| `show-group-labels` | boolean |  |  | Show group headings when bars are grouped. |
| `show-value-labels` | boolean |  |  | Show value labels (bars: boolean; columns: 'always'\|'hover'\|'off'). |
| `sort-areas` | string |  | `keep`, `asc`, `desc` | Area order. |
| `sort-bars` | boolean \| string |  |  | Sort bars by value (descending). Recommended unless categories have a natural order. |
| `sort-by` | string |  | `first` | Sort criterion (depends on chart type, e.g. 'end', 'start', 'difference', 'change'). |
| `stack-areas` | boolean |  |  | Stack the areas on top of each other. |
| `swap-labels` | boolean |  |  | Swap category and value label positions. |
| `thick` | boolean |  |  | Thicker bars. |
| `thick-arrows` | boolean |  |  | Thicker arrows in arrow plots. |
| `tick-position` | string |  | `top`, `bottom` | Axis tick position. |
| `tooltip-number-format` | string \| null | `null` | `0.0`, `0`, `0.0%`, `0,0` | Number format in tooltips. numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `labelMargin` | object | `{"custom":false,"autoMobile":true,"size":50}` |  | Space reserved for line labels: {custom: bool, size: px, autoMobile: bool}. |
| `tooltip-x-format` | null | `null` |  | Date/number format of the x value in tooltips, e.g. 'MMMM YYYY'. |
| `value-labels-format` | null | `null` |  | Format of value labels. numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `overlays` | array |  |  |  |
| `chart-type-set` | boolean |  |  |  |
| `label-margin` | number \| boolean |  |  |  |
| `variate-colors` | boolean |  |  |  |
| `negativeColor` | object |  |  |  |
| `reverse-color-legend` | boolean |  |  |  |
| `colorPanelTitles` | boolean |  |  |  |
| `date-label-format` | string |  | `YYYY` |  |
| `gridColumnCount` | number |  |  |  |
| `gridColumnCountMobile` | number |  |  |  |
| `gridColumnMinWidth` | number |  |  |  |
| `gridLayout` | string |  | `fixedCount` |  |
| `gridRowHeightFixed` | number |  |  |  |
| `gridRowHeightMode` | string |  | `fixed` |  |
| `gridRowHeightRatio` | number |  |  |  |
| `independentYScales` | boolean \| object |  |  |  |
| `panels` | object |  |  |  |
| `panelSortIndexes` | object |  |  |  |
| `sort` | object |  |  |  |
| `syncMultipleTooltips` | boolean |  |  |  |
| `valueLabels` | object |  |  |  |
| `xGridLabelAllColumns` | boolean |  |  |  |
| `yGridLabelAllColumns` | boolean |  |  |  |
| `absolute-scale` | boolean |  |  |  |
| `area-separator-color` | number \| string |  |  |  |
| `areaFill` | object |  |  |  |
| `categoryLabels` | object |  |  |  |
| `color-key` | boolean \| object |  |  |  |
| `custom-ticks` | string |  |  |  |
| `force-grid` | boolean |  |  |  |
| `grid-lines` | string \| boolean |  | `show` |  |
| `grid-lines-x` | object |  |  |  |
| `independentYScalesRounded` | boolean |  |  |  |
| `rotate-labels` | string |  | `auto` |  |
| `series-padding` | number |  |  |  |
| `sort-values` | boolean |  |  |  |
| `symbols` | object |  |  |  |
| `totalsLabels` | boolean |  |  |  |
| `value-label-visibility` | string |  | `always` |  |
| `xGridAlignment` | string |  | `baseline` |  |
| `yAxisLabels` | object |  |  |  |
| `custom-colors` |  |  |  |  |

_Generated from Datawrapper's defaultMetadata and 3000 public charts (2026-11-29)._
