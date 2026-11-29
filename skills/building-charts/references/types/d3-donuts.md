# Donut chart (`d3-donuts`)

Like a pie, with room for a total in the center. 2–5 shares summing to 100%.

**Data:** First column: labels. Second column: numeric shares.

```
Source,Share
Wind,45
Solar,30
Hydro,25
```

## Column roles (`metadata.axes`)

| Role | Accepts | Multiple | Optional |
|---|---|---|---|
| `labels` | text, date | no | no |
| `slices` | number | no | no |

## `metadata.visualize` options

Defaults are Datawrapper's own; "Values" lists valid or commonly used values. Prefer the semantic `style` field of create_chart where it covers an option.

| Key | Type | Default | Values | Description |
|---|---|---|---|---|
| `base-color` | number \| string | `0` |  | Default color of all bars/lines/symbols. Color as hex string ('#c71e1d') or integer index into the theme palette (0 = first palette color). |
| `color-by-column` | boolean | `false` |  | Color bars by a category column (set axes.colors to the column). |
| `color-category` | object | `{"map":{},"categoryLabels":{}}` |  | Per-series/category colors: {map: {'<series or category>': '#hex'}, categoryLabels, categoryOrder, excludeFromKey}. Use the exact column header or category value as key. |
| `dark-mode-invert` | boolean |  |  | Automatically adapt custom colors for dark mode. |
| `highlighted-series` | array |  |  | Series (column names) to highlight; all others are drawn in grey. Great for focusing on 1–3 lines. |
| `highlighted-values` | array |  |  | Category values (row labels) to highlight in bar/column charts. |
| `range-annotations` | array |  |  | Highlighted x/y ranges or reference lines. Prefer the `annotations` helper. Range annotations carry no text — pair them with a text annotation. |
| `text-annotations` | array |  |  | Text labels placed on the chart. Prefer the create/update `annotations` helper — it fills required defaults. Arrays are replaced as a whole on PATCH. |
| `value-label-format` | string | `"0,0.[00]"` | `0,0.[00]`, `0%`, `0` | Format of value labels. numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `chart-type-set` | boolean |  |  |  |
| `color_key` | object | `{"enabled":true,"position":"top","stack":false,"label_values":false}` |  |  |
| `donut_center_label` | object | `{"enabled":false,"type":"total","total_text":null,"single_selected_…` |  |  |
| `donut_hole_size` | number | `50` |  |  |
| `group` | object | `{"num_slices":5,"text":null}` |  |  |
| `inside_labels` | object | `{"enabled":true}` |  |  |
| `label_text_slices` | boolean | `true` |  |  |
| `label_values_slices` | boolean | `true` |  |  |
| `outside_labels` | object | `{"enabled":false,"edge":false,"color":false}` |  |  |
| `overlays` | array |  |  |  |
| `pie_size` | object | `{"inside_labels":75,"outside_labels":50}` |  |  |
| `show_percent` | boolean | `false` |  |  |
| `slice_order` | string | `"descending"` | `descending`, `original`, `ascending` |  |
| `small_multiples` | object |  |  |  |
| `label-margin` | number |  |  |  |
| `rotation_angle` | number |  |  |  |
| `sort-values` | boolean |  |  |  |
| `number-format` | string |  | `0,0.[00]` |  |
| `custom-colors` | object |  |  |  |

_Generated from Datawrapper's defaultMetadata and 3000 public charts (2026-11-29)._
