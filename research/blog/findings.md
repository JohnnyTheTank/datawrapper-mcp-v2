# Findings from the Datawrapper blog

Backlog of possible server improvements, derived from the blog articles recorded in
`articles.jsonl` (390 read, 350 scanned by their embedded charts, 352 skipped by rule, 4 pending).
Round 1: 2026-11-30.

**Verification** (`verified`): `confirmed` works today as described · `changed` works, but
differently than the article says · `plan-gated` · `unverified` no evidence yet, no priority ·
`guidance` design advice, not an API claim · `check` local rule, not an API claim.
Live tests of this round: 7 creates, 9 exports, 0 publishes; all test charts deleted.

## Implemented (round 1, 2026-11-30, v2.5.0)

F-001, F-003, F-004, F-007 (rotation and white icon background), G-01, G-04, G-05, G-12, C-01, C-02 —
see CHANGELOG "2.5.0". Verified with 4 more test charts built through the server's own tools
(4 creates, 7 exports, deleted). Learned on the way:

- F-004: a category column removed with `hide_columns` no longer colors cells; it has to stay in the
  data and be hidden via `showOnDesktop/showOnMobile` (`hide_by`).
- Line dashes: `style1` = dots, `style2` = short dashes, `style3` = long dashes. The server had
  dashed/dotted swapped; fixed.
- F-001: the chart-wide `connectMissingPoints` is set together with the per-line flags; only the
  per-line form was tested on its own.

## Implemented (round 2, 2026-11-30, v2.5.0)

F-002, F-005, F-006, F-008, F-009, F-010, F-011, F-015, C-03, C-04, C-06, C-07. Rendered through the
server's own tools with 4 test charts (4 creates, 4 exports, deleted). F-011 (tooltip functions) and
F-015 (GitHub links) are local logic with unit tests only: tooltips are not part of a PNG, and the
URL rewrite was not fetched by Datawrapper. C-05 (contrast, neon colors) followed below in the same release.

## Implemented (round 3, 2026-11-30, v2.5.0)

Guidance in the skills: G-02 and G-03 (covered by the "Colors" section of round 1), G-06, G-07,
G-08, G-09, G-10, G-11, G-13, G-14, G-15, plus the notes for F-012 (right-to-left locales) and F-013
(dual-axis alternatives). G-11: two recipes were rendered (strip plot with jitter, lollipop;
2 creates, 4 exports, deleted) — beeswarm, radar, calendar heatmap and network graph are not written
up because they were not rendered. Learned: `grid: "off"` on a scatter also removes the axis labels
(`"labels"` keeps them); text annotations outside the data range are clipped unless `x_range`
leaves room. Still open: F-014, F-016.

C-05 followed the same day: hints for almost invisible mark colors, pure saturated colors and
unreadable table text (local rules with unit tests; no API calls). Not covered: text annotations
(their colors are not passed to the checks) and equal-lightness palettes beyond the existing
color-blindness check.

## Top picks

| # | Finding | Effort |
| --- | --- | --- |
| 1 | F-001 Line charts: connect gaps per line | S |
| 2 | F-003 Small multiples: repeat a line in every panel, hide panels | M |
| 3 | F-004 Tables: color cells by category | M |
| 4 | F-007 Locator maps: rotate labels, icon background | S |
| 5 | G-01 Categorical color rules | S |
| 6 | G-04 Choosing a map color scale | M |
| 7 | G-05 Chart-type rules of thumb | S |
| 8 | G-12 Workflows: recurring charts, series, translation | S |
| 9 | C-01 Check: too many categorical colors | S |
| 10 | C-02 Check: pie with many or two slices | S |

## Capabilities (API)

### F-001 Line charts: connect gaps per line

- **Area:** option · **Verified:** confirmed · **Effort:** S · **Priority:** P1
- **Evidence:** Live (test chart, deleted): `visualize.lines[<column>].connectMissingPoints: true` joined the points of one line across empty cells while the other line kept its gaps. Key also found in the article's charts gCZKZ, CnW7p.
- **Today:** No option. `skills/building-charts/SKILL.md` (connecting gaps "suggests data that does not exist") only offers step interpolation.
- **Proposal:** Add `connect_gaps` to `style.series_styles` (and a chart-wide form); explain in the skill that it is for series with different intervals, and that empty cells stay real gaps otherwise.
- **Sources:** `connect-all-points-in-line-charts`

### F-002 Line charts: number of value labels, hollow symbols

