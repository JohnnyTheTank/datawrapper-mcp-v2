/** MCP Apps wiring: tools that render the interactive chart viewer. */
import { createHash } from "node:crypto";

const VIEWER_URI_BASE = "ui://datawrapper/chart-viewer";

/**
 * The viewer's `ui://` URI, with a hash of its HTML in the name. Hosts cache UI resources by URI
 * (Claude showed the old toolbar after the 2.11.0 deploy), so a changed viewer gets a new URI.
 */
export function chartViewerUri(html: string | undefined): string {
  if (!html) return `${VIEWER_URI_BASE}.html`;
  const hash = createHash("sha256").update(html).digest("hex").slice(0, 8);
  return `${VIEWER_URI_BASE}-${hash}.html`;
}

/** `_meta` for tools whose results the chart viewer renders (spec key + legacy flat key). */
export function appToolMeta(uri: string) {
  return { ui: { resourceUri: uri }, "ui/resourceUri": uri } as const;
}

export type AppToolMeta = ReturnType<typeof appToolMeta>;
