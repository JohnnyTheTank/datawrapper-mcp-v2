# Election donut (`election-donut-chart`)

Seat distribution in a parliament (half donut).

**Data:** First column: party names. Second column: seats.

```
Party,Seats
SPD,206
CDU/CSU,197
Greens,118
```

## Column roles (`metadata.axes`)

| Role | Accepts | Multiple | Optional |
|---|---|---|---|
| `labels` | text, date | no | no |
| `slices` | number | yes | no |

## `metadata.visualize` options

Defaults are Datawrapper's own; "Values" lists valid or commonly used values. Prefer the semantic `style` field of create_chart where it covers an option.

| Key | Type | Default | Values | Description |
|---|---|---|---|---|
| `base-color` | number \| string | `0` |  | Default color of all bars/lines/symbols. Color as hex string ('#c71e1d') or integer index into the theme palette (0 = first palette color). |
| `color-category` | object | `{"map":{}}` |  | Per-series/category colors: {map: {'<series or category>': '#hex'}, categoryLabels, categoryOrder, excludeFromKey}. Use the exact column header or category value as key. |
| `dark-mode-invert` | boolean |  |  | Automatically adapt custom colors for dark mode. |
| `highlighted-series` | array |  |  | Series (column names) to highlight; all others are drawn in grey. Great for focusing on 1–3 lines. |
| `highlighted-values` | array |  |  | Category values (row labels) to highlight in bar/column charts. |
| `range-annotations` | array |  |  | Highlighted x/y ranges or reference lines. Prefer the `annotations` helper. Range annotations carry no text — pair them with a text annotation. |
| `text-annotations` | array |  |  | Text labels placed on the chart. Prefer the create/update `annotations` helper — it fills required defaults. Arrays are replaced as a whole on PATCH. |
| `color-by-column` | boolean |  |  | Color bars by a category column (set axes.colors to the column). |
| `value-label-format` | string |  | `0,0.[00]` | Format of value labels. numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `group` | object | `{"num_slices":5,"text":null}` |  |  |
| `number-format` | string | `"0,0.[00]"` | `0,0.[00]` |  |
| `overlays` | array |  |  |  |
| `sort-values` | boolean | `true` |  |  |
| `color_key` | object |  |  |  |
| `donut_center_label` | object |  |  |  |
| `donut_hole_size` | number |  |  |  |
| `inside_labels` | object |  |  |  |
| `label_text_slices` | boolean |  |  |  |
| `label_values_slices` | boolean |  |  |  |
| `outside_labels` | object |  |  |  |
| `pie_size` | object |  |  |  |
| `show_percent` | boolean |  |  |  |
| `slice_order` | string |  | `descending` |  |
| `small_multiples` | object |  |  |  |
| `custom-colors` |  |  |  |  |

_Generated from Datawrapper's defaultMetadata and 3000 public charts (2026-11-29)._
