/** One known-good tool call of the payload snapshot corpus. */
export interface CorpusCall {
  /** Unique name; also the name of the snapshot file. */
  name: string;
  tool: "create_chart" | "update_chart";
  /** The tool arguments. update_chart calls leave out `chart_id`; the test fills it in. */
  args: Record<string, unknown>;
  /** update_chart: name of the create_chart call that builds the chart this call changes. */
  on?: string;
  /** Where the call comes from: "gallery", "e2e", "integration" (existing tests) or "corpus". */
  origin: string;
}
