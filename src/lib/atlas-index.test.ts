import { describe, expect, it } from "vitest";
import manifestData from "../../data/catalog/manifest.json";
import seedData from "../../data/seed-repos.json";
import { daysSince, formatCompact } from "../data/i18n";
import type { AtlasDataset, CatalogManifest } from "../types/atlas";
import {
  buildAtlasIndex,
  computeKpis,
  filterByRecency,
  filterRepos,
  foldSearch,
  isBotLogin,
  safeExternalUrl,
  safeGithubUrl,
  searchAtlas,
  sortPulseRepos,
  sortStackRepos,
} from "./atlas-index";

const dataset = seedData as unknown as AtlasDataset;
const manifest = manifestData as unknown as CatalogManifest;

describe("atlas-index", () => {
  it("filters bot and mirror accounts accurately", () => {
    expect(isBotLogin("cloud-ix-copybara")).toBe(true);
    expect(isBotLogin("renovate-bot")).toBe(true);
    expect(isBotLogin("google-genai-bot")).toBe(true);
    expect(isBotLogin("dependabot[bot]")).toBe(true);
    expect(isBotLogin("release-please[bot]")).toBe(true);
    expect(isBotLogin("philschmid")).toBe(false);
    expect(isBotLogin("holtskinner")).toBe(false);
    expect(isBotLogin("jpoehnelt")).toBe(false);
  });

  it("allows only valid GitHub URLs and https external URLs", () => {
    expect(safeGithubUrl("https://github.com/google/adk-python")).toBe(
      "https://github.com/google/adk-python"
    );
    expect(safeGithubUrl("javascript:alert(1)")).toBe(
      "https://github.com/hasanyahsitr/google-agent-atlas"
    );
    expect(safeExternalUrl("https://arxiv.org/abs/2501.00001")).toBe(
      "https://arxiv.org/abs/2501.00001"
    );
    expect(safeExternalUrl("http://insecure.example.com")).toBe(
      "https://github.com/hasanyahsitr/google-agent-atlas"
    );
    expect(safeExternalUrl("javascript:alert(1)")).toBe(
      "https://github.com/hasanyahsitr/google-agent-atlas"
    );
  });

  it("folds Turkish characters accurately for search", () => {
    expect(foldSearch("İnceleme, CI & Güvenlik")).toContain("inceleme");
    expect(foldSearch("İnceleme, CI & Güvenlik")).toContain("guvenlik");
    expect(foldSearch("İş Akışı")).toContain("is akisi");
  });

  it("indexes all seeded repos, merges featured_tools, 12 orgs, and only human top builders", () => {
    const index = buildAtlasIndex(dataset, manifest.featured_tools);
    expect(index.dataset.repos).toHaveLength(dataset.repos.length);
    expect(index.dataset.repos.length).toBeGreaterThanOrEqual(56);
    expect(index.allTools.length).toBeGreaterThan(dataset.repos.length);
    expect(index.toolMap.has("anthropics/claude-code")).toBe(true);
    expect(index.allOrgs).toHaveLength(12);
    expect(index.allLangs).toContain("Rust");
    expect(index.topBuilders.length).toBe(18);
    for (const b of index.topBuilders) {
      expect(isBotLogin(b.login)).toBe(false);
    }
  });

  it("filters by layer, org, and recency and sorts stack/pulse repos deterministically", () => {
    const skillsOnly = filterRepos(dataset.repos, "skills", "all");
    expect(skillsOnly.every((r) => r.layer === "skills")).toBe(true);

    const recent7 = filterByRecency(dataset.repos, "7", dataset.snapshot_date);
    expect(recent7.every((r) => daysSince(r.pushed_at, dataset.snapshot_date) <= 7)).toBe(true);

    const byName = sortStackRepos(skillsOnly, "name");
    expect(byName[0].name.localeCompare(byName[1].name, "en")).toBeLessThanOrEqual(0);

    const withDelta = dataset.repos.slice(0, 3).map((r, idx) => ({
      ...r,
      delta_stars_7d: idx === 2 ? 500 : null,
    }));
    const sortedDelta = sortPulseRepos(withDelta, "delta7");
    expect(sortedDelta[0].full_name).toBe(withDelta[2].full_name);
  });

  it("computes KPIs and formats compact numbers per locale", () => {
    const kpis = computeKpis(dataset.repos, dataset.snapshot_date);
    expect(kpis.repos).toBe(dataset.repos.length);
    expect(kpis.layers).toBe(5);
    expect(kpis.stars).toBe(dataset.stats.stars);
    expect(formatCompact(22900, "en")).toBe("22.9K");
    expect(formatCompact(22900, "tr")).toBe("22,9K");
  });

  it("searches Turkish İ/ü terms and Curator's Field Notes", () => {
    const index = buildAtlasIndex(dataset, manifest.featured_tools);
    expect(
      searchAtlas(index, "dwd", "en").some(
        (h) => h.type === "repo" && h.repo.full_name === "googleworkspace/cli"
      )
    ).toBe(true);
    expect(
      searchAtlas(index, "inceleme", "tr").some(
        (h) => h.type === "layer" && h.layerId === "security"
      )
    ).toBe(true);
    expect(
      searchAtlas(index, "guvenlik", "tr").some(
        (h) => h.type === "layer" && h.layerId === "security"
      )
    ).toBe(true);
    expect(
      searchAtlas(index, "philschmid", "en").some(
        (h) => h.type === "builder" && h.builder.login === "philschmid"
      )
    ).toBe(true);
  });
});
