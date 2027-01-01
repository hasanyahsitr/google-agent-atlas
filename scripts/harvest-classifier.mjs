/**
 * Pure classification, parsing, ecosystem detection, and quality-filtering helpers
 * for the AI Skill Atlas multi-source open harvester.
 */

export function isHttpsUrl(raw) {
  if (typeof raw !== "string" || !raw.trim()) return false;
  try {
    const u = new URL(raw.trim());
    return u.protocol === "https:" && Boolean(u.hostname);
  } catch {
    return false;
  }
}

export function cleanText(input, maxLen = 220) {
  if (typeof input !== "string") return "";
  const stripped = input
    .replace(/<[^>]*>/g, " ")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
  if (stripped.length <= maxLen) return stripped;
  return `${stripped.slice(0, maxLen - 1).trimEnd()}…`;
}

export function detectEcosystem(text = "", url = "") {
  const hay = `${text} ${url}`.toLowerCase();
  if (
    /github\.com\/(google|google-gemini|google-antigravity|googleapis|googleworkspace|firebase|genkit-ai|a2aproject|google-labs-code|gemini-cli-extensions|googlecloudplatform|google-github-actions|google-research|google-deepmind)\//.test(
      hay
    ) ||
    /\b(gemini|antigravity|adk-python|adk-js|adk-go|genkit|vertex ai|cloud run|bigquery|firestore|firebase|gemma|medgemma|alphafold|timesfm|google workspace|stitch mcp|litert)\b/.test(
      hay
    )
  ) {
    return "google";
  }
  if (
    /github\.com\/anthropics\//.test(hay) ||
    /\b(claude|anthropic|claude-code|claude code)\b/.test(hay)
  ) {
    return "claude";
  }
  if (
    /github\.com\/openai\//.test(hay) ||
    /\b(openai|chatgpt|codex|gpt-4|gpt-5|whisper|responses api|openai-agents)\b/.test(hay)
  ) {
    return "openai";
  }
  return "open";
}

export function detectLevel(kind, text = "", stars = 0) {
  const hay = text.toLowerCase();
  if (kind === "paper") return "advanced";
  if (
    /\b(beginner|intro|introduction|starter|101|crash course|from scratch|getting started|for beginners|tutorial|essentials|guide|basics|cheatsheet|handbook|roadmap)\b/.test(
      hay
    )
  ) {
    return "beginner";
  }
  if (
    /\b(kernel|cuda|triton|distributed|fsdp|deepspeed|pagedattention|quantiz|grpo|ppo|rlhf|formal|verification|compiler|red-team|exploit|sast|nav2|slam|kinematic|sim-to-real|speculative)\b/.test(
      hay
    )
  ) {
    return "advanced";
  }
  if (kind === "skill" || (kind === "repo" && stars > 15000)) return "intermediate";
  return "intermediate";
}