- **Area:** option · **Verified:** confirmed · **Effort:** S · **Priority:** P2
- **Evidence:** Live (test chart, deleted): `lines[col].valueLabels: {enabled, maxInnerLabels, showCircles, lastValueOutside}` and `lines[col].symbols: {style: "hollow", size}` render as described (first value, 2 inner labels, last value outside). Line outline: key not found, not verified.
- **Today:** `style.value_labels` is on/off; `series_styles.symbols` has no style or size.
- **Proposal:** Extend `series_styles` with `value_labels: {max, last_outside}` and `symbols_style: hollow`, `symbol_size`.
- **Sources:** `automatically-label-values-in-line-charts`, `connect-all-points-in-line-charts`, `elana-levin-schtulberg-how-we-decide-which-features-to-add`, `improved-line-chart-editing`

### F-003 Small multiples: repeat a line in every panel, hide panels

- **Area:** option · **Verified:** confirmed · **Effort:** M · **Priority:** P1
- **Evidence:** Live (test chart, deleted): `lines[col].repeat: {enabled, color, dash, width, showInLegend}` drew the Total line dotted in all panels with a legend entry; `panels[col]: {showOnDesktop: false, showOnMobile: false}` removed its own panel; `panels[col].title` takes HTML. Repeating an annotation/range in all panels: not verified.
- **Today:** `style.panels` covers layout and sorting only.
- **Proposal:** Add `style.panels.repeat: [{column, color, dash, in_legend}]`, `hide: [columns]`, `titles: {column: html}`; skill: baseline/average line in every panel.
- **Sources:** `annotations-in-bar-charts`, `playfair-chronology-multiple-lines`, `small-multiple-column-charts`, `small-multiple-line-charts`, `what-to-consider-when-creating-small-multiple-line-charts`

### F-004 Tables: color cells by category

- **Area:** option · **Verified:** confirmed · **Effort:** M · **Priority:** P1
- **Evidence:** Live (test chart, deleted): `columns[col]: {customColor: true, customColorBy: "<category column>", customColorText: {value: hex}, customColorBackground: {value: hex}}` colored text and background per row; the category column can be hidden. Used by 76 blog charts.
- **Today:** Keys are listed in `src/catalog/knowledge.ts` but `style.table` has no helper and the tables skill does not explain it.
- **Proposal:** Add `style.table.cell_colors: {column: {by, text: {...}, background: {...}}}` and a tables-skill recipe (party colors, status cells, negative red).
- **Sources:** `guestpost-christoph-wolf-ntv-colorful-legend`, `how-to-visualize-the-us-election-2020-with-datawrapper`, `new-table-tool-barcharts-fixed-rows-responsive-2`, `weekly-chart-last-snow-in-germany-table`

### F-005 Scatter: size legend layout and values

- **Area:** option · **Verified:** confirmed · **Effort:** S · **Priority:** P2
- **Evidence:** Live (test chart, deleted): `size-legend-type: stacked|nested`, `size-legend-values-setting: custom` + `size-legend-values: [..]`, `size-legend-label-format`, `size-legend-label-position` work. Inside positions clipped the nested legend when symbols were small.
- **Today:** `style.size_legend` takes title and position only (`src/catalog/style-extras.ts`).
- **Proposal:** Add `layout`, `values`, `format`, `label_position` to `style.size_legend`.
- **Sources:** `symbol-size-legend-scatterplot`

### F-006 Scatter custom lines: separate outline color

- **Area:** option · **Verified:** confirmed · **Effort:** S · **Priority:** P3
- **Evidence:** Live (test chart, deleted): `@stroke:#hex` next to `@color` gives an area its own outline color.
- **Today:** `style.custom_lines` has color, width, style, opacity.
- **Proposal:** Add `stroke` to `style.custom_lines` items.
- **Sources:** `the-times-matilda-davies`, `weekly-chart-harmonograph`

### F-007 Locator maps: rotate labels, icon background

- **Area:** maps · **Verified:** changed · **Effort:** S · **Priority:** P1
- **Evidence:** Live (test chart, deleted): marker `rotate: 45` rotates the label; `iconBackground: {enabled: true, style: "circle"}` draws a white disc behind the icon. An added `color` key on `iconBackground` made the export fail (HTTP 500) — the keys for background color and the other shapes are unknown; they need a marker saved by the editor as reference.
- **Today:** `src/maps/markers.ts` hard-codes `rotate: 0` and `iconBackground: {enabled: false}`.
- **Proposal:** Expose `rotate` (−180…180) and `icon_background: true` on point markers now; shapes/colors after reading an editor-made map.
- **Sources:** `improved-icons-in-locator-maps`, `locator-maps`, `small-improvements-feb-2019`, `weekly-chart-atlantropa-engineering-locator-map`, `weekly-chart-carnival-parades`

### F-008 Arrow symbol maps: angles and colors by sign

