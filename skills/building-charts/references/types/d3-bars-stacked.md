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

## `style` fields

The fields of `style` (create_chart, update_chart) that this type supports; other fields are ignored with a warning.

| Field | Type | Description |
|---|---|---|
| `base_color` | string \| number | Main color for all marks. |
| `series_colors` | {…} | Colors per series/category: {'Germany': '#c71e1d'}. Keys are column names (lines, columns) or category values (bars, pies, scatter color column, categorical maps). Readers tell about 7 colors apart; grey reads as context or as a rest category ('Other', 'No data'). |
| `highlight` | string[] | Series (column names) or categories (row labels) to highlight; everything else turns grey. One to three highlighted items keep a chart with many series readable. |
| `sort` | "desc" \| "asc" \| "none" | Sort bars/columns/ranges/slices/table rows by value. |
| `sort_by` | string | Tables and grouped/stacked/split bars: column to sort by. Arrow/range/dot plots: 'start'\|'end'\|'difference'\|'change'. Small multiples: also 'range'\|'title'. |
| `value_labels` | boolean \| "always" \| "hover" \| "off" | Show value labels on bars/columns/lines/pies (true = always, 'hover', false = off). |
| `number_format` | string | numeral.js format for values, e.g. '0,0', '0.0', '0.[00]', '0%' (adds a % sign; values are not multiplied — 0–1 shares also need number_divisor: -2), '0.0a' (1.2k). |
| `number_prepend` | string | Text before numbers, e.g. '$' or '€ '. |
| `number_append` | string | Text after numbers, e.g. ' %' or ' Mio.'. |
| `number_divisor` | number | Divide values by 10^n before display: 3 = thousands, 6 = millions, 9 = billions, -2 = multiply by 100. |
| `number_columns` | string[] | Columns the number format applies to (default: all numeric columns). |
| `y_range` | [number,string,null, number,string,null] | Value axis range [min, max]; null = automatic, e.g. [0, null] to start at zero. |
| `x_range` | [number,string,null, number,string,null] | X axis range [min, max] (lines, area, scatter, columns). |
| `y_ticks` | number,string[] | Explicit value axis ticks / grid lines. |
| `y_format` | string | Value axis label format ('0%', '0,0', '$0a', …). |
| `x_format` | string | X axis label format, e.g. 'YYYY', "MMM 'YY" for dates, '0,0' for numbers. |
| `grid` | "on" \| "off" \| "lines" \| "labels" | Value-axis grid. Scatter plots (both axes): 'lines' = lines without labels, 'labels' = labels only. |
| `legend` | boolean \| {enabled, title, position, labels, custom_labels, orienta… | Show the color key / legend (true/false), or an object with title, position and labels. Column and line charts: false labels series directly. |
| `legend.enabled` | boolean | Default true. |
| `legend.title` | string | Legend title (maps, tables), e.g. 'Unemployment rate in %'. |
| `legend.position` | string | Maps: above \| below \| inside-left-top \| inside-right-top \| inside-left-bottom \| inside-right-bottom. Tables: above \| below. Pies: top \| bottom \| left \| right. |
| `legend.labels` | "ranges" \| "ruler" \| "custom" | Maps/tables: label style. |
| `legend.custom_labels` | string[] | Maps/tables: one label per step. |
| `legend.orientation` | "horizontal" \| "vertical" | Maps: legend direction. |
| `legend.reverse` | boolean |  |
| `legend.interactive` | boolean | Maps/tables: highlight regions on hover over the legend. |
| `stack_to_100` | boolean | Area charts: stack to 100%. Stacked bars: show percentages. |
| `dark_mode` | "auto" \| "auto_keep_colors" \| "light" | 'auto' follows the reader's OS dark mode (colors adapted); 'auto_keep_colors' too but keeps your colors; 'light' always light. |
| `footer_buttons` | "get-the-data" \| "download-image" \| "download-pdf" \| "download-svg"… | Footer links shown under the chart (others are hidden). |
| `overlays` | {type, column, from, to, title, color, opacity, pattern, label_dire… | Bars/columns: targets or error ranges drawn on top of the bars (confidence intervals). |
| `overlays.type` | "value" \| "range" | 'value' = a marker per bar (target); 'range' = from/to (error range). |
| `overlays.column` | string | value overlays: column with the value. |
| `overlays.from` | string | range overlays: lower bound column. |
| `overlays.to` | string | range overlays: upper bound column. |
| `overlays.title` | string | Name in the color key. |
| `overlays.color` | string \| number |  |
| `overlays.opacity` | number |  |
| `overlays.pattern` | "solid" \| "diagonal-up" \| "diagonal-down" |  |
| `overlays.label_directly` | boolean | Label the overlay on the first bar (default true). |
| `overlays.in_legend` | boolean | Show in the color key (default true). |
| `totals` | boolean \| "before" \| "after" | Stacked bars/columns: show the total per bar ('before'/'after' the bar for stacked bars). |
| `group_by` | string | Bars/dot plots: column whose values group the rows under headings. |
| `color_by` | string | Bars/dot plots/scatter: text column whose values color the bars/symbols (colors via series_colors). |
| `label_position` | "left" \| "right" \| "above" \| "direct" | Bars: category labels left/right or 'above' the bar (long labels); range/arrow plots: 'direct'. |
| `bar_thickness` | "normal" \| "thick" | Bars: thicker bars. |
| `flags` | boolean \| "4x3" \| "1x1" \| "circle" | Replace two-letter ISO codes in colons (:de:, :jp:) anywhere in labels with flags (bars, dot/range/arrow plots; tables: first column unless table.flags). Country names are not replaced. |
| `hide_title` | boolean | Hide the title but keep it for search (e.g. when the article has a headline). |
| `share_buttons` | boolean | Show social share buttons. |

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
