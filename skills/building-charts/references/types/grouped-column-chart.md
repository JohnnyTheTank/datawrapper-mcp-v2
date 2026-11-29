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
| `connector-lines` | boolean |  |  | Draw connector lines from line ends to their labels. |
| `custom-area-fills` | array |  |  | Fill the area between two lines (or a line and the zero line): [{from: '<column>', to: '<column>' \| '--zero-baseline--', color, opacity (0–1), useMixedColors, colorNegative, interpolation}]. |
| `custom-range` | array | `["",""]` |  | Value axis range [min, max] for bar charts; '' = auto. |
| `custom-range-x` | array |  |  | X axis range as [min, max]; '' for automatic. |
| `custom-range-y` | array |  |  | Y axis range as [min, max]; use '' for automatic, e.g. [0, ''] to start at zero. |
| `custom-ticks-x` | string |  |  | Comma-separated explicit x ticks (numbers or dates). Empty = automatic. |
| `custom-ticks-y` | string |  |  | Comma-separated explicit y ticks, e.g. '0,25,50,75,100'. Empty = automatic. |
| `interpolation` | string |  | `linear`, `monotone-x`, `step`, `step-after`, `step-before`, `cardinal`, `natural` | Line curve. |
| `label-colors` | boolean |  |  | Color line/direct labels like their series. |
| `lines` | object |  |  | Per-line styling keyed by column name: {'<column>': {width: 'style0'(2px)\|'style1'(3px)\|'style2'(4px)\|'style3'(1px)\|'invisible', dash: 'style1'\|'style2'\|'style3', interpolation, symbols: {enabled, shape, style, on: 'every'\|'last'\|'first', size}, valueLabels: {enabled, first, last}, directLabel, colorKey}}. |
| `plotHeightFixed` | number | `300` |  | Plot height in px when plotHeightMode = 'fixed'. |
| `plotHeightMode` | string | `"fixed"` | `fixed`, `ratio` | How the plot height is determined. |
| `plotHeightRatio` | number | `0.5` |  | Plot height as ratio of width when plotHeightMode = 'ratio' (0.5 = half as high as wide). |
| `range-annotations` | array | `[]` |  | Highlighted x/y ranges or reference lines. Prefer the `annotations` helper. Range annotations carry no text — pair them with a text annotation. |
| `reverse-order` | boolean | `false` |  | Reverse the order of bars/rows. |
| `scale-y` | string |  | `linear`, `log` | Y axis scale. |
| `show-color-key` | boolean | `false` |  | Show a color legend (key) above the chart. |
| `show-tooltips` | boolean |  |  | Show tooltips on hover. |
| `sort-by` | string | `"first"` | `first`, `last` | Sort criterion (depends on chart type, e.g. 'end', 'start', 'difference', 'change'). |
| `stack-color-legend` | boolean | `false` |  | Stack legend items vertically instead of inline. |
| `text-annotations` | array | `[]` |  | Text labels placed on the chart. Prefer the create/update `annotations` helper — it fills required defaults. Arrays are replaced as a whole on PATCH. |
| `value-label-colors` | boolean |  |  | Color value labels like their series. |
| `x-grid` | string |  | `on`, `off`, `ticks` | Vertical grid lines / ticks. |
| `x-grid-format` | string |  | `auto` | X axis label format ('auto' or format string). numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `y-grid` | string |  | `on`, `off`, `ticks` | Horizontal grid lines. |
| `y-grid-format` | string | `"0,0.[00]"` | `auto` | Y axis label format ('auto' or numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'.) |
| `y-grid-label-align` | string |  | `left`, `right` | Alignment of y axis labels. |
| `y-grid-labels` | string |  | `auto`, `inside`, `outside`, `off` | Where y axis labels sit. |
| `y-grid-subdivide` | boolean |  |  | Allow intermediate grid lines between ticks. |
| `bar-padding` | number |  |  | Gap between columns in percent (0–100). |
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
| `thick` | boolean |  |  | Thicker bars. |
| `tick-position` | string |  | `top`, `bottom` | Axis tick position. |
| `value-label-alignment` | string |  | `left`, `right` | Value label position for bars. |
| `swap-labels` | boolean |  |  | Swap category and value label positions. |
| `show-category-labels` | boolean |  |  | Show category labels. |
| `sort-bars` | boolean |  |  | Sort bars by value (descending). Recommended unless categories have a natural order. |
| `range-extent` | string |  | `nice`, `custom`, `data` | Axis extent. |
| `thick-arrows` | boolean |  |  | Thicker arrows in arrow plots. |
| `stack-percentages` | boolean |  |  | Show stacked bars as percentages of the row total. |
| `value-label-mode` | string |  | `left`, `diverging` | Where stacked-bar value labels go. |
| `area-opacity` | number |  |  | Opacity of areas (0–1). |
| `area-separator-lines` | boolean |  |  | Draw separator lines between stacked areas. |
| `sort-areas` | string |  | `keep`, `asc`, `desc` | Area order. |
| `stack-areas` | boolean |  |  | Stack the areas on top of each other. |
| `stack-to-100` | boolean |  |  | Stack areas to 100% (shares). |
| `color-key` | boolean | `true` |  |  |
| `custom-ticks` | string | `""` |  |  |
| `grid-lines` | string \| boolean | `"show"` | `show`, `false`, `true` |  |
| `grid-lines-x` | object | `{"enabled":false,"type":"ticks"}` |  |  |
| `negativeColor` | object |  |  |  |
| `overlays` | array |  |  |  |
| `rotate-labels` | string | `"auto"` | `auto`, `on`, `off` |  |
| `series-padding` | number | `60` |  |  |
| `sort-values` | boolean | `false` |  |  |
| `valueLabels` | object | `{"enabled":true,"preventOverlap":true,"format":null,"placement":"ou…` |  |  |
| `xGridAlignment` | string | `"baseline"` | `baseline` |  |
| `yAxisLabels` | object | `{"enabled":true,"placement":"outside","alignment":"left"}` |  |  |
| `chart-type-set` | boolean |  |  |  |
| `label-margin` | number |  |  |  |
| `absolute-scale` | boolean |  |  |  |
| `reverse-color-legend` | boolean |  |  |  |
| `category` | string |  | `direct` |  |
| `categoryLabels` | object |  |  |  |
| `label-space` | number |  |  |  |
| `totalsLabels` | boolean |  |  |  |
| `date-label-format` | string |  | `YYYY` |  |
| `force-grid` | boolean |  |  |  |
| `value-label-visibility` | string |  | `always` |  |
| `compact-group-labels` | boolean |  |  |  |
| `compare` | object |  |  |  |
| `disable-tabs` | boolean |  |  |  |
| `colorPanelTitles` | boolean |  |  |  |
| `gridColumnCount` | number |  |  |  |
| `gridColumnCountMobile` | number |  |  |  |
| `gridColumnMinWidth` | number |  |  |  |
| `gridLayout` | string |  | `fixedCount` |  |
| `gridRowHeightFixed` | number |  |  |  |
| `gridRowHeightMode` | string |  | `fixed` |  |
| `gridRowHeightRatio` | number |  |  |  |
| `independentYScales` | boolean |  |  |  |
| `independentYScalesRounded` | boolean |  |  |  |
| `panels` | object |  |  |  |
| `panelSortIndexes` | object |  |  |  |
| `sort` | object |  |  |  |
| `syncMultipleTooltips` | boolean |  |  |  |
| `xGridLabelAllColumns` | boolean |  |  |  |
| `yGridLabelAllColumns` | boolean |  |  |  |
| `independent-scales` | boolean |  |  |  |
| `mirror-bars` | boolean |  |  |  |
| `space-between-cols` | number |  |  |  |
| `connect-bars` | boolean |  |  |  |
| `normalize` | boolean |  |  |  |
| `totals-labels` | boolean |  |  |  |
| `totals-labels-position` | string |  | `before` |  |
| `highlights` | array |  |  |  |
| `x-grid-labels` | string |  | `on` |  |
| `base-color2` | number \| string |  |  |  |
| `area-separator-color` | number |  |  |  |
| `custom-colors` |  |  |  |  |

_Generated from Datawrapper's defaultMetadata and 3000 public charts (2026-11-29)._
