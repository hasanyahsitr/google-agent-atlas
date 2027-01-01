import { describe, expect, it } from "vitest";
import type { SearchTuple } from "../types/atlas";
import { searchCatalogTuples } from "./catalog-loader";

const SAMPLE_TUPLES: SearchTuple[] = [
  ["r1", "MCP Toolbox for Databases", "repo", "google", "mcp", "mcp-servers", 14200, "2027-01-01", "Official MCP server for SQL and Cloud databases"],
  ["r2", "Intro to Agentic Workflows", "course", "openai", "agent-patterns", "react-loops", 0, "2026-11-10", "Free hands-on course covering tool use and loops"],
  ["r3", "Claude Code Skills Guide", "skill", "claude", "coding-agents", "claude-skills", 0, "2026-12-20", "Gelişmiş güvenli ajan iş akışları ve inceleme"],
  ["r4", "Attention Is All You Need", "paper", "open", "foundations", "transformers", 0, "2017-06-12", "Transformer architecture paper on arXiv"],
  ["r5", "Prompting Basics Docs", "docs", "google", "foundations", "prompting", 0, "2026-10-01", "Structured prompting guide for Gemini models"],
];

describe("searchCatalogTuples", () => {
  it("returns empty array for blank query", () => {
    expect(searchCatalogTuples(SAMPLE_TUPLES, "   ")).toEqual([]);
  });

  it("folds Turkish characters when matching summaries and titles", () => {
    const res = searchCatalogTuples(SAMPLE_TUPLES, "guvenli ajan is");
    expect(res.map((t) => t[0])).toEqual(["r3"]);
  });

  it("ranks exact/prefix title matches and prioritizes courses/skills over generic matches", () => {
    const res = searchCatalogTuples(SAMPLE_TUPLES, "mcp");
    expect(res[0][0]).toBe("r1");

    const byKind = searchCatalogTuples(SAMPLE_TUPLES, "course");
    expect(byKind[0][0]).toBe("r2");
  });

  it("respects result limit parameter", () => {
    const res = searchCatalogTuples(SAMPLE_TUPLES, "a", 2);
    expect(res).toHaveLength(2);
  });
});
