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

ISO codes (`DEU`, `DE`), AGS/RS (German districts), FIPS (US), NUTS ids match unambiguously. Names need exact spelling per basemap. Leading zeros in numeric codes (`01001`) are restored automatically.

World map (`world-2019`) keys: `DW_STATE_CODE` = ISO 3166 alpha-3, `ISO_2` alpha-2, `DW_NAME` English name.

### Your own regions (custom basemap)

When no Datawrapper basemap has the regions (constituencies, sales territories, school districts), pass the geometry yourself: `map.topojson` (a TopoJSON Topology object, under 5 MB) plus `map.key_attr` (the region property matching your region column) instead of `map.basemap`; optional `map.label_attr` and `map.projection` (`geoAzimuthalEqualArea` default for regions, `geoNaturalEarth1` for the world, `geoAlbersUsa` for the US). GeoJSON is not accepted — convert it with mapshaper (Export → TopoJSON) and simplify large files. The server checks the keys against your data, reports unmatched rows and fixes ring orientation (wrongly wound files otherwise render as a filled globe).

## Color scales

- **Sequential** (low → high): one hue, light to dark. Default choice.
- **Diverging** (below/above a midpoint such as 0 % change or the national average): `color_scale.center` + three colors (`["#2166ac","#f7f7f7","#b2182b"]`).
- **Steps vs continuous**: steps (`mode: "steps"`, 4–7 `steps`) are easier to read and to state in text ("over 8 %"). `breaks: "rounded"` gives round legend boundaries (best default), `"quantiles"` the same number of regions per color, `"equidistant"` equal value intervals, `"natural"` Jenks breaks.
- **Categorical** values (party, category): text value column + `series_colors: {"SPD": "#e3000f", "CDU": "#000000"}`.
- Use `color_scale.palette` (index) to reuse a theme gradient (see `list_themes(theme_id)`).

## What to map

- Map **rates** (per 100,000, %, per capita), not totals — totals just show where people live.
- Small regions vanish: consider `hide-empty-regions`, a table alongside, or a symbol map.
- Mention the year of boundaries if regions changed (district reforms).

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
Without `map.basemap` the world map is used. Symbol size encodes area (perceptually correct); keep max size moderate (`visualize: {"max-size": 30}`).

## Tooltips

Template variables are column names lower-cased with non-alphanumerics replaced by `_`: column "Unemployment rate (%)" → `{{ unemployment_rate_ }}`. See tooltips-and-number-formats for functions.

## Troubleshooting

- Whole map one color → keys/values not mapped; the server sets `axes.keys/values` automatically — check `region_column`/`value_column`.
- Regions grey → no match for that region (see match_regions output).
- Legend shows odd ranges → set `steps`, `min`, `max` explicitly.
