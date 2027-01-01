import { execFile } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import {
  computeDeltas,
  createHistorySnapshot,
  isBotLogin,
  matchesAgentDiscovery,
  toDateOnly,
  validateDataset,
} from "./sync-utils.mjs";

const execFileAsync = promisify(execFile);

const rootDir = path.resolve(import.meta.dirname, "..");
const dataDir = path.join(rootDir, "data");
const historyDir = path.join(dataDir, "history");
const seedPath = path.join(dataDir, "seed-repos.json");
const latestPath = path.join(dataDir, "latest.json");

const args = new Set(process.argv.slice(2));
const dryRun = args.has("--dry-run");
const seedOnly = args.has("--seed-only");
const skipDiscover = args.has("--skip-discover");
const hasToken = Boolean(process.env.GITHUB_TOKEN);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function computeRetryDelayMs(res, attempt) {
  const retryAfter = res.headers.get("retry-after");
  if (retryAfter) {
    const secs = Number(retryAfter);
    if (Number.isFinite(secs) && secs > 0) {
      return Math.min(65000, Math.max(1500, Math.ceil(secs * 1000)));
    }
  }
  const reset = res.headers.get("x-ratelimit-reset");
  if (reset) {
    const resetMs = Number(reset) * 1000 - Date.now();
    if (Number.isFinite(resetMs) && resetMs > 0) {
      return Math.min(65000, Math.max(1500, Math.ceil(resetMs) + 500));
    }
  }
  return 1500 * (attempt + 1);
}

/**
 * Fetch JSON from GitHub REST API.
 * Uses GITHUB_TOKEN + fetch in GitHub Actions, falling back to `gh api` locally.
 * Handles 204/404/202, rate-limit headers, timeouts, and transient 5xx/network retries.
 */
async function githubGet(endpoint, attempt = 0) {
  const clean = endpoint.replace(/^\/+/, "");
  if (hasToken) {
    let res;
    try {
      res = await fetch(`https://api.github.com/${clean}`, {
        headers: {
          Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
          Accept: "application/vnd.github+json",
          "User-Agent": "google-agent-atlas-sync/1.0",
          "X-GitHub-Api-Version": "2022-11-28",
        },
        signal: AbortSignal.timeout(15000),
      });
    } catch (err) {
      if (attempt < 2) {
        await sleep(1500 * (attempt + 1));
        return githubGet(clean, attempt + 1);
      }
      throw new Error(`GitHub API network error on ${clean}: ${err.message}`);
    }

    if (res.status === 204) return { status: 204, data: null };
    if (res.status === 404) return { status: 404, data: null };
    if (res.status === 202) return { status: 202, data: null };

    const isRateLimit =
      res.status === 429 ||
      (res.status === 403 &&
        (res.headers.get("x-ratelimit-remaining") === "0" || res.headers.has("retry-after")));

    if (isRateLimit) {
      if (attempt < 2) {
        const waitMs = computeRetryDelayMs(res, attempt);
        await sleep(waitMs);
        return githubGet(clean, attempt + 1);
      }
      throw new Error(`GitHub API rate limit ${res.status} on ${clean}`);
    }

    if (res.status >= 500 && attempt < 2) {
      await sleep(1500 * (attempt + 1));
      return githubGet(clean, attempt + 1);
    }

    if (!res.ok) {
      throw new Error(`GitHub API HTTP ${res.status} on ${clean}`);
    }

    const text = await res.text();
    if (!text.trim()) return { status: 204, data: null };
    return { status: res.status, data: JSON.parse(text) };
  }

  try {
    const { stdout } = await execFileAsync(
      "gh",
      ["api", "-H", "Accept: application/vnd.github+json", clean],
      { maxBuffer: 8 * 1024 * 1024, timeout: 20000 }
    );
    const trimmed = stdout.trim();
    if (!trimmed) return { status: 204, data: null };
    return { status: 200, data: JSON.parse(trimmed) };
  } catch (err) {
    const stderr = String(err?.stderr ?? "");
    const stdout = String(err?.stdout ?? "");
    if (stderr.includes("HTTP 404") || stdout.includes('"status":"404"')) {
      return { status: 404, data: null };
    }
    if (stderr.includes("HTTP 202")) {
      return { status: 202, data: null };
    }
    if ((stderr.includes("HTTP 429") || stderr.includes("rate limit") || stderr.includes("HTTP 5")) && attempt < 1) {
      await sleep(1800);
      return githubGet(clean, attempt + 1);
    }
    throw new Error(`gh api failed on ${clean}: ${stderr.trim() || err.message}`);
  }
}

async function runPool(items, limit, worker) {
  const results = new Array(items.length);
  let nextIdx = 0;

  async function next() {
    while (nextIdx < items.length) {
      const i = nextIdx++;
      results[i] = await worker(items[i], i);
    }
  }

  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, next));
  return results;
}

