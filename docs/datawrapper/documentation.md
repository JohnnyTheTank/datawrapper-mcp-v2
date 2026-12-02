# Documentation

Datawrapper's documentation (user docs at datawrapper.de/docs, developer docs at
developer.datawrapper.de, the blog) is missing, wrong or outdated. Format:
[README](README.md#entry-format).

### DOC-001 Developer docs list `dual-axis` and `waterfall`, the API rejects them

- **Area:** api · **Status:** open · **Evidence:** live, docs · **Last verified:** 2026-11-30 (blog round 1)
- **Docs:** The developer docs list `dual-axis` and `waterfall` among the visualization types. Whether they name the plan restriction there: not checked.
- **Actual:** `POST /v3/charts` with either type answers 400 "Invalid visualization type" on a free account (no quota used), and `GET /v3/visualizations` does not list them. They are Business/Enterprise chart types (PLAN-001, PLAN-002).
- **Server handling:** Both are refused locally with alternatives (`src/charts/service.ts`); `describe_chart_type` lists them as plan-only (`src/tools/discovery.ts`).
- **Reported:** no
- **Sources:** CHANGELOG 1.2.0, 1.3.0 · `research/blog/findings.md` (F-013)

### DOC-002 Bullet bars: the docs swap target and actual

- **Area:** bars · **Status:** open · **Evidence:** live, docs · **Last verified:** 2026-11-29 (v1.1.0)
- **Docs:** The bullet bar docs and their example describe the columns the other way round.
- **Actual:** The second column is the wide background bar (target), the third the thin bar in front (actual).
- **Server handling:** Registry text and examples follow the rendering (`src/catalog/registry.ts`).
- **Reported:** no
- **Sources:** CHANGELOG 1.1.0

### DOC-003 The rule for tooltip variables is only in the chart code

- **Area:** tooltips · **Status:** unconfirmed · **Evidence:** bundle · **Last verified:** 2026-12-01 (v2.7.0)
- **Docs:** Tooltip templates and computed columns address columns by variables. This project first described them as "lower-cased, non-alphanumerics → `_`", which is wrong. Which docs page states which rule: not checked.
- **Actual:** `columnNameToVariable` in Datawrapper's chart bundles: lower case, whitespace → `_`, every other non-ASCII-word character removed, `-` → `_`, repeated/leading/trailing `_` trimmed, a leading digit gets `_`, `and/or/in/true/false` get a trailing `_`; colliding variables get `_1`, `_2`, … in column order. "Einwohner je km²" is `einwohner_je_km`.
- **Server handling:** The rule is copied in `src/charts/variables.ts`; near misses are rewritten before upload.
- **Reported:** no
- **Sources:** CHANGELOG 2.7.0

### DOC-004 Locator-map marker JSON is not documented

- **Area:** locator-map · **Status:** unconfirmed · **Evidence:** live, bundle · **Last verified:** 2026-11-30 (v2.4.0)
- **Docs:** No reference for the marker objects in `metadata.visualize.markers` was found. Whether the developer docs describe them now: not checked.
- **Actual:** The server's marker builder was derived from editor-saved and published maps: icon space 1000 × 700 with `colorIndex`, `iconBackground`, `iconStroke`, `iconText`, the dash patterns (BUG-003), area patterns `solid|diagonal-up|diagonal-down|horizontal|vertical`, `curve.angle` (QUIRK-012), `view.fit` (EDIT-007), `visibility` per screen. Unknown keys can make exports fail (BUG-001, BUG-002).
- **Server handling:** `src/maps/markers.ts` builds markers in the shape the editor stores.
- **Reported:** no
- **Sources:** CHANGELOG 1.2.0, 1.4.0, 2.4.0, 2.5.0

### DOC-005 Line width and dash values `style0`–`style3` are not named

- **Area:** lines · **Status:** unconfirmed · **Evidence:** live · **Last verified:** 2026-11-30 (v2.5.0)
- **Docs:** Per-line `width` and `dash` take `style0`…`style3` without a description of what they draw.
- **Actual:** Dash: `style1` = dots, `style2` = short dashes, `style3` = long dashes (rendered 2026-11-30); this project had dashed and dotted swapped until 2.5.0. Width: `style0` 2 px, `style1` 3 px, `style2` 4 px, `style3` 1 px — the thinnest is the last one.
- **Server handling:** `series_styles[column].dash` maps `dotted` → `style1`, `dashed` → `style2`; widths `thin`/`medium`/`thick`/`thinnest` (`src/catalog/style-extras.ts`).
- **Reported:** no
- **Sources:** `research/blog/findings.md` (round 1, "Learned") · CHANGELOG 2.5.0

### DOC-006 Color-scale interpolation: editor names differ from the stored values

- **Area:** maps · **Status:** open · **Evidence:** live, blog · **Last verified:** 2026-11-30 (blog round 1)
- **Docs:** The blog article on interpolation and the editor speak of median, quartiles, quintiles and deciles.
- **Actual:** The stored values are `quantiles-2`, `quantiles-4`, `quantiles-5`, `quantiles-10`; any count from 2 to 11 works (`quantiles-4` rendered live). Published blog charts also use `quantiles-3/5/6` and `natural-9`. Linear is `equidistant`.
- **Server handling:** `style.color_scale.interpolation` with `quantile_classes` (2–11) (`src/catalog/style.ts`).
- **Reported:** no
- **Sources:** `research/blog/findings.md` (F-010) · CHANGELOG 2.5.0

### DOC-007 Right-to-left charts come from the locale, not an option

- **Area:** api · **Status:** open · **Evidence:** blog, bundle · **Last verified:** 2026-11-30 (blog round 1)
- **Docs:** The blog article on right-to-left visualizations reads as if RTL were a chart setting.
- **Actual:** The article's charts carry no RTL option; they use an RTL locale (`language: "ar-AE"`) and an RTL theme. No `rtl` key exists in `defaultMetadata`. Not created live.
- **Server handling:** Skills explain that RTL locales flip axes, bars and tables (`skills/building-charts/SKILL.md`).
- **Reported:** no
- **Sources:** `research/blog/findings.md` (F-012)

### DOC-008 Blog: Material icons on locator maps need the icon path

- **Area:** locator-map · **Status:** open · **Evidence:** live, blog · **Last verified:** 2026-11-30 (blog round 1)
- **Docs:** The articles on improved icons describe picking any Material icon.
- **Actual:** Through the API an icon id alone fails (BUG-002); the marker needs the SVG path, and there is no endpoint for the paths (API-006).
- **Server handling:** A fixed set of 31 icons with paths (`src/maps/icons.json`).
- **Reported:** no
- **Sources:** `research/blog/findings.md` (F-014)

### DOC-009 Not every `visualize` key per chart type is documented

- **Area:** api · **Status:** unconfirmed · **Evidence:** bundle, inferred · **Last verified:** never
- **Docs:** The chart-properties docs describe the metadata structure; this project could not find a complete list of `metadata.visualize` keys and their values per chart type.
- **Actual:** The keys differ widely between types (bars `custom-range`, lines `custom-range-y`, scatter `y-axis.range`, pies `slice_order`, …). The server's catalog comes from Datawrapper's own `defaultMetadata` per type plus key usage in about 2,500 public charts.
- **Server handling:** `scripts/harvest-catalog.ts` writes `src/catalog/defaults.snapshot.json` and `src/catalog/observed.snapshot.json`; `optionsFor(type)` reads them (`src/catalog/style.ts`).
- **Reported:** no
- **Sources:** `src/catalog/options.ts` · CHANGELOG 1.3.0, 2.3.0
