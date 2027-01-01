import { execFile } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import {
  cleanText,
  createSkillClassifier,
  detectEcosystem,
  detectLevel,
  isHttpsUrl,
  normalizeDedupeKey,
  parseArxivAtom,
  parseSkillFrontmatter,
  shouldSkipRepo,
} from "./harvest-classifier.mjs";

const execFileAsync = promisify(execFile);
const rootDir = path.resolve(import.meta.dirname, "..");
const taxonomyPath = path.join(rootDir, "scripts", "data", "taxonomy.json");
const curatedPath = path.join(rootDir, "scripts", "data", "curated-learning.json");
const flagshipPath = path.join(rootDir, "scripts", "data", "flagship-tools.json");
const latestPath = path.join(rootDir, "data", "latest.json");
const outDir = path.join(rootDir, "data", "catalog");
const discOutDir = path.join(outDir, "disciplines");

const args = new Set(process.argv.slice(2));
const skipArxiv = args.has("--skip-arxiv");
const skipSearch = args.has("--skip-search");
const hasToken = Boolean(process.env.GITHUB_TOKEN);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const OFFICIAL_SKILL_REPOS = [
  { repo: "google/skills", ecosystem: "google", skillId: "google-official-skills", disciplineId: "agent-skills-protocols", installPrefix: "npx skills add google/skills --skill " },
  { repo: "google-gemini/gemini-skills", ecosystem: "google", skillId: "google-official-skills", disciplineId: "agent-skills-protocols", installPrefix: "npx skills add google-gemini/gemini-skills --skill " },
  { repo: "firebase/agent-skills", ecosystem: "google", skillId: "google-official-skills", disciplineId: "agent-skills-protocols", installPrefix: "npx skills add firebase/agent-skills --skill " },
  { repo: "google-labs-code/stitch-skills", ecosystem: "google", skillId: "google-official-skills", disciplineId: "agent-skills-protocols", installPrefix: "npx skills add google-labs-code/stitch-skills --skill " },
  { repo: "anthropics/skills", ecosystem: "claude", skillId: "claude-codex-skills", disciplineId: "agent-skills-protocols", installPrefix: "npx skills add anthropics/skills --skill " },
  { repo: "openai/skills", ecosystem: "openai", skillId: "claude-codex-skills", disciplineId: "agent-skills-protocols", installPrefix: "gh repo clone openai/skills # " },
];

async function githubGet(endpoint, attempt = 0) {
  const clean = endpoint.replace(/^\/+/, "");
  if (hasToken) {
    try {
      const res = await fetch(`https://api.github.com/${clean}`, {
        headers: {
          Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
          Accept: "application/vnd.github+json",
          "User-Agent": "ai-skill-atlas-harvester/1.0",
          "X-GitHub-Api-Version": "2022-11-28",
        },
        signal: AbortSignal.timeout(20000),
      });
      if (res.status === 404 || res.status === 204) return null;
      if ((res.status === 403 || res.status === 429) && attempt < 3) {
        const retryAfter = Number(res.headers.get("retry-after") || 0);
        const waitMs = retryAfter > 0 ? retryAfter * 1000 : 12000 * (attempt + 1);
        console.warn(`[harvest] Rate limit ${res.status} on ${clean}, waiting ${waitMs}ms...`);
        await sleep(waitMs);
        return githubGet(clean, attempt + 1);
      }
      if (!res.ok) throw new Error(`HTTP ${res.status} on ${clean}`);
      return await res.json();
    } catch (err) {
      if (attempt < 2) {
        await sleep(2500 * (attempt + 1));
        return githubGet(clean, attempt + 1);
      }
      console.warn(`[harvest] Failed ${clean}: ${err.message}`);
      return null;
    }
  }

  try {
    const { stdout } = await execFileAsync("gh", ["api", clean], {
      maxBuffer: 16 * 1024 * 1024,
      timeout: 25000,
    });
    return stdout.trim() ? JSON.parse(stdout) : null;
  } catch (err) {
    const msg = String(err.stderr || err.message || "");
    if (/404|Not Found/i.test(msg)) return null;
    if ((/403|429|rate limit|secondary/i.test(msg)) && attempt < 3) {
      const waitMs = 15000 * (attempt + 1);
      console.warn(`[harvest] gh rate limit on ${clean}, waiting ${waitMs}ms...`);
      await sleep(waitMs);
      return githubGet(clean, attempt + 1);
    }
    if (attempt < 1) {
      await sleep(2500);
      return githubGet(clean, attempt + 1);
    }
    console.warn(`[harvest] gh failed ${clean}: ${msg.slice(0, 140)}`);
    return null;
  }
}

