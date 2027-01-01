import { describe, expect, it } from "vitest";
import seedData from "../../data/seed-repos.json";
import { LAYERS } from "../data/layers";
import type { AtlasDataset } from "../types/atlas";
import {
  ZENITH_ANGLE,
  buildLayerStations,
  buildOrgStations,
  edgeFadeAlpha,
  findNearestStation,
  normalizeAngle,
  rotationForStation,
  shortestAngleDelta,
} from "./arch-math";

const dataset = seedData as unknown as AtlasDataset;

describe("arch-math stations", () => {
  it("normalizes angles into [-PI, PI] and computes shortest delta", () => {
    expect(normalizeAngle(Math.PI * 3)).toBeCloseTo(-Math.PI, 4);
    expect(normalizeAngle(-Math.PI * 2.5)).toBeCloseTo(-Math.PI / 2, 4);
    expect(shortestAngleDelta(Math.PI - 0.1, -Math.PI + 0.1)).toBeCloseTo(0.2, 4);
    expect(shortestAngleDelta(-Math.PI + 0.1, Math.PI - 0.1)).toBeCloseTo(-0.2, 4);
  });

  it("builds 5 layer stations covering all 44 repos", () => {
    const stations = buildLayerStations(dataset.repos, LAYERS, "en");
    expect(stations).toHaveLength(5);
    expect(stations.reduce((s, st) => s + st.count, 0)).toBe(44);
    for (const st of stations) {
      const rot = rotationForStation(st);
      expect(findNearestStation(rot, stations)?.id).toBe(st.id);
    }
  });

  it("builds 12 org stations sorted by stars covering all 44 repos", () => {
    const stations = buildOrgStations(dataset.repos, dataset.orgs, "en");
    expect(stations).toHaveLength(12);
    expect(stations[0].stars).toBeGreaterThanOrEqual(stations[1].stars);
    expect(stations.reduce((s, st) => s + st.count, 0)).toBe(44);
    const target = stations[5];
    const rot = rotationForStation(target);
    expect(findNearestStation(rot, stations)?.id).toBe(target.id);
  });

  it("fades alpha smoothly to zero past the visible horizon span", () => {
    expect(edgeFadeAlpha(ZENITH_ANGLE)).toBe(1);
    expect(edgeFadeAlpha(ZENITH_ANGLE + 0.2)).toBeGreaterThan(0.7);
    expect(edgeFadeAlpha(ZENITH_ANGLE + 1.2)).toBe(0);
  });
});
