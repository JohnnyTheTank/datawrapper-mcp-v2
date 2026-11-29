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

- **point**: `title`, `lat`, `lon`, `icon` (ids: circle, circle-sm, city, flag, locator, alert, droplet, construction, cafe, restaurant, fire, none …), `color`, `size` (scale), `label` (right/left/top/bottom/none), `tooltip`.
- **line**: `coordinates` as `[[lon, lat], …]` (note: **lon first**, GeoJSON order), `color`, `width`, `dashed`.
- **area**: polygon rings `[[[lon, lat], …]]`, `fill`, `opacity` (0–1), `stroke`.
- **arrow**: `from` and `to` as `[lon, lat]`, `style` (`line` thin arrow, or `flow` thick tapered band for movements such as commuters or migration), `color`, `opacity`, `width` (line 2–5 px, flow weight 1–50), `curve` (0 straight, 0.3 slight, 0.5 gentle, 1 strong; positive bends to the right of the travel direction, negative to the left), `head` (`lines`/`triangle`, flow is always triangle), `bidirectional` (line only), `gradient` (flow only, fades from tail to tip). Curved arrows are included in the fitted view.

Coordinates: get them from the user, a geocoder or known landmarks — never guess. Lat/lon order is a classic bug: Berlin is lat 52.5, lon 13.4.

## View

The server computes `view` (center, zoom) so all markers fit. Adjust it with `map.view`: `center` `[lon, lat]`, `zoom` (2 continent, 5 country, 8 region, 11 city, 14 neighbourhood), `bearing` (rotation, −180…180, 0 = north up) and `pitch` (tilt 0–60 for a 3D look; pair it with `layers: {building3d: true}` at city zoom). Unset fields keep the fitted values.

## Style and extras (visualize)

All under `map`:

- `style`: `dw-light` (default), `dw-earth` (terrain), `dw-white`, `dw-white-invert`, `dw-black`.
- `layers`: show/hide `roads`, `water`, `green`, `urban`, `building`, `building3d`, `glaciers`, `mountains`, `boundary_country`, `boundary_state`, e.g. `{roads: false, boundary_state: true}`.
- `mini_map: true`: inset globe.
- `legend`: `{title, items: [{label, icon, color}], position: "bottom"|"top", layout: "list"|"grid"}` explains marker colors/icons; `false` removes it. Use the same icon and color as the markers it explains.
- `compass`, `scale_bar`: booleans.
- `visualize.mapLabel` (raw): basemap place names on/off.

## Updating markers

`update_chart(markers: [...])` **replaces all markers** (Datawrapper stores them as one dataset). Read the current ones with `get_chart(include: ["data"])` and send the full list.

## Good locator maps

- One focus point in an accent color; context markers small and grey (`circle-sm`, `#666666`).
- Label only what the story needs; the basemap already has place names.
- Use an inset map when readers may not know the region.
