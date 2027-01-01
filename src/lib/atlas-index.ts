import { FIELD_NOTES } from "../data/field-notes";
import { LAYERS } from "../data/layers";
import { daysSince } from "../data/i18n";
import type {
  AtlasDataset,
  BuilderSummary,
  LayerId,
  Locale,
  PulseSort,
  RecencyFilter,
  RepoRecord,
  StackSort,
} from "../types/atlas";

/**
 * Filter automated bot/mirror accounts from the left-arc human builder visualization.
 */
export function isBotLogin(login: string): boolean {
  const low = login.toLowerCase();
  return (
    low.includes("bot") ||
    low.includes("copybara") ||
    low.includes("renovate") ||
    low.includes("dependabot") ||
    low.includes("github-actions") ||
    low.startsWith("google-")
  );
}

export interface AtlasIndex {
  dataset: AtlasDataset;
  repoMap: Map<string, RepoRecord>;
  archAdj: Map<string, Set<string>>;
  topBuilders: BuilderSummary[];
  builderMap: Map<string, BuilderSummary>;
  allOrgs: string[];
  allLangs: string[];
}

export function buildAtlasIndex(dataset: AtlasDataset, maxBuilders = 18): AtlasIndex {
  const repoMap = new Map<string, RepoRecord>(dataset.repos.map((r) => [r.full_name, r]));

  const archAdj = new Map<string, Set<string>>();
  for (const r of dataset.repos) {
    archAdj.set(r.full_name, new Set());
  }
  for (const [a, b] of dataset.ensemble_links) {
    if (repoMap.has(a) && repoMap.has(b)) {
      archAdj.get(a)!.add(b);
      archAdj.get(b)!.add(a);
    }
  }

  const humanStats = new Map<string, BuilderSummary>();
  for (const r of dataset.repos) {
    for (const c of r.contributors) {
      if (isBotLogin(c.login)) continue;
      let entry = humanStats.get(c.login);
      if (!entry) {
        entry = { login: c.login, repos: [], commits: 0 };
        humanStats.set(c.login, entry);
      }
      if (!entry.repos.includes(r.full_name)) {
        entry.repos.push(r.full_name);
      }
      entry.commits += c.commits;
    }
  }

  const topBuilders = Array.from(humanStats.values())
    .sort(
      (a, b) =>
        b.repos.length - a.repos.length ||
        b.commits - a.commits ||
        a.login.localeCompare(b.login)
    )
    .slice(0, maxBuilders);

  const builderMap = new Map<string, BuilderSummary>(topBuilders.map((b) => [b.login, b]));

  const allOrgs = Array.from(new Set(dataset.repos.map((r) => r.org))).sort((a, b) =>
    a.localeCompare(b)
  );

  const langCounts = new Map<string, number>();
  for (const r of dataset.repos) {
    langCounts.set(r.lang, (langCounts.get(r.lang) ?? 0) + 1);
  }
  const allLangs = Array.from(langCounts.keys()).sort(
    (a, b) => (langCounts.get(b) ?? 0) - (langCounts.get(a) ?? 0) || a.localeCompare(b)
  );

  return { dataset, repoMap, archAdj, topBuilders, builderMap, allOrgs, allLangs };
}

export function filterRepos(
  repos: RepoRecord[],
  layer: LayerId | "all",
  org: string | "all"
): RepoRecord[] {
  return repos.filter((r) => {
    if (layer !== "all" && r.layer !== layer) return false;
    if (org !== "all" && r.org !== org) return false;
    return true;
  });
}

export function filterByRecency(
  repos: RepoRecord[],
  recency: RecencyFilter,
  snapshotDate: string
): RepoRecord[] {
  if (recency === "all") return repos;
  return repos.filter((r) => {
    const d = daysSince(r.pushed_at, snapshotDate);
    if (recency === "7") return d <= 7;
    if (recency === "30") return d <= 30;
    return d > 30;
  });
}

export function sortStackRepos(repos: RepoRecord[], sort: StackSort): RepoRecord[] {
  const copy = [...repos];
  if (sort === "pushed") return copy.sort((a, b) => b.pushed_at.localeCompare(a.pushed_at) || b.stars - a.stars);
  if (sort === "name") return copy.sort((a, b) => a.name.localeCompare(b.name));
  return copy.sort((a, b) => b.stars - a.stars);
}

