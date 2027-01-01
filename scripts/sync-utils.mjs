export const VALID_LAYERS = new Set(["skills", "foundation", "infra", "security", "kits"]);

export const DISCOVERY_KEYWORDS = [
  "agent",
  "gemini",
  "antigravity",
  "adk",
  "a2a",
  "genkit",
  "mcp",
  "skill",
  "stitch",
  "mantis",
  "jules",
  "conductor",
  "live-api",
];

const DISCOVERY_PATTERNS = DISCOVERY_KEYWORDS.map(
  (kw) => new RegExp(`(?:^|[^a-z0-9])${kw}(?:$|[^a-z0-9])`, "i")
);

const GENERATED_CLIENT_RE =
  /^google-cloud-(php|ruby|dotnet|java|go|python|node|cpp|swift|rust)-/i;

const BOT_NAME_RE =
  /(^|[-_])(bot|copybara|renovate|dependabot|github-actions|release-please|mergify|codecov|imgbot|snyk|allcontributors)($|[-_])/i;

const GITHUB_REPO_URL_RE =
  /^https:\/\/github\.com\/[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+(\/.*)?$/;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Identify automated bot, sync, and mirror accounts so Top Contributors stays human.
 */
export function isBotLogin(login) {
  if (typeof login !== "string") return false;
  const trimmed = login.trim().toLowerCase();
  return (
    trimmed.endsWith("[bot]") ||
    BOT_NAME_RE.test(trimmed) ||
    trimmed.startsWith("google-genai-") ||
    trimmed.startsWith("google-labs-")
  );
}

/**
 * Strict allowlist for external GitHub repository/release URLs.
 */
export function isSafeGithubUrl(url) {
  return typeof url === "string" && GITHUB_REPO_URL_RE.test(url);
}

/**
 * Convert an ISO timestamp or YYYY-MM-DD string to YYYY-MM-DD.
 */
export function toDateOnly(value) {
  if (typeof value !== "string" || value.length < 10) return null;
  const slice = value.slice(0, 10);
  return DATE_RE.test(slice) ? slice : null;
}

/**
 * Calendar day difference: (dateA - dateB) in whole days.
 */
export function diffDays(dateA, dateB) {
  const msA = Date.parse(`${dateA}T00:00:00Z`);
  const msB = Date.parse(`${dateB}T00:00:00Z`);
  return Math.round((msA - msB) / 86400000);
}

/**
 * Select the best historical snapshot strictly before snapshotDate for a target window.
 */
export function pickBaselineSnapshot(sortedSnapshots, snapshotDate, targetDays, minDays, maxDays) {
  const candidates = sortedSnapshots
    .filter((snap) => snap && DATE_RE.test(snap.date) && snap.date < snapshotDate)
    .map((snap) => ({ snap, age: diffDays(snapshotDate, snap.date) }))
    .filter((entry) => entry.age >= minDays && entry.age <= maxDays);

  if (candidates.length === 0) return null;

  candidates.sort((a, b) => {
    const distA = Math.abs(a.age - targetDays);
    const distB = Math.abs(b.age - targetDays);
    return distA - distB || b.snap.date.localeCompare(a.snap.date);
  });

  return candidates[0].snap;
}

/**
 * Compute transparent 7d and 30d star deltas from persisted history snapshots.
 * Never fabricates deltas or duplicates 7d into 30d when true 30d history is absent.
 * Does NOT pre-truncate rising or release feeds so PulseView layer/org filters stay accurate.
 */
export function computeDeltas(repos, historySnapshots, snapshotDate) {
  const sorted = [...historySnapshots]
    .filter((s) => s && typeof s.date === "string" && s.stars && typeof s.stars === "object")
    .sort((a, b) => a.date.localeCompare(b.date));

  const baseline7 = pickBaselineSnapshot(sorted, snapshotDate, 7, 1, 14);
  const baseline30 = pickBaselineSnapshot(sorted, snapshotDate, 30, 14, 45);

  const enrichedRepos = repos.map((repo) => {
    const prev7 =
      baseline7 && typeof baseline7.stars[repo.full_name] === "number"
        ? baseline7.stars[repo.full_name]
        : null;
    const prev30 =
      baseline30 && typeof baseline30.stars[repo.full_name] === "number"
        ? baseline30.stars[repo.full_name]
        : null;

    return {
      ...repo,
      delta_stars_7d: prev7 !== null ? repo.stars - prev7 : null,
      delta_stars_30d: prev30 !== null ? repo.stars - prev30 : null,
    };
  });

  const buildRising = (field) =>
    enrichedRepos
      .filter((r) => typeof r[field] === "number" && r[field] > 0)
      .sort((a, b) => b[field] - a[field] || b.stars - a.stars)
      .map((r) => ({
        full_name: r.full_name,
        org: r.org,
        name: r.name,
        layer: r.layer,
        stars: r.stars,
        delta: r[field],
        pushed_at: r.pushed_at,
      }));

  const latestReleases = enrichedRepos
    .filter((r) => r.latest_release && r.latest_release.tag && r.latest_release.published_at)
    .map((r) => ({
      full_name: r.full_name,
      org: r.org,
      name: r.latest_release.name || r.latest_release.tag,
      layer: r.layer,
      tag: r.latest_release.tag,
      published_at: r.latest_release.published_at,
      url: r.latest_release.url,
    }))
    .sort(
      (a, b) =>
        b.published_at.localeCompare(a.published_at) ||
        a.full_name.localeCompare(b.full_name, "en")
    );

  const uniqueDates = new Set(sorted.map((s) => s.date));
  uniqueDates.add(snapshotDate);

  return {
    repos: enrichedRepos,
    pulse: {
      has_7d_history: baseline7 !== null,
      has_30d_history: baseline30 !== null,
      baseline_7d_date: baseline7 ? baseline7.date : null,
      baseline_30d_date: baseline30 ? baseline30.date : null,
      baseline_7d_days: baseline7 ? diffDays(snapshotDate, baseline7.date) : null,
      baseline_30d_days: baseline30 ? diffDays(snapshotDate, baseline30.date) : null,
      history_count: uniqueDates.size,
      rising_7d: buildRising("delta_stars_7d"),
      rising_30d: buildRising("delta_stars_30d"),
      latest_releases: latestReleases,
    },
  };
}

/**
 * Filter candidate repos from org discovery for high-signal Google agent relevance.
 */
export function matchesAgentDiscovery(candidate, trackedSet, snapshotDate) {
  if (!candidate || candidate.archived || candidate.private || candidate.fork) return false;
  if (!candidate.full_name || trackedSet.has(candidate.full_name)) return false;

  const stars = Number(candidate.stargazers_count ?? 0);
  if (stars < 3) return false;

  const description = String(candidate.description ?? "").trim();
  if (description.length < 12) return false;

  const name = String(candidate.name ?? "");
  if (GENERATED_CLIENT_RE.test(name)) return false;

  const pushed = toDateOnly(candidate.pushed_at);
  if (!pushed || diffDays(snapshotDate, pushed) > 180) return false;

  const haystack = [
    name,
    description,
    Array.isArray(candidate.topics) ? candidate.topics.join(" ") : "",
  ].join(" ");

  return DISCOVERY_PATTERNS.some((re) => re.test(haystack));
}

/**
 * Create a lightweight history snapshot payload for data/history/YYYY-MM-DD.json.
 */
export function createHistorySnapshot(repos, snapshotDate) {
  const stars = {};
  let totalStars = 0;
  let totalForks = 0;
  for (const r of repos) {
    stars[r.full_name] = r.stars;
    totalStars += r.stars;
    totalForks += r.forks;
  }
  return {
    date: snapshotDate,
    total_stars: totalStars,
    total_forks: totalForks,
    repo_count: repos.length,
    stars,
  };
}

/**
 * Validate a history snapshot file under data/history/YYYY-MM-DD.json.
 */
export function validateHistorySnapshot(snap, label = "history") {
  const errors = [];
  if (!snap || typeof snap !== "object") {
    return [`${label}: snapshot must be an object`];
  }
  if (!DATE_RE.test(snap.date ?? "")) {
    errors.push(`${label}: invalid date (${snap.date})`);
  }
  for (const field of ["total_stars", "total_forks", "repo_count"]) {
    if (!Number.isInteger(snap[field]) || snap[field] < 0) {
      errors.push(`${label}: ${field} must be a non-negative integer`);
    }
  }
  if (!snap.stars || typeof snap.stars !== "object" || Array.isArray(snap.stars)) {
    errors.push(`${label}: stars must be an object map`);
  } else {
    for (const [k, v] of Object.entries(snap.stars)) {
      if (!k.includes("/") || !Number.isInteger(v) || v < 0) {
        errors.push(`${label}: invalid stars entry "${k}": ${v}`);
      }
    }
  }
  return errors;
}

/**
 * Validate dataset schema, URL safety, and cross-link integrity.
 */
export function validateDataset(dataset, label = "dataset") {
  const errors = [];
  if (!dataset || typeof dataset !== "object") {
    return [`${label}: dataset must be an object`];
  }
  if (!DATE_RE.test(dataset.snapshot_date ?? "")) {
    errors.push(`${label}: invalid snapshot_date (${dataset.snapshot_date})`);
  }
  if (!Array.isArray(dataset.repos) || dataset.repos.length === 0) {
    errors.push(`${label}: repos must be a non-empty array`);
    return errors;
  }
  if (!Array.isArray(dataset.orgs) || dataset.orgs.length === 0) {
    errors.push(`${label}: orgs must be a non-empty array`);
  }
  if (!Array.isArray(dataset.ensemble_links)) {
    errors.push(`${label}: ensemble_links must be an array`);
  }

  const seen = new Set();
  let sumStars = 0;
  let sumForks = 0;
  const repoOrgs = new Set();

  for (const r of dataset.repos) {
    const id = r?.full_name || "<missing>";
    if (typeof r.full_name !== "string" || !r.full_name.includes("/")) {
      errors.push(`${label}: invalid full_name (${id})`);
    } else if (seen.has(r.full_name)) {
      errors.push(`${label}: duplicate full_name (${r.full_name})`);
    } else {
      seen.add(r.full_name);
      if (r.full_name !== `${r.org}/${r.name}`) {
        errors.push(`${label}: full_name "${r.full_name}" does not match "${r.org}/${r.name}"`);
      }
    }

    if (!VALID_LAYERS.has(r.layer)) {
      errors.push(`${label}: invalid layer "${r.layer}" on ${id}`);
    }
    if (typeof r.lang !== "string" || r.lang.trim().length === 0) {
      errors.push(`${label}: missing lang on ${id}`);
    }
    if (typeof r.license !== "string" || r.license.trim().length === 0) {
      errors.push(`${label}: missing license on ${id}`);
    }
    if (!Array.isArray(r.contributors)) {
      errors.push(`${label}: contributors must be an array on ${id}`);
    }
    if (
      typeof r.desc_en !== "string" ||
      r.desc_en.trim().length === 0 ||
      r.desc_en !== r.desc_en.trim()
    ) {
      errors.push(`${label}: desc_en missing or has leading/trailing whitespace on ${id}`);
    }
    if (
      typeof r.desc_tr !== "string" ||
      r.desc_tr.trim().length === 0 ||
      r.desc_tr !== r.desc_tr.trim()
    ) {
      errors.push(`${label}: desc_tr missing or has leading/trailing whitespace on ${id}`);
    }
    if (!isSafeGithubUrl(r.url)) {
      errors.push(`${label}: invalid GitHub url on ${id}`);
    }
    if (r.latest_release) {
      if (!isSafeGithubUrl(r.latest_release.url)) {
        errors.push(`${label}: invalid latest_release.url on ${id}`);
      }
      if (!DATE_RE.test(r.latest_release.published_at ?? "")) {
        errors.push(`${label}: invalid latest_release.published_at on ${id}`);
      }
    }
    for (const numField of ["stars", "forks", "issues"]) {
      if (!Number.isInteger(r[numField]) || r[numField] < 0) {
        errors.push(`${label}: ${numField} must be a non-negative integer on ${id}`);
      }
    }
    if (!DATE_RE.test(r.pushed_at ?? "")) {
      errors.push(`${label}: invalid pushed_at "${r.pushed_at}" on ${id}`);
    }
    sumStars += Number(r.stars) || 0;
    sumForks += Number(r.forks) || 0;
    if (r.org) repoOrgs.add(r.org);
  }

  if (Array.isArray(dataset.orgs)) {
    const orgSet = new Set(dataset.orgs);
    if (orgSet.size !== repoOrgs.size || [...repoOrgs].some((o) => !orgSet.has(o))) {
      errors.push(`${label}: dataset.orgs set does not match unique repo orgs`);
    }
  }

  const linkPairs = new Set();
  for (const pair of dataset.ensemble_links ?? []) {
    if (!Array.isArray(pair) || pair.length !== 2) {
      errors.push(`${label}: malformed ensemble_link ${JSON.stringify(pair)}`);
      continue;
    }
    const [a, b] = pair;
    if (!seen.has(a)) errors.push(`${label}: dangling ensemble_link source "${a}"`);
    if (!seen.has(b)) errors.push(`${label}: dangling ensemble_link target "${b}"`);
    if (a === b) errors.push(`${label}: self-loop ensemble_link "${a}"`);
    const key = [a, b].sort().join("<->");
    if (linkPairs.has(key)) errors.push(`${label}: duplicate ensemble_link ${key}`);
    else linkPairs.add(key);
  }

  if (Array.isArray(dataset.newly_discovered)) {
    for (const item of dataset.newly_discovered) {
      if (!isSafeGithubUrl(item?.url)) {
        errors.push(`${label}: invalid newly_discovered url on ${item?.full_name || "<missing>"}`);
      }
    }
  }

  if (dataset.stats) {
    if (dataset.stats.repos !== dataset.repos.length) {
      errors.push(
        `${label}: stats.repos (${dataset.stats.repos}) != repos.length (${dataset.repos.length})`
      );
    }
    if (dataset.stats.stars !== sumStars) {
      errors.push(`${label}: stats.stars (${dataset.stats.stars}) != sum (${sumStars})`);
    }
    if (dataset.stats.forks !== sumForks) {
      errors.push(`${label}: stats.forks (${dataset.stats.forks}) != sum (${sumForks})`);
    }
    if (dataset.stats.orgs !== repoOrgs.size) {
      errors.push(
        `${label}: stats.orgs (${dataset.stats.orgs}) != unique orgs (${repoOrgs.size})`
      );
    }
  } else {
    errors.push(`${label}: missing stats object`);
  }

  return errors;
}
