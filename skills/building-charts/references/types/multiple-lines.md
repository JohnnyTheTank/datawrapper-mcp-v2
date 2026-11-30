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
| `areaFill` | object | `{"enabled":false,"opacity":0.3,"colorNegative":"#E31A1C","to":"--ze…` |  | Multiple lines: fill below each line {enabled, to, color, opacity, useLineColor, colorNegative}. |
| `base-color` | number \| string | `0` |  | Default color of all bars/lines/symbols. Color as hex string ('#c71e1d') or integer index into the theme palette (0 = first palette color). |
| `color-category` | object | `{"map":{}}` |  | Per-series/category colors: {map: {'<series or category>': '#hex'}, categoryLabels, categoryOrder, excludeFromKey}. Use the exact column header or category value as key. |
| `colorPanelTitles` | boolean | `false` |  | Small multiples: color panel titles like their line. |
| `custom-area-fills` | array | `[]` |  | Fill the area between two lines (or a line and the zero line): [{from: '<column>', to: '<column>' \| '--zero-baseline--', color, opacity (0–1), useMixedColors, colorNegative, interpolation}]. |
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
| `interpolation` | string | `"linear"` | `linear`, `monotone-x`, `step`, `step-after`, `step-before`, `cardinal`, `natural` | Line curve. |
| `lines` | object | `{}` |  | Per-line styling keyed by column name: {'<column>': {width: 'style0'(2px)\|'style1'(3px)\|'style2'(4px)\|'style3'(1px)\|'invisible', dash: 'style1' (dotted)\|'style2' (short dashes)\|'style3' (long dashes), connectMissingPoints (draw across empty cells), repeat: {enabled, color, dash, width, showInLegend} (multiple-lines: the line in every panel), interpolation, symbols: {enabled, shape, style, on: 'every'\|'last'\|'first'\|'both', size}, valueLabels: {enabled, first, last, maxInnerLabels, lastValueOutside}, directLabel, colorKey}}. |
| `overlays` | array |  |  | Bar/column overlays: [{id, type: 'value' (one column, e.g. a target) \| 'range' (from/to columns, e.g. a confidence interval), from: '<column>', to: '<column>' (range only; value overlays use `to`), title, color, opacity (0–1), pattern: 'solid'\|'diagonal-up'\|'diagonal-down', labelDirectly, showInColorKey}]. Prefer style.overlays. |
| `range-annotations` | array | `[]` |  | Highlighted x/y ranges or reference lines. Prefer the `annotations` helper. Range annotations carry no text — pair them with a text annotation. |
| `scale-y` | string | `"linear"` | `linear`, `log` | Y axis scale. |
| `show-tooltips` | boolean | `true` |  | Show tooltips on hover. |
| `sort` | object | `{"enabled":false,"reverse":false,"by":"end","series":null}` |  | Small multiples: sort the panels {enabled, by: 'start'\|'end'\|'diff'\|'change'\|'range'\|'title', reverse}. |
| `text-annotations` | array | `[]` |  | Text labels placed on the chart. Prefer the create/update `annotations` helper — it fills required defaults. Arrays are replaced as a whole on PATCH. |
| `x-grid` | string | `"off"` | `on`, `off`, `ticks` | Vertical grid lines / ticks. |
| `x-grid-format` | string | `"auto"` | `auto`, `YYYY` | X axis label format ('auto' or format string). numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' appends % (no multiplication: 7 → 7%; for 0–1 shares multiply first, e.g. number_divisor -2), '0.0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `xGridLabelAllColumns` | boolean | `false` |  | Small multiples: x-axis labels in every panel. |
| `y-grid` | string | `"on"` | `on`, `off`, `ticks` | Horizontal grid lines. |
| `y-grid-format` | string | `"auto"` | `auto`, `0%` | Y axis label format ('auto' or numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' appends % (no multiplication: 7 → 7%; for 0–1 shares multiply first, e.g. number_divisor -2), '0.0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'.) |
| `y-grid-label-align` | string | `"left"` | `left`, `right` | Alignment of y axis labels. |
| `y-grid-labels` | string | `"inside"` | `auto`, `inside`, `outside`, `off` | Where y axis labels sit. |
| `yGridLabelAllColumns` | boolean | `false` |  | Small multiples: y-axis labels in every panel. |
| `label-colors` | boolean |  |  | Color line/direct labels like their series. |
| `connector-lines` | boolean |  |  | Draw connector lines from line ends to their labels. |
| `y-grid-subdivide` | boolean |  |  | Allow intermediate grid lines between ticks. |
| `plotHeightFixed` | number |  |  | Plot height in px when plotHeightMode = 'fixed'. |
| `plotHeightMode` | string |  | `fixed`, `ratio` | How the plot height is determined. |
| `plotHeightRatio` | number |  |  | Plot height as ratio of width when plotHeightMode = 'ratio' (0.5 = half as high as wide). |
| `value-label-colors` | boolean |  |  | Color value labels like their series. |
| `stack-color-legend` | boolean | `false` |  | Stack legend items vertically instead of inline. |
| `show-color-key` | boolean |  |  | Show a color legend (key) above the chart. |
| `tooltip-number-format` | string \| null | `null` |  | Number format in tooltips. numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' appends % (no multiplication: 7 → 7%; for 0–1 shares multiply first, e.g. number_divisor -2), '0.0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `stack-to-100` | boolean |  |  | Stack areas to 100% (shares). |
| `tooltip-x-format` | string \| null | `null` |  | Date/number format of the x value in tooltips, e.g. 'MMMM YYYY'. |
| `chart-type-set` | boolean |  |  |  |
| `independentYScalesRounded` | boolean | `true` |  |  |
| `panels` | object | `{}` |  |  |
| `panelSortIndexes` | object | `{}` |  |  |
| `symbols` | object | `{"enabled":false,"on":"both","size":3.5,"opacity":1,"shape":"circle…` |  |  |
| `syncMultipleTooltips` | boolean | `true` |  |  |
| `label-margin` | number |  |  |  |
| `variate-colors` | boolean |  |  |  |
| `text-annotations[]` | object |  |  |  |
| `reverse-color-legend` | boolean |  |  |  |
| `range-annotations[]` | object |  |  |  |
| `connect-bars` | boolean |  |  |  |
| `normalize` | boolean |  |  |  |
| `custom-colors` |  |  |  |  |
| `datasetType` | string | `"auto"` |  |  |

_Generated from Datawrapper's defaultMetadata and 2500 public charts (2026-11-29)._
