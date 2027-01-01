export type LayerId = "skills" | "foundation" | "infra" | "security" | "kits";

export type ViewId = "atlas" | "stack" | "pulse";

export type Locale = "en" | "tr";

export type ChordMode = "both" | "arch" | "contrib";

export type RecencyFilter = "all" | "7" | "30" | "old";

export type StackSort = "stars" | "pushed" | "name";

export type PulseSort = "pushed" | "stars" | "delta7" | "forks" | "name";

export interface Contributor {
  login: string;
  commits: number;
}

export interface ReleaseInfo {
  tag: string;
  name: string;
  published_at: string; // YYYY-MM-DD
  url: string;
}

export interface RepoRecord {
  full_name: string;
  org: string;
  name: string;
  layer: LayerId;
  desc_tr: string;
  desc_en: string;
  stars: number;
  forks: number;
  issues: number;
  lang: string;
  license: string;
  pushed_at: string; // YYYY-MM-DD
  created_at?: string; // YYYY-MM-DD
  archived?: boolean;
  topics?: string[];
  url: string;
  contributors: Contributor[];
  latest_release?: ReleaseInfo | null;
  delta_stars_7d?: number | null;
  delta_stars_30d?: number | null;
}

export interface ReleaseFeedItem extends ReleaseInfo {
  full_name: string;
  org: string;
  name: string;
  layer: LayerId;
}

export interface RisingEntry {
  full_name: string;
  org: string;
  name: string;
  layer: LayerId;
  stars: number;
  delta: number;
  pushed_at: string;
}

export interface NewlyDiscoveredRepo {
  full_name: string;
  org: string;
  name: string;
  description: string;
  stars: number;
  lang: string;
  pushed_at: string;
  created_at: string;
  url: string;
}

export interface PulseMeta {
  has_7d_history: boolean;
  has_30d_history: boolean;
  baseline_7d_date: string | null;
  baseline_30d_date: string | null;
  history_count: number;
  rising_7d: RisingEntry[];
  rising_30d: RisingEntry[];
  latest_releases: ReleaseFeedItem[];
}

export interface AtlasStats {
  repos: number;
  stars: number;
  forks: number;
  orgs: number;
}

export interface AtlasDataset {
  snapshot_date: string; // YYYY-MM-DD
  generated_at?: string; // ISO 8601
  stats: AtlasStats;
  orgs: string[];
  repos: RepoRecord[];
  ensemble_links: [string, string][];
  newly_discovered?: NewlyDiscoveredRepo[];
  pulse?: PulseMeta;
}

export interface HistorySnapshot {
  date: string; // YYYY-MM-DD
  total_stars: number;
  total_forks: number;
  repo_count: number;
  stars: Record<string, number>;
}

export interface CuratorNote {
  note_en: string;
  note_tr: string;
  tag_en: string;
  tag_tr: string;
}

export interface LayerDefinition {
  id: LayerId;
  label_en: string;
  label_tr: string;
  short_en: string;
  short_tr: string;
  desc_en: string;
  desc_tr: string;
  colorVar: string;
}

export interface BuilderSummary {
  login: string;
  repos: string[];
  commits: number;
}
