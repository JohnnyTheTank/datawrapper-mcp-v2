---
name: choropleth-and-symbol-maps
description: Build Datawrapper choropleth (colored regions) and symbol maps (sized/colored points) — finding the basemap, matching region names or codes, color scales, legends and tooltips. Use for any regional or point data that should be shown on a map.
---

# Choropleth and symbol maps

## Choropleth in three steps

1. **Find the basemap** — `find_basemap("Germany states")`, `find_basemap("Landkreise Bayern")`, `find_basemap("US counties 2020")`. Queries work in many languages; the newest edition ranks first. Note the keys (e.g. `name`, `ags`, `DW_STATE_CODE`).
2. **Check the regions** — `match_regions(basemap, data, region_column)` reports the best key, auto-corrections (case, accents, leading zeros) and unmatched values with suggestions. Fix real mismatches in the data (e.g. "Côte d'Ivoire" vs "Ivory Coast").
3. **Create** —
```json
{
  "type": "d3-maps-choropleth",
  "title": "Unemployment is highest in the north and east",
  "data": { "csv": "State,Rate\nBerlin,9.7\nBayern,3.4" },
  "map": { "basemap": "germany-states", "region_column": "State", "value_column": "Rate" },
  "style": {
    "color_scale": { "colors": ["#fee8c8", "#e34a33"], "mode": "steps", "steps": 5, "breaks": "quantiles" },
    "number_append": " %",
    "tooltip": { "title": "{{ state }}", "body": "{{ rate }} %" }
  },
  "source_name": "Bundesagentur für Arbeit",
  "alt_text": "…"
}
```
`map.basemap` may also be a search phrase; the server then tries the top candidates and keeps the one whose regions match your data best. Values that still do not match are reported and left out of the map.

### Codes beat names

ISO codes (`DEU`, `DE`), AGS/RS (German districts), FIPS (US), NUTS ids match unambiguously. Names need exact spelling per basemap. Leading zeros in numeric codes (`01001`) are kept, and code columns are sent to Datawrapper as text (numeric keys would leave the map grey). Without `map.region_column` the server tries the text and code columns and keys the map by the one that matches the basemap best.

World map (`world-2019`) keys: `DW_STATE_CODE` = ISO 3166 alpha-3, `ISO_2` alpha-2, `DW_NAME` English name.

### Your own regions (custom basemap)

