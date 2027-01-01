export type LayerId = "skills" | "foundation" | "infra" | "security" | "kits";

export type ViewId = "atlas" | "stack" | "builder" | "pulse";

export type Locale = "en" | "tr";

export type EcosystemId = "google" | "claude" | "openai" | "open";

export type ResourceKind = "course" | "docs" | "skill" | "repo" | "paper";

export type SkillLevel = "beginner" | "intermediate" | "advanced";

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
  ecosystem?: EcosystemId;
  monogram?: string;
  install?: string;
  docsUrl?: string;
  desc_tr: string;
  desc_en: string;
  note_en?: string;
  note_tr?: string;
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

export interface FlagshipTool {
  full_name: string;
  org: string;
  name: string;
  layer: LayerId;
  ecosystem: EcosystemId;
  monogram: string;
  install: string;
  docsUrl?: string;
  desc_en: string;
  desc_tr: string;
  note_en?: string;
  note_tr?: string;
  stars: number;
  forks: number;
  issues: number;
  lang: string;
  license: string;
  pushed_at: string;
  topics?: string[];
  url: string;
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
  baseline_7d_days?: number | null;
  baseline_30d_days?: number | null;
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
}

export interface BuilderSummary {
  login: string;
  repos: string[];
  commits: number;
}

export interface SkillManifest {
  id: string;
  discipline_id: string;
  title_en: string;
  title_tr: string;
  short_en: string;
  short_tr: string;
  desc_en: string;
  desc_tr: string;
  resource_count: number;
  kinds: Partial<Record<ResourceKind, number>>;
  ecosystems: Partial<Record<EcosystemId, number>>;
  top_ids: string[];
}

export interface DisciplineManifest {
  id: string;
  title_en: string;
  title_tr: string;
  short_en: string;
  short_tr: string;
  desc_en: string;
  desc_tr: string;
  links: string[];
  resource_count: number;
  kinds: Record<ResourceKind, number>;
  ecosystems: Record<EcosystemId, number>;
  skills: SkillManifest[];
}

export interface CatalogStats {
  disciplines: number;
  skills: number;
  resources: number;
  official_skills: number;
  flagship_tools: number;
  google_repos: number;
  kinds: Record<ResourceKind, number>;
  ecosystems: Record<EcosystemId, number>;
}

export interface CatalogManifest {
  schema_version: number;
  snapshot_date: string;
  generated_at: string;
  stats: CatalogStats;
  disciplines: DisciplineManifest[];
  featured_tools: FlagshipTool[];
}

export interface CatalogResource {
  id: string;
  title: string;
  url: string;
  kind: ResourceKind;
  ecosystem: EcosystemId;
  discipline_id: string;
  skill_id: string;
  level: SkillLevel;
  provider: string;
  summary: string;
  install?: string;
  stars?: number;
  year?: number;
  lang?: string;
  pushed_at?: string;
  topics?: string[];
  featured?: boolean;
}

export interface DisciplineShard {
  id: string;
  snapshot_date: string;
  resource_count: number;
  resources: CatalogResource[];
}

/**
 * Compact tuple from /data/catalog/search-index.json:
 * [id, title, kind, ecosystem, discipline_id, skill_id, metric(stars|year), url, summaryShort]
 */
export type SearchTuple = [
  string,
  string,
  ResourceKind,
  EcosystemId,
  string,
  string,
  number,
  string,
  string,
];
