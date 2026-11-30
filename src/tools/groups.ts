/** How the tools are grouped and summarised for people (README tool list, landing page). */

export interface ToolGroup {
  /** Plain title, e.g. "Create & edit". */
  title: string;
  /** Emoji used in the README. */
  emoji: string;
  tools: string[];
}

export const TOOL_GROUPS: ToolGroup[] = [
  {
    title: "Discover",
    emoji: "🔎",
    tools: ["whoami", "analyze_data", "describe_chart_type", "list_themes", "get_guide"],
  },
  {
    title: "Create & edit",
    emoji: "📊",
    tools: ["create_chart", "update_chart", "preview_chart", "get_chart", "search_charts", "open_in_editor"],
  },
  { title: "Maps", emoji: "🗺️", tools: ["find_basemap", "match_regions"] },
  {
    title: "Publish & export",
    emoji: "🚀",
    tools: ["publish_chart", "get_embed_code", "unpublish_chart", "export_chart"],
  },
  {
    title: "Organize",
    emoji: "🗂️",
    tools: [
      "copy_chart",
      "move_charts",
      "create_folder",
      "update_folder",
      "copy_folder",
      "delete_folder",
      "list_folders",
      "delete_chart",
      "restore_charts",
      "get_comments",
      "add_comment",
    ],
  },
];

/** Tools that change public or hard-to-undo state and ask for the user's confirmation. */
export const CONFIRMED_TOOLS = [
  "publish_chart",
  "unpublish_chart",
  "delete_chart",
  "delete_folder",
  "add_comment",
];

export type ToolKind = "read" | "write" | "confirm";

export function toolKind(name: string, annotations?: { readOnlyHint?: boolean }): ToolKind {
  if (CONFIRMED_TOOLS.includes(name)) return "confirm";
  return annotations?.readOnlyHint ? "read" : "write";
}

/** First sentence of a tool description, without the "Datawrapper:" prefix. */
export function toolSummary(description = ""): string {
  const text = description.replace(/^Datawrapper:\s*/, "");
  let first = text.match(/^(.+?[.!?])(\s|$)/)?.[1] ?? text;
  // Drop long enumerations after a colon ("…on a topic: a, b, c, …").
  first = first.replace(/:\s[^:]{60,}$/, ".");
  return first.charAt(0).toUpperCase() + first.slice(1);
}
