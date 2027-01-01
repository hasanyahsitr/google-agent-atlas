import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { computeDeltas, matchesAgentDiscovery, validateDataset } from "./sync-utils.mjs";

const rootDir = path.resolve(import.meta.dirname, "..");
const seed = JSON.parse(readFileSync(path.join(rootDir, "data/seed-repos.json"), "utf8"));

describe("sync-utils", () => {
  it("validates seed-repos.json with zero errors", () => {
    expect(validateDataset(seed, "seed-repos.json")).toEqual([]);
  });

  it("flags dangling ensemble_links and whitespace errors", () => {
    const broken = structuredClone(seed);
    broken.ensemble_links.push(["google/skills", "missing/repo"]);
    broken.repos[0].desc_en = " leading space";
    const errors = validateDataset(broken, "broken");
    expect(errors.some((e) => e.includes("dangling ensemble_link"))).toBe(true);
    expect(errors.some((e) => e.includes("leading/trailing whitespace"))).toBe(true);
  });

  it("returns null deltas on Day 1 baseline without fabricating data", () => {
    const result = computeDeltas(seed.repos, [], "2027-01-01");
    expect(result.pulse.has_7d_history).toBe(false);
    expect(result.pulse.has_30d_history).toBe(false);
    expect(result.pulse.rising_7d).toHaveLength(0);
    expect(result.repos[0].delta_stars_7d).toBeNull();
    expect(result.repos[0].delta_stars_30d).toBeNull();
  });

  it("computes accurate 7d and 30d star deltas from history snapshots", () => {
    const repos = [
      {
        full_name: "google/adk-python",
        org: "google",
        name: "adk-python",
        layer: "foundation",
        stars: 23000,
        forks: 4600,
        pushed_at: "2027-01-10",
        latest_release: {
          tag: "v1.0.0",
          name: "v1.0.0",
          published_at: "2027-01-08",
          url: "https://github.com/google/adk-python/releases/tag/v1.0.0",
        },
      },
      {
        full_name: "google/new-repo",
        org: "google",
        name: "new-repo",
        layer: "kits",
        stars: 50,
        forks: 2,
        pushed_at: "2027-01-10",
      },
    ];
    const history = [
      { date: "2026-12-11", stars: { "google/adk-python": 21500 } },
      { date: "2027-01-03", stars: { "google/adk-python": 22600 } },
    ];
    const res = computeDeltas(repos, history, "2027-01-10");
    expect(res.pulse.has_7d_history).toBe(true);
    expect(res.pulse.has_30d_history).toBe(true);
    expect(res.repos[0].delta_stars_7d).toBe(400);
    expect(res.repos[0].delta_stars_30d).toBe(1500);
    expect(res.repos[1].delta_stars_7d).toBeNull();
    expect(res.pulse.rising_7d[0].delta).toBe(400);
    expect(res.pulse.latest_releases[0].tag).toBe("v1.0.0");
  });

  it("filters discovery candidates properly", () => {
    const tracked = new Set(["google/skills"]);
    expect(
      matchesAgentDiscovery(
        {
          full_name: "google/agent-evals",
          name: "agent-evals",
          description: "Evaluation harness for Gemini agents",
          archived: false,
          private: false,
          fork: false,
          pushed_at: "2026-12-20T00:00:00Z",
          topics: [],
        },
        tracked,
        "2027-01-01"
      )
    ).toBe(true);

    expect(
      matchesAgentDiscovery(
        {
          full_name: "google/old-agent",
          name: "old-agent",
          description: "Gemini agent",
          archived: false,
          private: false,
          fork: false,
          pushed_at: "2025-01-01T00:00:00Z",
        },
        tracked,
        "2027-01-01"
      )
    ).toBe(false);
  });
});