When no Datawrapper basemap has the regions (constituencies, sales territories, school districts), pass the geometry yourself: `map.topojson` (a TopoJSON Topology or GeoJSON FeatureCollection in longitude/latitude, under 2 MB, ideally below 500 KB) plus `map.key_attr` (the region property matching your region column) instead of `map.basemap`; optional `map.label_attr` and `map.projection` (`geoAzimuthalEqualArea` default for regions, `geoNaturalEarth1` for the world, `geoConicEquidistant` e.g. for Australia, `geoAlbersUsa` for the US; Datawrapper's own basemaps cannot be reprojected). GeoJSON is converted to TopoJSON for you; projected files (metres) are rejected. The server checks the keys against your data, reports unmatched rows and fixes ring orientation (wrongly wound files otherwise render as a filled globe).

Preparing files in mapshaper: `-simplify 5% keep-shapes` (size), `-dissolve <id> copy-fields=name` (duplicate ids), `-proj wgs84` (projected files), `-each 'cx=$.innerX, cy=$.innerY'` (label positions).

## Color scales

- **Sequential** (low → high): one hue, light to dark. Default choice.
- **Diverging** (below/above a midpoint such as 0 % change or the national average): `color_scale.center` + three colors (`["#2166ac","#f7f7f7","#b2182b"]`).
- **Steps vs continuous**: steps (`mode: "steps"`, 4–7 `steps`) are easier to read and to state in text ("over 8 %"). `breaks: "rounded"` gives round legend boundaries (best default), `"quantiles"` the same number of regions per color, `"equidistant"` equal value intervals, `"natural"` Jenks breaks, or your own values `breaks: [0, 5, 10, 20]`.
- Continuous scales: `interpolation: "natural"`/`"quantiles"` stresses differences among high values; `quantile_classes` sets how many (2 = median, 4 = quartiles, 5 default, 10 = deciles).
- **Which one?** Steps when readers should read off values or the text names thresholds; continuous when the overall pattern and outliers matter. Breaks follow the message: `equidistant` shows outliers (most regions share one color when the data is skewed), `quantiles` with about 4 classes shows the regional pattern (but hides how far the top is from the rest), `rounded` is the readable default. Skewed data (a few very high values): quantile breaks or a capped `max`.
- **Diverging only with a meaningful midpoint** (0 % change, the average, 50 % in a two-party race): light grey in the middle rather than white, a different hue on each side, and the midpoint labelled in the legend. Otherwise sequential — it is an editorial choice what counts as the middle.
- Two hues (yellow → blue, light green → dark blue) separate classes better than shades of one; avoid red–yellow–green and rainbow scales.
- **Legend**: `style.legend: {title: "Unemployment in %", position: "inside-left-bottom", custom_labels: ["low", "high"]}`; its labels follow `number_format`. A heatmap or map without a legend title leaves readers guessing the unit.
- **Categorical** values (party, category): text value column + `series_colors: {"SPD": "#e3000f", "CDU": "#000000"}`.
- Use `color_scale.palette` (index) to reuse a theme gradient (see `list_themes(theme_id)`).

### Hatching, annotations and seat charts

- **Patterns** on top of the fill mark a second dimension: `map.patterns: {column: "Note", values: {"no data": {label: "No cases reported"}, "gain": {type: "horizontal"}}}` — types `diagonal-up` (default), `diagonal-down`, `horizontal`, `vertical`; the pattern gets its own legend. Use it for 1–3 values (gains, provisional or missing data); leave the other cells empty.
- **Text annotations** on maps are placed by `lon`/`lat`: `{type: "text", text: "<b>Mexico City</b>", lon: -99.13, lat: 19.43, dx: 60, dy: 40, arrow: {circle: true}}`. Range and line annotations do not exist on maps.
- **Parliament seats (hemicycle)**: one row per party with its seats in seating order, `map.hemicycle: {}` (+ `hatch_column: "Gains"`, `hatch_label: "Gain"` to hatch some seats) and `style.series_colors` per party. The server draws one dot per seat on a generated basemap; no `map.basemap` is needed.

## What to map

- Map **rates** (per 100,000, %, per capita), not totals — totals just show where people live.
- Small regions vanish: add a table alongside, a symbol map, or zoom in with `map.crop_to_data` (+ `map.hide_empty` to drop regions without data) and an inset (`map.mini_map: true`) for orientation.
- Labels: `map.labels: {places: [{text: "Munich", lat: 48.14, lon: 11.58}]}` (≤ 30 places; per place `type: "capital"` for a square, `"region"`/`"country"` for text without a dot, `align: "bl"` to move the text, `inverted: true` on dark colors) or, on choropleths, `map.labels: {column: "Label"}` with a column such as `Bayern<br>3.4 %` for name + value. Unicode symbols (▲ ● ★) in a label column mark regions on a choropleth (one or two shapes).
- `map.zoomable: true` lets readers zoom; `map.mini_map: {type: "region"}` then shows the visible part.
- Translated region names: match on the basemap's key column (codes or English names) and show your translated column in tooltips and labels; `language` only translates footer and separators.
- Mention the year of boundaries if regions changed (district reforms).
- Use the most specific basemap (one country's districts, not the world with everything else hidden) and the finest region level the data supports — averages over large regions hide the pattern.
- Regions with too few observations (small samples, few listings): leave them without a value so they stay grey, and say why in the notes.
- Two parties or options: map the winner's margin (diverging scale, centered on 0) rather than one party's share, or one map per party.
- When the message is "how many people", not "where": a cartogram basemap (`find_basemap("cartogram")`) or a symbol map sized by population; a choropleth gives empty land the most ink.
- Two variables at once: a scatter plot shows the relationship better than a bivariate map; keep the map for the one variable where geography matters.
- Symbol maps next to each other need the same size scale, or sizes cannot be compared.
- Several points at the same address hide each other: nudge them apart slightly or group them (`map.group_symbols`).

## Symbol maps (`d3-maps-symbols`)

Points with `lat`/`lon` columns (auto-detected), sized by a value (`axes.area`), optionally colored (`axes.values` + color_scale) and labelled.

```json
{
  "type": "d3-maps-symbols",
  "data": { "csv": "City,lat,lon,Population\nBerlin,52.52,13.40,3.7" },
  "map": { "basemap": "germany-states" },
  "style": { "base_color": "#c71e1d" }
}
```
Without `map.basemap` the world map is used. Symbols are placed by **coordinates only** — region names or codes draw nothing (the server rejects that). Need a symbol per region? Add each region's center as lat/lon (or use a choropleth). Coordinates as decimal degrees; give geocoded addresses in full ("Kings County, New York").

- Look: `map.symbols: {shape: "square" | "spike" | "arrow" | …, max_size: 30, opacity: 0.8, outline: false, multiply: true, responsive: true}`.
- Many points: `map.group_symbols: true` merges overlapping symbols (with counts); tooltip functions for groups are in tooltips-and-number-formats.
- Negative values cannot be sizes: size by the absolute value and show the sign by color/tooltip, or `shape: "arrow"` with `arrows: {angles: "opposite", angle: 30, color: "#15607a", negative_color: "#c71e1d"}` — arrow length shows the size of the change, direction and color its sign (`symmetric`: both point up, leaning right/left — the election-swing look; `opposite`: up-right vs. down-left). Arrows take two colors by sign, not a color scale.
- Symbol size encodes area (perceptually correct); keep the max size moderate.

## Tooltips

Template variables are column names lower-cased, spaces → `_`, other characters outside `a-z 0-9 _` removed: column "Unemployment rate (%)" → `{{ unemployment_rate }}`, "Einwohner je km²" → `{{ einwohner_je_km }}`. `create_chart` returns them (`column_variables`), and a quoted column name (`{{ "Einwohner je km²" }}`) is translated. See tooltips-and-number-formats for functions.

## Troubleshooting

- Whole map one color → keys/values not mapped; the server sets `axes.keys/values` automatically — check `region_column`/`value_column`.
- Regions grey → no match for that region (see match_regions output).
- Legend shows odd ranges → set `steps`, `min`, `max` explicitly.
