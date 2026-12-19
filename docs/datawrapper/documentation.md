# Documentation

Datawrapper's documentation (user docs at datawrapper.de/docs, developer docs at
developer.datawrapper.de, the blog) is missing, wrong or outdated. Format:
[README](README.md#entry-format).

### DOC-001 Developer docs list `dual-axis` and `waterfall`, the API rejects them

- **Area:** api · **Status:** open · **Evidence:** live, docs · **Last verified:** 2026-12-19 (docs recheck)
- **Docs:** The developer docs list `dual-axis` and `waterfall` among the visualization types. Whether they name the plan restriction there: not checked. **Recheck 2026-12-19:** The visualization-types page still lists both without a plan note; the API answers 400 "Invalid visualization type"; the pricing page names Business/Enterprise for both (changelog 2026-07-23).
- **Actual:** `POST /v3/charts` with either type answers 400 "Invalid visualization type" on a free account (no quota used), and `GET /v3/visualizations` does not list them. They are Business/Enterprise chart types (PLAN-001, PLAN-002).
- **Server handling:** Both are refused locally with alternatives (`src/charts/service.ts`); `describe_chart_type` lists them as plan-only (`src/tools/discovery.ts`).
- **Reported:** no
- **Sources:** CHANGELOG 1.2.0, 1.3.0 · `research/blog/findings.md` (F-013)

### DOC-002 Bullet bars: the docs swap target and actual

- **Area:** bars · **Status:** fixed upstream · **Evidence:** live, docs · **Last verified:** 2026-12-19 (docs recheck)
- **Docs:** The bullet bar docs and their example describe the columns the other way round. **Recheck 2026-12-19:** The current page `how-to-create-a-bullet-bar-chart` (Project, Planned costs, Actual costs) matches the rendering: 2nd column outer bar, 3rd inner bar. The old `/docs/bullet-bar-chart` URL is 404.
- **Actual:** The second column is the wide background bar (target), the third the thin bar in front (actual).
- **Server handling:** Registry text and examples follow the rendering (`src/catalog/registry.ts`).
- **Reported:** no
- **Sources:** CHANGELOG 1.1.0

### DOC-003 The rule for tooltip variables is only in the chart code

- **Area:** tooltips · **Status:** open · **Evidence:** bundle, docs · **Last verified:** 2026-12-19 (docs recheck)
- **Docs:** Tooltip templates and computed columns address columns by variables. The developer reference (www.datawrapper.de/developer/) does not say how a column name becomes a variable (checked 2026-12-02). This project first described the rule as "lower-cased, non-alphanumerics → `_`", which is wrong. **Recheck 2026-12-19:** Neither the developer docs nor `customizing-tooltips` explain how a column name becomes a variable.
- **Actual:** `columnNameToVariable` in Datawrapper's chart bundles: lower case, whitespace → `_`, every other non-ASCII-word character removed, `-` → `_`, repeated/leading/trailing `_` trimmed, a leading digit gets `_`, `and/or/in/true/false` get a trailing `_`; colliding variables get `_1`, `_2`, … in column order. "Einwohner je km²" is `einwohner_je_km`.
- **Server handling:** The rule is copied in `src/charts/variables.ts`; near misses are rewritten before upload.
- **Reported:** no
- **Sources:** CHANGELOG 2.7.0

### DOC-004 Locator-map marker JSON is not documented

- **Area:** locator-map · **Status:** open · **Evidence:** live, bundle, docs · **Last verified:** 2026-12-19 (docs recheck)
- **Docs:** The developer reference documents point, line/arrow and area markers (pages "Adding point markers", "… line markers", "… area markers"): icon path and size, anchor, offsets, text, `rotate`, `visibility.enabled`/`viewport`, arrow `curve.angle` (only its range −180…180), `lineWeight`, area `stroke-dasharray` (an example value only) and patterns. Not documented: `iconBackground`, `iconStroke`, `view.fit`, the allowed `stroke-dasharray` values and what `curve.angle` means (checked 2026-12-02). **Recheck 2026-12-19:** "Creating a locator map" now documents `view.fit`; `iconBackground`, `iconStroke`, icon ids, `stroke-dasharray` values and patterns are still undocumented, `curve.angle` still only "how much the arrow curves".
- **Actual:** The server's marker builder was derived from editor-saved and published maps: icon space 1000 × 700 with `colorIndex`, `iconBackground`, `iconStroke`, `iconText`, the dash patterns (BUG-003), area patterns `solid|diagonal-up|diagonal-down|horizontal|vertical`, `curve.angle` (QUIRK-012), `view.fit` (EDIT-007), `visibility` per screen. Unknown keys can make exports fail (BUG-001, BUG-002).
- **Server handling:** `src/maps/markers.ts` builds markers in the shape the editor stores.
- **Reported:** no
- **Sources:** CHANGELOG 1.2.0, 1.4.0, 2.4.0, 2.5.0

### DOC-005 Line width and dash values `style0`–`style3` are not named

- **Area:** lines · **Status:** open · **Evidence:** live, docs · **Last verified:** 2026-12-19 (live recheck)
- **Docs:** Per-line `width` and `dash` take `style0`…`style3`. The developer reference does not describe `metadata.visualize.lines` of line charts (checked 2026-12-02); the only `styleN` values it explains are the arrow `lineWeight` of locator maps (`style0` 2 px … `style3` 5 px), a different scale than line-chart widths. **Recheck 2026-12-19:** Still: width style0 ≈ 2 px, style1 3 px, style2 4 px, style3 1 px; dash style1 dots, style2 short, style3 long dashes.
- **Actual:** Dash: `style1` = dots, `style2` = short dashes, `style3` = long dashes (rendered 2026-11-30); this project had dashed and dotted swapped until 2.5.0. Width: `style0` 2 px, `style1` 3 px, `style2` 4 px, `style3` 1 px — the thinnest is the last one.
- **Server handling:** `series_styles[column].dash` maps `dotted` → `style1`, `dashed` → `style2`; widths `thin`/`medium`/`thick`/`thinnest` (`src/catalog/style-extras.ts`).
- **Reported:** no
- **Sources:** `research/blog/findings.md` (round 1, "Learned") · CHANGELOG 2.5.0

### DOC-006 Color-scale interpolation: editor names differ from the stored values

- **Area:** maps · **Status:** open · **Evidence:** live, blog · **Last verified:** 2026-12-19 (live recheck)
- **Docs:** The blog article on interpolation and the editor speak of median, quartiles, quintiles and deciles. **Recheck 2026-12-19:** The stored values still work (`quantiles-4` spreads the colors visibly against `equidistant`); the editor wording was not re-read.
- **Actual:** The stored values are `quantiles-2`, `quantiles-4`, `quantiles-5`, `quantiles-10`; any count from 2 to 11 works (`quantiles-4` rendered live). Published blog charts also use `quantiles-3/5/6` and `natural-9`. Linear is `equidistant`.
- **Server handling:** `style.color_scale.interpolation` with `quantile_classes` (2–11) (`src/catalog/style.ts`).
- **Reported:** no
- **Sources:** `research/blog/findings.md` (F-010) · CHANGELOG 2.5.0

### DOC-007 Right-to-left charts come from the locale, not an option

- **Area:** api · **Status:** fixed upstream · **Evidence:** blog, bundle · **Last verified:** 2026-12-19 (docs recheck)
- **Docs:** The blog article on right-to-left visualizations reads as if RTL were a chart setting. **Recheck 2026-12-19:** The RTL blog article now says right-to-left is controlled by the output locale (Arabic, Persian or Hebrew in the Layout tab).
- **Actual:** The article's charts carry no RTL option; they use an RTL locale (`language: "ar-AE"`) and an RTL theme. No `rtl` key exists in `defaultMetadata`. Not created live.
- **Server handling:** Skills explain that RTL locales flip axes, bars and tables (`skills/building-charts/SKILL.md`).
- **Reported:** no
- **Sources:** `research/blog/findings.md` (F-012)

### DOC-008 Blog: Material icons on locator maps need the icon path

- **Area:** locator-map · **Status:** open · **Evidence:** live, blog · **Last verified:** 2026-12-19 (live recheck)
- **Docs:** The articles on improved icons describe picking any Material icon. **Recheck 2026-12-19:** An id without a path no longer breaks the export, but still draws no icon (BUG-002); the path is still needed.
- **Actual:** Through the API an icon id alone fails (BUG-002); the marker needs the SVG path, and there is no endpoint for the paths (API-006).
- **Server handling:** A fixed set of 31 icons with paths (`src/maps/icons.json`).
- **Reported:** no
- **Sources:** `research/blog/findings.md` (F-014)

### DOC-009 Not every `visualize` key per chart type is documented

- **Area:** api · **Status:** open · **Evidence:** docs, bundle, live · **Last verified:** 2026-12-19 (docs recheck)
- **Docs:** The page "Visualization properties" of the developer reference describes the structure with one short `visualize` example and states that not every property of the 20+ types is explained yet (checked 2026-12-02). **Recheck 2026-12-19:** `visualization-properties` still says not every Visualize property is explained; 5 of the 20 newest River charts carry keys of other types.
- **Actual:** The keys differ widely between types (bars `custom-range`, lines `custom-range-y`, scatter `y-axis.range`, pies `slice_order`, …). The server's catalog comes from Datawrapper's own `defaultMetadata` per type plus key usage in about 2,500 public charts. Charts published since 2024-07 also carry keys that no type's current `defaultMetadata` has (River scan, 4,330 charts, 2026-12-02): choropleth `max-height`, `map-key-auto`, `map-key-stops`, `map-key-title`; old line-chart keys (`labeling`, `line-symbols-*`, `line-dashes`, `line-widths`, `x-tick-format`, `fill-between`, `fill-below`, `area-fill-color-*`, `negative-color`) on bar, column, dot, pie, scatter and line charts; scatter `loess-bw`, `loess-iter`; column `grid-labels`, `grid-label-position`, `value-labels`, `hide-value-labels`, `ignore-missing-values`, `value-label-row`; stacked bars `stacked`, `horizontal`; `base_color`, `lineColorPanelTitles`, `tooltip-use-custom-formats`, `use-line-color`, `connectMissingPoints` (on donuts), `lineSortIndexes` (always `{}`, mostly charts from 2024), `connector-line: true` (bar, split-bar and line charts from 2024); donut `donut-hole`, `inside-labels`, `outside-labels`; multiple pies `is_donut`, `group_text_locales`, `total_text_locales`; tables `showOnMobile`, `sortable`, `sort-asc`, `show-rank`, `hide-header`, `hide-after`, `flag-icon-type`, `replace-flag-icons`, `animate-highlighting`; `multipleSeriesMode`. Whether they still have an effect was not checked.
- **Server handling:** `scripts/harvest-catalog.ts` writes `src/catalog/defaults.snapshot.json` and `src/catalog/observed.snapshot.json`; `optionsFor(type)` reads them (`src/catalog/style.ts`).
- **Reported:** no
- **Sources:** `src/catalog/options.ts` · CHANGELOG 1.3.0, 2.3.0

### DOC-010 Key descriptions of the `world-2019` basemap are swapped

- **Area:** maps · **Status:** open · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Docs:** `GET /v3/basemaps/world-2019` describes its region keys: `DW_NAME` ("Name") and `NAME_SHORT` ("Name (short)") as "The three-letter ISO-code of the country."; `DW_STATE_CODE` ("ISO-Code (alpha-3)"), `ISO_2` ("ISO-Code (alpha-2)") and the three German name keys as "The written name of the country." **Recheck 2026-12-19:** `GET /v3/basemaps/world-2019` returns the same swapped descriptions.
- **Actual:** The labels are right and the descriptions wrong: `DW_STATE_CODE` holds the alpha-3 codes, `ISO_2` the alpha-2 codes, `DW_NAME` the names. `germany-states` has correct descriptions.
- **Server handling:** Not affected: `find_basemap` and region matching use the key `value` and `label` only (`src/maps/basemaps.ts`).
- **Reported:** no
- **Sources:** live batch 2026-12-02

### DOC-011 `metadata.publish["show-in-river"]` is not documented

- **Area:** publish · **Status:** open · **Evidence:** live, docs · **Last verified:** 2026-12-19 (docs recheck)
- **Docs:** Whether the developer reference names the key: not checked. The River scan found it in chart metadata. **Recheck 2026-12-19:** Still undocumented; River charts with `show-in-river: false` are still listed by `GET /v3/river/{id}`.
- **Actual:** Three charts with `show-in-river: false` (`Rlvla`, `Rw2V0`, `fd5L9`, two of them forks with `basedOnByline`) are listed by `GET /v3/river` on 2026-12-02. What the key controls is unknown. Also undocumented: `is-chart-template: 1` in one chart published 2025-06 (River scan, 2,830 charts), apparently a team chart template.
- **Server handling:** None; the server does not set it.
- **Reported:** no
- **Sources:** `research/river/README.md`