export function sortPulseRepos(repos: RepoRecord[], sort: PulseSort): RepoRecord[] {
  const copy = [...repos];
  if (sort === "stars") return copy.sort((a, b) => b.stars - a.stars);
  if (sort === "delta7") {
    return copy.sort(
      (a, b) =>
        (b.delta_stars_7d ?? Number.NEGATIVE_INFINITY) -
          (a.delta_stars_7d ?? Number.NEGATIVE_INFINITY) || b.stars - a.stars
    );
  }
  if (sort === "forks") return copy.sort((a, b) => b.forks - a.forks);
  if (sort === "name") return copy.sort((a, b) => a.name.localeCompare(b.name));
  return copy.sort((a, b) => b.pushed_at.localeCompare(a.pushed_at) || b.stars - a.stars);
}

export interface KpiSummary {
  repos: number;
  layers: number;
  stars: number;
  forks: number;
  active30Pct: number;
}

export function computeKpis(repos: RepoRecord[], snapshotDate: string): KpiSummary {
  const layers = new Set(repos.map((r) => r.layer)).size;
  const stars = repos.reduce((s, r) => s + r.stars, 0);
  const forks = repos.reduce((s, r) => s + r.forks, 0);
  const active30 = repos.filter((r) => daysSince(r.pushed_at, snapshotDate) <= 30).length;
  return {
    repos: repos.length,
    layers,
    stars,
    forks,
    active30Pct: repos.length ? Math.round((active30 / repos.length) * 100) : 0,
  };
}

export type SearchResultItem =
  | { type: "repo"; repo: RepoRecord }
  | { type: "org"; org: string; count: number }
  | { type: "layer"; layerId: LayerId; label: string; count: number }
  | { type: "builder"; builder: BuilderSummary };

export function searchAtlas(
  index: AtlasIndex,
  query: string,
  locale: Locale
): SearchResultItem[] {
  const q = query.trim().toLowerCase();

  const repoHits: SearchResultItem[] = index.dataset.repos
    .filter((r) => {
      if (!q) return true;
      const note = FIELD_NOTES[r.full_name];
      return (
        r.full_name.toLowerCase().includes(q) ||
        r.desc_en.toLowerCase().includes(q) ||
        r.desc_tr.toLowerCase().includes(q) ||
        r.lang.toLowerCase().includes(q) ||
        r.layer.toLowerCase().includes(q) ||
        (note?.note_en.toLowerCase().includes(q) ?? false) ||
        (note?.note_tr.toLowerCase().includes(q) ?? false) ||
        (note?.tag_en.toLowerCase().includes(q) ?? false) ||
        (note?.tag_tr.toLowerCase().includes(q) ?? false)
      );
    })
    .sort((a, b) => b.stars - a.stars)
    .slice(0, q ? 10 : 8)
    .map((repo) => ({ type: "repo", repo }));

  if (!q) return repoHits;

  const orgHits: SearchResultItem[] = index.allOrgs
    .filter((org) => org.toLowerCase().includes(q))
    .slice(0, 4)
    .map((org) => ({
      type: "org",
      org,
      count: index.dataset.repos.filter((r) => r.org === org).length,
    }));

  const layerHits: SearchResultItem[] = LAYERS.filter((l) => {
    return (
      l.id.toLowerCase().includes(q) ||
      l.label_en.toLowerCase().includes(q) ||
      l.label_tr.toLowerCase().includes(q)
    );
  }).map((l) => ({
    type: "layer",
    layerId: l.id,
    label: locale === "tr" ? l.label_tr : l.label_en,
    count: index.dataset.repos.filter((r) => r.layer === l.id).length,
  }));

  const builderHits: SearchResultItem[] = index.topBuilders
    .filter((b) => b.login.toLowerCase().includes(q))
    .slice(0, 5)
    .map((builder) => ({ type: "builder", builder }));

  return [...repoHits, ...orgHits, ...layerHits, ...builderHits];
}