async function fetchRawText(url, attempt = 0) {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "ai-skill-atlas-harvester/1.0 (+https://atlas.hasanyahsi.com)" },
      signal: AbortSignal.timeout(15000),
    });
    if (res.status === 404) return null;
    if ((res.status === 429 || res.status >= 500) && attempt < 2) {
      await sleep(1500 * (attempt + 1));
      return fetchRawText(url, attempt + 1);
    }
    if (!res.ok) return null;
    return await res.text();
  } catch {
    if (attempt < 1) {
      await sleep(1200);
      return fetchRawText(url, attempt + 1);
    }
    return null;
  }
}

async function mapConcurrent(items, concurrency, fn) {
  const out = new Array(items.length);
  let cursor = 0;
  async function worker() {
    while (cursor < items.length) {
      const i = cursor++;
      out[i] = await fn(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker));
  return out;
}

async function harvestOfficialSkills(classify) {
  const results = [];
  for (const cfg of OFFICIAL_SKILL_REPOS) {
    const repoMeta = await githubGet(`repos/${cfg.repo}`);
    const defaultBranch = repoMeta?.default_branch || "main";
    const tree = await githubGet(`repos/${cfg.repo}/git/trees/${defaultBranch}?recursive=1`);
    if (!tree?.tree) {
      console.warn(`[harvest] No git tree for ${cfg.repo}`);
      continue;
    }
    const skillFiles = tree.tree
      .filter((item) => item.type === "blob" && item.path.endsWith("SKILL.md"))
      .map((item) => item.path);
    console.log(`[harvest] ${cfg.repo}: found ${skillFiles.length} SKILL.md files (branch=${defaultBranch})`);

    const fetched = await mapConcurrent(skillFiles, 12, async (filePath) => {
      const rawUrl = `https://raw.githubusercontent.com/${cfg.repo}/${defaultBranch}/${filePath
        .split("/")
        .map(encodeURIComponent)
        .join("/")}`;
      const md = await fetchRawText(rawUrl);
      const folder = path.posix.dirname(filePath);
      const slug = path.posix.basename(folder) || cfg.repo.split("/")[1];
      const { name, description } = parseSkillFrontmatter(md || "", slug);
      const blobUrl = `https://github.com/${cfg.repo}/blob/${defaultBranch}/${filePath}`;
      const safeName = /^[a-zA-Z0-9._-]+$/.test(name) ? name : slug;
      const installCmd = `${cfg.installPrefix}${safeName}`;

      // Keep official Google/Claude/OpenAI SKILL.md indexed under skills discipline primarily,
      // but let specific high-signal domains surface where obvious? Keep predictable under skillId!
      void classify;
      return {
        id: `skill:${cfg.repo}:${folder}`,
        title: name,
        url: blobUrl,
        kind: "skill",
        ecosystem: cfg.ecosystem,
        discipline_id: cfg.disciplineId,
        skill_id: cfg.skillId,
        level: detectLevel("skill", `${name} ${description}`),
        provider: cfg.repo,
        summary: description || `Official Agent Skill from ${cfg.repo}.`,
        install: installCmd,
        stars: repoMeta?.stargazers_count || undefined,
        featured: true,
      };
    });

    for (const item of fetched) {
      if (item && isHttpsUrl(item.url)) results.push(item);
    }
  }
  return results;
}

async function harvestFlagshipTools(flagshipCfg) {
  console.log(`[harvest] Fetching live metadata for ${flagshipCfg.tools.length} flagship multi-vendor tools...`);
  const fetched = await mapConcurrent(flagshipCfg.tools, 8, async (t) => {
    const meta = await githubGet(`repos/${t.full_name}`);
    const [org, name] = t.full_name.split("/");
    return {
      full_name: t.full_name,
      org,
      name,
      layer: t.layer,
      ecosystem: t.ecosystem,
      monogram: t.monogram,
      install: t.install,
      docsUrl: t.docsUrl || undefined,
      desc_en: t.desc_en,
      desc_tr: t.desc_tr,
      note_en: t.note_en || undefined,
      note_tr: t.note_tr || undefined,
      stars: meta?.stargazers_count ?? 0,
      forks: meta?.forks_count ?? 0,
      issues: meta?.open_issues_count ?? 0,
      lang: meta?.language || "Multi",
      license: meta?.license?.spdx_id || "Custom",
      pushed_at: meta?.pushed_at ? meta.pushed_at.slice(0, 10) : "2026-12-01",
      topics: Array.isArray(meta?.topics) ? meta.topics.slice(0, 8) : [],
      url: `https://github.com/${t.full_name}`,
    };
  });
  return fetched.filter((t) => t && t.stars >= 0);
}

async function harvestGithubSearch(taxonomy, classify) {
  if (skipSearch) return [];
  const collected = [];
  const seen = new Set();
  let queryCount = 0;

  for (const disc of taxonomy.disciplines) {
    for (const rawQ of disc.github_queries || []) {
      queryCount++;
      const encoded = encodeURIComponent(rawQ);
      const data = await githubGet(`search/repositories?q=${encoded}&sort=stars&order=desc&per_page=100`);
      const items = data?.items || [];
      let added = 0;
      for (const repo of items) {
        if (shouldSkipRepo(repo)) continue;
        const key = repo.full_name.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);

        const summary = cleanText(repo.description || `${repo.full_name} open-source repository.`, 220);
        const topics = Array.isArray(repo.topics) ? repo.topics.slice(0, 6) : [];
        const text = `${repo.full_name} ${summary} ${topics.join(" ")}`;
        const mapped = classify({ text, hintDisciplineId: disc.id });
        const ecosystem = detectEcosystem(text, repo.html_url);

        collected.push({
          id: `gh:${repo.full_name}`,
          title: repo.full_name,
          url: repo.html_url,
          kind: "repo",
          ecosystem,
          discipline_id: mapped.disciplineId,
          skill_id: mapped.skillId,
          level: detectLevel("repo", text, repo.stargazers_count || 0),
          provider: repo.owner?.login || repo.full_name.split("/")[0],
          summary,
          stars: repo.stargazers_count || 0,
          lang: repo.language || "Multi",
          pushed_at: repo.pushed_at ? repo.pushed_at.slice(0, 10) : "",
          topics,
          featured: (repo.stargazers_count || 0) >= 15000,
        });
        added++;
      }
      console.log(`[harvest] GH search #${queryCount} [${disc.id}]: +${added}/${items.length} (${rawQ.slice(0, 48)})`);
      // Stay comfortably under 30 req/min GitHub search limit
      await sleep(2250);
    }
  }
  return collected;
}

