/**
 * The corpus of known-good tool calls whose Datawrapper API requests are pinned by
 * test/integration/payload-snapshots.test.ts: the README gallery, create_chart calls for every
 * chart type and update_chart calls for the main ways to change a chart.
 */
import { GALLERY } from "../../../scripts/gallery-calls.js";
import { CREATE_CALLS } from "./create-calls.js";
import type { CorpusCall } from "./types.js";
import { UPDATE_CALLS } from "./update-calls.js";

export type { CorpusCall } from "./types.js";

const GALLERY_CALLS: CorpusCall[] = Object.entries(GALLERY).map(([name, entry]) => ({
  name: `gallery-${name}`,
  tool: "create_chart",
  origin: "gallery",
  args: entry.chart,
}));

export const CORPUS: CorpusCall[] = [...GALLERY_CALLS, ...CREATE_CALLS, ...UPDATE_CALLS];
