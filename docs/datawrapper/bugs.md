# Bugs

Datawrapper does something wrong: render failures, HTTP 500, data or settings silently dropped,
misleading errors. Format: [README](README.md#entry-format).

### BUG-001 Export fails with HTTP 500 when a locator marker's icon background has a color

- **Area:** locator-map · **Status:** fixed upstream · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Observed:** A point marker with `iconBackground: {enabled: true, style: "circle"}` renders a white disc behind the icon. Adding `color` to `iconBackground` makes the PNG export fail with HTTP 500. The editor itself writes the key: River map `fsa85` (2026-12-02) has `iconBackground: {enabled: false, style: "circle", color: "#ffffff"}` and its publish rendered `full.png`; an enabled background with another color was not seen in a published map. **Recheck 2026-12-19:** A point with `iconBackground: {enabled: true, style: "circle", color: "#c71e1d"}` exports with 200 and draws a red disc behind the icon.
- **Expected:** The color applies, or the PATCH that stores the marker is rejected with a 4xx that names the key.
- **Reproduce:** Create a locator map with one point marker, PATCH `metadata.visualize.markers[0].iconBackground` to `{enabled: true, style: "circle", color: "#c71e1d"}`, then `GET /v3/charts/{id}/export/png`.
- **Server handling:** `icon_background` takes `true` (white disc) or a color since the recheck of 2026-12-19, verified live (`src/maps/markers.ts`). Other shapes are not offered; their keys are unknown (see DOC-004).
- **Reported:** no
- **Sources:** `research/blog/findings.md` (F-007) · CHANGELOG 2.5.0

### BUG-002 Export fails with HTTP 500 for a Material icon id without an SVG path

- **Area:** locator-map · **Status:** open · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Observed:** Published maps reference icons by id (`material:church`). A marker that carries such an id but no SVG `path` makes the export fail with HTTP 500. **Recheck 2026-12-19:** `icon: {id: "material:church", enabled: true}` without a path no longer fails the export (200), but no icon is drawn: the id is still not resolved.
- **Expected:** The renderer resolves the id from its icon library, or the API rejects the marker.
- **Reproduce:** Create a locator map with a point marker whose `icon` is `{id: "material:church"}` without `path`; export PNG.
- **Server handling:** Only the 31 icons with paths in `src/maps/icons.json` are offered; text icons (`iconText`) work without a path. See API-006 (no icon endpoint).
- **Reported:** no
- **Sources:** `research/blog/findings.md` (F-014)

### BUG-003 Unknown dash pattern breaks the line and every later marker

- **Area:** locator-map · **Status:** open · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Observed:** A line marker with `stroke-dasharray: "6,4"` (not one of Datawrapper's own patterns) is not drawn, and neither is any area or line after it. The renderer derives the line cap from the pattern and fails on other values. **Recheck 2026-12-19:** Still: a line with `stroke-dasharray: "6,4"` drops itself and every later marker; the docs' example value `"100000"` draws a solid outline and breaks nothing.
- **Expected:** Unknown patterns fall back to a solid line or are rejected when stored; markers after it still render.
- **Reproduce:** Locator map with a line marker (`stroke-dasharray: "6,4"`) followed by an area marker; export PNG — both are missing.
- **Server handling:** `dashed` maps to Datawrapper's own patterns only (`DASH` in `src/maps/markers.ts`).
- **Reported:** no
- **Sources:** CHANGELOG 1.1.0

### BUG-004 Area fills hang the renderer when values have three or more decimals

- **Area:** lines · **Status:** cannot reproduce · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Observed:** Line charts with area fills between columns whose values carry three or more decimals do not finish rendering (export times out). **Recheck 2026-12-19:** Fills between lines with 3- and 4-decimal values (30 and 300 rows, also mixed colors and to the zero baseline) rendered correctly in about 2 s.
- **Expected:** Rendering time does not depend on the number of decimals.
- **Reproduce:** Line chart with two columns of values like `0.123`, an area fill between them; export PNG. Rounding the same data to two decimals renders.
- **Server handling:** `style.ridgeline` scales values to at least 100 and rounds to two decimals (`src/charts/service.ts`). Plain `area_fills` are not rounded.
- **Reported:** no
- **Sources:** CHANGELOG 1.4.0

### BUG-005 Many lines or direct labels on many lines time out the renderer

- **Area:** lines · **Status:** open · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Observed:** A line chart with 12 lines × 300 points rendered; 25 lines × 300 points timed out. Direct labels on many lines also timed out. **Recheck 2026-12-19:** 25 ridges (50 columns, 300 rows, 25 fills, direct labels) answered HTTP 500 after 61 s; 12 ridges rendered in 3 s with overlapping labels.
- **Expected:** Large but reasonable charts render, or the API reports a size limit.
- **Reproduce:** `d3-lines` with 25 value columns of 300 rows and area fills (ridgeline layout); export PNG.
- **Server handling:** Ridgelines turn direct labels off and label ridges with text annotations; more than 15 ridges warn (`src/charts/service.ts`).
- **Reported:** no
- **Sources:** CHANGELOG 1.4.0

### BUG-006 Yearly line and area axes show months or repeat each year

- **Area:** lines · **Status:** open · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Observed:** A line or area chart with a year column over a few years labels the axis with months ("Jan 2018, Apr …"). With the year format `YYYY` the ticks stay quarterly, so every year appears four times ("2020 2020 2020 2020 2021 …"). **Recheck 2026-12-19:** Only short spans are affected now: 2018–2022 at 600 px gets clean year ticks, 2020–2022 at 400 px still shows months, and with `YYYY` repeats each year.
- **Expected:** Yearly data gets ticks on whole years.
- **Reproduce:** `d3-lines` with rows `2018`…`2022`; export PNG. Then set `x-grid-format: "YYYY"` and export again.
- **Server handling:** New yearly line/area charts get `x-grid-format: "YYYY"` and `custom-ticks-x` on whole years (`src/charts/service.ts`). Column charts label each bar and are not affected.
- **Reported:** no
- **Sources:** CHANGELOG 1.3.0, 1.5.0

### BUG-007 Scatter axes from year columns show months or repeated years

- **Area:** scatter · **Status:** open · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Observed:** A scatter plot whose x or y column holds years labels the axis "Jan 2023, Apr …" or "2022, 2022, …". **Recheck 2026-12-19:** The 2015–2023 repro now gets clean year ticks; x values of only 2021–2023 still show "Jan 2021, Apr, Jul …".
- **Expected:** Years on a scatter axis are labelled once per year.
- **Reproduce:** `d3-scatter-plot` with an x column of years (`2015`…`2023`); export PNG.
- **Server handling:** Year columns on scatter axes are sent as numbers without thousands separators, with whole-year ticks (`src/charts/service.ts`).
- **Reported:** no
- **Sources:** CHANGELOG 1.4.0

### BUG-008 Month or weekday names without a year become dates, and annotations on them disappear

- **Area:** data · **Status:** open · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Observed:** A first column of "Jan", "Feb", … (or weekday names) is parsed as dates of the current year: the axis reads "Jan 2026", and text annotations positioned on these categories are dropped. **Recheck 2026-12-19:** Half fixed: Jan…Dec is still read as dates ("Jan 2026"), but a text annotation at `x: "Mar"` is now drawn above the Mar column.
- **Expected:** Names without a year stay categories, or annotations keep working on the parsed dates.
- **Reproduce:** Column chart with `Month,Value` rows `Jan,3` … `Dec,5` and a text annotation at `x: "Mar"`; export PNG.
- **Server handling:** Such columns are typed as text (`column-format`) before upload (`src/charts/service.ts`).
- **Reported:** no
- **Sources:** CHANGELOG 1.1.0

### BUG-009 Unpublished charts keep their old `publicUrl`

- **Area:** publish · **Status:** open · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Observed:** After unpublishing, `GET /v3/charts/{id}` still returns the old `publicUrl`, which no longer works. **Recheck 2026-12-19:** After two publishes and an unpublish: `publicVersion: 0`, `publishedAt: null`, `publicUrl` still `…/2/`, which answers 404.
- **Expected:** `publicUrl` is empty for unpublished charts.
- **Reproduce:** Publish a chart, unpublish it, read the chart.
- **Server handling:** The public URL is only shown when `publishedAt` or `publicVersion` is set (`chartUrls` in `src/charts/service.ts`).
- **Reported:** no
- **Sources:** CHANGELOG 1.1.0

### BUG-010 Copying a chart can reset its theme

- **Area:** api · **Status:** cannot reproduce · **Evidence:** workaround, live · **Last verified:** 2026-12-19 (live recheck)
- **Observed:** A copy made with `POST /v3/charts/{id}/copy` can carry another theme than the original when it lands in the personal folders. Live 2026-12-02: a personal chart with the theme `datawrapper-high-contrast` was copied with the same theme. Not testable: copying a team chart with a custom theme into the personal folders, the case the workaround was written for (the account has no team and no custom theme, PLAN-006). **Recheck 2026-12-19:** A personal chart with `datawrapper-high-contrast` kept its theme when copied; the team/custom-theme case is not testable without a team.
- **Expected:** A copy keeps the original's theme.
- **Reproduce:** Copy a chart of a team with a custom theme into the personal charts; compare `theme` of original and copy.
- **Server handling:** `copy_chart` compares the themes and PATCHes the original theme back (`src/tools/charts.ts`).
- **Reported:** no
- **Sources:** `src/tools/charts.ts`

### BUG-011 SVG and PDF export on a free plan answer 401/403 like a bad token

- **Area:** export · **Status:** open · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Observed:** `GET /v3/charts/{id}/export/svg` and `/pdf` (and their async forms) answer 401 or 403 (2026-12-02: 401 `Unauthorized` for both sync exports) on a free plan although the token works for every other call. **Recheck 2026-12-19:** Sync SVG and PDF and async SVG export still answer 401 `Unauthorized` while every other call works with the same token.
- **Expected:** An answer that names the plan limit (e.g. 402 or a 403 message "requires a paid plan").
- **Reproduce:** With a free-plan token, export any chart as SVG.
- **Server handling:** `hintFor` in `src/dw/client.ts` turns 401/403 on these paths into a plan-limit hint. See PLAN-003.
- **Reported:** no
- **Sources:** CHANGELOG 1.1.0 · `test/unit/round2.test.ts`

### BUG-012 Numeric region keys leave a choropleth grey

- **Area:** maps · **Status:** open · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Observed:** When the region column is typed as numbers (IBGE codes, ZIP `10001`, seat numbers), no region matches the basemap's string keys and the map stays grey. The same values typed as text match. **Recheck 2026-12-19:** Still: a numeric `code` column on `brazil-regions-2025` leaves all regions grey; `column-format.code.type: "text"` colors them.
- **Expected:** Region matching compares keys independent of the column type.
- **Reproduce:** Choropleth on a basemap with numeric-looking keys, region column with plain numbers; export PNG.
- **Server handling:** Region key columns are sent as text, also for custom basemaps (`src/charts/service.ts`).
- **Reported:** no
- **Sources:** CHANGELOG 1.4.0

### BUG-013 Exactly north–south arrows bend to the opposite side

- **Area:** locator-map · **Status:** cannot reproduce · **Evidence:** workaround, live · **Last verified:** 2026-12-19 (live recheck)
- **Observed:** A curved arrow marker whose tail and tip share the same longitude bends to the other side than the sign of `curve.angle` gives for every other direction. Live 2026-12-02 without the server's offset (`curve.angle` 126 and −126, northbound and southbound): exact north–south arrows bent to the same side as arrows 0.05° east or west of them — right of the travel direction for a positive angle, left for a negative one. **Recheck 2026-12-19:** Exactly north–south arrows with `curve.angle` ±126 bend to the same side as slightly offset ones.
- **Expected:** The side rule is the same for all directions.
- **Reproduce:** Two arrow markers with the same `curve.angle`, one from (10, 50) to (10, 52), one from (10, 50) to (10.01, 52); compare.
- **Server handling:** The tip is moved by 1e-6° east when both longitudes are equal (`buildArrow` in `src/maps/markers.ts`); harmless, can stay or go.
- **Reported:** no
- **Sources:** `src/maps/markers.ts`

### BUG-014 Nested size legend is clipped in inside positions

- **Area:** scatter · **Status:** open · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Observed:** A scatter plot with `size-legend-type: "nested"` placed inside the plot clips the legend when the symbols are small. **Recheck 2026-12-19:** Changed: with `max-size: 8` only the largest circle of a nested legend is drawn, at `above` too, not only inside; with `max-size: 40` all three show inside.
- **Expected:** The legend is drawn completely in every position.
- **Reproduce:** Scatter with a size column, nested size legend, inside position, small maximum symbol size; export PNG.
- **Server handling:** None; `style.size_legend` offers the positions as Datawrapper does (`src/catalog/style-extras.ts`).
- **Reported:** no
- **Sources:** `research/blog/findings.md` (F-005)

### BUG-015 `<sup>` and `<sub>` in chart texts break SVG and PDF export

- **Area:** export · **Status:** unconfirmed · **Evidence:** docs · **Last verified:** never
- **Observed:** Datawrapper's docs warn that `<sup>`/`<sub>` in titles, descriptions or notes break SVG/PDF exports. Not checked here: SVG/PDF need a paid plan (PLAN-003; still refused with 401 on 2026-12-02).
- **Expected:** Superscripts export like the other inline HTML Datawrapper allows.
- **Reproduce:** Title with `m<sup>2</sup>`; export SVG.
- **Server handling:** A warning suggests Unicode superscripts (`src/charts/checks.ts`); the skill says the same.
- **Reported:** no
- **Sources:** CHANGELOG 1.3.0 · `skills/building-charts/SKILL.md`

### BUG-016 Datawrapper accepts invalid option values without an error

- **Area:** api · **Status:** open · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Observed:** `PATCH /v3/charts/{id}` stores any value under `metadata.visualize` and answers 200. Unknown keys and invalid values are then ignored when rendering. Seen live: `grid-lines: "hide"` on column charts (QUIRK-005), `sort-range.by: "difference"` on range plots (QUIRK-006), `highlighted-values` on dot plots (QUIRK-007), locator style `dw-black` (rendered light, QUIRK-008). **Recheck 2026-12-19:** Still: `grid-lines: "hide"` on a column chart is stored with 200 and has no effect.
- **Expected:** A 400 that names the key and the allowed values, at least for keys the chart type knows.
- **Reproduce:** PATCH a column chart with `{"metadata": {"visualize": {"grid-lines": "hide"}}}`; the answer is 200, the grid stays.
- **Server handling:** `create_chart`/`update_chart` reject unknown fields (`src/tools/schema.ts`) and check `visualize` keys and value types against the harvested defaults (`src/catalog/options.ts`) before any request. See API-008.
- **Reported:** no
- **Sources:** CHANGELOG 1.1.0, 1.3.0, 2.6.0

### BUG-017 Bullet bars with palette colors show identical swatches in the color key

- **Area:** bars · **Status:** open · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Observed:** When `base-color` and `base-color2` of a bullet bar chart are palette indices, both entries of the color key get the same swatch, although the bars differ. **Recheck 2026-12-19:** Still: both swatches are the target bar's color (pixel-sampled).
- **Expected:** Each key entry shows the color of its bar.
- **Reproduce:** `d3-bars-bullet` with `Region,Target,Actual`, `show-color-key: true`, default (palette) colors; export PNG.
- **Server handling:** New bullet charts get hex colors (`#cccccc` target, `#1d81a2` actual) (`src/charts/service.ts`).
- **Reported:** no
- **Sources:** CHANGELOG 1.1.0
