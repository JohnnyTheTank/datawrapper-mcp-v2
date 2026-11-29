# Symbol map (`d3-maps-symbols`)

Values at point locations (cities, events) as sized/colored symbols on a basemap.

**Data:** One row per point: lat and lon columns (or region keys / addresses), a value for size and optional color/label columns.

```
City,lat,lon,Population
Berlin,52.52,13.40,3.7
Hamburg,53.55,9.99,1.9
```

## Column roles (`metadata.axes`)

| Role | Accepts | Multiple | Optional |
|---|---|---|---|
| `address` | text | no | yes |
| `area` | number | no | yes |
| `labels` | text | no | yes |
| `lat` | number | no | no |
| `lon` | number | no | no |
| `values` | number, text | no | yes |

## `metadata.visualize` options

Defaults are Datawrapper's own; "Values" lists valid or commonly used values. Prefer the semantic `style` field of create_chart where it covers an option.

| Key | Type | Default | Values | Description |
|---|---|---|---|---|
| `basemap` | string |  | `world-2019`, `europe-sovereign-states`, `us-states-continental`, `us-states` | Basemap id (use find_basemap), e.g. 'world-2019', 'germany-states', 'us-states'. |
| `dark-mode-invert` | boolean |  |  | Automatically adapt custom colors for dark mode. |
| `highlighted-series` | array |  |  | Series (column names) to highlight; all others are drawn in grey. Great for focusing on 1–3 lines. |
| `highlighted-values` | array |  |  | Category values (row labels) to highlight in bar/column charts. |
| `colorscale` | object | `{"map":{},"mode":"continuous","stops":"equidistant","interpolation"…` |  | Choropleth color scale: {mode: 'continuous'\|'steps'\|'categorical', interpolation: 'equidistant'\|'quantiles'\|'natural', stops, stopCount, colors: [{color, position}], palette: <theme gradient index>, rangeMin, rangeMax, rangeCenter (diverging), map (categorical), categoryOrder, categoryLabels}. Prefer the `style.color_scale` helper. |
| `fixed-size` | number | `10` |  | Symbol size when no size column is set. |
| `labels` | object | `{"enabled":false,"places":[],"type":"places","max":1}` |  | Place labels on the map: {enabled, type: 'places', places: [], max}. |
| `legends` | object | `{"color":{"enabled":true,"reverse":false,"interactive":false,"title…` |  | Map legends: {color: {enabled, title, titleEnabled, position, orientation, labels, size, reverse}, size: {...}}. |
| `max-map-height` | number | `650` |  | Maximum map height in px. |
| `max-size` | number | `40` |  | Maximum bubble size when sized by a column. |
| `miniMap` | object | `{"enabled":false,"type":"region","offsetX":1,"offsetY":1,"position"…` |  | Inset locator mini map (choropleth: {enabled, type, position, size}; locator map: {enabled, opt: 'globe'\|'boundary'\|'custom', bounds, position, size}). |
| `symbol-color` | number \| string | `0` |  | Symbol color when not colored by a column. Color as hex string ('#c71e1d') or integer index into the theme palette (0 = first palette color). |
| `symbol-shape` | string | `"circle"` | `circle`, `marker`, `hexagon`, `arrow`, `spike`, `triangle_up` | Symbol map shape (e.g. 'symbolCircle', 'symbolSquare', 'spike'). |
| `text-annotations` | array | `[]` |  | Text labels placed on the chart. Prefer the create/update `annotations` helper — it fills required defaults. Arrays are replaced as a whole on PATCH. |
| `tooltip` | object | `{"enabled":false,"sticky":true,"title":"","body":""}` |  | Custom tooltip: {enabled, sticky, title: template, body: template, fields: {}}. Templates use {{ column_name }} with column names lower-cased and non-alphanumerics replaced by '_'. Supports FORMAT(), ROUND(), IF() and HTML. |
| `zoomable` | boolean | `false` |  | Let readers zoom the map. |
| `range-annotations` | array |  |  | Highlighted x/y ranges or reference lines. Prefer the `annotations` helper. Range annotations carry no text — pair them with a text annotation. |
| `map-type-set` | boolean |  |  |  |
| `arrow-angle-type` | string | `"symmetric"` | `symmetric` |  |
| `arrow-opposed-angle` | number | `20` |  |  |
| `arrow-symmetric-angle` | number | `65` |  |  |
| `blend-multiply` | boolean | `false` |  |  |
| `chart-type-set` | boolean |  |  |  |
| `clustering` | object | `{"enabled":false,"aggregation":"none","color":0,"gridSize":15,"iter…` |  |  |
| `clusterTooltip` | object | `{"enabled":false,"sticky":true,"title":"","body":""}` |  |  |
| `layers` | object |  |  |  |
| `map-align` | string | `"center"` | `center`, `left` |  |
| `map-padding` | number | `0` |  |  |
| `mapView` | string | `"full"` | `full`, `crop` |  |
| `mapViewCropPadding` | number | `10` |  |  |
| `min-label-zoom` | number | `1` |  |  |
| `responsive-symbol-size` | boolean | `false` |  |  |
| `symbol-color-negative` | string |  | `#F76454`, `#E31A1C` |  |
| `symbol-opacity` | number | `0.85` |  |  |
| `symbol-stroke` | object | `{"enabled":true,"mode":"fixed","color":"#000000","opacity":0.5}` |  |  |
| `zoom-button-pos` | string | `"br"` | `br`, `tr`, `tl` |  |
| `hide-region-borders` | boolean |  |  |  |
| `basemapShowExtraOptions` | boolean |  |  |  |
| `custom-colors` |  |  |  |  |
| `overlays` |  |  |  |  |

_Generated from Datawrapper's defaultMetadata and 3000 public charts (2026-11-29)._
