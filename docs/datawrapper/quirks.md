# Quirks

Behaviour that is probably intended but surprising, and limits that are easy to miss. **Reported**
is `n/a` for documented or clearly intended limits and `no` where Datawrapper might want to change
it. Format: [README](README.md#entry-format).

### QUIRK-001 Number format `0%` appends a sign and does not multiply

- **Area:** data · **Status:** open · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Observed:** `0%` turns 7 into "7%", not "700%" as in numeral.js. Shares between 0 and 1 need `number-divisor: -2` (× 100) as well. **Recheck 2026-12-19:** Still: `0%` on 2–7 labels 6 as "6%".
- **Server handling:** `number_format` and the skills describe it this way (`src/catalog/style.ts`).
- **Reported:** n/a
- **Sources:** CHANGELOG 1.3.0

### QUIRK-002 A column is numeric when 90 % of its cells parse; the rest is dropped

- **Area:** data · **Status:** open · **Evidence:** docs, live · **Last verified:** 2026-12-19 (live recheck)
- **Observed:** Cells that do not parse as numbers ("n/a", "28.4†", "1,303[1]") in an otherwise numeric column are emptied without a message. Below 90 % the whole column becomes text. **Recheck 2026-12-19:** The threshold is more than 90 %: 19/20 numeric cells stay numeric, exactly 18/20 becomes text. `n/a` seems to count as a missing value, not a failed cell.
- **Server handling:** Cells are cleaned (units, footnote markers, thousands separators) and the remaining non-numbers are reported before upload (`src/data/normalize.ts`).
- **Reported:** n/a
- **Sources:** CHANGELOG 1.3.0

### QUIRK-003 `PATCH /v3/charts/{id}` is a JSON merge patch

- **Area:** api · **Status:** open · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Observed:** Objects merge, arrays replace, `null` deletes a key (RFC 7396). Adding one annotation means sending the whole list. **Recheck 2026-12-19:** Arrays are still replaced and `null` deletes.
- **Server handling:** Patches are merged locally and annotations are read-modify-write (`src/metadata/merge.ts`).
- **Reported:** n/a
- **Sources:** `CLAUDE.md` · CHANGELOG 1.0.1

### QUIRK-004 Codes with leading zeros become numbers

- **Area:** data · **Status:** open · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Observed:** FIPS, ZIP or AGS codes such as `01001` are typed as numbers and shown as `1001`; as map keys they then do not match (BUG-012). **Recheck 2026-12-19:** `01001` still renders as "1,001" in a table.
- **Server handling:** Code columns are typed as text (`column-format`) (`src/charts/service.ts`).
- **Reported:** n/a
- **Sources:** CHANGELOG 1.4.0

### QUIRK-005 Column charts hide the grid with `false`, not `"hide"`

- **Area:** columns · **Status:** open · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Observed:** The default of `grid-lines` is `"show"`, but `"hide"` is ignored; only `false` hides the grid. **Recheck 2026-12-19:** Still: `"hide"` keeps the grid, `false` hides it.
- **Server handling:** `style.grid: "off"` writes `false` (`src/catalog/style.ts`).
- **Reported:** no
- **Sources:** CHANGELOG 1.3.0 · BUG-016

### QUIRK-006 Range and arrow plots sort by `diff`, not `difference`

- **Area:** bars · **Status:** open · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Observed:** `sort-range.by` takes `start`, `end`, `diff`, `change`; `"difference"` is stored and ignored. **Recheck 2026-12-19:** `difference` is still ignored, `diff` sorts.
- **Server handling:** `sort_by: "difference"` is mapped to `diff`, other values warn (`src/catalog/style.ts`).
- **Reported:** n/a
- **Sources:** CHANGELOG 1.1.0 · BUG-016

### QUIRK-007 Dot plots ignore `highlighted-values`

- **Area:** bars · **Status:** open · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Observed:** Dot plots highlight columns with `highlighted-series` (other dots turn grey, highlighted dots get value labels). `highlighted-values` (rows) does nothing. **Recheck 2026-12-19:** Still no effect on dot plots.
- **Server handling:** `style.highlight` sets `highlighted-series` and warns for row names (`src/catalog/style.ts`).
- **Reported:** no
- **Sources:** CHANGELOG 1.3.0 · BUG-016

### QUIRK-008 Unknown locator-map styles render as the light style

- **Area:** locator-map · **Status:** open · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Observed:** `dw-black` is accepted as a locator-map style and renders like the light style. **Recheck 2026-12-19:** `dw-black` still renders as the light style.
- **Server handling:** `map.style` takes the four known styles only (`src/charts/spec.ts`); `dw-black` was removed.
- **Reported:** no
- **Sources:** CHANGELOG 1.3.0 · BUG-016

### QUIRK-009 Multiple line charts ignore per-line symbols

- **Area:** lines · **Status:** open · **Evidence:** live, bundle · **Last verified:** 2026-12-19 (live recheck)
- **Observed:** On `multiple-lines` (small multiples) with one line per panel, symbols set per line in `lines[column].symbols` are ignored; the chart-wide symbol setting applies. With several lines per panel (grouped data, since 2026-12-14, QUIRK-040) it is the other way round: only the per-line setting applies. **Recheck 2026-12-19:** Wide data: `lines.A.symbols` still draws nothing, the chart-wide `symbols` does.
- **Server handling:** `line_symbols` uses the chart-wide setting for wide data and the per-line setting for grouped data (`src/catalog/style.ts`).
- **Reported:** no
- **Sources:** CHANGELOG 1.1.0

### QUIRK-010 Bar charts have no negative color

- **Area:** bars · **Status:** open · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Observed:** Column charts color negative values with `negativeColor`; bar charts have no such option. **Recheck 2026-12-19:** `negativeColor` on `d3-bars` still has no effect.
- **Server handling:** `style.negative_color` on bars warns and suggests a direction column with `color_by` (`src/catalog/style.ts`).
- **Reported:** no
- **Sources:** CHANGELOG 2.5.3

### QUIRK-011 Color scales need palette, gradient and colors together

- **Area:** maps · **Status:** cannot reproduce · **Evidence:** workaround, live · **Last verified:** 2026-12-19 (live recheck)
- **Observed:** A `colorscale` with custom `colors` but without matching `gradient` and `palette` falls back to the theme gradient. Live 2026-12-02 on a choropleth (`world-2019`): `colorscale: {mode: "continuous", colors: [...]}` without gradient and palette rendered the given colors, and adding both changed nothing. Table heatmaps were not tested. **Recheck 2026-12-19:** `colorscale {mode: "continuous", colors}` without gradient or palette renders the given colors.
- **Server handling:** `style.color_scale.colors` writes all three (`src/catalog/style.ts`).
- **Reported:** no
- **Sources:** `src/catalog/style.ts`

### QUIRK-012 Locator arrow `curve.angle` is the apex angle, not a bend

- **Area:** locator-map · **Status:** open · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Observed:** `curve.angle` is the angle at the Bézier control point: ±180 is straight, smaller magnitudes bend more (90 ≈ strong), below about 60 the arrow loops off the map, and 0 is straight too. The sign picks the side (see BUG-013 for north–south arrows). **Recheck 2026-12-19:** Still: 170 bends slightly, 90 strongly, 0 is straight, 40 makes a U-loop.
- **Server handling:** `curve` from −1 to 1 maps onto ±180…±90; the fitted view includes the bulge (`curveAngle` in `src/maps/markers.ts`).
- **Reported:** n/a
- **Sources:** CHANGELOG 1.2.0 · DOC-004

### QUIRK-013 Table rows move to the top or bottom only with `moveRow: true`

- **Area:** tables · **Status:** open · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Observed:** `rows["row-<n>"].moveTo: "top"` alone does nothing; `moveRow: true` is needed too. **Recheck 2026-12-19:** `moveTo` alone still does nothing, with `moveRow: true` the row moves.
- **Server handling:** `style.table.rows[].pin` sets both (`src/catalog/style-extras.ts`).
- **Reported:** n/a
- **Sources:** CHANGELOG 1.4.0

### QUIRK-014 Tables show every number column as an integer by default

- **Area:** tables · **Status:** open · **Evidence:** workaround, live · **Last verified:** 2026-12-19 (live recheck)
- **Observed:** New tables format number columns as `0,0`, so decimals in the data are rounded away. **Recheck 2026-12-19:** Still: 1.25 / 2.5 / 3.75 show as 1 / 3 / 4.
- **Server handling:** Columns with decimals get a format that keeps their precision (`src/charts/service.ts`).
- **Reported:** n/a
- **Sources:** CHANGELOG 1.0.0 · `CLAUDE.md`

### QUIRK-015 Pies group the smallest slices beyond 5 into "Other"

- **Area:** pies · **Status:** open · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Observed:** `group.num_slices` defaults to 5; further slices become "Other" without a message in the API. **Recheck 2026-12-19:** Still five slices by default; since 2026-12-15 the slices get different shades by default.
- **Server handling:** A note names `visualize.group.num_slices` when a pie has more slices (`src/charts/service.ts`).
- **Reported:** n/a
- **Sources:** CHANGELOG 1.1.0

### QUIRK-016 Election donuts group and sort parties by default

- **Area:** pies · **Status:** open · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Observed:** The parliament chart (`election-donut-chart`) groups parties beyond 5 into "Other" and sorts by size unless told otherwise, which breaks the seating order. **Recheck 2026-12-19:** Still sorted by size and grouped beyond 5.
- **Server handling:** New election donuts get `group.num_slices` = number of rows and `sort-values: false` (`src/charts/service.ts`).
- **Reported:** no
- **Sources:** CHANGELOG 1.3.0

### QUIRK-017 Column charts stop drawing above 300 periods or 100 categories

- **Area:** columns · **Status:** open · **Evidence:** docs · **Last verified:** 2026-12-19 (docs recheck)
- **Observed:** Column charts with more than 300 time periods or 100 categories are not drawn. Line charts get slow above about 1,000 points. **Recheck 2026-12-19:** The data-limits page still names 300 periods / 100 categories.
- **Server handling:** Warnings before upload (`src/charts/checks.ts`).
- **Reported:** n/a
- **Sources:** CHANGELOG 1.3.0

### QUIRK-018 Custom basemaps with counter-clockwise outer rings render as a filled globe

- **Area:** maps · **Status:** open · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Observed:** Datawrapper draws custom TopoJSON with d3-geo (spherical): an outer ring that runs counter-clockwise means "everything except this area", so the whole map is filled. **Recheck 2026-12-19:** A counter-clockwise square still fills the globe.
- **Server handling:** Rings are rewound by their spherical area before upload (`src/maps/topojson.ts`).
- **Reported:** n/a
- **Sources:** CHANGELOG 1.2.0

### QUIRK-019 Custom basemaps must be in longitude/latitude and below 2 MB

- **Area:** maps · **Status:** open · **Evidence:** live, docs · **Last verified:** 2026-12-19 (live recheck)
- **Observed:** Projected coordinates (metres) render nothing. Uploads are limited to 2 MB; below 500 KB is recommended. **Recheck 2026-12-19:** Projected coordinates now render a large distorted shape instead of nothing; an asset of 3.2 MB answers 413 (limit 2,097,152 bytes).
- **Server handling:** Projected files and files over 2 MB are refused with a mapshaper command; above 500 KB warns (`src/maps/topojson.ts`).
- **Reported:** n/a
- **Sources:** CHANGELOG 1.3.0

### QUIRK-020 Only four hatch patterns are drawn on choropleths

- **Area:** maps · **Status:** open · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Observed:** Region patterns draw `diagonal-up`, `diagonal-down`, `horizontal` and `vertical`; other values draw nothing. **Recheck 2026-12-19:** Changed: unknown pattern types now draw as horizontal hatching (also in the legend) instead of nothing.
- **Server handling:** `map.patterns` offers these four (`src/charts/service.ts`).
- **Reported:** n/a
- **Sources:** CHANGELOG 1.4.0

### QUIRK-021 Hidden columns can no longer color cells or carry overlays

- **Area:** tables · **Status:** open · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Observed:** A column hidden through `column-format` (`ignore`) is gone for the chart: it cannot color table cells by category (`customColorBy`) and cannot be used by bar overlays. To color by a column without showing it, it must stay in the data and be hidden with `showOnDesktop/showOnMobile: false`. **Recheck 2026-12-19:** Still: a column hidden with `ignore: true` colors nothing; hidden with `showOnDesktop/showOnMobile: false` it works.
- **Server handling:** `table.cell_colors[].hide_by` hides the category column the second way (`src/catalog/style-extras.ts`).
- **Reported:** n/a
- **Sources:** `research/blog/findings.md` (F-004, round 1 "Learned") · CHANGELOG 2.5.0

### QUIRK-022 Scatter `grid: "off"` also removes the axis labels

- **Area:** scatter · **Status:** open · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Observed:** Turning the scatter grid off also hides the tick labels; the `labels` setting keeps the labels without grid lines. **Recheck 2026-12-19:** `"off"` still hides the tick labels; `"just-labels"` keeps them.
- **Server handling:** `style.grid` offers `"labels"` for scatter plots (`src/catalog/style.ts`).
- **Reported:** n/a
- **Sources:** `research/blog/findings.md` (round 3)

### QUIRK-023 Text annotations outside the data range are clipped

- **Area:** annotations · **Status:** open · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Observed:** A text annotation placed beyond the axis range is cut off unless the range (`x_range`) leaves room for it. **Recheck 2026-12-19:** An annotation at x = 12 on a 1–10 axis is not drawn; one at 9.5 is cut at the right edge.
- **Server handling:** None yet; neither a check nor the annotation skill mentions it.
- **Reported:** n/a
- **Sources:** `research/blog/findings.md` (round 3)

### QUIRK-024 Two-digit years are not parsed as dates

- **Area:** data · **Status:** fixed upstream · **Evidence:** workaround, live · **Last verified:** 2026-12-19 (live recheck)
- **Observed:** Dates like `30.11.24` are not read as dates. **Recheck 2026-12-19:** `01.11.24` etc. are now read as dates (day first, year 2024).
- **Server handling:** Day dates with a clear order are rewritten to ISO; two-digit years become 20xx (00–49) or 19xx (50–99) (`src/data/analyze.ts`). Kept after the fix: ISO dates leave no doubt about day order and century.
- **Reported:** n/a
- **Sources:** CHANGELOG 1.3.0

### QUIRK-025 Integer value columns that look like years become dates

- **Area:** data · **Status:** open · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Observed:** A value column of integers between typical years (prices, counts like `1995`, `2010`) is read as a date column. **Recheck 2026-12-19:** Integers 1995–2010 are still typed as a date and not drawn.
- **Server handling:** Only the first column or a date-like header becomes the time axis; other year-like columns are typed as numbers (`src/charts/service.ts`).
- **Reported:** n/a
- **Sources:** CHANGELOG 1.3.0

### QUIRK-026 The per-line `connectMissingPoints` wins over the chart-wide one

- **Area:** lines · **Status:** open · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Observed:** Line charts have a chart-wide `connectMissingPoints` and one per line in `lines[column]`. Live 2026-12-02 (`d3-lines`, lines A and B with gaps): chart-wide `true` with A `false` left both lines broken; chart-wide `false` with A `true` connected A only. The per-line value decides, and the chart-wide key alone did not connect B, which had no per-line value. **Recheck 2026-12-19:** Still: the per-line value wins in both directions.
- **Server handling:** `style.connect_gaps` sets both (`src/catalog/style-extras.ts`).
- **Reported:** n/a
- **Sources:** `research/blog/findings.md` (round 1 "Learned")

### QUIRK-027 Duration axes get odd tick steps

- **Area:** lines · **Status:** open · **Evidence:** workaround, live · **Last verified:** 2026-12-19 (live recheck)
- **Observed:** Values in seconds formatted as `00:00:00` get ticks like 100 s steps ("2:11:40") instead of whole minutes or hours. **Recheck 2026-12-19:** Seconds 7130–8300 still get 200 s steps (2:03:20 …).
- **Server handling:** Duration axes get custom ticks on whole minutes/hours (`durationTicks` in `src/charts/service.ts`).
- **Reported:** no
- **Sources:** CHANGELOG 1.4.0

### QUIRK-028 Locator maps: 500 point markers, 2 MB of markers, few large areas

- **Area:** locator-map · **Status:** open · **Evidence:** docs, live · **Last verified:** 2026-12-19 (live recheck)
- **Observed:** Locator maps take at most 500 point markers and 2 MB of marker data; many area markers slow the map and can break image export. **Recheck 2026-12-19:** Changed on the API side: 600 point markers (574 KB) were stored and all rendered; the 500 limit is only in the docs. 2 MB and many areas not tested.
- **Server handling:** Limits checked locally (`MAX_POINT_MARKERS`, `MAX_MARKER_BYTES` in `src/maps/markers.ts`); the skill suggests merging areas into multi-polygons (`skills/locator-maps/SKILL.md`).
- **Reported:** n/a
- **Sources:** CHANGELOG 1.3.0

### QUIRK-029 Embeds are transparent

- **Area:** publish · **Status:** open · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Observed:** All embed variants have a transparent background (with `color-scheme: dark` in dark mode); the script embed takes the page's background, so a dark chart needs a dark page. **Recheck 2026-12-19:** Published page and theme CSS set no background.
- **Server handling:** `get_embed_code` says so in its notes (`src/tools/publish.ts`).
- **Reported:** n/a
- **Sources:** CHANGELOG 1.2.0, 1.3.0

### QUIRK-030 `fitchart` has no effect on tables, horizontal bars and dot, range and arrow plots

- **Area:** publish · **Status:** open · **Evidence:** docs · **Last verified:** 2026-12-19 (docs recheck)
- **Observed:** The render flag `fitchart` only changes chart types with a variable plot height; `search` only affects tables. **Recheck 2026-12-19:** The render-flags page still says `fitchart` is not supported there.
- **Server handling:** `get_embed_code` warns when a flag does nothing for the type (`flagWarnings` in `src/charts/embed.ts`).
- **Reported:** n/a
- **Sources:** CHANGELOG 1.2.0

### QUIRK-031 Publishing changes only the version, not the rendering

- **Area:** publish · **Status:** open · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Observed:** A publish bumps `publicVersion`, `lastModifiedAt` and the stored embed codes; the chart renders as before. Changes made after a publish stay invisible to readers until the next publish. **Recheck 2026-12-19:** A title change stayed invisible until republish.
- **Server handling:** `publish_chart` reuses the cached preview instead of exporting again (`src/charts/preview.ts`).
- **Reported:** n/a
- **Sources:** CHANGELOG 2.3.0

### QUIRK-032 A failed POST may still have created a chart

- **Area:** api · **Status:** open · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Observed:** A 5xx or a dropped connection after `POST /v3/charts` does not tell whether the chart was created (and a create used). A 429 means the request was not processed. **Recheck 2026-12-19:** Seen live: a POST cut off by the client after 250 ms, with no response, still created the chart. The 5xx case was not provoked.
- **Server handling:** POSTs are retried only on 429 or when the connection was never made (`src/dw/client.ts`).
- **Reported:** n/a
- **Sources:** CHANGELOG 1.2.0, 2.3.0

### QUIRK-033 Bars and columns always start at zero

- **Area:** bars · **Status:** open · **Evidence:** workaround, live · **Last verified:** 2026-12-19 (live recheck)
- **Observed:** A value-axis minimum above zero is ignored by bar and column charts. Live 2026-12-02 (`d3-bars`, values 60/70/80, `custom-range: ["50", "90"]`): the bars start at zero (60 is three quarters of 80). Column charts were not tested. **Recheck 2026-12-19:** Confirmed for column charts too: `custom-range [50, 90]` starts at 0, the maximum applies.
- **Server handling:** A warning for truncated bars (`src/charts/checks.ts`); the skills suggest dot or range plots for small differences (`skills/choosing-a-chart/SKILL.md`).
- **Reported:** n/a
- **Sources:** CHANGELOG 1.3.0 · `skills/building-charts/SKILL.md`

### QUIRK-034 Editor-made charts carry option keys of other chart types

- **Area:** api · **Status:** open · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Observed:** `metadata.visualize` of charts saved in the editor often holds keys that belong to other chart types: 10 of the 20 newest River charts on 2026-12-02, e.g. a `d3-bars-stacked` chart with 31 such keys (`lines`, `x-grid`, `custom-range-y`, `plotHeightMode`, …) and a `tables` chart with `custom-area-fills`. Whether they come from switching the type or from shared editor defaults was not checked. Reading such a chart and copying its keys to another type copies options that do nothing. **Recheck 2026-12-19:** 5 of the 20 newest River charts carry keys of other types (read from CDN embed pages: `GET /v3/charts/{id}` of other users now answers 404, API-007).
- **Server handling:** `checkVisualize` warns about keys unknown for the type (`src/catalog/options.ts`); the River scan reports them as `other-type-keys` apart from keys no type knows (`scripts/lib/river-signals.ts`).
- **Reported:** n/a
- **Sources:** `research/river/README.md`

### QUIRK-035 Published charts carry the author's feature previews

- **Area:** publish · **Status:** open · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Observed:** The document of the published embed page can hold `userFeaturePreviews`, the author's preview switches (`new-line-chart-controls`, `multiple-lines`, `bar-annotations`, `patterns`, `label-all-line-values`, `revision-history`, …) — 4 of 330 River charts on 2026-12-02. They show which editor features are in preview; the chart does not need them. **Recheck 2026-12-19:** 1 of the 200 newest River charts carries `userFeaturePreviews`.
- **Server handling:** None; the River scan reports new fields of the embed document as `embed-field` (`scripts/lib/river-signals.ts`).
- **Reported:** no
- **Sources:** `research/river/README.md`

### QUIRK-036 Publishing gives annotations without `id` an id in the published copy only

- **Area:** annotations · **Status:** open · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Observed:** Two River charts (2026-12-02, of 157 with annotations) store range and text annotations without `id`; their published copy has ids `1c1c1c1c1c`, `1d1d1d1d1d`, `1e1e1e1e1e`, numbered per list, so a range and a text annotation of the same chart both get `1c1c1c1c1c`. `GET /v3/charts/{id}` still returns them without id. Tools that address annotations by id see different ids in the draft and in the published chart. Also seen (3,330 charts): text annotations with `color: false` lose `color` in the published copy since May 2026 — all 4 such charts published from 2026-05-05 on (the latest on 2026-11-27), none of the 276 published from 2024-12 to 2026-04-14 (`false` is the default color either way). **Recheck 2026-12-19:** Id-less text and range annotations got `1c1c1c1c1c` in the published copy, none in `GET /charts`.
- **Server handling:** Every annotation the server writes gets its own id (`annotationId` in `src/catalog/annotations.ts`); the River scan ignores ids when it compares the draft with the published chart (`scripts/lib/river-signals.ts`).
- **Reported:** no
- **Sources:** `research/river/README.md`

### QUIRK-037 The published `dataset.csv` lacks the editor's cell edits

- **Area:** publish · **Status:** open · **Evidence:** live, bundle · **Last verified:** 2026-12-19 (live recheck)
- **Observed:** `<publicUrl>dataset.csv` is the uploaded data. Cell edits made in the editor (`metadata.data.changes`, EDIT-006) are applied by the chart when it renders, and the "Get the data" button builds its CSV from that edited dataset (external data excepted, which it links). In 406 River charts with edits (2026-12-02) the CSV still held the `previous` value of the edited cells in 228 and the new value in 29 (the rest unclear: same values, shifted rows). Reading the published CSV without the edits gives other columns and types than the chart shows. **Recheck 2026-12-19:** In 6 River charts with cell edits `dataset.csv` mostly holds the previous values.
- **Server handling:** The research scripts apply the edits before their data checks (`applyChanges` in `scripts/lib/chart-checks.ts`); the server itself does not read published data.
- **Reported:** no
- **Sources:** `research/river/README.md` · EDIT-006

### QUIRK-038 Charts published in spring 2025 carry the team's public settings

- **Area:** publish · **Status:** open · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Observed:** The embed documents of charts published from 2025-03-26 to 2025-04-16 hold `teamPublicSettings` (80 of 2,830 River charts): the team's custom field definitions (key, title, description, items), its custom embed code template, download filename template, image format and preview widths, plus `blocks` and `destinationFilename`. Charts published later no longer have these fields, but a published chart keeps the embed document of its last publish, so the settings of that time stay readable on the CDN until it is republished. The values were not recorded. **Recheck 2026-12-19:** 18 of 20 River charts around offset 2990 still carry `teamPublicSettings`.
- **Server handling:** None; the River scan knows the fields (`KNOWN_EMBED` in `scripts/lib/river-signals.ts`).
- **Reported:** no
- **Sources:** `research/river/README.md`

### QUIRK-039 `independentYScales` became an object

- **Area:** catalog · **Status:** open · **Evidence:** live, bundle · **Last verified:** 2026-12-19 (`GET /v3/visualizations`, live multiple-lines preview)
- **Observed:** On 2026-11-29 `GET /v3/visualizations` gave `independentYScales: false` and `independentYScalesRounded: true` for multiple-lines and multiple-columns. On 2026-12-02 it gives `independentYScales: {enabled, rounded, extendToZero}` (multiple-columns without `extendToZero`), and a multiple-lines chart published that day stores the object. The multiple-lines runtime of 2026-12-02 turns an old boolean into the object (`rounded` from `independentYScalesRounded`, default true; `extendToZero` from `independentYScalesExtendToZero`) and drops the old keys, so booleans keep working. The newest multiple-columns runtime seen (a chart published 2026-10-16) still reads the key as a plain truthy value next to `independentYScalesRounded`, where an object, even `{enabled: false}`, would switch independent scales on; the current multiple-columns runtime was not checked (it would take a publish). Embed pages carry the frozen `defaultMetadata` of their last publish, so a harvest from River charts alone keeps the old shape until a new chart of the type is published.
  On 2026-12-19 `GET /v3/visualizations/multiple-columns` no longer lists `independentYScalesRounded`, only the object `{enabled, rounded}`. Since 2026-10-30 (Datawrapper changelog) `extendToZero` starts every multiple-lines panel at zero; a live preview on 2026-12-19 showed it.
- **Server handling:** `style.independent_scales: true/false` writes the boolean (`src/catalog/style-extras.ts`), which works with both runtimes; `{extend_to_zero}` writes the object for multiple-lines only, and an update of a multiple-lines chart that already has the object keeps its fields. Multiple columns always get the boolean. `scripts/harvest-catalog.ts` takes the defaults from `GET /v3/visualizations/{id}` since 2026-12-02 (embed defaults only for types the account cannot list), so `src/catalog/defaults.snapshot.json` has the object and a raw `visualize.independentYScales` object is accepted (`test/unit/core.test.ts`).
- **Reported:** no
- **Sources:** `research/river/README.md` · DOC-009

### QUIRK-040 Multiple line charts have two data formats with different options

- **Area:** lines · **Status:** open · **Evidence:** live, bundle, docs, blog · **Last verified:** 2026-12-15 (live, `multiple-lines.83e14701.js`)
- **Observed:** Since 2026-12-14 `multiple-lines` takes grouped data (date, panel column, one value column per line) next to wide data (one column per panel). `visualize.datasetType` chooses `wide`, `grouped` or `auto` (the new default, before `wide`); the axis `groups` holds the panel column. From the bundle, `auto` means grouped when the table has a text column, at least 4 rows and 3 columns, and some pair of columns whose values repeat but whose combinations are more than 90 % distinct. The formats read different keys: grouped uses `custom-area-fills`, `lines[column].symbols`, `lines[column].colorKey` and the number format override in `panels[name]` (`overrideFormat`, `prepend`, `append`, `numberFormat`); wide uses `areaFill`, the chart-wide `symbols`, `lines[column].repeat` and `colorPanelTitles`. `panels` is keyed by column name in wide data and by panel value in grouped data. Grouped panels are only sorted when `sort.series` names a value column (bundle; its default is `null`), except by title. Rendered live: detection by `auto`, explicit `grouped` with a date and with a text x axis, fills, band, formats, sorting by a series, and the way back to wide data.
- **Server handling:** `src/data/panels.ts` detects the format; `src/charts/service.ts` stores `axes.x`, `axes.groups` and `datasetType` explicitly and resets them when wide data follows; `src/catalog/style-extras.ts` always writes `sort.series` for grouped data and warns about options of the other format.
- **Reported:** n/a
- **Sources:** `test/unit/panels.test.ts` · QUIRK-009

### QUIRK-041 The election donut's `shape` became `donut-shape`, its majority line has no value

- **Area:** pies · **Status:** open · **Evidence:** live, bundle · **Last verified:** 2026-12-19 (live, `election-donut-chart.js`)
- **Observed:** Since 2026-12-09 the election donut reads `donut-shape` (`extended-arc`, the default, or `semicircle` with a flat bottom); `GET /v3/visualizations/election-donut-chart` no longer lists `shape`. The runtime and the editor's migration move an old `shape` to `donut-shape`, so stored charts keep their form. The majority line (2026-12-15) is `majorityLine: {enabled, label, showLabel, showValue}`; its position is always half of the shown seats + 1 (`Math.floor(total / 2) + 1`), there is no field for another threshold (e.g. a two-thirds majority). The label text defaults to the translated "majority" but shows only with `showLabel: true`; the number shows by default. Rendered live: semicircle, line at 315 of 629 seats with the label "Mehrheit".
- **Server handling:** `style.semicircle` and `style.majority_line` (`src/catalog/style-extras.ts`); a label switches `showLabel` on. Other thresholds need a text annotation.
- **Reported:** n/a
- **Sources:** Datawrapper changelog 2026-12-09 and 2026-12-15 · `test/unit/changelog-2026-12.test.ts`

### QUIRK-042 The color of the "Other" slice is `group.color`, ignored with `color-by-column: false`

- **Area:** pies · **Status:** open · **Evidence:** live, bundle · **Last verified:** 2026-12-19 (live recheck, `d3-pies.js`)
- **Observed:** Since 2026-12-15 pies, donuts and election donuts color the grouped "Other" slice with `group.color` (default `null`). Like `color-category.map`, it is ignored with an explicit `color-by-column: false`; with the key absent the runtime's migration switches it on when the map has entries (a live pie without the key and with a map drew both; recheck 2026-12-19, EDIT-003). The defaults of `GET /v3/visualizations` carry `color-by-column: false`, so a chart created from them needs `true`. Before, the color sat in `color-category.map` under the group's label (`group.text` or `(other)`); the migration moves it to `group.color` only when `group` has no `color` key, and new charts get `color: null` from the defaults, so a map entry for "Other" in a new chart does nothing. Rendered live: a grey "Other" slice from `group.color`.
- **Server handling:** `style.group_slices.color` writes `group.color` and sets `color-by-column: true`, which works whether or not the key was there; `style.series_colors` with "Other" (or the group label) goes to `group.color` when no row has that name (`src/catalog/style.ts`).
- **Reported:** n/a
- **Sources:** Datawrapper changelog 2026-12-15 · EDIT-003

### QUIRK-043 Chart search still lists charts right after they were moved to the trash

- **Area:** api · **Status:** open · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Observed:** Right after `DELETE /v3/charts/{id}` (204), `GET /v3/charts?search=…` (also with `deleted=false`) still listed the three trashed charts, while `GET /v3/charts/{id}` already answered 404 and `deleted=true` listed them too. It looks like a search index that catches up later; how long it lags was not measured.
- **Server handling:** none yet; a `search_charts` result can contain a chart that was just deleted.
- **Reported:** no
- **Sources:** live recheck of 2026-12-19
