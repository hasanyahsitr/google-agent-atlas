import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  computeDeltas,
  isBotLogin,
  isSafeGithubUrl,
  matchesAgentDiscovery,
  validateDataset,
  validateHistorySnapshot,
} from "./sync-utils.mjs";

const rootDir = path.resolve(import.meta.dirname, "..");
const seed = JSON.parse(readFileSync(path.join(rootDir, "data/seed-repos.json"), "utf8"));

describe("sync-utils", () => {
  it("validates seed-repos.json and history snapshot with zero errors", () => {
    expect(validateDataset(seed, "seed-repos.json")).toEqual([]);
    const history = JSON.parse(readFileSync(path.join(rootDir, "data/history/2027-01-01.json"), "utf8"));
    expect(validateHistorySnapshot(history, "2027-01-01.json")).toEqual([]);
  });

  it("flags dangling links, self-loops, duplicates, unsafe URLs, and whitespace", () => {
    const broken = structuredClone(seed);
    broken.ensemble_links.push(["google/skills", "missing/repo"]);
    broken.ensemble_links.push(["google/skills", "google/skills"]);
    broken.ensemble_links.push([...broken.ensemble_links[0]]);
    broken.repos[0].desc_en = " leading space";
    broken.repos[0].latest_release = {
      tag: "v1.0.0",
      name: "v1.0.0",
      published_at: "2027-01-01",
      url: "javascript:alert(1)",
    };
    const errors = validateDataset(broken, "broken");
    expect(errors.some((e) => e.includes("dangling ensemble_link"))).toBe(true);
    expect(errors.some((e) => e.includes("self-loop ensemble_link"))).toBe(true);
    expect(errors.some((e) => e.includes("duplicate ensemble_link"))).toBe(true);
    expect(errors.some((e) => e.includes("leading/trailing whitespace"))).toBe(true);
    expect(errors.some((e) => e.includes("invalid latest_release.url"))).toBe(true);
  });

  it("detects bots and validates GitHub URLs strictly", () => {
    expect(isBotLogin("dependabot[bot]")).toBe(true);
    expect(isBotLogin("release-please[bot]")).toBe(true);
    expect(isBotLogin("cloud-ix-copybara")).toBe(true);
    expect(isBotLogin("google-genai-bot")).toBe(true);
    expect(isBotLogin("philschmid")).toBe(false);

    expect(isSafeGithubUrl("https://github.com/google/adk-python/releases/tag/v1.0")).toBe(true);
    expect(isSafeGithubUrl("https://evil.example/google/adk-python")).toBe(false);
    expect(isSafeGithubUrl("javascript:alert(1)")).toBe(false);
  });

  it("returns null deltas on Day 1 baseline and avoids duplicating 7d into 30d", () => {
    const day1 = computeDeltas(seed.repos, [], "2027-01-01");
    expect(day1.pulse.has_7d_history).toBe(false);
    expect(day1.pulse.has_30d_history).toBe(false);
    expect(day1.pulse.baseline_7d_days).toBeNull();
    expect(day1.repos[0].delta_stars_7d).toBeNull();

    const day9 = computeDeltas(
      [{ ...seed.repos[0], stars: seed.repos[0].stars + 100 }],
      [{ date: "2027-01-01", stars: { [seed.repos[0].full_name]: seed.repos[0].stars } }],
      "2027-01-09"
    );
    expect(day9.pulse.has_7d_history).toBe(true);
    expect(day9.pulse.baseline_7d_days).toBe(8);
    expect(day9.pulse.has_30d_history).toBe(false);
    expect(day9.repos[0].delta_stars_30d).toBeNull();
  });

  it("computes un-truncated rising and release feeds from history snapshots", () => {
    const repos = Array.from({ length: 20 }, (_, i) => ({
      full_name: `google/repo-${i}`,
      org: "google",
      name: `repo-${i}`,
      layer: i % 2 === 0 ? "skills" : "foundation",
      stars: 1000 + i * 10,
      forks: 10,
      pushed_at: "2027-01-10",
      latest_release: {
        tag: `v1.${i}.0`,
        name: `v1.${i}.0`,
        published_at: "2027-01-08",
        url: `https://github.com/google/repo-${i}/releases/tag/v1.${i}.0`,
      },
    }));
    const history = [
      {
        date: "2027-01-03",
        stars: Object.fromEntries(repos.map((r) => [r.full_name, r.stars - 10])),
      },
    ];
    const res = computeDeltas(repos, history, "2027-01-10");
    expect(res.pulse.latest_releases).toHaveLength(20);
    expect(res.pulse.rising_7d).toHaveLength(20);
  });

  it("filters discovery candidates with word boundaries, stars, description, and client exclusion", () => {
    const tracked = new Set(["google/skills"]);
    expect(
      matchesAgentDiscovery(
        {
          full_name: "google/agent-evals",
          name: "agent-evals",
          description: "Evaluation harness for Gemini agents",
          stargazers_count: 25,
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

    // Rejects substring false positive ("icmp" contains "mcp"), low stars, and generated clients
    expect(
      matchesAgentDiscovery(
        {
          full_name: "google/icmp-tools",
          name: "icmp-tools",
          description: "Simple icmp network packet utility",
          stargazers_count: 50,
          archived: false,
          private: false,
          fork: false,
          pushed_at: "2026-12-20T00:00:00Z",
        },
        tracked,
        "2027-01-01"
      )
    ).toBe(false);

    expect(
      matchesAgentDiscovery(
        {
          full_name: "google/tiny-agent",
          name: "tiny-agent",
          description: "Gemini agent experiment",
          stargazers_count: 1,
          archived: false,
          private: false,
          fork: false,
          pushed_at: "2026-12-20T00:00:00Z",
        },
        tracked,
        "2027-01-01"
      )
    ).toBe(false);

    expect(
      matchesAgentDiscovery(
        {
          full_name: "googleapis/google-cloud-swift-agent",
          name: "google-cloud-swift-agent",
          description: "Auto-generated Swift client library for agent API",
          stargazers_count: 12,
          archived: false,
          private: false,
          fork: false,
          pushed_at: "2026-12-20T00:00:00Z",
        },
        tracked,
        "2027-01-01"
      )
    ).toBe(false);
  });
});
