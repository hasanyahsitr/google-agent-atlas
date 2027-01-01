import { describe, expect, it } from "vitest";
import seedData from "../../data/seed-repos.json";
import { LAYERS } from "../data/layers";
import type { AtlasDataset } from "../types/atlas";
import {
  ZENITH_ANGLE,
  computeArchLayout,
  edgeFadeAlpha,
  getApexLayer,
  normalizeAngle,
  rotationForLayer,
  shortestAngleDelta,
} from "./arch-math";

const dataset = seedData as unknown as AtlasDataset;

describe("arch-math", () => {
  it("normalizes angles into [-PI, PI] and computes shortest delta", () => {
    expect(normalizeAngle(Math.PI * 3)).toBeCloseTo(-Math.PI, 4);
    expect(normalizeAngle(-Math.PI * 2.5)).toBeCloseTo(-Math.PI / 2, 4);
    expect(shortestAngleDelta(Math.PI - 0.1, -Math.PI + 0.1)).toBeCloseTo(0.2, 4);
    expect(shortestAngleDelta(-Math.PI + 0.1, Math.PI - 0.1)).toBeCloseTo(-0.2, 4);
  });

  it("maps all 44 repos across 5 ordered layer arcs", () => {
    const layout = computeArchLayout(dataset.repos, LAYERS);
    expect(layout.nodes).toHaveLength(44);
    expect(layout.layerArcs).toHaveLength(5);
    expect(layout.nodeMap.size).toBe(44);
    const total = layout.layerArcs.reduce((s, a) => s + a.count, 0);
    expect(total).toBe(44);
  });

  it("rotates any chosen layer precisely to the zenith crest", () => {
    const layout = computeArchLayout(dataset.repos, LAYERS);
    for (const layer of LAYERS) {
      const rot = rotationForLayer(layer.id, layout.layerArcs);
      const apex = getApexLayer(rot, layout.layerArcs);
      expect(apex?.layer.id).toBe(layer.id);
      const dist = Math.abs(shortestAngleDelta(apex!.midAngle + rot, ZENITH_ANGLE));
      expect(dist).toBeLessThan(0.0001);
    }
  });

  it("attenuates edge alpha smoothly to zero outside the visible horizon span", () => {
    expect(edgeFadeAlpha(ZENITH_ANGLE)).toBe(1);
    expect(edgeFadeAlpha(ZENITH_ANGLE + Math.PI * 0.2)).toBeGreaterThan(0.5);
    expect(edgeFadeAlpha(ZENITH_ANGLE + Math.PI * 0.45)).toBe(0);
  });
});
