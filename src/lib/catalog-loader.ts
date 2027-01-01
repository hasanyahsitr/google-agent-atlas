import type { DisciplineShard, SearchTuple } from "../types/atlas";
import { foldSearch } from "./atlas-index";

const shardCache = new Map<string, Promise<DisciplineShard>>();
let searchIndexPromise: Promise<SearchTuple[]> | null = null;

/**
 * Lazy-load a single discipline shard (~25-180 KB JSON) on demand with in-memory promise caching.
 */
export function loadDisciplineShard(disciplineId: string): Promise<DisciplineShard> {
  const existing = shardCache.get(disciplineId);
  if (existing) return existing;

  const safeId = disciplineId.replace(/[^a-z0-9-]/gi, "");
  const promise = fetch(`/data/catalog/disciplines/${safeId}.json`)
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status} loading shard ${safeId}`);
      return res.json() as Promise<DisciplineShard>;
    })
    .catch((err) => {
      shardCache.delete(disciplineId);
      throw err;
    });

  shardCache.set(disciplineId, promise);
  return promise;
}

/**
 * Lazy-load the compact catalog search index (~5,000+ tuples) on first search interaction.
 */
export function loadSearchIndex(): Promise<SearchTuple[]> {
  if (searchIndexPromise) return searchIndexPromise;
  searchIndexPromise = fetch("/data/catalog/search-index.json")
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status} loading search index`);
      return res.json() as Promise<SearchTuple[]>;
    })
    .catch((err) => {
      searchIndexPromise = null;
      throw err;
    });
  return searchIndexPromise;
}

/**
 * Fold-search across compact catalog tuples returning highest-signal matches first.
 */
export function searchCatalogTuples(
  tuples: SearchTuple[],
  query: string,
  limit = 16
): SearchTuple[] {
  const q = foldSearch(query.trim());
  if (!q) return [];
  const hits: Array<{ score: number; tuple: SearchTuple }> = [];

  for (const t of tuples) {
    const title = foldSearch(t[1]);
    const summary = foldSearch(t[8]);
    const kind = t[2];
    const eco = t[3];
    const skill = t[5];

    let score = 0;
    if (title === q) score += 100;
    else if (title.startsWith(q)) score += 60;
    else if (title.includes(q)) score += 40;
    else if (summary.includes(q)) score += 18;
    else if (skill.includes(q) || eco === q || kind === q) score += 10;
    else continue;

    if (kind === "course") score += 10;
    else if (kind === "skill") score += 8;
    else if (kind === "docs") score += 6;
    if (t[6] > 0 && kind === "repo") score += Math.min(12, Math.log10(t[6] + 1) * 2.5);

    hits.push({ score, tuple: t });
  }

  hits.sort((a, b) => b.score - a.score || b.tuple[6] - a.tuple[6]);
  return hits.slice(0, limit).map((h) => h.tuple);
}