- **Area:** maps · **Verified:** confirmed · **Effort:** S · **Priority:** P2
- **Evidence:** Live (test chart, deleted): `arrow-angle-type: opposite|symmetric`, `arrow-opposed-angle`, `arrow-symmetric-angle`, `symbol-color` and `symbol-color-negative` work.
- **Today:** `map.symbols.shape: "arrow"` only; the skill says arrow maps "cannot be colored by value" (true for a gradient, but positive/negative colors exist).
- **Proposal:** Add `map.symbols.arrows: {angles, angle, color_negative}`; correct the skill sentence.
- **Sources:** `arrow-maps`

### F-009 Map place labels: type, position, inverted

- **Area:** option · **Verified:** confirmed · **Effort:** S · **Priority:** P2
- **Evidence:** Live (test chart, deleted): `labels.places[]` items take `type: point|capital|region|country`, `align: tl|tr|bl|br`, `inverted`. Capital renders a square marker, region plain text.
- **Today:** `map.labels.places` takes text, lat, lon (`src/charts/spec.ts`).
- **Proposal:** Add optional `type`, `align`, `inverted` per place.
- **Sources:** `place-labels-in-choropleth-symbol-maps`

### F-010 Continuous color scales: quantiles with any class count

- **Area:** option · **Verified:** changed · **Effort:** S · **Priority:** P3
- **Evidence:** Live (test chart, deleted): `colorscale.interpolation: "quantiles-4"` is accepted and rendered. The editor names (median, quartiles, quintiles, deciles) are `quantiles-2/4/5/10`; blog charts use quantiles-3/5/6 and natural-9.
- **Today:** `style.color_scale.interpolation` offers linear, natural, quantiles (fixed to quantiles-5).
- **Proposal:** Allow `quantiles` with a class count (2–11).
- **Sources:** `interpolation-for-color-scales-and-maps`

### F-011 Tooltips: array functions

- **Area:** skill · **Verified:** confirmed · **Effort:** S · **Priority:** P2
- **Evidence:** Free evidence: chart KBxUe (published 2024-09) uses `SORT`, `MAP`, `JOIN`, `f(d) = …` lambdas and array literals in `tooltip.body`; a PATCH with such a body was accepted. Not checked visually (tooltips are not part of a PNG).
- **Today:** The tooltips skill lists CONCAT and JOIN(PLUCK) only.
- **Proposal:** Document SORT/SLICE/FILTER/MAP with lambdas, array literals, nested ternaries and a mini bar chart recipe; make the local tooltip check accept them.
- **Sources:** `data-visualizations-german-election-2021-with-datawrapper`, `google-searching-for-election-outcomes`, `weekly-chart-map-tooltips`, `whale-sounds-map`

### F-012 Right-to-left charts come from the locale

- **Area:** skill · **Verified:** changed · **Effort:** S · **Priority:** P3
- **Evidence:** Free evidence: the article's charts (I9OUb, xw5By) carry no RTL option; they use `language: "ar-AE"` and an RTL theme. No `rtl` key exists in the option snapshot. Not created live.
- **Today:** No mention in skills or `knowledge.ts`.
- **Proposal:** Skill + `language` description: RTL locales (ar, he, fa) flip axes, bars and tables automatically — do not mirror data by hand; hint when the title is in an RTL script but the language is not.
- **Sources:** `right-to-left-visualizations`, `ucl-muna-alebri`

### F-013 Dual-axis and waterfall stay plan-gated

- **Area:** tool · **Verified:** plan-gated · **Effort:** S · **Priority:** P3
- **Evidence:** Live 2026-11-30: `POST /v3/charts` with `type: "dual-axis"` and `"waterfall"` → 400 "Invalid visualization type" (no quota used). Matches CHANGELOG.
- **Today:** Explained as Business/Enterprise types with alternatives.
- **Proposal:** No tool change. Update the guidance: Datawrapper's own 2026 guides prefer small multiples or two charts over an indexed chart; waterfall fallback = bars of the changes, gains before losses.
- **Sources:** `dual-axis-charts`, `dual-axis-charts-guide`, `dualaxis`, `waterfall-charts`, `waterfall-charts-guide`, `why-i-changed-my-mind-on-dual-axis-charts`

### F-014 Locator maps: Material icons need the icon path

- **Area:** maps · **Verified:** changed · **Effort:** M · **Priority:** P3
- **Evidence:** Published maps use ids like `material:church`, but a marker with the id and no SVG `path` made the export fail (HTTP 500, test chart, deleted). Text icons (`iconText`) already work.
- **Today:** `src/maps/icons.json` has 31 icons with paths.
- **Proposal:** Only possible with a source for the paths (Material Symbols are Apache-2.0): add a curated set (~50 common ones) or accept a custom SVG path.
- **Sources:** `improved-icons-in-locator-maps`, `weather-map`

### F-015 Live data: GitHub links