async function harvestArxiv(taxonomy, classify) {
  if (skipArxiv) return [];
  const collected = [];
  const seen = new Set();
  let queryCount = 0;

  for (const disc of taxonomy.disciplines) {
    if (!disc.arxiv_query) continue;
    queryCount++;
    const url = `https://export.arxiv.org/api/query?search_query=${disc.arxiv_query}&sortBy=submittedDate&sortOrder=descending&max_results=85`;
    let xml = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch(url, {
          headers: {
            "User-Agent": "ai-skill-atlas-harvester/1.0 (https://atlas.hasanyahsi.com; mailto:hasanyahsi.tr@gmail.com)",
          },
          signal: AbortSignal.timeout(25000),
        });
        if (res.ok) {
          xml = await res.text();
          break;
        }
        console.warn(`[harvest] arXiv HTTP ${res.status} for ${disc.id}, retrying...`);
      } catch (err) {
        console.warn(`[harvest] arXiv err for ${disc.id}: ${err.message}`);
      }
      await sleep(4000);
    }

    const entries = parseArxivAtom(xml || "");
    let added = 0;
    for (const p of entries) {
      if (seen.has(p.arxivId)) continue;
      seen.add(p.arxivId);
      const text = `${p.title} ${p.summary}`;
      const mapped = classify({ text, hintDisciplineId: disc.id });
      const ecosystem = detectEcosystem(text, p.url);
      collected.push({
        id: `arxiv:${p.arxivId}`,
        title: p.title,
        url: p.url,
        kind: "paper",
        ecosystem,
        discipline_id: mapped.disciplineId,
        skill_id: mapped.skillId,
        level: "advanced",
        provider: p.authors ? `arXiv · ${p.authors}` : "arXiv",
        summary: p.summary,
        year: p.year,
        pushed_at: p.published_at,
        featured: false,
      });
      added++;
    }
    console.log(`[harvest] arXiv #${queryCount} [${disc.id}]: +${added}/${entries.length}`);
    await sleep(3100);
  }
  return collected;
}

