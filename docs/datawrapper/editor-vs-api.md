# Editor vs. API

The Datawrapper editor (app) and the API do different things for the same chart: settings the
editor adds that API-created charts lack, and operations that behave differently. Each one is a
trap for API users who expect the editor's result. Format: [README](README.md#entry-format).

### EDIT-001 Multi-series bars and dot plots get no color key through the API

- **Area:** bars · **Status:** open · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Editor:** Grouped, stacked and bullet bars and dot plots show a color key, so the series can be told apart. (Split bars label each column and need none.) **Recheck 2026-12-19:** Still no key for API-made bullet bars and dot plots, although `GET /v3/visualizations/d3-bars-bullet` lists `show-color-key: true` as default.
- **API:** A chart created with `POST /v3/charts` plus data has `show-color-key` off; the series look alike without a key.
- **Server handling:** New charts of these types with more than one value column get `show-color-key: true` unless set (`LEGEND_TYPES` in `src/charts/service.ts`).
- **Reported:** no
- **Sources:** CHANGELOG 1.1.0

### EDIT-002 Scatter plots do not color or size by column without extra keys

- **Area:** scatter · **Status:** open · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Editor:** Picking a color or size column colors and sizes the symbols. **Recheck 2026-12-19:** Changed: `axes.size` alone now sizes the symbols (an explicit `size: "fixed"` makes them uniform); `axes.color` alone still colors nothing.
- **API:** Setting `axes.color` alone leaves every symbol in the base color; it needs a `color-category.map` with an entry per category plus `color-by-column: true`. `axes.size` needs `size: "dynamic"` (and `axes.shape` needs `shape: "dynamic"`).
- **Server handling:** Builds the category map from the theme palette (colors repeat after 8, with a warning) and sets the dynamic keys (`src/charts/service.ts`).
- **Reported:** no
- **Sources:** CHANGELOG 1.0.1, 1.3.0

### EDIT-003 Category colors on bars, columns and pies need `color-by-column`

- **Area:** bars · **Status:** open · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Editor:** Assigning colors to categories just works. **Recheck 2026-12-19:** Changed for pies and election donuts: with `color-by-column` absent, the map and `group.color` now apply (the runtime's migration switches it on when the map has entries); an explicit `false` still ignores both. Bars and columns still need `true`.
- **API:** `color-category.map` is ignored unless `color-by-column: true` is set too.
- **Server handling:** `style.series_colors` and `style.color_by` set both (`src/catalog/style.ts`).
- **Reported:** no
- **Sources:** CHANGELOG 1.0.0 · `CLAUDE.md`

### EDIT-004 Grouped/stacked column charts and multiple pies need `data.transpose`

- **Area:** columns · **Status:** open · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Editor:** The data is shown the right way round after picking the type. **Recheck 2026-12-19:** Still: grouped columns and multiple pies need `transpose: true`.
- **API:** With the usual layout (labels in the first column, one column per series) multiple pies draw one pie per column instead of one per row, and grouped/stacked column charts are grouped the wrong way, until `metadata.data.transpose` is `true`. Number formats then belong to the transposed column names.
- **Server handling:** `transpose` follows the type, also for live data and back to `false` on a type change; formats are copied to the new columns (`src/charts/service.ts`).
- **Reported:** no
- **Sources:** CHANGELOG 1.1.0, 1.3.0 · `CLAUDE.md`

### EDIT-005 Deleting a folder through the API deletes its subfolders

- **Area:** folders · **Status:** open · **Evidence:** live · **Last verified:** 2026-12-19 (live recheck)
- **Editor:** Deleting a folder in the app moves its charts and subfolders to the parent folder. **Recheck 2026-12-19:** Deleting a folder still deletes its subfolder; a chart in the subfolder moves to the root (`folderId: null`).
- **API:** `DELETE /v3/folders/{id}` deletes the subfolders and moves the charts to the root.
- **Server handling:** `delete_folder` moves subfolders and charts to the parent first, then deletes (`src/tools/organize.ts`).
- **Reported:** no
- **Sources:** CHANGELOG 1.2.0, 1.3.0

### EDIT-006 Cell edits made in the editor survive a data replacement on the wrong cells

- **Area:** data · **Status:** open · **Evidence:** workaround, bundle, live · **Last verified:** 2026-12-19 (live recheck)
- **Editor:** Changes typed into the data table are stored in `metadata.data.changes` by row and column index (row 0 is the header), each with the cell's `previous` value. **Recheck 2026-12-19:** A data replacement still keeps the earlier `metadata.data.changes` entry; the rendering was not re-read.
- **API:** `PUT /v3/charts/{id}/data` replaces the data but keeps `changes`. The chart applies them when it renders (`dw-2.0.min.js`, read 2026-12-02): in order, row and column swapped for transposed data, an edit with `previous` only where the cell still holds that value, the `ignored` flag reset and not honoured. Edits without `previous` (or `"undefined"`), and cells that happen to hold the old value, land on whatever now sits at those indices. Formats of columns that no longer exist stay as well.
- **Server handling:** Replacing data clears `changes` (with a note) and removes formats of removed columns (`src/charts/service.ts`).
- **Reported:** no
- **Sources:** CHANGELOG 1.3.0

### EDIT-007 Locator-map views without `view.fit` change when opened in the editor

- **Area:** locator-map · **Status:** open · **Evidence:** live · **Last verified:** 2026-11-30 (v2.4.0)
- **Editor:** Keeps the visible bounds in `view.fit` and re-derives center and zoom from them.
- **API:** A view set with center and zoom only (or with bounds that disagree) can be re-derived and saved differently once the map is opened in the editor.
- **Server handling:** Every view carries `fit` bounds for a 600 px wide map at the given height, matching editor-saved views (`fitBounds` in `src/maps/markers.ts`).
- **Reported:** no
- **Sources:** CHANGELOG 2.4.0

### EDIT-008 Editor-only steps: geocoding, boundaries, region insets, Google Sheets refresh

- **Area:** api · **Status:** open · **Evidence:** live, docs · **Last verified:** 2026-12-19 (docs recheck)
- **Editor:** Geocodes symbol-map data, finds administrative boundaries, builds region insets for locator maps and re-reads linked Google Sheets. **Recheck 2026-12-19:** The API reference still has no geocoding, boundary, inset or Sheets endpoints.
- **API:** None of these happen for charts made through the API; see API-002, API-003, API-005, API-009.
- **Server handling:** See the linked entries.
- **Reported:** no
- **Sources:** CHANGELOG 1.3.0, 1.4.0