- **Area:** data · **Verified:** confirmed · **Effort:** S · **Priority:** P2
- **Evidence:** Code check, no API claim: `src/data/normalize.ts` rewrites Google Sheets links only; a pasted `github.com/.../blob/...` URL would make Datawrapper fetch HTML.
- **Today:** —
- **Proposal:** Rewrite GitHub blob links to raw.githubusercontent.com in `external_url` (local, testable in unit tests).
- **Sources:** `nyc-health-covid-reporting`

### F-016 Not verified: vignettes, areas below map features, marker toggles, KML, PDF border, embed `patch()`

- **Area:** maps · **Verified:** unverified · **Effort:** — · **Priority:** —
- **Evidence:** No key found in the option snapshot or in chart metadata. Locator markers of foreign maps are not readable via the API, but they are public at `<publicUrl>dataset.json` (2026-12-02, see API-007 and API-013 in `docs/datawrapper/api-gaps.md`): five of these articles' maps show no vignette or toggle key there. Needs a map made in the editor, or a published chart in a browser for `vis.patch()`.
- **Today:** —
- **Proposal:** No change until a reference chart exists. Ask for one editor-made locator map with a vignette, a colored icon background and a custom icon.
- **Sources:** `animated-vignette-in-locatormaps`, `biking-routes-berlin`, `choropleth-symbol-maps-easier-faster-better-looking`, `how-to-make-animated-charts`, `improvements-spring-2022`, `land-use-animal-agriculture`, `locator-map-vignettes-buffer-water-lines`, `locator-maps-callout-lines-swoopy-arrows`, `locatormap-highlight-regions`, `locatormaps-import`, `new-locator-map-marker-editor`, `weekly-chart-coronavirus`, `year-2020-at-datawrapper`

## Guidance for skills and instructions

### G-01 Categorical color rules

- **Area:** skill · **Verified:** guidance · **Effort:** S · **Priority:** P1
- **Evidence:** Not an API claim — design advice from Datawrapper's own authors. Gap checked with grep over `skills/` and `src/server.ts`.
- **Today:** Skills say "few colors with one highlight".
- **Proposal:** Add to building-charts: grey for "Other/No data/Don't know", de-emphasize with a desaturated version of the same hue, hues for categories vs. shades for sub-categories, at most ~7 colors, vary lightness, no neon/pure colors, same color per entity across the charts of a story.
- **Sources:** `10-ways-to-use-fewer-colors-in-your-data-visualizations`, `background-color-of-data-visualizations`, `beautifulcolors`, `colorblindness-part2`, `colors`, `colors-for-data-vis-style-guides`, `create-good-color-palettes`, `emphasize-with-color-in-data-visualizations`, `fix-my-chart-approval-ratings`, `partycolors`, `quantitative-vs-qualitative-color-scales`, `which-color-scale-to-use-in-data-vis`

### G-02 Colors for sensitive categories

- **Area:** skill · **Verified:** guidance · **Effort:** S · **Priority:** P2
- **Evidence:** Not an API claim — design advice from Datawrapper's own authors. Gap checked with grep over `skills/` and `src/server.ts`.
- **Today:** No match for gender, pink, ethnicity.
- **Proposal:** Short section: no pink/blue default for gender, no skin-tone or stereotype colors for race/ethnicity, no alarm red for deaths/disease, "Other" not as an afterthought.
- **Sources:** `colors-for-race-ethnicity-world-regions`, `coronaviruscharts`, `gendercolor`

### G-03 Color keys and direct labels

- **Area:** skill · **Verified:** guidance · **Effort:** S · **Priority:** P2
- **Evidence:** Not an API claim — design advice from Datawrapper's own authors. Gap checked with grep over `skills/` and `src/server.ts`.
- **Today:** Partly in annotations-and-highlights.
- **Proposal:** Prefer direct labels over a legend; color the category word in title/annotations (darker than the fill; blue reads as a link); order key items like the chart; label min/max and the center of diverging keys.
- **Sources:** `10-ways-to-use-fewer-colors-in-your-data-visualizations`, `associated-press-phil-holm`, `color-keys-for-data-visualizations`, `fix-my-chart-text-elements`, `readers-time`, `remind-readers-of-colors-in-data-vis`, `weekly48-cpi-countries-in-countries`

### G-04 Choosing a map color scale

- **Area:** skill · **Verified:** guidance · **Effort:** M · **Priority:** P1
- **Evidence:** Not an API claim — design advice from Datawrapper's own authors. Gap checked with grep over `skills/` and `src/server.ts`.
- **Today:** No match for classed/unclassed.
- **Proposal:** Classed vs. unclassed, sequential vs. diverging as an editorial choice, breaks by message (equidistant shows outliers, ~4 quantiles show the regional pattern), skewed data, light grey center, multi-hue ramps, no red-yellow-green.
- **Sources:** `choroplethmaps`, `classed-vs-unclassed-color-scales`, `colorblindness-part3`, `diverging-vs-sequential-color-scales`, `heatmap-vs-thermal-image`, `how-to-choose-a-color-palette-for-choropleth-maps`, `interpolation-for-color-scales-and-maps`, `weeklychart-logscale3`, `which-color-scale-to-use-in-data-vis`

