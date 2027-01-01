import { describe, expect, it } from "vitest";
import latestData from "../../data/latest.json";
import type { AtlasDataset } from "../types/atlas";
import {
  buildConstellationLayout,
  getFlagshipReposForLayer,
} from "./constellation-layout";

const dataset = latestData as unknown as AtlasDataset;

describe("constellation-layout", () => {
  it("lays out all 44 repos cleanly with finite coordinates and non-overlapping spacing in layers mode", () => {
    const graph = buildConstellationLayout(dataset, "layers", "en");
    expect(graph.nodes).toHaveLength(dataset.repos.length);
    expect(graph.sectors).toHaveLength(5);

    for (const node of graph.nodes) {
      expect(Number.isFinite(node.x)).toBe(true);
      expect(Number.isFinite(node.y)).toBe(true);
      expect(Math.hypot(node.x, node.y)).toBeLessThanOrEqual(0.95);
    }

    for (const [a, b] of graph.links) {
      expect(graph.nodeMap.has(a)).toBe(true);
      expect(graph.nodeMap.has(b)).toBe(true);
    }

    let minDist = Infinity;
    for (let i = 0; i < graph.nodes.length; i++) {
      for (let j = i + 1; j < graph.nodes.length; j++) {
        const d = Math.hypot(
          graph.nodes[i].x - graph.nodes[j].x,
          graph.nodes[i].y - graph.nodes[j].y
        );
        if (d < minDist) minDist = d;
      }
    }
    expect(minDist).toBeGreaterThanOrEqual(0.09);
  });

  it("lays out all 44 repos across 12 org sectors cleanly in orgs mode", () => {
    const graph = buildConstellationLayout(dataset, "orgs", "tr");
    expect(graph.nodes).toHaveLength(dataset.repos.length);
    expect(graph.sectors).toHaveLength(12);

    let minDist = Infinity;
    for (let i = 0; i < graph.nodes.length; i++) {
      for (let j = i + 1; j < graph.nodes.length; j++) {
        const d = Math.hypot(
          graph.nodes[i].x - graph.nodes[j].x,
          graph.nodes[i].y - graph.nodes[j].y
        );
        if (d < minDist) minDist = d;
      }
    }
    expect(minDist).toBeGreaterThanOrEqual(0.09);
  });

  it("selects up to 4 flagship repos belonging strictly to the requested layer", () => {
    const skills = getFlagshipReposForLayer(dataset.repos, "skills", 4);
    expect(skills).toHaveLength(4);
    for (const r of skills) {
      expect(r.layer).toBe("skills");
    }
    const foundation = getFlagshipReposForLayer(dataset.repos, "foundation", 4);
    expect(foundation).toHaveLength(4);
    expect(foundation[0].full_name).toBe("google-gemini/gemini-cli");
  });
});
