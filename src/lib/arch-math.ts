import type {
  CatalogManifest,
  DisciplineManifest,
  LayerDefinition,
  Locale,
  RepoRecord,
  SkillManifest,
} from "../types/atlas";

export const ZENITH_ANGLE = -Math.PI / 2; // 12 o'clock glowing eclipse crest

export function modIndex(i: number, count: number): number {
  if (count <= 0) return 0;
  return ((i % count) + count) % count;
}

export function wrappedDelta(i: number, pos: number, count: number): number {
  if (count <= 0) return 0;
  let d = i - pos;
  while (d > count / 2) d -= count;
  while (d < -count / 2) d += count;
  return d;
}

export interface ArchStation {
  id: string;
  title: string;
  shortTitle: string;
  subtitle: string;
  count: number;
  stars: number;
  repos: RepoRecord[];
  orgUrl?: string;
  /** Present when station comes from the 16-discipline AI Skill Atlas wheel */
  discipline?: DisciplineManifest;
  skills?: SkillManifest[];
  links?: string[];
}

/**
 * Build the 16 Discipline stations from the AI Skill Atlas catalog manifest.
 */
export function buildDisciplineStations(
  manifest: CatalogManifest,
  locale: Locale
): ArchStation[] {
  return manifest.disciplines.map((d) => ({
    id: d.id,
    title: locale === "tr" ? d.title_tr : d.title_en,
    shortTitle: locale === "tr" ? d.short_tr : d.short_en,
    subtitle: locale === "tr" ? d.desc_tr : d.desc_en,
    count: d.resource_count,
    stars: d.resource_count, // displayed metric slot on wheel rim = verified free resources
    repos: [],
    discipline: d,
    skills: d.skills,
    links: d.links,
  }));
}

/**
 * Build the 5 architectural layer stations for the orbital horizon wheel.
 */
export function buildLayerStations(
  repos: RepoRecord[],
  layers: LayerDefinition[],
  locale: Locale
): ArchStation[] {
  return layers.map((layer) => {
    const group = repos
      .filter((r) => r.layer === layer.id)
      .sort((a, b) => b.stars - a.stars);
    return {
      id: layer.id,
      title: locale === "tr" ? layer.label_tr : layer.label_en,
      shortTitle: locale === "tr" ? layer.short_tr : layer.short_en,
      subtitle: locale === "tr" ? layer.desc_tr : layer.desc_en,
      count: group.length,
      stars: group.reduce((sum, r) => sum + r.stars, 0),
      repos: group,
    };
  });
}

/**
 * Build the 12 official Google GitHub organization stations sorted by total stars.
 */
export function buildOrgStations(
  repos: RepoRecord[],
  orgs: string[],
  locale: Locale
): ArchStation[] {
  return orgs
    .map((org) => {
      const group = repos
        .filter((r) => r.org === org)
        .sort((a, b) => b.stars - a.stars);
      return {
        org,
        group,
        stars: group.reduce((sum, r) => sum + r.stars, 0),
      };
    })
    .filter((entry) => entry.group.length > 0)
    .sort((a, b) => b.stars - a.stars)
    .map((entry) => {
      const layerCount = new Set(entry.group.map((r) => r.layer)).size;
      const n = entry.group.length;
      return {
        id: entry.org,
        title: entry.org,
        shortTitle: entry.org,
        subtitle:
          locale === "tr"
            ? `${n} resmi repo · ${layerCount} mimari katman`
            : `${n} official ${n === 1 ? "repo" : "repos"} across ${layerCount} architectural ${layerCount === 1 ? "layer" : "layers"}`,
        orgUrl: `https://github.com/${entry.org}`,
        count: n,
        stars: entry.stars,
        repos: entry.group,
      };
    });
}
