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

- **point**: `title`, `lat`, `lon`, `icon` (ids: circle, circle-sm, city, flag, locator, alert, droplet, construction, cafe, restaurant, fire, none …; unknown ids fall back to a circle with a warning), `color`, `size` (scale up to 12), `label` (right/left/top/bottom/top-left/top-right/bottom-left/bottom-right/none), `offset: [dx, dy]` (moves the label away, a thin line connects it), `icon_text` (a number or letter inside circle/square icons — numbered maps with a key), `bold`, `italic`, `uppercase`, `font_size`, `tooltip` (HTML such as `<img src="https://…" width="100%">` works), `stroke` (outline color around the icon), `pie: {value, start, direction, background}` (the marker becomes a small pie chart: `value` 0–1 in `color`, the rest in `background`; `start` in degrees clockwise from 12 o'clock; size each pie with `size`). Pies keep their pixel size at every zoom and their labels sit right next to them — use them for proportional pie symbols (shares per city) instead of drawing wedges as areas.
- **line**: `coordinates` as `[[lon, lat], …]` (note: **lon first**, GeoJSON order) or several parts `[[[lon, lat], …], …]`, `color`, `width` (up to 20), `opacity`, `dashed` (`true`/`"dotted"`). Lines are drawn as great circles: long routes curve, and Tokyo–San Francisco crosses the Pacific (the fitted view handles the antimeridian). Add intermediate points to force a path.
- **area**: polygon rings `[[[lon, lat], …]]` or several polygons `[[[[lon, lat], …]], …]`, `fill`, `opacity` (0–1), `stroke`, `stroke_width`, `dashed`, `outline_only: true` (borders/zones without fill), `exact_shape: true` (Datawrapper simplifies shapes otherwise; small islands vanish).
- **boundary**: `name` of an administrative region (`"South Ossetia"`, `"Bavaria, Germany"`, `"Kreuzberg, Berlin"`), optional `country` (ISO alpha-2, e.g. `us` for Georgia the state) and `detail` (`low` countries, `medium` default, `high` districts) plus the area styling. The outline comes from OpenStreetMap (Nominatim) — the same boundaries Datawrapper's editor offers; the note names the matched OSM object, so check it.
- **circle**: `lat`, `lon`, `radius_km` → a geodesic circle area ("within 30 km", evacuation zones).
- **geojson**: `geometry` (GeoJSON Point, LineString, MultiLineString, Polygon, MultiPolygon or a Feature in WGS84) → the matching marker; `color`, `opacity`. GPX/KML routes: convert to GeoJSON first (geojson.io, mapshaper, QGIS) and simplify long tracks.
- **arrow**: `from` and `to` as `[lon, lat]`, `style` (`line` thin arrow, or `flow` thick tapered band for movements such as commuters or migration), `color`, `opacity`, `width` (line 2–5 px, flow weight 1–50), `curve` (0 straight, 0.3 slight, 0.5 gentle, 1 strong; positive bends to the right of the travel direction, negative to the left), `head` (`lines`/`triangle`, flow is always triangle), `bidirectional` (line only), `gradient` (flow only, fades from tail to tip). Curved arrows are included in the fitted view.

On all markers: `show_on: "desktop"|"mobile"` shows a marker on one screen size only (pair a long desktop label with a short mobile one). Areas, circles, boundaries and GeoJSON polygons take `pattern` (`diagonal-up`, `diagonal-down`, `horizontal`, `vertical`) for disputed or special territory, with `pattern_width` and `pattern_gap` in px (default 3/3; 1/5 gives a light background hatch). Circles also take `stroke_width`. `group: "Cities"` sorts markers into named groups in the editor's marker list (useful for maps with many markers). Points take `label_style: "box"` (text on a white box) for busy maps, `rotate: -30` (label turned by degrees, clockwise positive — along a river, street or coastline; with `icon: "none"` it is a free rotated label) and `icon_background: true` (a white disc behind the icon so it stands out, or a color such as `"#c71e1d"`).

Coordinates: get them from the user, a geocoder or known landmarks — never guess. Lat/lon order is a classic bug: Berlin is lat 52.5, lon 13.4.

Limits: at most 500 point markers, 30 boundary markers per call (OpenStreetMap lookups), 1,000 markers total and 2 MB of marker data; many area markers slow the map and can break image export — merge them into multi-polygons. Layering: points and arrows are always on top; among areas and lines the list order decides — earlier markers are drawn on top of later ones — and an area below another loses its tooltip. A hatched "outside" look: a large area with `pattern: "vertical"` last, the country as a white area with a stroke before it.

## View

The server computes `view` (center, zoom) so all markers fit. Adjust it with `map.view`: `center` `[lon, lat]`, `zoom` (2 continent, 5 country, 8 region, 11 city, 14 neighbourhood), `height` (in % of the width; 100 = square, taller maps work better on phones), `bearing` (rotation, −180…180, 0 = north up; a compass appears above ~40°) and `pitch` (tilt 0–60 for a 3D look; pair it with `layers: {building3d: true}` at zoom ≥ 14). Unset fields keep the fitted values.

`map.projection: "globe"` shows true relative sizes — better for flight routes, polar regions and world overviews than the default Mercator.

## Style and extras (visualize)

All under `map`:

- `style`: `dw-light` (default, "Light"), `dw-earth` (terrain, "Earth"), `dw-white` (minimal grey), `dw-white-invert` (blue water).
- `layers`: show/hide `roads`, `water`, `green`, `urban`, `building` (zoom ≥ 13), `building3d` (zoom ≥ 14), `glaciers`, `mountains` (relief, zoom 3–12, hidden when tilted), `boundary_country`, `boundary_state`, e.g. `{roads: false, boundary_state: true}`. Disputed or custom borders: `boundary_country: false` plus your own line/area markers.
- `mini_map: true` or `{position, size}`: inset globe. The editor's region inset (a city or state outline) is built when publishing from the editor and cannot be set through the API.
- `scale_unit`: `metric`/`imperial`; `place_labels`: basemap place names on/off.
- `legend`: `{title, items: [{label, icon, color}], position: "bottom"|"top", layout: "list"|"grid"}` explains marker colors/icons; items with `type: "line"` (`width`, `dashed`) or `type: "area"` (`opacity`, `pattern`, `stroke`) explain routes and zones; `false` removes it. Use the same icon and color as the markers it explains.
- `compass`, `scale_bar`: booleans.


## Updating markers

`update_chart(markers: [...])` **replaces all markers** (Datawrapper stores them as one dataset). Read the current ones with `get_chart(include: ["data"])` and send the full list.

## Good locator maps

- One focus point in an accent color; context markers small and grey (`circle-sm`, `#666666`).
- Label only what the story needs; the basemap already has place names.
- Use an inset map when readers may not know the region.
- Help readers find themselves: a landmark or city they know, a scale bar, north up unless there is a reason (`view.bearing` — with the `mountains` layer a rotated map makes the relief look inverted, valleys as ridges).
- Size comparisons: a `circle` with `radius_km` or an `area` of known size placed over a familiar place ("the burned area over Berlin").
- Hatched areas (`pattern`) for disputed, claimed or provisional zones; solid fills for what is certain.
- Routes and outlines from GeoJSON: simplify the geometry before sending it (fewer vertices, same look at map scale) and merge lines that share a style into one MultiLineString marker.
- Long distances and polar routes: `projection: "globe"` — Mercator stretches the north.
- **Mobile**: most readers see 320–400 px. Use a taller map (`view.height` 100–130), a key (`legend`) instead of many labels, and keep labels further from the edge than their markers. Check with `preview_chart(width: 360)`.
- **Readers cannot zoom a locator map.** For many points use a symbol map; for detail, make a zoomed-in copy and link it (`<a target="_self" href="https://datawrapper.dwcdn.net/<id>/">zoom in</a>`).