### G-05 Chart-type rules of thumb

- **Area:** skill · **Verified:** guidance · **Effort:** S · **Priority:** P1
- **Evidence:** Not an API claim — design advice from Datawrapper's own authors. Gap checked with grep over `skills/` and `src/server.ts`.
- **Today:** choosing-a-chart has the decision table, few per-type rules.
- **Proposal:** Pie: ≤5 slices, rest as "Other", highlight one slice. Stacked: key part at the baseline, no Total series, tiny parts grouped. Area: most important series at the bottom, sort. Lines: symbols for irregular intervals, y axis to zero when values come close.
- **Sources:** `area-charts`, `better-piecharts`, `chart-types-guide`, `favorite-popular-chart-types`, `fix-my-chart-donuts-into-bars`, `improved-stacked-column-charts`, `line-charts`, `new-area-charts-in-datawrapper`, `pie-charts`, `stacked-column-charts`, `weekly39`

### G-06 Surveys, polls and uncertainty

- **Area:** skill · **Verified:** guidance · **Effort:** S · **Priority:** P2
- **Evidence:** Not an API claim — design advice from Datawrapper's own authors. Gap checked with grep over `skills/` and `src/server.ts`.
- **Today:** One Likert line in choosing-a-chart; no match for margin of error.
- **Proposal:** 100 % stacked bars with a grey neutral, keep "not sure", shorten answer options with a note; polls: show the margin of error (range overlays) and several pollsters; overlay advice (avoid within-the-bar bias).
- **Sources:** `confidence-intervals-value-markers-bar-charts`, `divergingbars`, `maricopa-county-taylor-bednarz`, `span-chart-range-value-overlays-in-column-charts`, `visualizing-election-polls`, `yougov-taylor-orth`

### G-07 Titles and text

- **Area:** skill · **Verified:** guidance · **Effort:** S · **Priority:** P2
- **Evidence:** Not an API claim — design advice from Datawrapper's own authors. Gap checked with grep over `skills/` and `src/server.ts`.
- **Today:** "A title that states the finding".
- **Proposal:** Title with a verb, one line on mobile; restated facts as annotations, extra facts in description/notes; units in the number format; description checklist (what, unit, time span, caveats).
- **Sources:** `amanda-cox-bloomberg`, `better-charts`, `eldiarioes-victoria-oliveres`, `fix-my-chart-simple-data`, `fonts-for-data-visualization`, `readers-time`, `text-in-data-visualizations`, `weekly-chart-super-long-solar-system`, `weekly-chart-turnout`

### G-08 Small multiples

- **Area:** skill · **Verified:** guidance · **Effort:** S · **Priority:** P2
- **Evidence:** Not an API claim — design advice from Datawrapper's own authors. Gap checked with grep over `skills/` and `src/server.ts`.
- **Today:** Mechanics only.
- **Proposal:** Shared vs. independent scales (say so in the description), few panels on mobile, state the sort order, panels as a sequence.
- **Sources:** `elana-levin-schtulberg-how-we-decide-which-features-to-add`, `fix-my-chart-sequential-storytelling`, `small-multiple-line-charts`, `what-to-consider-when-creating-small-multiple-line-charts`

### G-09 Table design

- **Area:** skill · **Verified:** guidance · **Effort:** M · **Priority:** P2
- **Evidence:** Not an API claim — design advice from Datawrapper's own authors. Gap checked with grep over `skills/` and `src/server.ts`.
- **Today:** tables skill covers mechanics.
- **Proposal:** When a table beats a chart, zebra stripes for wide tables, compact mode for long ones, pastel fills vs. bright text, sort by the most important column, recipes: trends table (sparkline + change), climate stripes, extra header row for heatmaps.
- **Sources:** `anna-lombardi-copernicus-climate-change-service`, `finnish-parliament-erkka-rautio`, `fix-my-chart-compact-tables`, `guide-what-to-consider-when-creating-tables`, `heatmaps-for-tables`, `university-of-ghana-pearl-kyei`, `warming-stripes`, `weekly-chart-presidential-elections`

### G-10 Map design

