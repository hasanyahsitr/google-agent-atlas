import { describe, expect, it } from "vitest";
import seedData from "../../data/seed-repos.json";
import { LAYERS } from "../data/layers";
import type { AtlasDataset } from "../types/atlas";
import {
  buildLayerStations,
  buildOrgStations,
  modIndex,
  wrappedDelta,
} from "./arch-math";

const dataset = seedData as unknown as AtlasDataset;

describe("arch-math stations", () => {
  it("wraps modular indices and shortest deltas cleanly across loop boundary", () => {
    expect(modIndex(-1, 5)).toBe(4);
    expect(modIndex(6, 5)).toBe(1);
    expect(modIndex(0, 0)).toBe(0);
    expect(wrappedDelta(4, 0, 5)).toBe(-1);
    expect(wrappedDelta(0, 4, 5)).toBe(1);
    expect(wrappedDelta(2, 2, 5)).toBe(0);
  });

  it("builds 5 layer stations covering all 44 repos with localized shortTitle", () => {
    const en = buildLayerStations(dataset.repos, LAYERS, "en");
    const tr = buildLayerStations(dataset.repos, LAYERS, "tr");
    expect(en).toHaveLength(5);
    expect(en.reduce((s, st) => s + st.count, 0)).toBe(44);
    expect(tr.find((s) => s.id === "security")?.shortTitle).toBe("Güvenlik");
    expect(tr.find((s) => s.id === "foundation")?.shortTitle).toBe("Temel");
  });

  it("builds 12 org stations sorted by stars with accurate singular/plural copy", () => {
    const stations = buildOrgStations(dataset.repos, dataset.orgs, "en");
    expect(stations).toHaveLength(12);
    expect(stations[0].stars).toBeGreaterThanOrEqual(stations[1].stars);
    expect(stations.reduce((s, st) => s + st.count, 0)).toBe(44);
    const firebase = stations.find((s) => s.id === "firebase");
    expect(firebase?.subtitle).toContain("1 official repo ");
    expect(firebase?.orgUrl).toBe("https://github.com/firebase");
  });
});