function loadHistorySnapshots() {
  if (!existsSync(historyDir)) return [];
  const snapshots = [];
  for (const file of readdirSync(historyDir).sort()) {
    if (!file.endsWith(".json")) continue;
    try {
      const parsed = JSON.parse(readFileSync(path.join(historyDir, file), "utf8"));
      snapshots.push(parsed);
    } catch {
      console.warn(`[sync-data] Skipping unreadable history file: ${file}`);
    }
  }
  return snapshots;
}

function buildStats(repos) {
  const orgs = Array.from(new Set(repos.map((r) => r.org))).sort((a, b) => a.localeCompare(b, "en"));
  return {
    orgs,
    stats: {
      repos: repos.length,
      stars: repos.reduce((s, r) => s + r.stars, 0),
      forks: repos.reduce((s, r) => s + r.forks, 0),
      orgs: orgs.length,
    },
  };
}

function stripGeneratedAt(dataset) {
  if (!dataset || typeof dataset !== "object") return null;
  const { generated_at: _ignored, ...rest } = dataset;
  return JSON.stringify(rest);
}

async function main() {
  const basePath = existsSync(latestPath) ? latestPath : seedPath;
  const baseDataset = JSON.parse(readFileSync(basePath, "utf8"));
  const snapshotDate = new Date().toISOString().slice(0, 10);
  const generatedAt = new Date().toISOString();

  console.log(
    `[sync-data] Source: ${path.basename(basePath)} | Date: ${snapshotDate} | Mode: ${
      seedOnly ? "seed-only" : hasToken ? "GITHUB_TOKEN" : "gh api"
    }${dryRun ? " (dry-run)" : ""}`
  );

  let updatedRepos = baseDataset.repos;
  let newlyDiscovered = Array.isArray(baseDataset.newly_discovered)
    ? baseDataset.newly_discovered
    : [];

  if (!seedOnly) {
    let failedCount = 0;
    let releasesFound = 0;

    updatedRepos = await runPool(baseDataset.repos, 4, async (prev) => {
      try {
        const repoRes = await githubGet(`repos/${prev.full_name}`);
        if (repoRes.status === 404 || !repoRes.data) {
          console.warn(`[sync-data] Repo not found (keeping previous): ${prev.full_name}`);
          return prev;
        }
        const meta = repoRes.data;

        let latestRelease = prev.latest_release ?? null;
        try {
          const relRes = await githubGet(`repos/${prev.full_name}/releases/latest`);
          if (relRes.status === 200 && relRes.data && relRes.data.tag_name) {
            const published = toDateOnly(relRes.data.published_at) ?? snapshotDate;
            latestRelease = {
              tag: String(relRes.data.tag_name),
              name: String(relRes.data.name || relRes.data.tag_name).trim(),
              published_at: published,
              url: String(relRes.data.html_url || `${prev.url}/releases/latest`),
            };
            releasesFound++;
          } else if (relRes.status === 404) {
            latestRelease = null;
          }
          // On HTTP 202 (still computing) or 204, keep previous latestRelease intact.
        } catch (err) {
          console.warn(`[sync-data] Release fetch skipped for ${prev.full_name}: ${err.message}`);
        }

        let contributors = prev.contributors;
        try {
          const cRes = await githubGet(`repos/${prev.full_name}/contributors?per_page=20`);
          if (cRes.status === 200 && Array.isArray(cRes.data) && cRes.data.length > 0) {
            const humans = cRes.data.filter(
              (c) => c && c.type !== "Bot" && !isBotLogin(String(c.login || ""))
            );
            const chosen = humans.length > 0 ? humans.slice(0, 3) : cRes.data.slice(0, 3);
            contributors = chosen.map((c) => ({
              login: String(c.login),
              commits: Number(c.contributions) || 0,
            }));
          }
        } catch (err) {
          console.warn(
            `[sync-data] Contributors fetch skipped for ${prev.full_name}: ${err.message}`
          );
        }

        const licenseSpdx =
          meta.license?.spdx_id && meta.license.spdx_id !== "NOASSERTION"
            ? String(meta.license.spdx_id)
            : prev.license;

        return {
          full_name: prev.full_name,
          org: prev.org,
          name: prev.name,
          layer: prev.layer,
          desc_tr: prev.desc_tr.trim(),
          desc_en: prev.desc_en.trim(),
          stars: Number(meta.stargazers_count ?? prev.stars),
          forks: Number(meta.forks_count ?? prev.forks),
          issues: Number(meta.open_issues_count ?? prev.issues),
          lang: meta.language ? String(meta.language) : prev.lang || "Multi",
          license: licenseSpdx,
          pushed_at: toDateOnly(meta.pushed_at) ?? prev.pushed_at,
          created_at: toDateOnly(meta.created_at) ?? prev.created_at,
          archived: Boolean(meta.archived),
          topics: Array.isArray(meta.topics)
            ? meta.topics.slice(0, 8).map(String)
            : prev.topics ?? [],
          url: String(meta.html_url || prev.url),
          contributors,
          latest_release: latestRelease,
        };
      } catch (err) {
        failedCount++;
        console.warn(`[sync-data] Failed syncing ${prev.full_name}, keeping previous: ${err.message}`);
        return prev;
      }
    });

    console.log(
      `[sync-data] Synced ${updatedRepos.length} repos (${releasesFound} releases found, ${failedCount} fallbacks)`
    );

    if (failedCount > Math.floor(baseDataset.repos.length * 0.5)) {
      throw new Error(`Too many repo sync failures (${failedCount}/${baseDataset.repos.length})`);
    }

    if (!skipDiscover) {
      const trackedSet = new Set(updatedRepos.map((r) => r.full_name));
      const discovered = [];
      let discoverySucceeded = 0;

      await runPool(baseDataset.orgs, 3, async (org) => {
        try {
          const res = await githubGet(`orgs/${org}/repos?sort=created&direction=desc&per_page=30`);
          if (res.status !== 200 || !Array.isArray(res.data)) return;
          discoverySucceeded++;
          for (const candidate of res.data) {
            if (matchesAgentDiscovery(candidate, trackedSet, snapshotDate)) {
              discovered.push({
                full_name: String(candidate.full_name),
                org: String(candidate.owner?.login || org),
                name: String(candidate.name),
                description: String(candidate.description || "").trim(),
                stars: Number(candidate.stargazers_count || 0),
                lang: candidate.language ? String(candidate.language) : "Multi",
                pushed_at: toDateOnly(candidate.pushed_at) ?? snapshotDate,
                created_at: toDateOnly(candidate.created_at) ?? snapshotDate,
                url: String(candidate.html_url),
              });
            }
          }
        } catch (err) {
          console.warn(`[sync-data] Discovery skipped for org ${org}: ${err.message}`);
        }
      });

      if (discoverySucceeded > 0) {
        const dedup = new Map();
        for (const item of discovered) {
          if (!dedup.has(item.full_name)) dedup.set(item.full_name, item);
        }
        newlyDiscovered = Array.from(dedup.values())
          .sort((a, b) => b.stars - a.stars || b.created_at.localeCompare(a.created_at))
          .slice(0, 12);

        console.log(
          `[sync-data] Discovered ${newlyDiscovered.length} high-signal agent repos across ${discoverySucceeded}/${baseDataset.orgs.length} orgs`
        );
      } else {
        console.warn("[sync-data] All org discovery calls failed; keeping previous newly_discovered.");
      }
    }
  } else {
    updatedRepos = baseDataset.repos.map((r) => ({
      ...r,
      latest_release: r.latest_release ?? null,
    }));
  }

  const historySnapshots = loadHistorySnapshots();
  const { repos: reposWithDeltas, pulse } = computeDeltas(
    updatedRepos,
    historySnapshots,
    snapshotDate
  );
  const { orgs, stats } = buildStats(reposWithDeltas);

  const output = {
    snapshot_date: snapshotDate,
    generated_at: generatedAt,
    stats,
    orgs,
    repos: reposWithDeltas,
    ensemble_links: baseDataset.ensemble_links,
    newly_discovered: newlyDiscovered,
    pulse,
  };

  const errors = validateDataset(output, "latest.json");
  if (errors.length > 0) {
    throw new Error(`Validation failed:\n${errors.map((e) => `  - ${e}`).join("\n")}`);
  }

  const historySnapshot = createHistorySnapshot(reposWithDeltas, snapshotDate);
  const historyPath = path.join(historyDir, `${snapshotDate}.json`);

  console.log(
    `[sync-data] Summary: ${stats.repos} repos · ${stats.orgs} orgs · ${stats.stars.toLocaleString(
      "en-US"
    )} stars · ${stats.forks.toLocaleString("en-US")} forks · ${pulse.latest_releases.length} releases · history=${pulse.history_count}`
  );

  if (dryRun) {
    console.log("[sync-data] Dry-run complete. No files written.");
    return;
  }

  mkdirSync(historyDir, { recursive: true });

  const latestChanged =
    !existsSync(latestPath) ||
    stripGeneratedAt(output) !== stripGeneratedAt(baseDataset);
  const historyJson = `${JSON.stringify(historySnapshot, null, 2)}\n`;
  const historyChanged =
    !existsSync(historyPath) || readFileSync(historyPath, "utf8") !== historyJson;

  if (!latestChanged && !historyChanged) {
    console.log("[sync-data] No semantic changes detected — keeping existing files untouched.");
    return;
  }

  if (latestChanged) {
    writeFileSync(latestPath, `${JSON.stringify(output, null, 2)}\n`, "utf8");
  }
  if (historyChanged) {
    writeFileSync(historyPath, historyJson, "utf8");
  }
  console.log(
    `[sync-data] Wrote ${[latestChanged && "data/latest.json", historyChanged && path.relative(rootDir, historyPath)].filter(Boolean).join(" and ")}`
  );
}

main().catch((err) => {
  console.error(`[sync-data] ERROR: ${err.message}`);
  process.exit(1);
});