- **Area:** skill · **Verified:** guidance · **Effort:** M · **Priority:** P2
- **Evidence:** Not an API claim — design advice from Datawrapper's own authors. Gap checked with grep over `skills/` and `src/server.ts`.
- **Today:** Mechanics and data matching.
- **Proposal:** Most specific basemap instead of hidden regions, finest region level, mask regions with few observations, two-party maps (share vs. margin), cartograms when people matter, callout lines, labels hidden on small screens, spike vs. circle, scatter instead of a bivariate map.
- **Sources:** `anhd-lucy-block`, `berlin-airbnb-least-and-most-expensive-neighborhoods`, `bivariate-map-scatter-plot`, `callout-lines-maps-guide-about-goals`, `cartograms`, `choroplethmaps`, `coronaviruscharts`, `custommaps`, `fix-my-chart-map-annotations`, `fix-my-chart-map-guides`, `locator-maps-callout-lines-swoopy-arrows`, `place-labels-in-choropleth-symbol-maps`, `queer-stories-of-violence-in-berlin`, `spikemaps`, `weekly-chart-europegrowth`, `weekly-chart-lifeexpectancy-africa-europe-map`, `weekly42-berlin-election-result-map`, `weeklychart-students-in-germany`

### G-11 Scatter plot as a canvas: recipes

- **Area:** skill · **Verified:** guidance · **Effort:** M · **Priority:** P2
- **Evidence:** Not an API claim — design advice from Datawrapper's own authors. Gap checked with grep over `skills/` and `src/server.ts`. The building blocks (custom_lines, annotations, computed columns) exist; the recipes are not live-tested.
- **Today:** No match for jitter, beeswarm, lollipop, radar.
- **Proposal:** Recipes: jitter/strip plot via a random-offset column, lollipop/dumbbell via custom lines, calendar heatmap, timeline bars with wide lines, blank canvas (axes and grid off). Possible helper: generate per-row custom lines from data. Each recipe needs its own rendered check before it ships.
- **Sources:** `anna-lombardi-copernicus-climate-change-service`, `cedric-scherer-30daychartchallenge`, `ceren-dolma-locator-maps`, `el-pais-kiko-llaneras`, `how-much-hotter-will-it-get-in-your-lifetime`, `life-expectancy-beeswarm-plot`, `marathon-times`, `meaning-of-life-international-survey`, `my-year-in-music-calendar-heatmap`, `radar-chart-personalities`, `social-networks-datawrapper`, `star-tribune-c-j-sinner`, `the-times-matilda-davies`, `weekly-chart-analyzing-the-datawrapper-blog`, `weekly-chart-cacao`, `weekly-chart-trump-tweet-heatmap`, `weekly34`

### G-12 Workflows: recurring charts, series, translation

- **Area:** instructions · **Verified:** guidance · **Effort:** S · **Priority:** P1
- **Evidence:** Not an API claim — design advice from Datawrapper's own authors. Gap checked with grep over `skills/` and `src/server.ts`.
- **Today:** Tools exist (copy_chart, update_chart, language); no workflow text.
- **Proposal:** Recurring chart = copy a template, swap data/title/annotations; series of N charts from one prototype; translate = copy_chart + language + texts only; linked chart sets (tab links) kept in sync.
- **Sources:** `axios-jared-whalen`, `dealroom-alex-hamilton`, `der-spiegel-patrick-stotz`, `guestpost-christoph-wolf-ntv-colorful-legend`, `los-angeles-times-sean-greene`, `rtve-paula-guisado-jaime-gutierrez`, `statistiek-vlaanderen`, `suddeutsche-zeitung-markus-fin-hametner-soren-muller-hansen`, `swing-state-ancestry`, `swissinfo`, `taz-ndr-lalon-sander`, `weekly-chart-harmonograph`, `zeit-online-julius-troeger`

### G-13 Locator-map recipes and caveats

- **Area:** skill · **Verified:** guidance · **Effort:** S · **Priority:** P2
- **Evidence:** Not an API claim — design advice from Datawrapper's own authors. Gap checked with grep over `skills/` and `src/server.ts`.
- **Today:** locator-maps skill covers markers and layers.
- **Proposal:** Compare sizes with a circle over a familiar place, cut-out (opaque area with a hole), blank basemap for infographics, striped areas for disputed/provisional zones, simplify GeoJSON, Mercator distortion for polar routes, relief looks inverted when the map is rotated.
- **Sources:** `colors-for-data-vis-style-guides`, `der-spiegel-patrick-stotz`, `flight-routes-map-projections`, `hamburg-districts-locator-map`, `international-bike-lanes-maps`, `ippen-media-philipp-david-pries-locator-maps`, `locatormap-pattern-fills-stripes-for-areas`, `new-hillshading-shaded-relief-for-locator-maps`, `rail-transit-frequency-map-berlin`, `rescale-locator-map-markers`, `shaded-relief-with-gdal-python`, `weekly-comparing-areas-on-maps`, `weeklychart-isotype`

### G-14 Log vs. linear scale

- **Area:** skill · **Verified:** guidance · **Effort:** S · **Priority:** P3
- **Evidence:** Not an API claim — design advice from Datawrapper's own authors. Gap checked with grep over `skills/` and `src/server.ts`.
- **Today:** `log_scale` documented as an option.
- **Proposal:** When a log scale helps (growth rates, percent change) and when it misleads general readers.
- **Sources:** `weeklychart-logscale3`, `weeklychart-scatterplotlinechart`

