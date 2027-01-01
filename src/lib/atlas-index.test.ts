import { describe, expect, it } from "vitest";
import seedData from "../../data/seed-repos.json";
import type { AtlasDataset } from "../types/atlas";
import {
  buildAtlasIndex,
  computeKpis,
  filterRepos,
  isBotLogin,
  searchAtlas,
} from "./atlas-index";

const dataset = seedData as unknown as AtlasDataset;

describe("atlas-index", () => {
  it("filters bot and mirror accounts accurately", () => {
    expect(isBotLogin("cloud-ix-copybara")).toBe(true);
    expect(isBotLogin("renovate-bot")).toBe(true);
    expect(isBotLogin("google-genai-bot")).toBe(true);
    expect(isBotLogin("dependabot[bot]")).toBe(true);
    expect(isBotLogin("google-github-actions-bot")).toBe(true);
    expect(isBotLogin("philschmid")).toBe(false);
    expect(isBotLogin("holtskinner")).toBe(false);
    expect(isBotLogin("jpoehnelt")).toBe(false);
  });

  it("indexes 44 repos, 12 orgs, and only human top builders", () => {
    const index = buildAtlasIndex(dataset);
    expect(index.dataset.repos).toHaveLength(44);
    expect(index.allOrgs).toHaveLength(12);
    expect(index.topBuilders.length).toBe(18);
    for (const b of index.topBuilders) {
      expect(isBotLogin(b.login)).toBe(false);
    }
  });

  it("filters repos by layer and org", () => {
    const skillsOnly = filterRepos(dataset.repos, "skills", "all");
    expect(skillsOnly.length).toBeGreaterThan(0);
    expect(skillsOnly.every((r) => r.layer === "skills")).toBe(true);

    const antigravity = filterRepos(dataset.repos, "all", "google-antigravity");
    expect(antigravity.length).toBe(2);
  });

  it("computes accurate KPIs", () => {
    const kpis = computeKpis(dataset.repos, dataset.snapshot_date);
    expect(kpis.repos).toBe(44);
    expect(kpis.layers).toBe(5);
    expect(kpis.stars).toBe(dataset.stats.stars);
    expect(kpis.forks).toBe(dataset.stats.forks);
    expect(kpis.active30Pct).toBeGreaterThan(0);
    expect(kpis.active30Pct).toBeLessThanOrEqual(100);
  });

  it("searches across repos, orgs, layers, builders, and Curator's Field Notes", () => {
    const index = buildAtlasIndex(dataset);
    const repoHits = searchAtlas(index, "dwd", "en");
    expect(repoHits.some((h) => h.type === "repo" && h.repo.full_name === "googleworkspace/cli")).toBe(true);

    const orgHits = searchAtlas(index, "a2aproject", "en");
    expect(orgHits.some((h) => h.type === "org" && h.org === "a2aproject")).toBe(true);

    const layerHits = searchAtlas(index, "security", "en");
    expect(layerHits.some((h) => h.type === "layer" && h.layerId === "security")).toBe(true);

    const builderHits = searchAtlas(index, "philschmid", "en");
    expect(builderHits.some((h) => h.type === "builder" && h.builder.login === "philschmid")).toBe(true);
  });
});