function qualityScore(r) {
  let s = 0;
  if (r.featured) s += 1_000_000;
  if (r.kind === "course") s += 500_000;
  else if (r.kind === "docs") s += 350_000;
  else if (r.kind === "skill") s += 250_000;
  if (typeof r.stars === "number") s += Math.min(r.stars, 240_000);
  if (typeof r.year === "number") s += r.year * 10;
  if (r.pushed_at) s += Number(r.pushed_at.slice(0, 4)) * 5;
  return s;
}

async function main() {
  const taxonomy = JSON.parse(readFileSync(taxonomyPath, "utf8"));
  const curated = JSON.parse(readFileSync(curatedPath, "utf8"));
  const flagshipCfg = JSON.parse(readFileSync(flagshipPath, "utf8"));
  const latest = JSON.parse(readFileSync(latestPath, "utf8"));
  const classify = createSkillClassifier(taxonomy);

  const skillMeta = new Map();
  for (const d of taxonomy.disciplines) {
    for (const s of d.skills) {
      skillMeta.set(s.id, { discId: d.id, skill: s });
    }
  }

  console.log(`[harvest] Starting AI Skill Atlas multi-source harvest (mode=${hasToken ? "GITHUB_TOKEN" : "gh api"})...`);

  // 1. Curated free courses, university lectures & official docs
  const curatedResources = curated.entries
    .filter((e) => isHttpsUrl(e.url) && skillMeta.has(e.skill_id))
    .map((e) => ({
      id: e.id,
      title: cleanText(e.title, 120),
      url: e.url,
      kind: e.kind,
      ecosystem: e.ecosystem,
      discipline_id: skillMeta.get(e.skill_id).discId,
      skill_id: e.skill_id,
      level: e.level || "beginner",
      provider: e.provider,
      summary: cleanText(e.summary, 220),
      featured: Boolean(e.featured),
    }));
  console.log(`[harvest] Curated learning resources: ${curatedResources.length}`);

  // 2. Official 56 Google repos from data/latest.json
  const googleRepoResources = latest.repos.map((r) => {
    const text = `${r.full_name} ${r.desc_en} ${(r.topics || []).join(" ")} ${r.layer}`;
    const mapped = classify({ text });
    return {
      id: `gh:${r.full_name}`,
      title: r.full_name,
      url: r.url,
      kind: "repo",
      ecosystem: "google",
      discipline_id: mapped.disciplineId,
      skill_id: mapped.skillId,
      level: detectLevel("repo", text, r.stars),
      provider: r.org,
      summary: cleanText(r.desc_en, 220),
      stars: r.stars,
      lang: r.lang,
      pushed_at: r.pushed_at,
      topics: r.topics || [],
      featured: true,
    };
  });

  // 3. Flagship multi-vendor tools (live GitHub API)
  const flagshipTools = await harvestFlagshipTools(flagshipCfg);
  const flagshipResources = flagshipTools.map((t) => {
    const text = `${t.full_name} ${t.desc_en} ${(t.topics || []).join(" ")} ${t.layer}`;
    const mapped = classify({ text });
    return {
      id: `gh:${t.full_name}`,
      title: t.full_name,
      url: t.url,
      kind: "repo",
      ecosystem: t.ecosystem,
      discipline_id: mapped.disciplineId,
      skill_id: mapped.skillId,
      level: detectLevel("repo", text, t.stars),
      provider: t.org,
      summary: cleanText(t.desc_en, 220),
      install: t.install,
      stars: t.stars,
      lang: t.lang,
      pushed_at: t.pushed_at,
      topics: t.topics || [],
      featured: true,
    };
  });

  // 4. Official SKILL.md files (Google + Anthropic + OpenAI)
  const officialSkills = await harvestOfficialSkills(classify);
  console.log(`[harvest] Official SKILL.md harvested: ${officialSkills.length}`);

  // 5. GitHub Search API across all 16 disciplines
  const ghSearchResources = await harvestGithubSearch(taxonomy, classify);
  console.log(`[harvest] GitHub Search repos harvested: ${ghSearchResources.length}`);

  // 6. arXiv public API papers
  const arxivResources = await harvestArxiv(taxonomy, classify);
  console.log(`[harvest] arXiv papers harvested: ${arxivResources.length}`);

  // Deduplicate globally with priority order (curated -> official Google -> flagship -> SKILL.md -> GH search -> arXiv)
  const dedupe = new Map();
  const ordered = [
    ...curatedResources,
    ...googleRepoResources,
    ...flagshipResources,
    ...officialSkills,
    ...ghSearchResources,
    ...arxivResources,
  ];

  for (const r of ordered) {
    if (!isHttpsUrl(r.url)) continue;
    const key = normalizeDedupeKey(r);
    if (!dedupe.has(key)) {
      dedupe.set(key, r);
    } else {
      const prev = dedupe.get(key);
      if (r.featured && !prev.featured) prev.featured = true;
      if (!prev.install && r.install) prev.install = r.install;
      if (!prev.stars && r.stars) prev.stars = r.stars;
    }
  }

  const allResources = Array.from(dedupe.values());
  // Ensure deterministic quality sorting
  allResources.sort((a, b) => qualityScore(b) - qualityScore(a) || a.title.localeCompare(b.title));

  // Partition by discipline
  const byDisc = new Map(taxonomy.disciplines.map((d) => [d.id, []]));
  for (const r of allResources) {
    const arr = byDisc.get(r.discipline_id) || byDisc.get(taxonomy.disciplines[0].id);
    arr.push(r);
  }

  // Ensure zero empty skills by logging any sparse skills
  const skillBuckets = new Map();
  for (const d of taxonomy.disciplines) {
    for (const s of d.skills) skillBuckets.set(s.id, []);
  }
  for (const r of allResources) {
    if (skillBuckets.has(r.skill_id)) skillBuckets.get(r.skill_id).push(r);
  }

  const emptySkills = [...skillBuckets.entries()].filter(([, arr]) => arr.length === 0).map(([id]) => id);
  if (emptySkills.length > 0) {
    console.warn(`[harvest] WARNING: empty skills detected: ${emptySkills.join(", ")}`);
  }

  mkdirSync(discOutDir, { recursive: true });

  const kindTotals = { course: 0, docs: 0, skill: 0, repo: 0, paper: 0 };
  const ecoTotals = { google: 0, claude: 0, openai: 0, open: 0 };
  for (const r of allResources) {
    kindTotals[r.kind] = (kindTotals[r.kind] || 0) + 1;
    ecoTotals[r.ecosystem] = (ecoTotals[r.ecosystem] || 0) + 1;
  }

  const generatedAt = new Date().toISOString();
  const snapshotDate = generatedAt.slice(0, 10);

  const disciplinesManifest = taxonomy.disciplines.map((d) => {
    const dResources = byDisc.get(d.id) || [];
    const dKinds = { course: 0, docs: 0, skill: 0, repo: 0, paper: 0 };
    const dEcos = { google: 0, claude: 0, openai: 0, open: 0 };
    for (const r of dResources) {
      dKinds[r.kind] = (dKinds[r.kind] || 0) + 1;
      dEcos[r.ecosystem] = (dEcos[r.ecosystem] || 0) + 1;
    }

    const shardData = {
      id: d.id,
      snapshot_date: snapshotDate,
      resource_count: dResources.length,
      resources: dResources,
    };
    writeFileSync(path.join(discOutDir, `${d.id}.json`), `${JSON.stringify(shardData)}\n`, "utf8");

    return {
      id: d.id,
      title_en: d.title_en,
      title_tr: d.title_tr,
      short_en: d.short_en,
      short_tr: d.short_tr,
      desc_en: d.desc_en,
      desc_tr: d.desc_tr,
      links: d.links || [],
      resource_count: dResources.length,
      kinds: dKinds,
      ecosystems: dEcos,
      skills: d.skills.map((s) => {
        const sArr = skillBuckets.get(s.id) || [];
        const skKinds = {};
        const skEcos = {};
        for (const r of sArr) {
          skKinds[r.kind] = (skKinds[r.kind] || 0) + 1;
          skEcos[r.ecosystem] = (skEcos[r.ecosystem] || 0) + 1;
        }
        return {
          id: s.id,
          discipline_id: d.id,
          title_en: s.title_en,
          title_tr: s.title_tr,
          short_en: s.short_en,
          short_tr: s.short_tr,
          desc_en: s.desc_en,
          desc_tr: s.desc_tr,
          resource_count: sArr.length,
          kinds: skKinds,
          ecosystems: skEcos,
          top_ids: sArr.slice(0, 3).map((x) => x.id),
        };
      }),
    };
  });

  // Compact search index tuple: [id, title, kind, ecosystem, discipline_id, skill_id, metric, url, summaryShort]
  const searchTuples = allResources.map((r) => [
    r.id,
    r.title,
    r.kind,
    r.ecosystem,
    r.discipline_id,
    r.skill_id,
    r.kind === "repo" ? r.stars || 0 : r.year || 0,
    r.url,
    cleanText(r.summary, 72),
  ]);
  writeFileSync(path.join(outDir, "search-index.json"), `${JSON.stringify(searchTuples)}\n`, "utf8");

  const manifest = {
    schema_version: 1,
    snapshot_date: snapshotDate,
    generated_at: generatedAt,
    stats: {
      disciplines: taxonomy.disciplines.length,
      skills: taxonomy.disciplines.reduce((sum, d) => sum + d.skills.length, 0),
      resources: allResources.length,
      official_skills: officialSkills.length,
      flagship_tools: latest.repos.length + flagshipTools.length,
      google_repos: latest.repos.length,
      kinds: kindTotals,
      ecosystems: ecoTotals,
    },
    disciplines: disciplinesManifest,
    featured_tools: flagshipTools,
  };
  writeFileSync(path.join(outDir, "manifest.json"), `${JSON.stringify(manifest)}\n`, "utf8");

  console.log(
    `[harvest] DONE! ${manifest.stats.disciplines} disciplines · ${manifest.stats.skills} skills · ${manifest.stats.resources} resources ` +
      `(courses=${kindTotals.course}, docs=${kindTotals.docs}, skills=${kindTotals.skill}, repos=${kindTotals.repo}, papers=${kindTotals.paper}) ` +
      `[google=${ecoTotals.google}, claude=${ecoTotals.claude}, openai=${ecoTotals.openai}, open=${ecoTotals.open}]`
  );
}

main().catch((err) => {
  console.error("[harvest] Fatal:", err);
  process.exit(1);
});
