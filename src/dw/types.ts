/** Hand-written types for the parts of the Datawrapper API v3 this server uses. */

export type ChartTypeId =
  | "d3-bars"
  | "d3-bars-split"
  | "d3-bars-stacked"
  | "d3-bars-grouped"
  | "d3-bars-bullet"
  | "d3-dot-plot"
  | "d3-range-plot"
  | "d3-arrow-plot"
  | "column-chart"
  | "grouped-column-chart"
  | "stacked-column-chart"
  | "d3-lines"
  | "multiple-lines"
  | "d3-area"
  | "multiple-columns"
  | "d3-pies"
  | "d3-donuts"
  | "d3-multiple-pies"
  | "d3-multiple-donuts"
  | "election-donut-chart"
  | "d3-scatter-plot"
  | "d3-maps-choropleth"
  | "d3-maps-symbols"
  | "locator-map"
  | "tables";

export interface ChartMetadata {
  data?: Record<string, unknown>;
  describe?: Record<string, unknown>;
  visualize?: Record<string, unknown>;
  axes?: Record<string, unknown>;
  annotate?: Record<string, unknown>;
  publish?: Record<string, unknown>;
  custom?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface Chart {
  id: string;
  publicId?: string;
  title: string;
  type: string;
  theme: string;
  language: string;
  lastEditStep?: number;
  publicUrl?: string | null;
  publicVersion?: number;
  publishedAt?: string | null;
  createdAt?: string;
  lastModifiedAt?: string;
  folderId?: number | null;
  organizationId?: string | null;
  workspace?: string;
  externalData?: string | null;
  /** Number of open comments (with `openComments=true`). */
  openComments?: number;
  /** Source chart id for copies and forks. */
  forkedFrom?: string | null;
  forkable?: boolean;
  isFork?: boolean;
  thumbnails?: { full?: string; plain?: string };
  metadata: ChartMetadata;
  author?: { name?: string | null };
  deleted?: boolean;
}

export interface ChartList {
  list: Chart[];
  total: number;
  next?: string;
}

export interface CreateChartBody {
  title?: string;
  type?: string;
  theme?: string;
  language?: string;
  folderId?: number;
  organizationId?: string;
  workspace?: string;
  externalData?: string;
  forkable?: boolean;
  metadata?: ChartMetadata;
}

export interface PublishResult {
  version?: number;
  url?: string;
  data?: Chart;
}

export interface EmbedCode {
  id: string;
  preferred?: boolean;
  title?: string;
  template?: string;
  code: string;
}

export interface OEmbed {
  type: string;
  version: string;
  provider_name: string;
  provider_url: string;
  title: string;
  html: string;
  width: number | string;
  height: number | string;
}

export type ExportFormat = "png" | "pdf" | "svg" | "zip";

export interface ExportParams {
  unit?: "px" | "mm" | "in";
  mode?: "rgb" | "cmyk";
  width?: number;
  height?: number | "auto";
  plain?: boolean;
  scale?: number;
  zoom?: number;
  borderWidth?: number;
  borderColor?: string;
  transparent?: boolean;
  logo?: "auto" | "on" | "off";
  logoId?: string;
  dark?: boolean;
  theme?: string;
  fullVector?: boolean;
  ligatures?: boolean;
}

export type LoginStep =
  | "edit"
  | "upload"
  | "describe"
  | "visualize"
  | "publish"
  | "basemap"
  | "data"
  | "markers"
  | "design"
  | "annotate"
  | "preview";

export interface Me {
  id: number;
  name?: string | null;
  email?: string;
  role?: string;
  language?: string;
  teams?: { id: string; name: string }[];
  workspaces?: { slug: string; name: string }[];
  chartCount?: number;
}

export interface Folder {
  id: number;
  name?: string;
  type?: string;
  parentId?: number | null;
  teamId?: string | null;
  workspace?: string;
  charts?: number | { id: string; title: string; type: string }[];
  folders?: Folder[];
  children?: Folder[];
}

export interface ChartComment {
  id: number;
  chartId: string;
  parentId: number | null;
  archived?: boolean;
  createdAt: string;
  body: string;
  /** Contains the author's email address, which this server never returns. */
  author?: { name?: string };
  children?: ChartComment[];
}

export interface FolderList {
  list: Folder[];
  total: number;
}

export interface ThemeList {
  list: { id: string; title: string; createdAt?: string }[];
  total: number;
}

export interface Theme {
  id: string;
  title: string;
  extend?: string;
  data?: {
    colors?: {
      palette?: string[];
      gradients?: string[][];
      categories?: string[][];
      background?: string;
      [k: string]: unknown;
    };
    [k: string]: unknown;
  };
}

export interface BasemapKey {
  label: string;
  value: string;
  description?: string;
  alphanum?: boolean;
}

export interface BasemapSummary {
  id: string;
  label: string;
  slug?: string;
  keys: BasemapKey[];
  projection?: { type?: string };
  tags?: string[];
  group?: string | null;
  order?: number;
}

export type BasemapDetail = BasemapSummary & Record<string, unknown>;

export interface BasemapKeyValues {
  label?: string;
  value?: string;
  description?: string;
  values: string[];
}

export interface VisualizationAxis {
  accepts: ("text" | "number" | "date")[];
  optional?: boolean;
  /** Datawrapper's visualization code decides per dataset whether the axis is needed (multiple-lines `groups`). */
  resolveOptional?: boolean;
  preventMultipleUse?: boolean;
  multiple?: boolean;
  greedy?: boolean;
  preferred?: string;
  overrideOptionalKey?: string;
}

export interface VisualizationInfo {
  id: string;
  title?: string;
  axes?: Record<string, VisualizationAxis>;
}