export function parseSkillFrontmatter(markdown, fallbackName) {
  if (typeof markdown !== "string") {
    return { name: fallbackName, description: "" };
  }
  const match = markdown.match(/^---\s*\r?\n([\s\S]*?)\r?\n---/);
  let name = fallbackName;
  let description = "";

  if (match) {
    const fm = match[1];
    const nameMatch = fm.match(/^name:\s*["']?(.+?)["']?\s*$/m);
    if (nameMatch?.[1]) name = nameMatch[1].trim();

    // Handle single-line and YAML block scalars (|, >, |-, >-)
    const blockMatch = fm.match(/^description:\s*([|>][-+]?)\s*\r?\n((?:[ \t]+.*\r?\n?)+)/m);
    if (blockMatch?.[2]) {
      description = blockMatch[2]
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .join(" ");
    } else {
      const lineMatch = fm.match(/^description:\s*(.+)$/m);
      if (lineMatch?.[1]) {
        description = lineMatch[1].trim().replace(/^["']|["']$/g, "");
      }
    }
  }

  if (!description) {
    const body = markdown.replace(/^---\s*\r?\n[\s\S]*?\r?\n---/, "").trim();
    const lines = body
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith("#") && !l.startsWith("```") && !l.startsWith("!["));
    description = lines[0] || `Official Agent Skill: ${name}`;
  }

  return {
    name: cleanText(name, 80) || fallbackName,
    description: cleanText(description, 220),
  };
}

function decodeXmlEntities(str) {
  return String(str || "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'");
}

export function parseArxivAtom(xml) {
  if (typeof xml !== "string" || !xml.includes("<entry>")) return [];
  const entries = [];
  const entryRegex = /<entry>([\s\S]*?)<\/entry>/g;
  let m;
  while ((m = entryRegex.exec(xml)) !== null) {
    const block = m[1];
    const idRaw = block.match(/<id>([\s\S]*?)<\/id>/)?.[1]?.trim() || "";
    const titleRaw = block.match(/<title>([\s\S]*?)<\/title>/)?.[1] || "";
    const summaryRaw = block.match(/<summary>([\s\S]*?)<\/summary>/)?.[1] || "";
    const pubRaw = block.match(/<published>([\s\S]*?)<\/published>/)?.[1]?.trim() || "";
    const authors = [...block.matchAll(/<author>\s*<name>([\s\S]*?)<\/name>/g)]
      .slice(0, 3)
      .map((am) => decodeXmlEntities(am[1]).trim())
      .filter(Boolean);

    const arxivIdMatch = idRaw.match(/abs\/([0-9a-zA-Z._/-]+?)(?:v\d+)?$/);
    const arxivId = arxivIdMatch?.[1];
    if (!arxivId) continue;

    const url = `https://arxiv.org/abs/${arxivId}`;
    const title = cleanText(decodeXmlEntities(titleRaw), 160);
    const summary = cleanText(decodeXmlEntities(summaryRaw), 220);
    const year = /^\d{4}/.test(pubRaw) ? Number(pubRaw.slice(0, 4)) : undefined;
    if (!title || !summary) continue;

    entries.push({
      arxivId,
      title,
      url,
      summary,
      authors: authors.join(", "),
      published_at: /^\d{4}-\d{2}-\d{2}/.test(pubRaw) ? pubRaw.slice(0, 10) : "",
      year,
    });
  }
  return entries;
}

/**
 * Build fast keyword scorer across all 72 skills in the taxonomy.
 */
export function createSkillClassifier(taxonomy) {
  const flatSkills = [];
  for (const disc of taxonomy.disciplines) {
    for (const skill of disc.skills) {
      flatSkills.push({
        disciplineId: disc.id,
        skillId: skill.id,
        keywords: skill.keywords.map((k) => k.toLowerCase()),
        titleTokens: `${skill.title_en} ${skill.short_en}`
          .toLowerCase()
          .split(/[^a-z0-9]+/)
          .filter((t) => t.length >= 3),
      });
    }
  }

  return function classify({ text = "", hintDisciplineId = null, hintSkillId = null }) {
    if (hintSkillId) {
      const exact = flatSkills.find((s) => s.skillId === hintSkillId);
      if (exact) return { disciplineId: exact.disciplineId, skillId: exact.skillId };
    }
    const hay = text.toLowerCase();
    let best = null;
    let bestScore = -1;

    for (const s of flatSkills) {
      let score = 0;
      if (hintDisciplineId && s.disciplineId === hintDisciplineId) score += 2.2;
      for (const kw of s.keywords) {
        if (hay.includes(kw)) {
          score += kw.length >= 8 ? 4.5 : kw.length >= 5 ? 3.2 : 2.1;
        }
      }
      for (const tok of s.titleTokens) {
        if (hay.includes(tok)) score += 0.6;
      }
      if (score > bestScore) {
        bestScore = score;
        best = s;
      }
    }

    if (best && bestScore > 0.5) {
      return { disciplineId: best.disciplineId, skillId: best.skillId };
    }

    if (hintDisciplineId) {
      const first = flatSkills.find((s) => s.disciplineId === hintDisciplineId);
      if (first) return { disciplineId: first.disciplineId, skillId: first.skillId };
    }

    return { disciplineId: flatSkills[0].disciplineId, skillId: flatSkills[0].skillId };
  };
}

export function normalizeDedupeKey(resource) {
  if (resource.url) {
    try {
      const u = new URL(resource.url);
      return `${u.hostname.toLowerCase()}${u.pathname.replace(/\/+$/, "").toLowerCase()}${u.search ? "" : ""}`;
    } catch {
      // Fallback below
    }
  }
  return `${resource.kind}:${resource.title.toLowerCase().trim()}`;
}

export function shouldSkipRepo(repo) {
  if (!repo || repo.archived || repo.disabled || repo.fork) return true;
  const full = String(repo.full_name || "").toLowerCase();
  const desc = String(repo.description || "").toLowerCase();
  if (!full.includes("/")) return true;
  // Filter obvious spam/list-only/empty-name junk
  if (desc.length < 6 && (repo.stargazers_count || repo.stars || 0) < 200) return true;
  return false;
}
