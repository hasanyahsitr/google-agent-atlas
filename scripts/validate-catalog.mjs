import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { isHttpsUrl } from "./harvest-classifier.mjs";

const rootDir = path.resolve(import.meta.dirname, "..");
const catalogDir = path.join(rootDir, "data", "catalog");
const manifestPath = path.join(catalogDir, "manifest.json");
const searchPath = path.join(catalogDir, "search-index.json");
const discDir = path.join(catalogDir, "disciplines");

const errors = [];

if (!existsSync(manifestPath)) {
  console.error("[validate-catalog] MISSING data/catalog/manifest.json");
  process.exit(1);
}
if (!existsSync(searchPath)) {
  console.error("[validate-catalog] MISSING data/catalog/search-index.json");
  process.exit(1);
}

const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
const searchTuples = JSON.parse(readFileSync(searchPath, "utf8"));

if (manifest.disciplines?.length !== 16) {
  errors.push(`Expected 16 disciplines, got ${manifest.disciplines?.length}`);
}

const allSkillIds = new Set();
const emptySkills = [];
let totalFromManifest = 0;

for (const d of manifest.disciplines || []) {
  totalFromManifest += d.resource_count || 0;
  for (const s of d.skills || []) {
    if (allSkillIds.has(s.id)) errors.push(`Duplicate skill id: ${s.id}`);
    allSkillIds.add(s.id);
    if (!s.resource_count || s.resource_count < 1) {
      emptySkills.push(`${d.id}/${s.id}`);
    }
  }
}

if (allSkillIds.size !== 72) {
  errors.push(`Expected 72 skills, got ${allSkillIds.size}`);
}
if (emptySkills.length > 0) {
  errors.push(`Empty skills (${emptySkills.length}): ${emptySkills.join(", ")}`);
}

const shardFiles = existsSync(discDir)
  ? readdirSync(discDir).filter((f) => f.endsWith(".json")).sort()
  : [];

if (shardFiles.length !== 16) {
  errors.push(`Expected 16 discipline shards, got ${shardFiles.length}`);
}

let shardResourceSum = 0;
const seenIds = new Set();
let badUrls = 0;

for (const d of manifest.disciplines || []) {
  const sp = path.join(discDir, `${d.id}.json`);
  if (!existsSync(sp)) {
    errors.push(`Missing shard file: data/catalog/disciplines/${d.id}.json`);
    continue;
  }
  const shard = JSON.parse(readFileSync(sp, "utf8"));
  if (shard.resources.length !== d.resource_count) {
    errors.push(`Count mismatch for ${d.id}: manifest=${d.resource_count}, shard=${shard.resources.length}`);
  }
  shardResourceSum += shard.resources.length;
  for (const r of shard.resources) {
    if (seenIds.has(r.id)) errors.push(`Duplicate resource id across shards: ${r.id}`);
    seenIds.add(r.id);
    if (!isHttpsUrl(r.url)) badUrls++;
  }
}

if (badUrls > 0) errors.push(`Found ${badUrls} non-https URLs in catalog shards`);
if (shardResourceSum !== manifest.stats.resources) {
  errors.push(`Manifest total (${manifest.stats.resources}) != shard sum (${shardResourceSum})`);
}
if (totalFromManifest !== manifest.stats.resources) {
  errors.push(`Discipline counts sum (${totalFromManifest}) != stats.resources (${manifest.stats.resources})`);
}
if (searchTuples.length !== manifest.stats.resources) {
  errors.push(`search-index.json (${searchTuples.length}) != stats.resources (${manifest.stats.resources})`);
}
if (manifest.stats.resources < 3000) {
  errors.push(`Resource count too low: ${manifest.stats.resources} (< 3000)`);
}

if (errors.length > 0) {
  for (const e of errors) console.error(`[validate-catalog] ${e}`);
  process.exit(1);
}

console.log(
  `[validate-catalog] OK (${manifest.disciplines.length} disciplines, ${allSkillIds.size} skills, ` +
    `${manifest.stats.resources} unique resources, ${manifest.stats.official_skills} official SKILL.md, ` +
    `${manifest.stats.featured_tools || manifest.stats.flagship_tools} flagship tools, 0 bad URLs)`
);
