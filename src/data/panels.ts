/**
 * Grouped data of small multiple line charts (`multiple-lines`, since 2026-12-14): one row per
 * date and panel, one value column per line ("Date, Panel, Lisbon, Berlin"). In the older wide
 * format every value column is a panel of its own.
 */
import type { ColumnProfile, NormalizedData } from "./normalize.js";

export interface PanelGroups {
  /** Column of the horizontal axis. */
  x: string;
  /** Column whose values are the panels. */
  group: string;
  /** Panel names in data order. */
  panels: string[];
  /** Value columns: the lines drawn in every panel. */
  series: string[];
}

/**
 * The grouped format, or undefined when every column is its own panel. Explicit axes win;
 * otherwise a text column and the x column must both repeat and identify a row together. Two text
 * columns are read in the documented order (x first, then the panel).
 */
export function panelGroups(
  data: NormalizedData | undefined,
  axes: Record<string, unknown> = {},
  datasetType?: unknown,
): PanelGroups | undefined {
  if (data?.kind !== "inline" || datasetType === "wide") return undefined;
  const byName = (name: unknown) => data.columns.find((c) => c.name === name);
  const texts = data.columns.filter((c) => c.type === "text");
  const explicitGroup = byName(axes.groups);
  const firstOf = (cols: ColumnProfile[], not?: ColumnProfile) => cols.find((c) => c !== not);
  const x =
    byName(axes.x) ??
    firstOf(
      data.columns.filter((c) => c.type === "date"),
      explicitGroup,
    ) ??
    (texts.length > 1 ? firstOf(texts, explicitGroup) : undefined) ??
    firstOf(data.columns, explicitGroup ?? texts[0]);
  const group = explicitGroup ?? firstOf(texts, x);
  if (!x || !group || x === group) return undefined;

  const series = data.columns.filter((c) => c.type === "number" && c !== x && c !== group).map((c) => c.name);
  if (!series.length) return undefined;
  const xi = data.headers.indexOf(x.name);
  const gi = data.headers.indexOf(group.name);
  const panels = [...new Set(data.rows.map((r) => r[gi] ?? "").filter(Boolean))];
  if (!explicitGroup && datasetType !== "grouped") {
    const rows = data.rows.length;
    const pairs = new Set(data.rows.map((r) => `${r[xi]}\u0000${r[gi]}`)).size;
    const dates = new Set(data.rows.map((r) => r[xi])).size;
    if (panels.length === rows || dates === rows || pairs < rows * 0.9) return undefined;
  }
  return { x: x.name, group: group.name, panels, series };
}