### G-15 Accessibility notes

- **Area:** skill · **Verified:** guidance · **Effort:** S · **Priority:** P3
- **Evidence:** Not an API claim — design advice from Datawrapper's own authors. Gap checked with grep over `skills/` and `src/server.ts`.
- **Today:** accessibility skill covers alt text and color blindness.
- **Proposal:** Built-in keyboard navigation and screen-reader table summaries (no extra work), a table or "Get the data" as companion to complex charts, a second visual variable besides color.
- **Sources:** `colorblindness-part2`, `improvements-spring-2022`, `keyboard-navigation-dynamic-font-scaling`, `nyc-department-of-health-and-mental-hygiene-matthew-montesano`, `nyc-health-covid-reporting`

## Local checks

### C-01 Check: too many categorical colors

- **Area:** check · **Verified:** check · **Effort:** S · **Priority:** P1
- **Evidence:** Local rule for `src/charts/checks.ts`; no API claim. Testable in unit tests.
- **Today:** `colorblindClash` only.
- **Proposal:** Warn above ~7 distinct series/category colors; suggest highlight + grey or small multiples.
- **Sources:** `10-ways-to-use-fewer-colors-in-your-data-visualizations`, `colors`, `quantitative-vs-qualitative-color-scales`

### C-02 Check: pie with many or two slices

- **Area:** check · **Verified:** check · **Effort:** S · **Priority:** P1
- **Evidence:** Local rule for `src/charts/checks.ts`; no API claim. Testable in unit tests.
- **Today:** Negative values only.
- **Proposal:** Warn for > 5 slices without `group_slices`; small-multiple pies over time.
- **Sources:** `pie-charts`, `reuters-julia-wolfe`

### C-03 Check: "Total" series inside a stacked chart

- **Area:** check · **Verified:** check · **Effort:** S · **Priority:** P2
- **Evidence:** Local rule for `src/charts/checks.ts`; no API claim. Testable in unit tests.
- **Today:** —
- **Proposal:** Warn when a stacked chart has a column named Total/Sum/Gesamt or one that equals the sum of the others.
- **Sources:** `stacked-column-charts`

### C-04 Check: title

- **Area:** check · **Verified:** check · **Effort:** S · **Priority:** P3
- **Evidence:** Local rule for `src/charts/checks.ts`; no API claim. Testable in unit tests.
- **Today:** —
- **Proposal:** Hint for titles longer than ~80 characters or without a verb-like finding (soft hint).
- **Sources:** `amanda-cox-bloomberg`

### C-05 Check: color contrast and neon colors

- **Area:** check · **Verified:** check · **Effort:** M · **Priority:** P3
- **Evidence:** Local rule for `src/charts/checks.ts`; no API claim. Testable in unit tests.
- **Today:** `lightness()` exists.
- **Proposal:** Warn for text colors with low contrast on the background and for fully saturated colors; equal-lightness category palettes.
- **Sources:** `beautifulcolors`, `color-contrast-check-data-vis-wcag-apca`, `colorguide`, `text-in-data-visualizations`

### C-06 Check: skewed data on a linear color scale

- **Area:** check · **Verified:** check · **Effort:** S · **Priority:** P2
- **Evidence:** Local rule for `src/charts/checks.ts`; no API claim. Testable in unit tests.
- **Today:** —
- **Proposal:** When a few outliers take most of the range, suggest quantile breaks or a capped max.
- **Sources:** `dataeditor`, `how-to-choose-a-color-palette-for-choropleth-maps`

### C-07 Check: many panels, few area dates, uneven column dates

- **Area:** check · **Verified:** check · **Effort:** S · **Priority:** P3
- **Evidence:** Local rule for `src/charts/checks.ts`; no API claim. Testable in unit tests.
- **Today:** —
- **Proposal:** Soft hints: > ~12 panels; area chart with < ~10 dates; column chart with irregular date intervals.
- **Sources:** `area-charts`, `line-charts`, `stacked-column-charts`, `what-to-consider-when-creating-small-multiple-line-charts`

## Not taken up

