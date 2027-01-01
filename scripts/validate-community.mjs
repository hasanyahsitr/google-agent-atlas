import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const rootDir = path.resolve(import.meta.dirname, "..");
const registryPath = path.join(rootDir, "data", "community-repos.json");
const latestPath = path.join(rootDir, "data", "latest.json");

const OSI_LICENSES = new Set([
  "MIT",
  "Apache-2.0",
  "BSD-3-Clause",
  "BSD-2-Clause",
  "ISC",
  "MPL-2.0",
  "LGPL-3.0",
  "GPL-3.0",
  "GPL-3.0-only",
  "AGPL-3.0",
  "Unlicense",
]);

const VALID_LAYERS = new Set(["skills", "foundation", "infra", "security", "kits"]);
const VALID_ECOS = new Set(["google", "claude", "openai", "open"]);
const GH_REPO_URL_RE = /^https:\/\/github\.com\/[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/;

export function validateCommunityRegistry(registry, officialSet = new Set()) {
  const errors = [];
  if (!registry || registry.schema_version !== 1) {
    errors.push("schema_version must be 1");
  }
  if (!Array.isArray(registry?.entries)) {
    errors.push("entries must be an array");
    return errors;
  }

  const seen = new Set();
  for (let i = 0; i < registry.entries.length; i++) {
    const e = registry.entries[i];
    const tag = `entries[${i}] (${e?.full_name || "unknown"})`;

    if (!e?.full_name || !/^[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/.test(e.full_name)) {
      errors.push(`${tag}: invalid full_name (expected owner/repo)`);
      continue;
    }
    const low = e.full_name.toLowerCase();
    if (seen.has(low)) errors.push(`${tag}: duplicate entry`);
    seen.add(low);

    if (officialSet.has(low)) {
      errors.push(`${tag}: already present in official data/latest.json`);
    }
    if (!GH_REPO_URL_RE.test(e.url || "")) {
      errors.push(`${tag}: url must match https://github.com/owner/repo`);
    }
    if (!OSI_LICENSES.has(e.license || "")) {
      errors.push(`${tag}: license '${e.license}' is not in the OSI allowlist`);
    }
    if (!VALID_LAYERS.has(e.layer || "")) {
      errors.push(`${tag}: layer must be one of ${Array.from(VALID_LAYERS).join(", ")}`);
    }
    if (e.ecosystem && !VALID_ECOS.has(e.ecosystem)) {
      errors.push(`${tag}: ecosystem must be one of ${Array.from(VALID_ECOS).join(", ")}`);
    }
    if (!e.desc_en || String(e.desc_en).trim().length < 15) {
      errors.push(`${tag}: desc_en must be at least 15 characters`);
    }
    if (!e.desc_tr || String(e.desc_tr).trim().length < 15) {
      errors.push(`${tag}: desc_tr must be at least 15 characters`);
    }
    if (e.archived === true) {
      errors.push(`${tag}: archived repositories are not accepted`);
    }
  }
  return errors;
}

async function runLiveChecks(entries) {
  const errors = [];
  for (const e of entries) {
    const headers = { "User-Agent": "ai-skill-atlas-community-validator/1.0" };
    if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
    const res = await fetch(`https://api.github.com/repos/${e.full_name}`, { headers, signal: AbortSignal.timeout(15000) });
    if (!res.ok) {
      errors.push(`${e.full_name}: GitHub API returned HTTP ${res.status}`);
      continue;
    }
    const meta = await res.json();
    if (meta.archived) errors.push(`${e.full_name}: repository is archived on GitHub`);
    if (meta.disabled) errors.push(`${e.full_name}: repository is disabled on GitHub`);
  }
  return errors;
}

async function main() {
  if (!existsSync(registryPath)) {
    console.error("[validate-community] MISSING data/community-repos.json");
    process.exit(1);
  }
  const registry = JSON.parse(readFileSync(registryPath, "utf8"));
  const officialSet = new Set();
  if (existsSync(latestPath)) {
    const latest = JSON.parse(readFileSync(latestPath, "utf8"));
    for (const r of latest.repos || []) officialSet.add(r.full_name.toLowerCase());
  }
  const errors = validateCommunityRegistry(registry, officialSet);
  if (process.argv.includes("--live") && registry.entries.length > 0 && errors.length === 0) {
    errors.push(...(await runLiveChecks(registry.entries)));
  }
  if (errors.length > 0) {
    for (const err of errors) console.error(`[validate-community] ${err}`);
    process.exit(1);
  }
  console.log(`[validate-community] OK data/community-repos.json (${registry.entries.length} verified entries)`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => {
    console.error("[validate-community] Fatal:", err);
    process.exit(1);
  });
}
