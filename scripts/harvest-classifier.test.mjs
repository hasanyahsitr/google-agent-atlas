import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  createSkillClassifier,
  detectEcosystem,
  detectLevel,
  isHttpsUrl,
  parseArxivAtom,
  parseSkillFrontmatter,
} from "./harvest-classifier.mjs";

const taxonomy = JSON.parse(
  readFileSync(path.resolve(import.meta.dirname, "data/taxonomy.json"), "utf8")
);

describe("harvest-classifier", () => {
  it("validates https URLs strictly", () => {
    expect(isHttpsUrl("https://github.com/google/skills")).toBe(true);
    expect(isHttpsUrl("http://example.com")).toBe(false);
    expect(isHttpsUrl("javascript:alert(1)")).toBe(false);
    expect(isHttpsUrl("")).toBe(false);
  });

  it("detects vendor ecosystems accurately", () => {
    expect(detectEcosystem("Official ADK kit", "https://github.com/google/adk-python")).toBe("google");
    expect(detectEcosystem("Claude Code hooks", "https://github.com/anthropics/claude-code")).toBe("claude");
    expect(detectEcosystem("Codex skill pack", "https://github.com/openai/skills")).toBe("openai");
    expect(detectEcosystem("vLLM inference engine", "https://github.com/vllm-project/vllm")).toBe("open");
  });

  it("parses SKILL.md YAML frontmatter including block scalars", () => {
    const md = `---\nname: cloud-run-deploy\ndescription: >\n  Deploy services safely\n  to Google Cloud Run.\n---\n# Guide\nBody text`;
    const parsed = parseSkillFrontmatter(md, "fallback");
    expect(parsed.name).toBe("cloud-run-deploy");
    expect(parsed.description).toBe("Deploy services safely to Google Cloud Run.");
  });

  it("parses arXiv Atom XML entries cleanly", () => {
    const xml = `<?xml version="1.0"?><feed><entry>
      <id>http://arxiv.org/abs/2501.12345v2</id>
      <title>Agentic Memory\n  Systems</title>
      <summary>Long-horizon memory for autonomous LLM agents.</summary>
      <published>2025-01-22T10:00:00Z</published>
      <author><name>Ada Lovelace</name></author>
    </entry></feed>`;
    const entries = parseArxivAtom(xml);
    expect(entries).toHaveLength(1);
    expect(entries[0].url).toBe("https://arxiv.org/abs/2501.12345");
    expect(entries[0].title).toBe("Agentic Memory Systems");
    expect(entries[0].year).toBe(2025);
    expect(entries[0].authors).toBe("Ada Lovelace");
  });

  it("classifies text into the 72-skill taxonomy", () => {
    const classify = createSkillClassifier(taxonomy);
    expect(classify({ text: "Qdrant hybrid vector database embeddings" })).toEqual({
      disciplineId: "rag-knowledge",
      skillId: "vector-databases",
    });
    expect(classify({ text: "ROS2 Nav2 autonomous robot navigation SLAM" })).toEqual({
      disciplineId: "robotics-physical",
      skillId: "ros2-navigation-control",
    });
    expect(classify({ text: "Promptfoo LLM red-team evaluation harness" })).toEqual({
      disciplineId: "evals-safety",
      skillId: "llm-eval-benchmarks",
    });
  });

  it("detects learning levels sensibly", () => {
    expect(detectLevel("course", "AI Agents for Beginners intro guide")).toBe("beginner");
    expect(detectLevel("paper", "Attention Is All You Need")).toBe("advanced");
    expect(detectLevel("repo", "Custom CUDA Flash Attention kernels")).toBe("advanced");
  });
});
