# Grouped columns (`grouped-column-chart`)

Comparing 2–4 series over a few time periods or categories.

**Data:** First column: x labels/dates. Further columns: one numeric column per series.

```
Year,Exports,Imports
2021,1.3,1.1
2022,1.6,1.5
```

## Column roles (`metadata.axes`)

| Role | Accepts | Multiple | Optional |
|---|---|---|---|
| `columns` | number | yes | no |
| `labels` | text, date | no | no |

## `metadata.visualize` options

Defaults are Datawrapper's own; "Values" lists valid or commonly used values. Prefer the semantic `style` field of create_chart where it covers an option.

| Key | Type | Default | Values | Description |
|---|---|---|---|---|
| `dark-mode-invert` | boolean |  |  | Automatically adapt custom colors for dark mode. |
| `highlighted-series` | array |  |  | Series (column names) to highlight; all others are drawn in grey. Great for focusing on 1–3 lines. |
| `highlighted-values` | array |  |  | Category values (row labels) to highlight in bar/column charts. |
| `base-color` | number \| string | `0` |  | Default color of all bars/lines/symbols. Color as hex string ('#c71e1d') or integer index into the theme palette (0 = first palette color). |
| `color-by-column` | boolean | `false` |  | Color bars by a category column (set axes.colors to the column). |
| `color-category` | object | `{"map":{},"categoryOrder":[],"categoryLabels":{},"excludeFromKey":[]}` |  | Per-series/category colors: {map: {'<series or category>': '#hex'}, categoryLabels, categoryOrder, excludeFromKey}. Use the exact column header or category value as key. |
| `custom-range` | array | `["",""]` |  | Value axis range [min, max] for bar charts; '' = auto. |
| `custom-range-x` | array |  |  | X axis range as [min, max]; '' for automatic. |
| `custom-range-y` | array |  |  | Y axis range as [min, max]; use '' for automatic, e.g. [0, ''] to start at zero. |
| `custom-ticks-x` | string |  |  | Comma-separated explicit x ticks (numbers or dates). Empty = automatic. |
| `custom-ticks-y` | string |  |  | Comma-separated explicit y ticks, e.g. '0,25,50,75,100'. Empty = automatic. |
| `overlays` | array |  |  | Bar/column overlays: [{id, type: 'value' (one column, e.g. a target) \| 'range' (from/to columns, e.g. a confidence interval), from: '<column>', to: '<column>' (range only; value overlays use `to`), title, color, opacity (0–1), pattern: 'solid'\|'diagonal-up'\|'diagonal-down', labelDirectly, showInColorKey}]. Prefer style.overlays. |
| `plotHeightFixed` | number | `300` |  | Plot height in px when plotHeightMode = 'fixed'. |
| `plotHeightMode` | string | `"fixed"` | `fixed`, `ratio` | How the plot height is determined. |
| `plotHeightRatio` | number | `0.5` |  | Plot height as ratio of width when plotHeightMode = 'ratio' (0.5 = half as high as wide). |
| `range-annotations` | array | `[]` |  | Highlighted x/y ranges or reference lines. Prefer the `annotations` helper. Range annotations carry no text — pair them with a text annotation. |
| `reverse-order` | boolean | `false` |  | Reverse the order of bars/rows. |
| `rotate-labels` | string | `"auto"` | `auto`, `on` | Rotate x-axis labels of column charts ('auto' rotates long labels). |
| `series-padding` | number | `60` |  | Grouped columns: gap between the groups in percent. |
| `show-color-key` | boolean | `false` |  | Show a color legend (key) above the chart. |
| `show-tooltips` | boolean |  |  | Show tooltips on hover. |
| `sort-by` | string | `"first"` | `first`, `last` | Sort criterion (depends on chart type, e.g. 'end', 'start', 'difference', 'change'). |
| `stack-color-legend` | boolean | `false` |  | Stack legend items vertically instead of inline. |
| `text-annotations` | array | `[]` |  | Text labels placed on the chart. Prefer the create/update `annotations` helper — it fills required defaults. Arrays are replaced as a whole on PATCH. |
| `valueLabels` | object | `{"enabled":true,"preventOverlap":true,"format":null,"placement":"ou…` |  | Column/line value labels: {enabled, show: 'always'\|'hover', placement: 'inside'\|'outside'\|'below', format, preventOverlap}. |
| `x-grid` | string |  | `on`, `off`, `ticks` | Vertical grid lines / ticks. |
| `x-grid-format` | string |  | `auto` | X axis label format ('auto' or format string). numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' appends % (no multiplication: 7 → 7%; for 0–1 shares multiply first, e.g. number_divisor -2), '0.0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `xGridAlignment` | string | `"baseline"` | `baseline` | Column charts: x labels at the zero line or below the chart. |
| `y-grid` | string |  | `on`, `off`, `ticks` | Horizontal grid lines. |
| `y-grid-format` | string | `"0,0.[00]"` | `auto` | Y axis label format ('auto' or numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' appends % (no multiplication: 7 → 7%; for 0–1 shares multiply first, e.g. number_divisor -2), '0.0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'.) |
| `y-grid-label-align` | string |  | `left`, `right` | Alignment of y axis labels. |
| `y-grid-labels` | string |  | `auto`, `inside`, `outside`, `off` | Where y axis labels sit. |
| `bar-padding` | number |  |  | Gap between columns in percent of the column width (default 60). |
| `categoryLabels` | object |  |  | Column/line charts: label series directly or in a color key: {enabled, position: 'direct'\|'color-key'}. |
| `totalsLabels` | boolean |  |  | Stacked column charts: show the total above each column. |
| `compare` | object |  |  | Column charts: compare with a second column (axes.column2): {enabled, differenceLabel}. |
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
| `color-key` | boolean | `true` |  |  |
| `custom-ticks` | string | `""` |  |  |
| `grid-lines` | string \| boolean | `"show"` | `show`, `false`, `true` |  |
| `grid-lines-x` | object | `{"enabled":false,"type":"ticks"}` |  |  |
| `negativeColor` | object |  |  |  |
| `sort-values` | boolean | `false` |  |  |
| `yAxisLabels` | object | `{"enabled":true,"placement":"outside","alignment":"left"}` |  |  |
| `chart-type-set` | boolean |  |  |  |
| `label-margin` | number |  |  |  |
| `absolute-scale` | boolean |  |  |  |
| `reverse-color-legend` | boolean |  |  |  |
| `category` | string |  | `direct` |  |
| `label-space` | number |  |  |  |
| `disable-tabs` | boolean |  |  |  |
| `independentYScalesRounded` | boolean |  |  |  |
| `panels` | object |  |  |  |
| `panelSortIndexes` | object |  |  |  |
| `syncMultipleTooltips` | boolean |  |  |  |
| `connect-bars` | boolean |  |  |  |
| `normalize` | boolean |  |  |  |
| `highlights` | array |  |  |  |
| `x-grid-labels` | string |  | `on` |  |
| `custom-colors` |  |  |  |  |

_Generated from Datawrapper's defaultMetadata and 2500 public charts (2026-11-29)._
