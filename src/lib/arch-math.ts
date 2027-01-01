import type { LayerDefinition, LayerId, RepoRecord } from "../types/atlas";

export const ZENITH_ANGLE = -Math.PI / 2; // 12 o'clock top crest

/**
 * Wrap any angle in radians into [-PI, PI].
 */
export function normalizeAngle(rad: number): number {
  let a = (rad + Math.PI) % (Math.PI * 2);
  if (a < 0) a += Math.PI * 2;
  return a - Math.PI;
}

/**
 * Shortest signed angular delta needed to rotate from `from` to `to`.
 */
export function shortestAngleDelta(from: number, to: number): number {
  return normalizeAngle(to - from);
}

export interface ArchRepoNode {
  repo: RepoRecord;
  baseAngle: number;
  layerId: LayerId;
}

export interface ArchLayerArc {
  layer: LayerDefinition;
  startAngle: number;
  endAngle: number;
  midAngle: number;
  count: number;
}

export interface ArchLayout {
  nodes: ArchRepoNode[];
  layerArcs: ArchLayerArc[];
  nodeMap: Map<string, ArchRepoNode>;
}

/**
 * Assign every repository a deterministic canonical angle around a full 360-degree
 * orbital wheel grouped by the 5 architectural layers (sorted by stars inside each layer).
 * Rotating the wheel brings any layer smoothly to the glowing zenith crest at -PI/2.
 */
export function computeArchLayout(
  repos: RepoRecord[],
  layers: LayerDefinition[],
  gapRad = 0.095
): ArchLayout {
  const totalRepos = repos.length;
  const activeLayers = layers.filter((l) => repos.some((r) => r.layer === l.id));
  if (totalRepos === 0 || activeLayers.length === 0) {
    return { nodes: [], layerArcs: [], nodeMap: new Map() };
  }

  const totalGap = gapRad * activeLayers.length;
  const availRad = Math.PI * 2 - totalGap;
  const nodes: ArchRepoNode[] = [];
  const layerArcs: ArchLayerArc[] = [];
  const nodeMap = new Map<string, ArchRepoNode>();

  // Start at -PI/2 centered on the first layer's mid-angle later via caller or directly from top
  let cursor = -Math.PI;
  for (const layer of activeLayers) {
    const group = repos
      .filter((r) => r.layer === layer.id)
      .sort((a, b) => b.stars - a.stars);
    const span = availRad * (group.length / totalRepos);
    const startAngle = cursor;
    const endAngle = cursor + span;
    const midAngle = startAngle + span / 2;

    layerArcs.push({
      layer,
      startAngle,
      endAngle,
      midAngle,
      count: group.length,
    });

    group.forEach((repo, i) => {
      const baseAngle =
        group.length === 1
          ? midAngle
          : startAngle + (i + 0.5) * (span / group.length);
      const node: ArchRepoNode = { repo, baseAngle, layerId: layer.id };
      nodes.push(node);
      nodeMap.set(repo.full_name, node);
    });

    cursor = endAngle + gapRad;
  }

  return { nodes, layerArcs, nodeMap };
}

/**
 * Determine which layer arc sits closest to the glowing 12-o'clock zenith crest.
 */
export function getApexLayer(
  rotationRad: number,
  layerArcs: ArchLayerArc[]
): ArchLayerArc | null {
  if (layerArcs.length === 0) return null;
  let best = layerArcs[0];
  let bestDist = Infinity;
  for (const arc of layerArcs) {
    const screenAngle = arc.midAngle + rotationRad;
    const dist = Math.abs(shortestAngleDelta(screenAngle, ZENITH_ANGLE));
    if (dist < bestDist) {
      bestDist = dist;
      best = arc;
    }
  }
  return best;
}

/**
 * Compute smooth alpha fade near left and right cosmic horizon edges.
 */
export function edgeFadeAlpha(screenAngle: number, halfSpan = Math.PI * 0.36): number {
  const dist = Math.abs(shortestAngleDelta(screenAngle, ZENITH_ANGLE));
  if (dist >= halfSpan) return 0;
  const ratio = dist / halfSpan;
  return Math.max(0, Math.min(1, 1 - Math.pow(ratio, 2.3)));
}

/**
 * Compute target rotation so a specific layer's mid-angle sits directly at the zenith.
 */
export function rotationForLayer(layerId: LayerId, layerArcs: ArchLayerArc[]): number {
  const found = layerArcs.find((a) => a.layer.id === layerId);
  if (!found) return 0;
  return ZENITH_ANGLE - found.midAngle;
}
