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

## `metadata.visualize` options

Defaults are Datawrapper's own; "Values" lists valid or commonly used values. Prefer the semantic `style` field of create_chart where it covers an option.

| Key | Type | Default | Values | Description |
|---|---|---|---|---|
| `basemap` | string |  | `us-states`, `custom_upload`, `world-2019`, `ukraine-autonomous-republics`, `mexico-states-2020`, `el-salvador-municipalities`, `uk-lads-greater-london`, `europe-sovereign-states` | Basemap id (use find_basemap), e.g. 'world-2019', 'germany-states', 'us-states'. |
| `colorscale` | object | `{"map":{},"mode":"continuous","stops":"equidistant","interpolation"…` |  | Choropleth color scale: {mode: 'continuous'\|'steps'\|'categorical', interpolation: 'equidistant'\|'quantiles'\|'natural', stops, stopCount, colors: [{color, position}], palette: <theme gradient index>, rangeMin, rangeMax, rangeCenter (diverging), map (categorical), categoryOrder, categoryLabels}. Prefer the `style.color_scale` helper. |
| `dark-mode-invert` | boolean |  |  | Automatically adapt custom colors for dark mode. |
| `hide-empty-regions` | boolean | `false` |  | Hide regions without data. |
| `highlighted-series` | array |  |  | Series (column names) to highlight; all others are drawn in grey. Great for focusing on 1–3 lines. |
| `highlighted-values` | array |  |  | Category values (row labels) to highlight in bar/column charts. |
| `labels` | object | `{"enabled":false,"places":[],"type":"places","max":1}` |  | Place labels on the map: {enabled, type: 'places', places: [], max}. |
| `legends` | object | `{"combined":{"orientation":"horizontal"},"color":{"enabled":true,"r…` |  | Map legends: {color: {enabled, title, titleEnabled, position, orientation, labels, size, reverse}, size: {...}}. |
| `map-key-attr` | string |  | `NAME`, `name`, `NAME_NEW`, `MUN_NAME`, `lad15nm`, `NAME_SHORT`, `ISO_3_SOV`, `DW_NAME` | Basemap key the `keys` column matches (e.g. 'DW_STATE_CODE' ISO3 for world-2019). Use match_regions. |
| `map-label-format` | string | `"0,0.[00]"` | `0,0.[00]`, `0.[00]%`, `0`, `0.0%` | Number format in map labels/legend. numeral.js format string: '0,0' thousands, '0.0' one decimal, '0.[0]' optional decimal, '0%' percent of 0–1 values, '0a' abbreviate (1.2k), '$0,0' currency. For dates use dayjs tokens like 'YYYY', 'MMM YYYY'. |
| `max-map-height` | number | `650` |  | Maximum map height in px. |
| `miniMap` | object | `{"enabled":false,"type":"region","offsetX":1,"offsetY":1,"position"…` |  | Inset locator mini map (choropleth: {enabled, type, position, size}; locator map: {enabled, opt: 'globe'\|'boundary'\|'custom', bounds, position, size}). |
| `patterns` | object | `{"enabled":false,"map":{},"order":[],"opacity":50,"colorType":"auto…` |  | Pattern overlays on regions from the `pattern` column. |
| `text-annotations` | array | `[]` |  | Text labels placed on the chart. Prefer the create/update `annotations` helper — it fills required defaults. Arrays are replaced as a whole on PATCH. |
| `tooltip` | object | `{"enabled":true,"sticky":true,"title":"%REGION_NAME%","body":"%REGI…` |  | Custom tooltip: {enabled, sticky, title: template, body: template, fields: {}}. Templates use {{ column_name }} with column names lower-cased and non-alphanumerics replaced by '_'. Supports FORMAT(), ROUND(), IF() and HTML. |
| `zoomable` | boolean | `false` |  | Let readers zoom the map. |
| `range-annotations` | array |  |  | Highlighted x/y ranges or reference lines. Prefer the `annotations` helper. Range annotations carry no text — pair them with a text annotation. |
| `avoid-label-overlap` | boolean | `true` |  |  |
| `map-align` | string | `"center"` | `center`, `right`, `left` |  |
| `map-padding` | number | `0` |  |  |
| `map-type-set` | boolean |  |  |  |
| `mapView` | string | `"full"` | `full`, `crop` |  |
| `mapViewCropPadding` | number | `10` |  |  |
| `min-label-zoom` | number \| string | `1` |  |  |
| `zoom-button-pos` | string | `"br"` | `br`, `bl`, `tl`, `tr` |  |
| `chart-type-set` | boolean |  |  |  |
| `layers` | object |  |  |  |
| `hide-region-borders` | boolean |  |  |  |
| `custom-colors` |  |  |  |  |
| `overlays` |  |  |  |  |

_Generated from Datawrapper's defaultMetadata and 3000 public charts (2026-11-29)._
