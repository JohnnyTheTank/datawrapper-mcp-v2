# Column chart (`column-chart`)

One value over a limited number of time periods (≤ ~30) or a distribution (histogram).

**Avoid when:** Many time points (use a line chart) or long category names (use bars).

**Data:** First column: labels or dates. Second column: one numeric value. Extra numeric columns become switchable tabs.

```
Year,Unemployment rate
2019,5.0
2020,5.9
2021,5.7
```

## Column roles (`metadata.axes`)

| Role | Accepts | Multiple | Optional |
|---|---|---|---|
| `column` | number | no | yes |
| `column2` | number | no | yes |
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
| `y-grid-format` | string | `"0,0.[00]"` | `auto`, `0%`, `0,0.[00]`, `0` | Y axis label format ('auto' or numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'.) |
| `bar-padding` | number | `60` |  | Gap between columns in percent (0–100). |
| `color-by-column` | boolean | `false` |  | Color bars by a category column (set axes.colors to the column). |
| `color-category` | object | `{"map":{},"categoryOrder":[],"categoryLabels":{},"excludeFromKey":[]}` |  | Per-series/category colors: {map: {'<series or category>': '#hex'}, categoryLabels, categoryOrder, excludeFromKey}. Use the exact column header or category value as key. |
| `custom-range` | array | `["",""]` |  | Value axis range [min, max] for bar charts; '' = auto. |
| `custom-range-x` | array | `["",""]` |  | X axis range as [min, max]; '' for automatic. |
| `custom-ticks-x` | string | `""` |  | Comma-separated explicit x ticks (numbers or dates). Empty = automatic. |
| `plotHeightFixed` | number | `300` |  | Plot height in px when plotHeightMode = 'fixed'. |
| `plotHeightMode` | string | `"fixed"` | `fixed`, `ratio` | How the plot height is determined. |
| `plotHeightRatio` | number | `0.5` |  | Plot height as ratio of width when plotHeightMode = 'ratio' (0.5 = half as high as wide). |
| `range-annotations` | array | `[]` |  | Highlighted x/y ranges or reference lines. Prefer the `annotations` helper. Range annotations carry no text — pair them with a text annotation. |
| `show-color-key` | boolean | `false` |  | Show a color legend (key) above the chart. |
| `text-annotations` | array | `[]` |  | Text labels placed on the chart. Prefer the create/update `annotations` helper — it fills required defaults. Arrays are replaced as a whole on PATCH. |
| `x-grid-format` | string | `"auto"` | `auto`, `YYYY` | X axis label format ('auto' or format string). numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `reverse-order` | boolean | `false` |  | Reverse the order of bars/rows. |
| `sort-by` | string | `"first"` | `first` | Sort criterion (depends on chart type, e.g. 'end', 'start', 'difference', 'change'). |
| `stack-color-legend` | boolean | `false` |  | Stack legend items vertically instead of inline. |
| `custom-range-y` | array |  |  | Y axis range as [min, max]; use '' for automatic, e.g. [0, ''] to start at zero. |
| `custom-ticks-y` | string |  |  | Comma-separated explicit y ticks, e.g. '0,25,50,75,100'. Empty = automatic. |
| `show-tooltips` | boolean |  |  | Show tooltips on hover. |
| `x-grid` | string |  | `on`, `off`, `ticks` | Vertical grid lines / ticks. |
| `y-grid` | string |  | `on`, `off`, `ticks` | Horizontal grid lines. |
| `y-grid-label-align` | string |  | `left`, `right` | Alignment of y axis labels. |
| `y-grid-labels` | string |  | `auto`, `inside`, `outside`, `off` | Where y axis labels sit. |
| `negativeColor` | object | `{"enabled":false,"value":null}` |  |  |
| `custom-ticks` | string | `""` |  |  |
| `grid-lines` | string \| boolean | `"show"` | `show`, `true`, `false` |  |
| `grid-lines-x` | object | `{"enabled":false,"type":"ticks"}` |  |  |
| `valueLabels` | object | `{"enabled":true,"preventOverlap":true,"format":null,"placement":"ou…` |  |  |
| `yAxisLabels` | object | `{"enabled":true,"placement":"outside","alignment":"left"}` |  |  |
| `absolute-scale` | boolean | `false` |  |  |
| `compare` | object | `{"enabled":false,"differenceLabel":true}` |  |  |
| `disable-tabs` | boolean | `true` |  |  |
| `overlays` | array | `[]` |  |  |
| `rotate-labels` | string \| boolean | `"auto"` | `auto`, `off`, `on` |  |
| `sort-values` | boolean | `false` |  |  |
| `xGridAlignment` | string | `"baseline"` | `baseline` |  |
| `label-margin` | number |  |  |  |
| `chart-type-set` | boolean |  |  |  |
| `categoryLabels` | object |  |  |  |
| `color-key` | boolean \| object |  |  |  |
| `reverse-color-legend` | boolean |  |  |  |
| `series-padding` | number |  |  |  |
| `category` | string |  | `direct` |  |
| `label-space` | number |  |  |  |
| `totalsLabels` | boolean |  |  |  |
| `colorPanelTitles` | boolean |  |  |  |
| `gridColumnCount` | number |  |  |  |
| `gridColumnCountMobile` | number |  |  |  |
| `gridColumnMinWidth` | number |  |  |  |
| `gridLayout` | string |  | `fixedCount` |  |
| `gridRowHeightFixed` | number |  |  |  |
| `gridRowHeightMode` | string |  | `fixed` |  |
| `gridRowHeightRatio` | number |  |  |  |
| `independentYScales` | boolean |  |  |  |
| `panels` | object |  |  |  |
| `panelSortIndexes` | object |  |  |  |
| `sort` | object |  |  |  |
| `syncMultipleTooltips` | boolean |  |  |  |
| `xGridLabelAllColumns` | boolean |  |  |  |
| `yGridLabelAllColumns` | boolean |  |  |  |
| `independentYScalesRounded` | boolean |  |  |  |
| `custom-colors` |  |  |  |  |

_Generated from Datawrapper's defaultMetadata and 3000 public charts (2026-11-29)._
