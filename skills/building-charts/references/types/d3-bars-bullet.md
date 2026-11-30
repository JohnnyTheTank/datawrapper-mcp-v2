# Bullet bars (`d3-bars-bullet`)

Actual value against a target or benchmark per category.

**Data:** First column: labels. Second: target/benchmark (drawn as the wide background bar, base-color). Third: actual value (thin bar in front, base-color2).

```
Region,Target,Actual
North,100,82
South,90,95
```

## Column roles (`metadata.axes`)

| Role | Accepts | Multiple | Optional |
|---|---|---|---|
| `bars` | number | no | no |
| `bars2` | number | no | no |
| `groups` | text | no | yes |
| `labels` | text, date | no | no |

## Tips

- The server sets hex colors (grey target, blue actual) and a color key; style.series_colors with the two column names overrides them.

## `metadata.visualize` options

Defaults are Datawrapper's own; "Values" lists valid or commonly used values. Prefer the semantic `style` field of create_chart where it covers an option.

| Key | Type | Default | Values | Description |
|---|---|---|---|---|
| `background` | boolean | `false` |  | Draw a light background bar behind each bar (good for percentages). |
| `base-color` | number \| string | `0` |  | Default color of all bars/lines/symbols. Color as hex string ('#c71e1d') or integer index into the theme palette (0 = first palette color). |
| `block-labels` | boolean | `false` |  | Put category labels on their own line above the bar (good for long labels). |
| `color-by-column` | boolean | `false` |  | Color bars by a category column (set axes.colors to the column). |
| `color-category` | object | `{"map":{},"palette":[],"categoryOrder":[],"categoryLabels":{}}` |  | Per-series/category colors: {map: {'<series or category>': '#hex'}, categoryLabels, categoryOrder, excludeFromKey}. Use the exact column header or category value as key. |
| `custom-grid-lines` | string | `""` |  | Comma-separated values where vertical grid lines are drawn. |
| `custom-range` | array | `["",""]` |  | Value axis range [min, max] for bar charts; '' = auto. |
| `dark-mode-invert` | boolean |  |  | Automatically adapt custom colors for dark mode. |
| `group-by-column` | boolean | `false` |  | Group bars by a column (set axes.groups). |
| `highlighted-series` | array |  |  | Series (column names) to highlight; all others are drawn in grey. Great for focusing on 1–3 lines. |
| `highlighted-values` | array |  |  | Category values (row labels) to highlight in bar/column charts. |
| `label-alignment` | string | `"left"` | `left`, `right`, `direct` | Category label alignment. 'direct' (range/arrow plots) puts labels next to the ranges. |
| `overlays` | array |  |  | Bar/column overlays: [{id, type: 'value' (one column, e.g. a target) \| 'range' (from/to columns, e.g. a confidence interval), from: '<column>', to: '<column>' (range only; value overlays use `to`), title, color, opacity (0–1), pattern: 'solid'\|'diagonal-up'\|'diagonal-down', labelDirectly, showInColorKey}]. Prefer style.overlays. |
| `range-annotations` | array | `[]` |  | Highlighted x/y ranges or reference lines. Prefer the `annotations` helper. Range annotations carry no text — pair them with a text annotation. |
| `range-extent` | string | `"nice"` | `nice`, `custom`, `data` | Axis extent. |
| `replace-flags` | object | `{"enabled":false,"style":"4x3"}` |  | Replace two-letter ISO codes in colons (:de:, :jp:) in labels with flag icons; country names are not replaced: {enabled: bool, style: '4x3'\|'1x1'\|'circle'}. |
| `reverse-order` | boolean | `false` |  | Reverse the order of bars/rows. |
| `rules` | boolean | `false` |  | Draw separator rules between bars. |
| `show-category-labels` | boolean | `true` |  | Show category labels. |
| `show-color-key` | boolean | `true` |  | Show a color legend (key) above the chart. |
| `show-group-labels` | boolean | `true` |  | Show group headings when bars are grouped. |
| `show-value-labels` | boolean | `true` |  | Show value labels (bars, dot/range/arrow plots). Column charts use valueLabels.show instead. |
| `sort-bars` | boolean | `false` |  | Sort bars by value (descending). Recommended unless categories have a natural order. |
| `stack-color-legend` | boolean | `false` |  | Stack legend items vertically instead of inline. |
| `swap-labels` | boolean | `false` |  | Swap category and value label positions. |
| `text-annotations` | array | `[]` |  | Text labels placed on the chart. Prefer the create/update `annotations` helper — it fills required defaults. Arrays are replaced as a whole on PATCH. |
| `thick` | boolean | `false` |  | Thicker bars. |
| `thick-arrows` | boolean | `false` |  | Thicker arrows in arrow plots. |
| `tick-position` | string | `"top"` | `top`, `bottom` | Axis tick position. |
| `value-label-alignment` | string | `"left"` | `left`, `right` | Value label position for bars. |
| `value-label-format` | string | `"0,0.[00]"` | `0,0.[00]` | Format of value labels. numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' appends % (no multiplication: 7 → 7%; for 0–1 shares multiply first, e.g. number_divisor -2), '0.0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `stack-percentages` | boolean |  |  | Show stacked bars as percentages of the row total. |
| `totals-labels` | boolean |  |  | Stacked bars: show the row total next to each bar. |
| `totals-labels-position` | string |  | `before`, `after` | Stacked bars: where the total goes. |
| `value-label-mode` | string |  | `left`, `diverging` | Stacked bars: 'diverging' centers the bars on a neutral category (Likert scales). |
| `base-color2` | number \| string | `1` |  |  |
| `compact-group-labels` | boolean | `false` |  |  |
| `date-label-format` | string | `"YYYY"` | `YYYY` |  |
| `force-grid` | boolean | `false` |  |  |
| `value-label-visibility` | string | `"always"` | `always` |  |
| `custom-colors` |  |  |  |  |

_Generated from Datawrapper's defaultMetadata and 2500 public charts (2026-11-29)._
