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
| `bar-padding` | number | `60` |  | Gap between columns in percent of the column width (default 60). |
| `base-color` | number \| string | `0` |  | Default color of all bars/lines/symbols. Color as hex string ('#c71e1d') or integer index into the theme palette (0 = first palette color). |
| `color-by-column` | boolean | `false` |  | Color bars by a category column (set axes.colors to the column). |
| `color-category` | object | `{"map":{},"categoryLabels":{},"categoryOrder":[],"excludeFromKey":[]}` |  | Per-series/category colors: {map: {'<series or category>': '#hex'}, categoryLabels, categoryOrder, excludeFromKey}. Use the exact column header or category value as key. |
| `colorPanelTitles` | boolean | `false` |  | Small multiples: color panel titles like their line. |
| `custom-range-x` | array | `["",""]` |  | X axis range as [min, max]; '' for automatic. |
| `custom-range-y` | array | `["",""]` |  | Y axis range as [min, max]; use '' for automatic, e.g. [0, ''] to start at zero. |
| `custom-ticks-x` | string | `""` |  | Comma-separated explicit x ticks (numbers or dates). Empty = automatic. |
| `custom-ticks-y` | string | `""` |  | Comma-separated explicit y ticks, e.g. '0,25,50,75,100'. Empty = automatic. |
| `dark-mode-invert` | boolean |  |  | Automatically adapt custom colors for dark mode. |
| `gridColumnCount` | number | `4` |  | Small multiples: panels per row on desktop (gridLayout 'fixedCount'). |
| `gridColumnCountMobile` | number | `2` |  | Small multiples: panels per row on mobile. |
| `gridColumnMinWidth` | number | `200` |  | Small multiples: minimum panel width in px (gridLayout 'minimumWidth'). |
| `gridLayout` | string | `"fixedCount"` | `fixedCount`, `minimumWidth` | Small multiples: fixed number of panels per row or a minimum panel width. |
| `gridRowHeightFixed` | number | `140` |  | Small multiples: panel height in px. |
| `gridRowHeightMode` | string | `"fixed"` | `fixed`, `ratio` | Small multiples: panel height mode. |
| `gridRowHeightRatio` | number | `1` |  | Small multiples: panel height as a share of its width. |
| `highlighted-series` | array |  |  | Series (column names) to highlight; all others are drawn in grey. Great for focusing on 1–3 lines. |
| `highlighted-values` | array |  |  | Category values (row labels) to highlight in bar/column charts. |
| `independentYScales` | boolean | `false` |  | Small multiples: every panel gets its own y scale (turns off custom range, ticks and log). |
| `overlays` | array | `[]` |  | Bar/column overlays: [{id, type: 'value' (one column, e.g. a target) \| 'range' (from/to columns, e.g. a confidence interval), from: '<column>', to: '<column>' (range only; value overlays use `to`), title, color, opacity (0–1), pattern: 'solid'\|'diagonal-up'\|'diagonal-down', labelDirectly, showInColorKey}]. Prefer style.overlays. |
| `plotHeightFixed` | number |  |  | Plot height in px when plotHeightMode = 'fixed'. |
| `plotHeightMode` | string |  | `fixed`, `ratio` | How the plot height is determined. |
| `plotHeightRatio` | number |  |  | Plot height as ratio of width when plotHeightMode = 'ratio' (0.5 = half as high as wide). |
| `range-annotations` | array | `[]` |  | Highlighted x/y ranges or reference lines. Prefer the `annotations` helper. Range annotations carry no text — pair them with a text annotation. |
| `reverse-order` | boolean | `false` |  | Reverse the order of bars/rows. |
| `rotate-labels` | string | `"auto"` | `auto`, `off` | Rotate x-axis labels of column charts ('auto' rotates long labels). |
| `show-color-key` | boolean | `false` |  | Show a color legend (key) above the chart. |
| `show-tooltips` | boolean | `true` |  | Show tooltips on hover. |
| `sort` | object | `{"enabled":false,"reverse":false,"by":"end"}` |  | Small multiples: sort the panels {enabled, by: 'start'\|'end'\|'diff'\|'change'\|'range'\|'title', reverse}. |
| `stack-color-legend` | boolean | `false` |  | Stack legend items vertically instead of inline. |
| `text-annotations` | array | `[]` |  | Text labels placed on the chart. Prefer the create/update `annotations` helper — it fills required defaults. Arrays are replaced as a whole on PATCH. |
| `valueLabels` | object | `{"enabled":false,"format":null,"placement":"outside","preventOverla…` |  | Column/line value labels: {enabled, show: 'always'\|'hover', placement: 'inside'\|'outside'\|'below', format, preventOverlap}. |
| `x-grid` | string | `"off"` | `on`, `off`, `ticks` | Vertical grid lines / ticks. |
| `x-grid-format` | string | `"auto"` | `auto`, `YYYY` | X axis label format ('auto' or format string). numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' appends % (no multiplication: 7 → 7%; for 0–1 shares multiply first, e.g. number_divisor -2), '0.0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `xGridAlignment` | string | `"baseline"` | `baseline` | Column charts: x labels at the zero line or below the chart. |
| `xGridLabelAllColumns` | boolean | `false` |  | Small multiples: x-axis labels in every panel. |
| `y-grid` | string | `"on"` | `on`, `off`, `ticks` | Horizontal grid lines. |
| `y-grid-format` | string | `"auto"` | `auto`, `0%`, `0.[0]%` | Y axis label format ('auto' or numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' appends % (no multiplication: 7 → 7%; for 0–1 shares multiply first, e.g. number_divisor -2), '0.0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'.) |
| `y-grid-label-align` | string | `"left"` | `left`, `right` | Alignment of y axis labels. |
| `y-grid-labels` | string | `"inside"` | `auto`, `inside`, `outside`, `off` | Where y axis labels sit. |
| `yGridLabelAllColumns` | boolean | `false` |  | Small multiples: y-axis labels in every panel. |
| `custom-range` | array |  |  | Value axis range [min, max] for bar charts; '' = auto. |
| `sort-by` | string |  | `first` | Sort criterion (depends on chart type, e.g. 'end', 'start', 'difference', 'change'). |
| `categoryLabels` | object |  |  | Column/line charts: label series directly or in a color key: {enabled, position: 'direct'\|'color-key'}. |
| `series-padding` | number |  |  | Grouped columns: gap between the groups in percent. |
| `totalsLabels` | boolean |  |  | Stacked column charts: show the total above each column. |
| `compare` | object |  |  | Column charts: compare with a second column (axes.column2): {enabled, differenceLabel}. |
| `tooltip-number-format` | string \| null | `null` | `0%` | Number format in tooltips. numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' appends % (no multiplication: 7 → 7%; for 0–1 shares multiply first, e.g. number_divisor -2), '0.0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `tooltip-x-format` | string \| null | `null` |  | Date/number format of the x value in tooltips, e.g. 'MMMM YYYY'. |
| `chart-type-set` | boolean |  |  |  |
| `highlights` | array | `[]` |  |  |
| `independentYScalesRounded` | boolean | `true` |  |  |
| `label-margin` | number |  |  |  |
| `negativeColor` | object | `{"enabled":false,"value":null}` |  |  |
| `panels` | object | `{}` |  |  |
| `panelSortIndexes` | object | `{}` |  |  |
| `syncMultipleTooltips` | boolean | `true` |  |  |
| `x-grid-labels` | string | `"on"` | `on` |  |
| `absolute-scale` | boolean |  |  |  |
| `custom-ticks` | string |  |  |  |
| `grid-lines` | string |  | `show` |  |
| `grid-lines-x` | object |  |  |  |
| `reverse-color-legend` | boolean |  |  |  |
| `sort-values` | boolean |  |  |  |
| `yAxisLabels` | object |  |  |  |
| `category` | string |  | `direct` |  |
| `color-key` | boolean |  |  |  |
| `label-space` | number |  |  |  |
| `disable-tabs` | boolean |  |  |  |
| `text-annotations[]` | object |  |  |  |
| `rotation_angle` | number |  |  |  |
| `connect-bars` | boolean |  |  |  |
| `normalize` | boolean |  |  |  |
| `custom-colors` |  |  |  |  |

_Generated from Datawrapper's defaultMetadata and 2500 public charts (2026-11-29)._
