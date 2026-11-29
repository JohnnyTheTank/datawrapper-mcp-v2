/** MCP Apps wiring: tools that render the interactive chart viewer. */
export const CHART_VIEWER_URI = "ui://datawrapper/chart-viewer.html";

/** `_meta` for tools whose results the chart viewer renders (spec key + legacy flat key). */
export const APP_TOOL_META = {
  ui: { resourceUri: CHART_VIEWER_URI },
  "ui/resourceUri": CHART_VIEWER_URI,
} as const;
