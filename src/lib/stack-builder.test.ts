import { describe, expect, it } from "vitest";
import latestData from "../../data/latest.json";
import manifestData from "../../data/catalog/manifest.json";
import type { AtlasDataset, CatalogManifest } from "../types/atlas";
import { buildAtlasIndex } from "./atlas-index";
import {
  BUILDER_PRESETS,
  buildRecommendation,
  parseBuilderConfigFromUrl,
  serializeBuilderConfig,
} from "./stack-builder";

const manifest = manifestData as unknown as CatalogManifest;
const index = buildAtlasIndex(latestData as unknown as AtlasDataset, manifest.featured_tools);

describe("stack-builder", () => {
  it("resolves tools and learning skills for every starter preset", () => {
    for (const preset of BUILDER_PRESETS) {
      const rec = buildRecommendation({ ...preset.config, preset: preset.id }, index, manifest, "en");
      expect(rec.tools.length).toBeGreaterThanOrEqual(3);
      expect(rec.skills.length).toBeGreaterThanOrEqual(3);
      expect(rec.quickstart.length).toBeGreaterThan(10);
    }
  });

  it("serializes and parses URL query state deterministically", () => {
    const qs = serializeBuilderConfig({
      ecosystem: "claude",
      lang: "typescript",
      pattern: "coding",
      integrations: ["mcp", "evals"],
    });
    const parsed = parseBuilderConfigFromUrl(qs);
    expect(parsed.ecosystem).toBe("claude");
    expect(parsed.lang).toBe("typescript");
    expect(parsed.pattern).toBe("coding");
    expect(parsed.integrations).toEqual(["mcp", "evals"]);
  });
});
