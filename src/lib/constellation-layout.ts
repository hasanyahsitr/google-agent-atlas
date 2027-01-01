import { getCuratorNote } from "../data/field-notes";
import { LAYERS } from "../data/layers";
import type { AtlasDataset, LayerId, Locale, RepoRecord } from "../types/atlas";

export interface ConstellationNode {
  id: string;
  repo: RepoRecord;
  x: number;
  y: number;
  radius: number;
  importance: number;
  degree: number;
  sectorId: string;
  isHub: boolean;
}

export interface ConstellationSector {
  id: string;
  label: string;
  angle: number;
  count: number;
  stars: number;
}

export interface ConstellationGraph {
  nodes: ConstellationNode[];
  nodeMap: Map<string, ConstellationNode>;
  sectors: ConstellationSector[];
  links: Array<[string, string]>;
}

const LAYER_ORDER: LayerId[] = ["foundation", "skills", "infra", "kits", "security"];

const LAYER_ANGLES_DEG: Record<LayerId, number> = {
  foundation: -152,
  skills: -80,
  infra: -8,
  kits: 64,
  security: 136,
};

const ORBITAL_BANDS = [0.36, 0.63, 0.87];

function clampToDisk(x: number, y: number, minR: number, maxR: number): [number, number] {
  const r = Math.hypot(x, y);
  if (r < 1e-6) return [minR, 0];
  if (r < minR) {
    const s = minR / r;
    return [x * s, y * s];
  }
  if (r > maxR) {
    const s = maxR / r;
    return [x * s, y * s];
  }
  return [x, y];
}

function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Compute deterministic orbital constellation positions for all repos in Layers or Orgs scope.
 * Normalized coordinates live inside [-0.95, 0.95].
 */
