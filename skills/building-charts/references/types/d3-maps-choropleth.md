# Choropleth map (`d3-maps-choropleth`)

Values per region (countries, states, counties, districts) as colored areas.

**Data:** One row per region: a key column that matches the basemap (ISO codes, names, AGS/FIPS…) and a value column (number for gradients, text for categories).

```
ISO3,Unemployment
DEU,3.0
FRA,7.3
ESP,12.1
```

## Column roles (`metadata.axes`)

| Role | Accepts | Multiple | Optional |
|---|---|---|---|
| `keys` | text | no | no |
| `labels` | text, number | no | yes |
| `pattern` | text | no | yes |
| `values` | number, text | no | no |

## Tips

- Use find_basemap to pick the basemap and match_regions to verify the key column before creating.
- Normalize values (per capita, rates) — raw totals mostly show population.

## `style` fields

The fields of `style` (create_chart, update_chart) that this type supports; other fields are ignored with a warning.

| Field | Type | Description |
|---|---|---|
| `series_colors` | {…} | Colors per series/category: {'Germany': '#c71e1d'}. Keys are column names (lines, columns) or category values (bars, pies, scatter color column, categorical maps). Readers tell about 7 colors apart; grey reads as context or as a rest category ('Other', 'No data'). |
| `highlight` | string[] | Series (column names) or categories (row labels) to highlight; everything else turns grey. One to three highlighted items keep a chart with many series readable. |
| `number_format` | string | numeral.js format for values, e.g. '0,0', '0.0', '0.[00]', '0%' (adds a % sign; values are not multiplied — 0–1 shares also need number_divisor: -2), '0.0a' (1.2k). |
| `number_prepend` | string | Text before numbers, e.g. '$' or '€ '. |
| `number_append` | string | Text after numbers, e.g. ' %' or ' Mio.'. |
| `number_divisor` | number | Divide values by 10^n before display: 3 = thousands, 6 = millions, 9 = billions, -2 = multiply by 100. |
| `number_columns` | string[] | Columns the number format applies to (default: all numeric columns). |
| `legend` | boolean \| {enabled, title, position, labels, custom_labels, orienta… | Show the color key / legend (true/false), or an object with title, position and labels. Column and line charts: false labels series directly. |
| `legend.enabled` | boolean | Default true. |
| `legend.title` | string | Legend title (maps, tables), e.g. 'Unemployment rate in %'. |
| `legend.position` | string | Maps: above \| below \| inside-left-top \| inside-right-top \| inside-left-bottom \| inside-right-bottom. Tables: above \| below. Pies: top \| bottom \| left \| right. |
| `legend.labels` | "ranges" \| "ruler" \| "custom" | Maps/tables: label style. |
| `legend.custom_labels` | string[] | Maps/tables: one label per step. |
| `legend.orientation` | "horizontal" \| "vertical" | Maps: legend direction. |
| `legend.reverse` | boolean |  |
| `legend.interactive` | boolean | Maps/tables: highlight regions on hover over the legend. |
| `plot_height` | number \| {ratio} | Plot height in px (lines, areas, columns, scatter, small-multiple panels; maps: maximum height), or {ratio} to keep the aspect ratio. Bars, dot plots and tables grow with their rows. |
| `plot_height.ratio` | number | Height as a share of the width, e.g. 0.5. |
| `color_scale` | {palette, colors, mode, breaks, interpolation, quantile_classes, st… | Choropleth/symbol maps and table heatmaps: color gradient. Steps suit reading off values, a continuous scale shows the overall pattern; breaks 'quantiles' bring out the regional pattern, 'equidistant' the outliers; values around a midpoint (0, an average) take `center` with a diverging palette. |
| `color_scale.palette` | number | Index of a theme gradient (see list_themes). |
| `color_scale.colors` | string[] | Custom gradient from low to high, e.g. ['#fee8c8','#e34a33']. |
| `color_scale.mode` | "continuous" \| "steps" |  |
| `color_scale.breaks` | "equidistant" \| "quantiles" \| "natural" \| "pretty" \| "rounded" \| nu… | How step breaks are computed, or your own break values, e.g. [0, 5, 10, 20] (inner boundaries; implies mode 'steps'). |
| `color_scale.interpolation` | "linear" \| "natural" \| "quantiles" | Continuous scales: spread colors evenly (linear) or to stress high values (natural/quantiles). |
| `color_scale.quantile_classes` | number | With interpolation 'quantiles': 2 = median, 4 = quartiles, 5 = quintiles (default), 10 = deciles. |
| `color_scale.steps` | number |  |
| `color_scale.min` | number |  |
| `color_scale.max` | number |  |
| `color_scale.center` | number | Midpoint for diverging scales. |
| `tooltip` | boolean \| {title, body, sticky} | Custom tooltip templates (maps, scatter). {{ variable }}: the column name lower-cased, spaces → '_', other characters outside a-z/0-9/_ removed ('Einwohner je km²' → einwohner_je_km); a quoted column name ({{ "Einwohner je km²" }}) is translated, and create_chart/analyze_data return the variables. Supports FORMAT(x, '0.0'), ROUND(), IF() and HTML. |
| `tooltip.title` | string |  |
| `tooltip.body` | string |  |
| `tooltip.sticky` | boolean |  |
| `dark_mode` | "auto" \| "auto_keep_colors" \| "light" | 'auto' follows the reader's OS dark mode (colors adapted); 'auto_keep_colors' too but keeps your colors; 'light' always light. |
| `footer_buttons` | "get-the-data" \| "download-image" \| "download-pdf" \| "download-svg"… | Footer links shown under the chart (others are hidden). |
| `hide_title` | boolean | Hide the title but keep it for search (e.g. when the article has a headline). |
| `share_buttons` | boolean | Show social share buttons. |

## `metadata.visualize` options

Defaults are Datawrapper's own; "Values" lists valid or commonly used values. Prefer the semantic `style` field of create_chart where it covers an option.

| Key | Type | Default | Values | Description |
|---|---|---|---|---|
| `basemap` | string |  | `us-states`, `custom_upload`, `world-2019`, `ukraine-autonomous-republics`, `mexico-states-2020`, `el-salvador-municipalities`, `uk-lads-greater-london`, `europe-sovereign-states` | Basemap id (use find_basemap), e.g. 'world-2019', 'germany-states', 'us-states'. |
| `colorscale` | object | `{"map":{},"mode":"continuous","stops":"equidistant","interpolation"…` |  | Map color scale: {mode: 'continuous'\|'discrete'\|'categorical', stops (step breaks): 'equidistant'\|'quantiles'\|'natural'\|'pretty'\|'custom', customStops: [numbers], stopCount, interpolation (continuous): 'equidistant'\|'natural-9'\|'quantiles-2'…'quantiles-11', colors: [{color, position}], palette: <theme gradient index>, rangeMin, rangeMax, rangeCenter (diverging), map (categorical), categoryOrder, categoryLabels}. Prefer the `style.color_scale` helper. |
| `dark-mode-invert` | boolean |  |  | Automatically adapt custom colors for dark mode. |
| `highlighted-series` | array |  |  | Series (column names) to highlight; all others are drawn in grey. Great for focusing on 1–3 lines. |
| `highlighted-values` | array |  |  | Category values (row labels) to highlight in bar/column charts. |
| `map-key-attr` | string |  | `NAME`, `name`, `NAME_NEW`, `MUN_NAME`, `lad15nm`, `NAME_SHORT`, `ISO_3_SOV`, `DW_NAME` | Basemap key the `keys` column matches (e.g. 'DW_STATE_CODE' ISO3 for world-2019). Use match_regions. |
| `hide-empty-regions` | boolean | `false` |  | Hide regions without data (only with mapView 'crop'). |
| `labels` | object | `{"enabled":false,"places":[],"type":"places","max":1}` |  | Map labels: {enabled, type: 'places' (up to 30 places) \| 'column' (choropleth: one label per region from axes.labels), places: [{text, x: lon, y: lat, type, align, inverted}], max}. |
| `legends` | object | `{"combined":{"orientation":"horizontal"},"color":{"enabled":true,"r…` |  | Map legends: {color: {enabled, title, titleEnabled, position: 'above'\|'below'\|'inside-left-top'\|…, orientation, labels: 'ranges'\|'ruler'\|'custom', customLabels, labelFormat, size, reverse, interactive}, size: {enabled, title, position, type: 'stacked'\|'nested'}, pattern: {…}}. Prefer style.legend. |
| `map-label-format` | string | `"0,0.[00]"` | `0,0.[00]`, `0.[00]%`, `0`, `0.0%` | Number format in map labels/legend. numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' appends % (no multiplication: 7 → 7%; for 0–1 shares multiply first, e.g. number_divisor -2), '0.0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `mapView` | string | `"full"` | `full`, `crop` | Map extent: 'full' basemap or 'crop' to the regions with data. |
| `max-map-height` | number | `650` |  | Maximum map height in px. |
| `miniMap` | object | `{"enabled":false,"type":"region","offsetX":1,"offsetY":1,"position"…` |  | Inset map (choropleth/symbol: {enabled, type: 'globe'\|'region', position, size, innerBorders}; locator map: {enabled, opt: 'globe', position, size} — region/boundary insets are editor-only and cannot be set via the API). Prefer map.mini_map. |
| `patterns` | object | `{"enabled":false,"map":{},"order":[],"opacity":50,"colorType":"auto…` |  | Pattern overlay from axes.pattern: {enabled, map: {'<value>': {type, label}}, order, opacity (default 50), colorType}. |
| `text-annotations` | array | `[]` |  | Text labels placed on the chart. Prefer the create/update `annotations` helper — it fills required defaults. Arrays are replaced as a whole on PATCH. |
| `tooltip` | object | `{"enabled":true,"sticky":true,"title":"%REGION_NAME%","body":"%REGI…` |  | Custom tooltip: {enabled, sticky, title: template, body: template, fields: {}}. Templates use {{ variable }}: the column name lower-cased, spaces → '_', other characters outside a-z/0-9/_ removed ('Einwohner je km²' → einwohner_je_km). Supports FORMAT(), ROUND(), CONCAT(), IF(cond, a, b) or cond ? a : b, and HTML. Links and <details> need sticky: true. |
| `zoomable` | boolean | `false` |  | Let readers zoom the map. |
| `range-annotations` | array |  |  | Highlighted x/y ranges or reference lines. Prefer the `annotations` helper. Range annotations carry no text — pair them with a text annotation. |
| `overlays` |  |  |  | Bar/column overlays: [{id, type: 'value' (one column, e.g. a target) \| 'range' (from/to columns, e.g. a confidence interval), from: '<column>', to: '<column>' (range only; value overlays use `to`), title, color, opacity (0–1), pattern: 'solid'\|'diagonal-up'\|'diagonal-down', labelDirectly, showInColorKey}]. Prefer style.overlays. |
| `map-type-set` | boolean |  |  |  |
| `avoid-label-overlap` | boolean | `true` |  |  |
| `map-align` | string | `"center"` | `center`, `right`, `left` |  |
| `map-padding` | number | `0` |  |  |
| `mapViewCropPadding` | number | `10` |  |  |
| `min-label-zoom` | number \| string | `1` |  |  |
| `zoom-button-pos` | string | `"br"` | `br`, `bl`, `tl`, `tr` |  |
| `chart-type-set` | boolean |  |  |  |
| `layers` | object |  |  |  |
| `hide-region-borders` | boolean |  |  |  |
| `text-annotations[]` | object |  |  |  |
| `custom-colors` |  |  |  |  |

_Generated from Datawrapper's defaultMetadata and 2500 public charts (2026-11-29)._
