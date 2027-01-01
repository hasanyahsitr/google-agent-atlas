import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const rootDir = path.resolve(import.meta.dirname, "..");
const latestPath = path.join(rootDir, "data", "latest.json");
const manifestPath = path.join(rootDir, "data", "catalog", "manifest.json");
const digestsDir = path.join(rootDir, "data", "digests");
const dryRun = process.argv.includes("--dry-run");

const latest = JSON.parse(readFileSync(latestPath, "utf8"));
const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, "utf8")) : null;
const date = latest.snapshot_date || new Date().toISOString().slice(0, 10);

const rising = (latest.pulse?.rising_7d || []).slice(0, 5);
const releases = (latest.pulse?.latest_releases || []).slice(0, 6);
const topActive = [...latest.repos]
  .sort((a, b) => b.pushed_at.localeCompare(a.pushed_at) || b.stars - a.stars)
  .slice(0, 5);

const lines = [
  `# This Week in AI Skill Atlas — ${date}`,
  "",
  `> Automated open ecosystem digest curated by **Hasan Yahşi (@hasanyahsitr)** · https://atlas.hasanyahsi.com`,
  "",
  "## Snapshot Overview",
  "",
];

if (manifest) {
  lines.push(
    `- **AI Skill Tree:** **${manifest.stats.disciplines}** disciplines · **${manifest.stats.skills}** skills · **${manifest.stats.resources.toLocaleString("en-US")}** verified free resources`,
    `- **Official SKILL.md:** ${manifest.stats.official_skills} skills (Google, Anthropic, OpenAI)`,
    `- **Resource Mix:** ${manifest.stats.kinds.course} courses · ${manifest.stats.kinds.docs} docs · ${manifest.stats.kinds.skill} SKILL.md · ${manifest.stats.kinds.repo} repos · ${manifest.stats.kinds.paper} papers`
  );
}
lines.push(
  `- **Tracked Official Google Repos:** **${latest.stats.repos}** across **${latest.stats.orgs}** orgs · **${latest.stats.stars.toLocaleString("en-US")}** stars · **${latest.stats.forks.toLocaleString("en-US")}** forks`,
  ""
);

lines.push("## Rising Official Google Repos (7d)");
lines.push("");
if (rising.length > 0) {
  for (const r of rising) {
    lines.push(`- [**${r.full_name}**](https://github.com/${r.full_name}) — \`+${r.delta}\` stars (total ${r.stars.toLocaleString("en-US")})`);
  }
} else {
  lines.push(`_Delta history accumulating since baseline snapshot ${date}. Most recently active leaders:_`);
  for (const r of topActive) {
    lines.push(`- [**${r.full_name}**](https://github.com/${r.full_name}) — ${r.stars.toLocaleString("en-US")}★ (pushed ${r.pushed_at})`);
  }
}

lines.push("", "## Notable Recent Releases", "");
if (releases.length > 0) {
  for (const rel of releases) {
    lines.push(`- **${rel.full_name}** [\`${rel.tag}\`](${rel.url}) — ${rel.published_at}`);
  }
} else {
  lines.push("_No tagged releases recorded in this window._");
}

lines.push(
  "",
  "---",
  "",
  "Explore the interactive horizon wheel, 3-ring tool stack, and Learning Path Builder at **https://atlas.hasanyahsi.com**."
);

const md = `${lines.join("\n")}\n`;
if (dryRun) {
  console.log(md);
} else {
  mkdirSync(digestsDir, { recursive: true });
  const outPath = path.join(digestsDir, `${date}.md`);
  writeFileSync(outPath, md, "utf8");
  console.log(`[generate-weekly-digest] Wrote data/digests/${date}.md (${lines.length} lines)`);
}