export function buildConstellationLayout(
  dataset: AtlasDataset,
  scope: "layers" | "orgs",
  locale: Locale
): ConstellationGraph {
  const degreeMap = new Map<string, number>();
  for (const r of dataset.repos) degreeMap.set(r.full_name, 0);
  const validIds = new Set(dataset.repos.map((r) => r.full_name));

  const links: Array<[string, string]> = [];
  for (const [a, b] of dataset.ensemble_links) {
    if (validIds.has(a) && validIds.has(b) && a !== b) {
      links.push([a, b]);
      degreeMap.set(a, (degreeMap.get(a) ?? 0) + 1);
      degreeMap.set(b, (degreeMap.get(b) ?? 0) + 1);
    }
  }

  const importanceOf = (r: RepoRecord): number => {
    const deg = degreeMap.get(r.full_name) ?? 0;
    const noteBonus = getCuratorNote(r.full_name) ? 0.55 : 0;
    return Math.log10(Math.max(r.stars, 50)) + deg * 0.45 + noteBonus;
  };

  const nodes: ConstellationNode[] = [];
  const sectors: ConstellationSector[] = [];

  if (scope === "layers") {
    const layerMap = new Map(LAYERS.map((l) => [l.id, l]));

    LAYER_ORDER.forEach((layerId, sectorIdx) => {
      const def = layerMap.get(layerId);
      const group = dataset.repos
        .filter((r) => r.layer === layerId)
        .sort((a, b) => importanceOf(b) - importanceOf(a) || b.stars - a.stars);
      const axis = degToRad(LAYER_ANGLES_DEG[layerId]);
      const short = def ? (locale === "tr" ? def.short_tr : def.short_en) : layerId;

      sectors.push({
        id: layerId,
        label: `0${LAYERS.findIndex((l) => l.id === layerId) + 1} ${short.toUpperCase()}`,
        angle: axis,
        count: group.length,
        stars: group.reduce((s, r) => s + r.stars, 0),
      });

      // Distribute repos into 3 orbital bands (inner hubs, mid ring, outer ring)
      const bandCaps = [
        Math.min(2, group.length),
        Math.min(4, Math.max(0, group.length - 2)),
        Math.max(0, group.length - 6),
      ];
      let cursor = 0;
      for (let b = 0; b < 3; b++) {
        const cap = bandCaps[b];
        if (cap <= 0) continue;
        const slice = group.slice(cursor, cursor + cap);
        cursor += cap;
        const baseR = ORBITAL_BANDS[b];
        const maxSpread = degToRad(b === 0 ? 15 : b === 1 ? 26 : 28);

        slice.forEach((repo, i) => {
          const frac = slice.length === 1 ? 0 : (i / (slice.length - 1)) * 2 - 1;
          const jitter = ((i % 2 === 0 ? 1 : -1) * 0.025 + (sectorIdx % 2 === 0 ? 0.01 : -0.01));
          const ang = axis + frac * maxSpread;
          const rad = baseR + (slice.length > 1 ? jitter : 0);
          const deg = degreeMap.get(repo.full_name) ?? 0;
          const imp = importanceOf(repo);
          nodes.push({
            id: repo.full_name,
            repo,
            x: Math.cos(ang) * rad,
            y: Math.sin(ang) * rad,
            radius: Math.max(4.5, Math.min(12.5, 4.2 + (imp - 2.4) * 1.45)),
            importance: imp,
            degree: deg,
            sectorId: layerId,
            isHub: false,
          });
        });
      }
    });
  } else {
    const orgEntries = dataset.orgs
      .map((org) => {
        const group = dataset.repos
          .filter((r) => r.org === org)
          .sort((a, b) => importanceOf(b) - importanceOf(a) || b.stars - a.stars);
        return {
          org,
          group,
          stars: group.reduce((s, r) => s + r.stars, 0),
        };
      })
      .filter((e) => e.group.length > 0)
      .sort((a, b) => b.stars - a.stars);

    orgEntries.forEach((entry, idx) => {
      // Start dominant org (google-gemini) near upper-left (-145 deg) so arcs fan cleanly
      const axis = degToRad(-145 + idx * (360 / orgEntries.length));
      const shortLabel = entry.org
        .replace("gemini-cli-extensions", "gemini-ext")
        .replace("google-github-actions", "gh-actions")
        .replace("GoogleCloudPlatform", "gcp")
        .replace("google-antigravity", "antigravity")
        .replace("google-labs-code", "labs-code")
        .toUpperCase();

      sectors.push({
        id: entry.org,
        label: shortLabel,
        angle: axis,
        count: entry.group.length,
        stars: entry.stars,
      });

      entry.group.forEach((repo, i) => {
        const n = entry.group.length;
        const t = n === 1 ? 0.35 : i / (n - 1);
        const rad = n === 1 ? 0.56 : 0.36 + t * 0.52;
        const fan = n <= 2 ? 0 : degToRad(((i % 2 === 0 ? -1 : 1) * Math.min(11, n * 1.4)));
        const ang = axis + fan;
        const deg = degreeMap.get(repo.full_name) ?? 0;
        const imp = importanceOf(repo);
        nodes.push({
          id: repo.full_name,
          repo,
          x: Math.cos(ang) * rad,
          y: Math.sin(ang) * rad,
          radius: Math.max(4.5, Math.min(12.5, 4.2 + (imp - 2.4) * 1.45)),
          importance: imp,
          degree: deg,
          sectorId: entry.org,
          isHub: false,
        });
      });
    });
  }

  // Deterministic 24-iteration minimum-distance relaxation pass (zero node collisions)
  const minDist = 0.145;
  for (let iter = 0; iter < 24; iter++) {
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i];
        const b = nodes[j];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let d = Math.hypot(dx, dy);
        if (d < 1e-5) {
          dx = 0.01;
          dy = 0.01 * ((i + j) % 2 === 0 ? 1 : -1);
          d = Math.hypot(dx, dy);
        }
        if (d < minDist) {
          const push = (minDist - d) * 0.48;
          const nx = dx / d;
          const ny = dy / d;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
        }
      }
    }
    for (const node of nodes) {
      const [cx, cy] = clampToDisk(node.x, node.y, 0.24, 0.92);
      node.x = cx;
      node.y = cy;
    }
  }

  // Mark top 12 highest-importance nodes as primary hubs
  const rankedIds = new Set(
    [...nodes]
      .sort((a, b) => b.importance - a.importance || b.repo.stars - a.repo.stars)
      .slice(0, 12)
      .map((n) => n.id)
  );
  for (const node of nodes) {
    node.isHub = rankedIds.has(node.id);
  }

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  return { nodes, nodeMap, sectors, links };
}

/**
 * Select flagship repositories for the Editorial Showcase cards of a given layer.
 * Prioritizes non-archived repos with Curator's Field Notes, then highest stars.
 */
export function getFlagshipReposForLayer(
  repos: RepoRecord[],
  layer: LayerId,
  limit = 4
): RepoRecord[] {
  return repos
    .filter((r) => r.layer === layer)
    .sort((a, b) => {
      if (Boolean(a.archived) !== Boolean(b.archived)) return a.archived ? 1 : -1;
      const aNote = getCuratorNote(a.full_name) ? 1 : 0;
      const bNote = getCuratorNote(b.full_name) ? 1 : 0;
      if (aNote !== bNote) return bNote - aNote;
      return b.stars - a.stars;
    })
    .slice(0, limit);
}
