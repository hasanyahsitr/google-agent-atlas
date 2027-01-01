import { describe, expect, it } from "vitest";
import { validateCommunityRegistry } from "./validate-community.mjs";

describe("validate-community", () => {
  it("accepts an empty registry cleanly", () => {
    const errs = validateCommunityRegistry({ schema_version: 1, entries: [] }, new Set(["google/skills"]));
    expect(errs).toEqual([]);
  });

  it("accepts a valid OSI-licensed bilingual entry", () => {
    const errs = validateCommunityRegistry(
      {
        schema_version: 1,
        entries: [
          {
            full_name: "example-org/agent-helper",
            url: "https://github.com/example-org/agent-helper",
            license: "MIT",
            layer: "skills",
            ecosystem: "open",
            desc_en: "Clean open-source agent helper toolkit with full tests.",
            desc_tr: "Tam testli açık kaynak ajan yardımcı araç seti.",
          },
        ],
      },
      new Set(["google/skills"])
    );
    expect(errs).toEqual([]);
  });

  it("rejects duplicates, non-OSI licenses, official overlap, and short descriptions", () => {
    const errs = validateCommunityRegistry(
      {
        schema_version: 1,
        entries: [
          {
            full_name: "google/skills",
            url: "https://github.com/google/skills",
            license: "Custom",
            layer: "invalid",
            desc_en: "short",
            desc_tr: "kısa",
          },
        ],
      },
      new Set(["google/skills"])
    );
    expect(errs.length).toBeGreaterThanOrEqual(4);
  });
});
