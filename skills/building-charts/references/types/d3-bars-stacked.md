# Stacked bars (`d3-bars-stacked`)

Parts of a whole per category, survey results (agree/neutral/disagree), composition comparisons.

**Data:** First column: labels. Further columns: the parts (numbers), ideally summing to 100 per row.

```
Question,Agree,Neutral,Disagree
Q1,55,20,25
Q2,40,30,30
```

## Column roles (`metadata.axes`)

| Role | Accepts | Multiple | Optional |
|---|---|---|---|
| `bars-multiple` | number | yes | no |
| `groups` | text | no | yes |
| `labels` | text, date | no | no |

## Tips

- Use at most ~6 segments.
- Set stack-percentages to show values as share of the row total.

## `metadata.visualize` options

Defaults are Datawrapper's own; "Values" lists valid or commonly used values. Prefer the semantic `style` field of create_chart where it covers an option.

| Key | Type | Default | Values | Description |
|---|---|---|---|---|
| `dark-mode-invert` | boolean |  |  | Automatically adapt custom colors for dark mode. |
| `highlighted-series` | array |  |  | Series (column names) to highlight; all others are drawn in grey. Great for focusing on 1–3 lines. |
| `highlighted-values` | array |  |  | Category values (row labels) to highlight in bar/column charts. |
| `show-color-key` | boolean | `true` |  | Show a color legend (key) above the chart. |
| `value-label-format` | string | `"0,0.[00]"` | `0,0.[00]`, `0%`, `0.0%`, `0.[0]a`, `0`, `0,0` | Format of value labels. numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' appends % (no multiplication: 7 → 7%; for 0–1 shares multiply first, e.g. number_divisor -2), '0.0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `base-color` | number \| string | `0` |  | Default color of all bars/lines/symbols. Color as hex string ('#c71e1d') or integer index into the theme palette (0 = first palette color). |
| `block-labels` | boolean | `false` |  | Put category labels on their own line above the bar (good for long labels). |
| `color-by-column` | boolean | `false` |  | Color bars by a category column (set axes.colors to the column). |
| `color-category` | object | `{"map":{},"categoryLabels":{},"categoryOrder":[]}` |  | Per-series/category colors: {map: {'<series or category>': '#hex'}, categoryLabels, categoryOrder, excludeFromKey}. Use the exact column header or category value as key. |
| `custom-grid-lines` | string | `""` |  | Comma-separated values where vertical grid lines are drawn. |
| `custom-range` | array | `["",""]` |  | Value axis range [min, max] for bar charts; '' = auto. |
| `group-by-column` | boolean | `false` |  | Group bars by a column (set axes.groups). |
| `label-alignment` | string | `"left"` | `left`, `right`, `direct` | Category label alignment. 'direct' (range/arrow plots) puts labels next to the ranges. |
| `overlays` | array |  |  | Bar/column overlays: [{id, type: 'value' (one column, e.g. a target) \| 'range' (from/to columns, e.g. a confidence interval), from: '<column>', to: '<column>' (range only; value overlays use `to`), title, color, opacity (0–1), pattern: 'solid'\|'diagonal-up'\|'diagonal-down', labelDirectly, showInColorKey}]. Prefer style.overlays. |
| `range-annotations` | array | `[]` |  | Highlighted x/y ranges or reference lines. Prefer the `annotations` helper. Range annotations carry no text — pair them with a text annotation. |
| `replace-flags` | object | `{"enabled":false,"style":"4x3"}` |  | Replace two-letter ISO codes in colons (:de:, :jp:) in labels with flag icons; country names are not replaced: {enabled: bool, style: '4x3'\|'1x1'\|'circle'}. |
| `reverse-order` | boolean | `false` |  | Reverse the order of bars/rows. |
| `rules` | boolean | `false` |  | Draw separator rules between bars. |
| `show-group-labels` | boolean | `true` |  | Show group headings when bars are grouped. |
| `show-value-labels` | boolean | `true` |  | Show value labels (bars, dot/range/arrow plots). Column charts use valueLabels.show instead. |
| `stack-color-legend` | boolean | `false` |  | Stack legend items vertically instead of inline. |
| `stack-percentages` | boolean | `false` |  | Show stacked bars as percentages of the row total. |
| `swap-labels` | boolean | `false` |  | Swap category and value label positions. |
| `text-annotations` | array | `[]` |  | Text labels placed on the chart. Prefer the create/update `annotations` helper — it fills required defaults. Arrays are replaced as a whole on PATCH. |
| `thick` | boolean | `false` |  | Thicker bars. |
| `tick-position` | string | `"top"` | `top`, `bottom` | Axis tick position. |
| `totals-labels` | boolean | `false` |  | Stacked bars: show the row total next to each bar. |
| `totals-labels-position` | string | `"before"` | `before`, `after` | Stacked bars: where the total goes. |
| `value-label-mode` | string | `"left"` | `left`, `diverging` | Stacked bars: 'diverging' centers the bars on a neutral category (Likert scales). |
| `sort-bars` | boolean |  |  | Sort bars by value (descending). Recommended unless categories have a natural order. |
| `background` | boolean |  |  | Draw a light background bar behind each bar (good for percentages). |
| `value-label-alignment` | string |  | `left`, `right` | Value label position for bars. |
| `show-category-labels` | boolean |  |  | Show category labels. |
| `range-extent` | string |  | `nice`, `custom`, `data` | Axis extent. |
| `thick-arrows` | boolean |  |  | Thicker arrows in arrow plots. |
| `independent-scales` | boolean |  |  | Split bars: give every column its own scale (default: one shared scale; independent scales can mislead). |
| `mirror-bars` | boolean |  |  | Split bars: mirror the first column to the left (population pyramids). |
| `space-between-cols` | number |  |  | Split bars: gap between the columns in px. |
| `axis-label-format` | string \| null | `null` |  | Axis label format. numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' appends % (no multiplication: 7 → 7%; for 0–1 shares multiply first, e.g. number_divisor -2), '0.0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `date-label-format` | string | `"YYYY"` | `YYYY` |  |
| `force-grid` | boolean | `false` |  |  |
| `value-label-visibility` | string | `"always"` | `always`, `hover` |  |
| `chart-type-set` | boolean |  |  |  |
| `label-margin` | number |  |  |  |
| `compact-group-labels` | boolean |  |  |  |
| `stack-show-absolute` | boolean | `false` |  |  |
| `base-color2` | number \| string |  |  |  |
| `custom-colors` |  |  |  |  |

_Generated from Datawrapper's defaultMetadata and 2500 public charts (2026-11-29)._