Candidates from the reading pass that were left out (too thin, superseded, outside the server's scope, or already covered on a second look). Kept so they are not re-derived.

- `pro-and-business-plans` — Mention plan gating for PDF/SVG export and attribution on Free plan
- `fix-my-chart-y-axis` — Guidance for custom axis tick text and consistent axis/tooltip formats for indexed data
- `associated-press-phil-holm` — Mention theme-level locator map presets and layout themes (social, dark) in the guidance about themes
- `maricopa-county-taylor-bednarz` — Guidance for line + bar combination (daily bars with 7-day rolling average line)
- `suddeutsche-zeitung-markus-fin-hametner-soren-muller-hansen` — Offer inline SVG/HTML trend arrows or arrow glyphs in text
- `der-spiegel-patrick-stotz` — Document non-geographic custom basemaps (pitch, floor plan, perspective shapes) for choropleth
- `der-spiegel-patrick-stotz` — Guide on stacking several charts with identical plot height (separate legend chart, no header/footer)
- `der-spiegel-patrick-stotz` — Custom legend images via CSS background URL in intro/notes
- `ippen-media-philipp-david-pries-locator-maps` — Explain HTML/CSS in chart notes (and marker tooltips) for mini charts, custom legends and map keys
- `urban-institute-ben-kates-tooltips-with-svelte` — Expand embed-events note with region click/hover event names and data-bloat advice
- `reuters-jon-mcclure-ben-welsh` — Document or expose chart custom fields (metadata.custom) for tagging
- `connected-scatterplots` — Connected scatterplot guidance and support
- `color-keys-for-data-visualizations` — Local check: categorical colors without legend, title color key or direct labels
- `emphasize-with-color-in-data-visualizations` — Local check: gray used as a regular category among colored categories / de-emphasized series in a different hue
- `web-component-embedding` — Mention script-embed caveats: self-hosted domains need CORS for the embedding site; test on an unlisted page; links with target=_self swap charts in place
- `better-data-upload-symbol-maps` — Symbol maps from place names or addresses (geocoding)
- `sticky-table-columns` — Document text annotations on grouped/stacked column charts with category x-axes
- `text-in-data-visualizations` — Text outline (halo) for map labels and locator markers
- `improvements-spring-2022` — Allow bar color-by-column with a date column
- `colors-for-data-vis-style-guides` — Document auto dark mode limits for saturated palettes
- `data-visualizations-german-election-2021-with-datawrapper` — Document the two-colored line trick (duplicate column, dashed/thin over thick)
- `in-defense-of-simple-charts` — Advise varying chart types across several charts in one story
- `footer-options-let-readers-download-and-embed-your-datavis` — State plan limits for footer buttons (PDF/SVG download, attribution)
- `how-to-visualize-the-us-election-2020-with-datawrapper` — Mention the U.S. electoral-college / hexagon tilemap basemaps and county maps per state in the maps skill
- `weather-map` — Support or document live-updating locator maps via external marker JSON
- `add-calculate-columns-in-datawrapper` — Confirm and document calculated columns that reference earlier computed columns
- `live-json-in-google-sheets` — Note that markdown two-line cells (^...^) become text and need pre-formatted numbers
- `new-table-tool-barcharts-fixed-rows-responsive-2` — Colorblind check for table colors
- `eu-parliament-election-results-maps` — Small multiple maps (one map per party/variable)
- `weekly-chart-john-snow-cholera-map-alternative` — Distance-from-point analysis recipe (haversine distances, bins) for circles of equal-count radii
- `locator-map-geojson-export-tool` — Export locator-map markers as GeoJSON
- `small-improvements-feb-2019` — Value labels colored like series / placed above grouped columns
- `small-improvements-feb-2019` — Hover values and hover highlighting on bars and dot plots
- `weekly-chart-climate-change-global-warming-in-europe-map` — Prefer maps/points where readers can find themselves
- `weeklychart-double-encoding-el-diario-raul-sanchez-gonzalez` — Add double-encoding guidance (color reinforces position, esp. when 'right = worse')
- `best-of` — Check skills against the 'what to consider' and opinion series
- `new-upload-step` — Excel/ODS upload with sheet selection
- `dataeditor` — Document that column order controls segment/series order in stacked bars
- `new-congressional-districts-and-house-districts-for-us-maps` — Verify find_basemap finds congressional, court and state legislative district maps
- `the-new-chart-overview-a-better-way-to-keep-track-of-your-chart-creations` — Allow search_charts to order by author
- `datawrapper-1-6` — Document significant-digit rounding for numbers
- `electric-cars-weight` — Document the 'invisible bars + overlays' box-plot recipe and its trade-offs
- `weekly-chart-super-long-solar-system` — Allow text annotations with empty text to act as pure arrows
- `weekly-chart-super-long-solar-system` — Recipe: dark infographic background with stacked range annotations (gradient)
- `weekly-chart-presidential-elections` — Document table custom legends via HTML/CSS in description
- `weekly-chart-trump-tweet-heatmap` — Offer per-point color mapping by value for scatter (many exact colors) and a gradient legend
- `weekly-chart-generative-line-art` — Support inverted y axis via custom range (high to low) for line charts
- `coronaviruscharts` — Remind readers about reloading for live charts
- `climate-crisis-global-warming` — Annotation-heavy chart recipe: extend axis range for room, tall aspect ratio, colored bands as zones
- `weekly34` — Duplicate-row trick for interactive legends with cumulative categories
