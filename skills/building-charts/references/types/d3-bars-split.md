# Split bars (`d3-bars-split`)

Comparing several values per category in side-by-side columns of bars (one shared scale by default; population pyramids with mirror-bars).

**Data:** First column: labels. Further columns: one numeric column per split.

```
Party,Men,Women
A,34,29
B,21,27
C,12,15
```

## Column roles (`metadata.axes`)

| Role | Accepts | Multiple | Optional |
|---|---|---|---|
| `bars-multiple` | number | yes | no |
| `colors` | text, date | no | yes |
| `groups` | text | no | yes |
| `labels` | text, date | no | no |

## `metadata.visualize` options

Defaults are Datawrapper's own; "Values" lists valid or commonly used values. Prefer the semantic `style` field of create_chart where it covers an option.

| Key | Type | Default | Values | Description |
|---|---|---|---|---|
| `background` | boolean | `true` |  | Draw a light background bar behind each bar (good for percentages). |
| `base-color` | number \| string | `0` |  | Default color of all bars/lines/symbols. Color as hex string ('#c71e1d') or integer index into the theme palette (0 = first palette color). |
| `color-by-column` | boolean | `false` |  | Color bars by a category column (set axes.colors to the column). |
| `color-category` | object | `{"map":{},"categoryLabels":{},"categoryOrder":[]}` |  | Per-series/category colors: {map: {'<series or category>': '#hex'}, categoryLabels, categoryOrder, excludeFromKey}. Use the exact column header or category value as key. |
| `custom-range` | array | `["",""]` |  | Value axis range [min, max] for bar charts; '' = auto. |
| `dark-mode-invert` | boolean |  |  | Automatically adapt custom colors for dark mode. |
| `group-by-column` | boolean | `false` |  | Group bars by a column (set axes.groups). |
| `highlighted-series` | array |  |  | Series (column names) to highlight; all others are drawn in grey. Great for focusing on 1–3 lines. |
| `highlighted-values` | array |  |  | Category values (row labels) to highlight in bar/column charts. |
| `independent-scales` | boolean | `false` |  | Split bars: give every column its own scale (default: one shared scale; independent scales can mislead). |
| `label-alignment` | string | `"left"` | `left`, `right`, `direct` | Category label alignment. 'direct' (range/arrow plots) puts labels next to the ranges. |
| `mirror-bars` | boolean | `false` |  | Split bars: mirror the first column to the left (population pyramids). |
| `overlays` | array |  |  | Bar/column overlays: [{id, type: 'value' (one column, e.g. a target) \| 'range' (from/to columns, e.g. a confidence interval), from: '<column>', to: '<column>' (range only; value overlays use `to`), title, color, opacity (0–1), pattern: 'solid'\|'diagonal-up'\|'diagonal-down', labelDirectly, showInColorKey}]. Prefer style.overlays. |
| `range-annotations` | array | `[]` |  | Highlighted x/y ranges or reference lines. Prefer the `annotations` helper. Range annotations carry no text — pair them with a text annotation. |
| `replace-flags` | object | `{"enabled":false,"style":"4x3"}` |  | Replace two-letter ISO codes in colons (:de:, :jp:) in labels with flag icons; country names are not replaced: {enabled: bool, style: '4x3'\|'1x1'\|'circle'}. |
| `reverse-order` | boolean | `false` |  | Reverse the order of bars/rows. |
| `rules` | boolean | `false` |  | Draw separator rules between bars. |
| `show-color-key` | boolean | `false` |  | Show a color legend (key) above the chart. |
| `show-group-labels` | boolean | `true` |  | Show group headings when bars are grouped. |
| `show-value-labels` | boolean | `true` |  | Show value labels (bars, dot/range/arrow plots). Column charts use valueLabels.show instead. |
| `sort-bars` | boolean | `false` |  | Sort bars by value (descending). Recommended unless categories have a natural order. |
| `space-between-cols` | number | `10` |  | Split bars: gap between the columns in px. |
| `stack-color-legend` | boolean | `false` |  | Stack legend items vertically instead of inline. |
| `text-annotations` | array | `[]` |  | Text labels placed on the chart. Prefer the create/update `annotations` helper — it fills required defaults. Arrays are replaced as a whole on PATCH. |
| `thick` | boolean | `false` |  | Thicker bars. |
| `tick-position` | string | `"top"` | `top`, `bottom` | Axis tick position. |
| `value-label-alignment` | string | `"left"` | `left`, `right` | Value label position for bars. |
| `value-label-format` | string | `"0,0.[00]"` | `0,0.[00]`, `0%`, `0`, `0.0%`, `0.0` | Format of value labels. numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' appends % (no multiplication: 7 → 7%; for 0–1 shares multiply first, e.g. number_divisor -2), '0.0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `block-labels` | boolean |  |  | Put category labels on their own line above the bar (good for long labels). |
| `custom-grid-lines` | string |  |  | Comma-separated values where vertical grid lines are drawn. |
| `show-category-labels` | boolean |  |  | Show category labels. |
| `swap-labels` | boolean |  |  | Swap category and value label positions. |
| `range-extent` | string |  | `nice`, `custom`, `data` | Axis extent. |
| `thick-arrows` | boolean |  |  | Thicker arrows in arrow plots. |
| `value-label-mode` | string |  | `left`, `diverging` | Stacked bars: 'diverging' centers the bars on a neutral category (Likert scales). |
| `stack-percentages` | boolean |  |  | Show stacked bars as percentages of the row total. |
| `totals-labels` | boolean |  |  | Stacked bars: show the row total next to each bar. |
| `totals-labels-position` | string |  | `before`, `after` | Stacked bars: where the total goes. |
| `compact-group-labels` | boolean | `false` |  |  |
| `date-label-format` | string | `"YYYY"` | `YYYY` |  |
| `chart-type-set` | boolean |  |  |  |
| `force-grid` | boolean |  |  |  |
| `label-margin` | number |  |  |  |
| `value-label-visibility` | string |  | `always` |  |
| `base-color2` | number |  |  |  |
| `rotation_angle` | number |  |  |  |
| `custom-colors` |  |  |  |  |

_Generated from Datawrapper's defaultMetadata and 2500 public charts (2026-11-29)._
