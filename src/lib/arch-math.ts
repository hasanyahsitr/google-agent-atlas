import type { LayerDefinition, Locale, RepoRecord } from "../types/atlas";

export const ZENITH_ANGLE = -Math.PI / 2; // 12 o'clock glowing eclipse crest

export function normalizeAngle(rad: number): number {
  let a = (rad + Math.PI) % (Math.PI * 2);
  if (a < 0) a += Math.PI * 2;
  return a - Math.PI;
}

export function shortestAngleDelta(from: number, to: number): number {
  return normalizeAngle(to - from);
}

export interface ArchStation {
  id: string;
  title: string;
  shortTitle: string;
  subtitle: string;
  count: number;
  stars: number;
  repos: RepoRecord[];
  angle: number;
}

/**
 * Place the 5 architectural layers as evenly spaced horizontal stations around the orbital arch.
 * Uses a full 360-degree distribution so neighboring layers flank the glowing zenith crest cleanly.
 */
export function buildLayerStations(
  repos: RepoRecord[],
  layers: LayerDefinition[],
  locale: Locale
): ArchStation[] {
  const step = (Math.PI * 2) / layers.length;
  return layers.map((layer, idx) => {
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
      angle: ZENITH_ANGLE + idx * step,
    };
  });
}

/**
 * Place the 12 official Google GitHub organizations as evenly spaced stations around the orbital arch.
 */
export function buildOrgStations(
  repos: RepoRecord[],
  orgs: string[],
  locale: Locale
): ArchStation[] {
  const grouped = orgs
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
    .sort((a, b) => b.stars - a.stars);

  const step = grouped.length ? (Math.PI * 2) / grouped.length : 1;
  return grouped.map((entry, idx) => {
    const layerCount = new Set(entry.group.map((r) => r.layer)).size;
    return {
      id: entry.org,
      title: entry.org,
      shortTitle: entry.org,
      subtitle:
        locale === "tr"
          ? `${entry.group.length} resmi repo · ${layerCount} mimari katman · github.com/${entry.org}`
          : `${entry.group.length} official repos across ${layerCount} architectural ${layerCount === 1 ? "layer" : "layers"} · github.com/${entry.org}`,
      count: entry.group.length,
      stars: entry.stars,
      repos: entry.group,
      angle: ZENITH_ANGLE + idx * step,
    };
  });
}

export function rotationForStation(station: ArchStation): number {
  return ZENITH_ANGLE - station.angle;
}

export function findNearestStation(
  rotationRad: number,
  stations: ArchStation[]
): ArchStation | null {
  if (stations.length === 0) return null;
  let best = stations[0];
  let bestDist = Infinity;
  for (const s of stations) {
    const dist = Math.abs(shortestAngleDelta(s.angle + rotationRad, ZENITH_ANGLE));
    if (dist < bestDist) {
      bestDist = dist;
      best = s;
    }
  }
  return best;
}

export function edgeFadeAlpha(screenAngle: number, halfSpan = Math.PI * 0.34): number {
  const dist = Math.abs(shortestAngleDelta(screenAngle, ZENITH_ANGLE));
  if (dist >= halfSpan) return 0;
  const ratio = dist / halfSpan;
  return Math.max(0, Math.min(1, 1 - Math.pow(ratio, 2.0)));
}
