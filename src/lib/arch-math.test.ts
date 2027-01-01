import { describe, expect, it } from "vitest";
import manifestData from "../../data/catalog/manifest.json";
import seedData from "../../data/seed-repos.json";
import { LAYERS } from "../data/layers";
import type { AtlasDataset, CatalogManifest } from "../types/atlas";
import {
  buildDisciplineStations,
  buildLayerStations,
  buildOrgStations,
  modIndex,
  wrappedDelta,
} from "./arch-math";

const dataset = seedData as unknown as AtlasDataset;
const manifest = manifestData as unknown as CatalogManifest;

describe("arch-math stations", () => {
  it("wraps modular indices and shortest deltas cleanly across loop boundary", () => {
    expect(modIndex(-1, 5)).toBe(4);
    expect(modIndex(6, 5)).toBe(1);
    expect(modIndex(0, 0)).toBe(0);
    expect(wrappedDelta(4, 0, 5)).toBe(-1);
    expect(wrappedDelta(0, 4, 5)).toBe(1);
    expect(wrappedDelta(2, 2, 5)).toBe(0);
  });

  it("builds 5 layer stations covering all seeded repos with localized shortTitle", () => {
    const en = buildLayerStations(dataset.repos, LAYERS, "en");
    const tr = buildLayerStations(dataset.repos, LAYERS, "tr");
    expect(en).toHaveLength(5);
    expect(dataset.repos.length).toBeGreaterThanOrEqual(56);
    expect(en.reduce((s, st) => s + st.count, 0)).toBe(dataset.repos.length);
    expect(tr.find((s) => s.id === "security")?.shortTitle).toBe("Güvenlik");
    expect(tr.find((s) => s.id === "foundation")?.shortTitle).toBe("Temel");
  });

  it("builds 12 org stations sorted by stars with accurate singular/plural copy", () => {
    const stations = buildOrgStations(dataset.repos, dataset.orgs, "en");
    expect(stations).toHaveLength(12);
    expect(stations[0].stars).toBeGreaterThanOrEqual(stations[1].stars);
    expect(stations.reduce((s, st) => s + st.count, 0)).toBe(dataset.repos.length);
    const firebase = stations.find((s) => s.id === "firebase");
    expect(firebase?.subtitle).toContain("1 official repo ");
    expect(firebase?.orgUrl).toBe("https://github.com/firebase");
  });

  it("builds 16 discipline stations covering all 72 skills", () => {
    const en = buildDisciplineStations(manifest, "en");
    const tr = buildDisciplineStations(manifest, "tr");
    expect(en).toHaveLength(16);
    expect(tr).toHaveLength(16);
    const totalSkills = manifest.disciplines.reduce((s, d) => s + d.skills.length, 0);
    expect(totalSkills).toBe(72);
    expect(en.every((st) => st.count > 0 && st.discipline)).toBe(true);
  });
});
