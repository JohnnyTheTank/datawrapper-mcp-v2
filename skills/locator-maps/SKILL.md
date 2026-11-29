---
name: locator-maps
description: Create Datawrapper locator maps that show where things are — points, routes and areas on a detailed basemap — with markers, icons, styles and inset maps. Use when the user wants to show locations, a route, an area or "where did X happen".
---

# Locator maps

Locator maps (`type: "locator-map"`) take **markers** instead of a data table.

```json
{
  "type": "locator-map",
  "title": "Where the bridge collapsed",
  "markers": [
    {
      "type": "point",
      "title": "Carola Bridge",
      "lat": 51.0545,
      "lon": 13.742,
      "icon": "alert",
      "color": "#c71e1d",
      "size": 1.4
    },
    { "type": "point", "title": "Dresden Hbf", "lat": 51.0405, "lon": 13.732, "icon": "circle-sm" },
    {
      "type": "line",
      "title": "Detour",
      "coordinates": [[13.735, 51.056], [13.745, 51.052], [13.75, 51.049]],
      "color": "#1d81a2",
      "dashed": true
    },
    {
      "type": "area",
      "title": "Closed zone",
      "coordinates": [[[13.738, 51.056], [13.747, 51.056], [13.747, 51.052], [13.738, 51.052]]],
      "fill": "#c71e1d",
      "opacity": 0.15
    }
  ],
  "map": { "style": "dw-light", "mini_map": true },
  "source_name": "City of Dresden"
}
```

## Markers

- **point**: `title`, `lat`, `lon`, `icon` (see `list_marker_icons`: circle, circle-sm, city, flag, locator, alert, droplet, construction, cafe, restaurant, fire, none …), `color`, `size` (scale), `label` (right/left/top/bottom/none), `tooltip`.
- **line**: `coordinates` as `[[lon, lat], …]` (note: **lon first**, GeoJSON order), `color`, `width`, `dashed`.
- **area**: polygon rings `[[[lon, lat], …]]`, `fill`, `opacity` (0–1), `stroke`.

Coordinates: get them from the user, a geocoder or known landmarks — never guess. Lat/lon order is a classic bug: Berlin is lat 52.5, lon 13.4.

## View

The server computes `view` (center, zoom) so all markers fit. Override with `visualize.view: {center: [lon, lat], zoom: 0–20, height: 75}` (height = % of width). Zoom guide: 2 continent, 5 country, 8 region, 11 city, 14 neighbourhood.

## Style and extras (visualize)

- `style`: `dw-light` (default), `dw-earth` (terrain), `dw-white`, `dw-white-invert`, `dw-black`.
- `visibility`: toggle `roads`, `water`, `green`, `urban`, `building`, `building3d`, `mountains`, `boundary_country`, `boundary_state`.
- `miniMap`: inset overview (`map.mini_map: true` → globe).
- `key`: legend `{enabled: true, title, items: [...]}`.
- `scale`, `compass`, `mapLabel` (basemap place names).

## Updating markers

`update_chart(markers: [...])` **replaces all markers** (Datawrapper stores them as one dataset). Read the current ones with `get_chart(include: ["data"])` and send the full list.

## Good locator maps

- One focus point in an accent color; context markers small and grey (`circle-sm`, `#666666`).
- Label only what the story needs; the basemap already has place names.
- Use an inset map when readers may not know the region.
