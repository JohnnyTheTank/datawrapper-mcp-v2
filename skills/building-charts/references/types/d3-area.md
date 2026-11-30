# Area chart (`d3-area`)

Volume over time; stacked areas for composition over time.

**Data:** First column: dates/numbers (x). Further numeric columns: one area each.

```
Year,Solar,Wind
2015,38,79
2020,50,132
```

## Column roles (`metadata.axes`)

| Role | Accepts | Multiple | Optional |
|---|---|---|---|
| `x` | text, date, number | no | no |
| `y` | number | yes | no |

## `metadata.visualize` options

Defaults are Datawrapper's own; "Values" lists valid or commonly used values. Prefer the semantic `style` field of create_chart where it covers an option.

| Key | Type | Default | Values | Description |
|---|---|---|---|---|
| `dark-mode-invert` | boolean |  |  | Automatically adapt custom colors for dark mode. |
| `highlighted-series` | array |  |  | Series (column names) to highlight; all others are drawn in grey. Great for focusing on 1–3 lines. |
| `highlighted-values` | array |  |  | Category values (row labels) to highlight in bar/column charts. |
| `area-opacity` | number | `0.5` |  | Opacity of areas (0–1). |
| `area-separator-lines` | boolean | `false` |  | Draw separator lines between stacked areas. |
| `base-color` | number \| string | `0` |  | Default color of all bars/lines/symbols. Color as hex string ('#c71e1d') or integer index into the theme palette (0 = first palette color). |
| `color-category` | object | `{"map":{}}` |  | Per-series/category colors: {map: {'<series or category>': '#hex'}, categoryLabels, categoryOrder, excludeFromKey}. Use the exact column header or category value as key. |
| `connector-lines` | boolean |  |  | Draw connector lines from line ends to their labels. |
| `custom-area-fills` | array |  |  | Fill the area between two lines (or a line and the zero line): [{from: '<column>', to: '<column>' \| '--zero-baseline--', color, opacity (0–1), useMixedColors, colorNegative, interpolation}]. |
| `custom-range-x` | array | `["",""]` |  | X axis range as [min, max]; '' for automatic. |
| `custom-range-y` | array | `["",""]` |  | Y axis range as [min, max]; use '' for automatic, e.g. [0, ''] to start at zero. |
| `custom-ticks-x` | string | `""` |  | Comma-separated explicit x ticks (numbers or dates). Empty = automatic. |
| `custom-ticks-y` | string | `""` |  | Comma-separated explicit y ticks, e.g. '0,25,50,75,100'. Empty = automatic. |
| `interpolation` | string | `"linear"` | `linear`, `monotone-x`, `step`, `step-after`, `step-before`, `cardinal`, `natural` | Line curve. |
| `label-colors` | boolean |  |  | Color line/direct labels like their series. |
| `lines` | object |  |  | Per-line styling keyed by column name: {'<column>': {width: 'style0'(2px)\|'style1'(3px)\|'style2'(4px)\|'style3'(1px)\|'invisible', dash: 'style1' (dotted)\|'style2' (short dashes)\|'style3' (long dashes), connectMissingPoints (draw across empty cells), repeat: {enabled, color, dash, width, showInLegend} (multiple-lines: the line in every panel), interpolation, symbols: {enabled, shape, style, on: 'every'\|'last'\|'first'\|'both', size}, valueLabels: {enabled, first, last, maxInnerLabels, lastValueOutside}, directLabel, colorKey}}. |
| `overlays` | array |  |  | Bar/column overlays: [{id, type: 'value' (one column, e.g. a target) \| 'range' (from/to columns, e.g. a confidence interval), from: '<column>', to: '<column>' (range only; value overlays use `to`), title, color, opacity (0–1), pattern: 'solid'\|'diagonal-up'\|'diagonal-down', labelDirectly, showInColorKey}]. Prefer style.overlays. |
| `plotHeightFixed` | number | `300` |  | Plot height in px when plotHeightMode = 'fixed'. |
| `plotHeightMode` | string | `"fixed"` | `fixed`, `ratio` | How the plot height is determined. |
| `plotHeightRatio` | number | `0.5` |  | Plot height as ratio of width when plotHeightMode = 'ratio' (0.5 = half as high as wide). |
| `range-annotations` | array | `[]` |  | Highlighted x/y ranges or reference lines. Prefer the `annotations` helper. Range annotations carry no text — pair them with a text annotation. |
| `scale-y` | string |  | `linear`, `log` | Y axis scale. |
| `show-color-key` | boolean | `true` |  | Show a color legend (key) above the chart. |
| `show-tooltips` | boolean | `true` |  | Show tooltips on hover. |
| `sort-areas` | string | `"keep"` | `keep`, `asc`, `desc` | Area order. |
| `stack-areas` | boolean | `true` |  | Stack the areas on top of each other. |
| `stack-color-legend` | boolean | `false` |  | Stack legend items vertically instead of inline. |
| `stack-to-100` | boolean | `false` |  | Stack areas to 100% (shares). |
| `text-annotations` | array | `[]` |  | Text labels placed on the chart. Prefer the create/update `annotations` helper — it fills required defaults. Arrays are replaced as a whole on PATCH. |
| `value-label-colors` | boolean |  |  | Color value labels like their series. |
| `x-grid` | string | `"off"` | `on`, `off`, `ticks` | Vertical grid lines / ticks. |
| `x-grid-format` | string | `"auto"` | `auto` | X axis label format ('auto' or format string). numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' appends % (no multiplication: 7 → 7%; for 0–1 shares multiply first, e.g. number_divisor -2), '0.0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `y-grid` | string | `"on"` | `on`, `off`, `ticks` | Horizontal grid lines. |
| `y-grid-format` | string | `"0,0.[00]"` | `auto`, `0%` | Y axis label format ('auto' or numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' appends % (no multiplication: 7 → 7%; for 0–1 shares multiply first, e.g. number_divisor -2), '0.0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'.) |
| `y-grid-label-align` | string | `"left"` | `left`, `right` | Alignment of y axis labels. |
| `y-grid-labels` | string | `"auto"` | `auto`, `inside`, `outside`, `off` | Where y axis labels sit. |
| `y-grid-subdivide` | boolean |  |  | Allow intermediate grid lines between ticks. |
| `colorPanelTitles` | boolean |  |  | Small multiples: color panel titles like their line. |
| `gridColumnCount` | number |  |  | Small multiples: panels per row on desktop (gridLayout 'fixedCount'). |
| `gridColumnCountMobile` | number |  |  | Small multiples: panels per row on mobile. |
| `gridColumnMinWidth` | number |  |  | Small multiples: minimum panel width in px (gridLayout 'minimumWidth'). |
| `gridLayout` | string |  | `fixedCount`, `minimumWidth` | Small multiples: fixed number of panels per row or a minimum panel width. |
| `gridRowHeightFixed` | number |  |  | Small multiples: panel height in px. |
| `gridRowHeightMode` | string |  | `fixed`, `ratio` | Small multiples: panel height mode. |
| `gridRowHeightRatio` | number |  |  | Small multiples: panel height as a share of its width. |
| `independentYScales` | boolean |  |  | Small multiples: every panel gets its own y scale (turns off custom range, ticks and log). |
| `sort` | object |  |  | Small multiples: sort the panels {enabled, by: 'start'\|'end'\|'diff'\|'change'\|'range'\|'title', reverse}. |
| `xGridLabelAllColumns` | boolean |  |  | Small multiples: x-axis labels in every panel. |
| `yGridLabelAllColumns` | boolean |  |  | Small multiples: y-axis labels in every panel. |
| `areaFill` | object |  |  | Multiple lines: fill below each line {enabled, to, color, opacity, useLineColor, colorNegative}. |
| `tooltip-number-format` | string \| null | `null` |  | Number format in tooltips. numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' appends % (no multiplication: 7 → 7%; for 0–1 shares multiply first, e.g. number_divisor -2), '0.0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `tooltip-x-format` | null | `null` |  | Date/number format of the x value in tooltips, e.g. 'MMMM YYYY'. |
| `area-separator-color` | number \| string | `0` |  |  |
| `chart-type-set` | boolean |  |  |  |
| `label-margin` | number |  |  |  |
| `reverse-color-legend` | boolean | `false` |  |  |
| `text-annotations[]` | object |  |  |  |
| `custom-colors` | object |  |  |  |
| `variate-colors` | boolean |  |  |  |
| `independentYScalesRounded` | boolean |  |  |  |
| `panels` | object |  |  |  |
| `panelSortIndexes` | object |  |  |  |
| `syncMultipleTooltips` | boolean |  |  |  |
| `range-annotations[]` | object |  |  |  |
| `symbols` | object |  |  |  |

_Generated from Datawrapper's defaultMetadata and 2500 public charts (2026-11-29)._
