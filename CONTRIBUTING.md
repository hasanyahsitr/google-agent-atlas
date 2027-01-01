# Contributing to Google Agent Atlas

Thank you for helping keep **Google Agent Atlas** accurate, fast, and genuinely useful for builders working in the Google agent ecosystem.

## Quality Bar Philosophy

Google Agent Atlas is **curated, not scraped**. We intentionally keep the signal-to-noise ratio high — not every pull request is accepted. Community entries are visually separated from official Google repositories (`Official` vs. `Community` badges) and must pass both automated CI validation and manual review by [`@hasanyahsitr`](https://github.com/hasanyahsitr).

## Accepted Community Categories (Opening in V1.1)

1. **Antigravity Skills** — Reusable, documented skills designed for Google Antigravity workflows.
2. **Gemini CLI Extensions** — Installable extensions for `google-gemini/gemini-cli`.
3. **Google-Ecosystem MCP Servers** — Model Context Protocol servers targeting Gemini, Workspace, Firebase, GCP, Stitch, or Antigravity workflows.
4. **Starter Kits & Templates** — Production-oriented templates combining ADK, A2A, Genkit, Live API, or Google Workspace.

## Mandatory Acceptance Criteria

Every community submission must meet **all** of the following requirements:

- **OSI-approved open-source license** (e.g., MIT, Apache-2.0, BSD-3-Clause, MPL-2.0) detected in the repository.
- **Active & non-archived** public repository (no empty placeholders, forks without original value, or abandoned stubs).
- **Clear README with working install / usage instructions** (and runnable examples where applicable).
- **Genuine Google agent ecosystem relevance** — clearly integrates with Gemini, Antigravity, ADK, A2A, Genkit, Firebase, GCP, Stitch, or Google Workspace.
- **Accurate bilingual metadata** — concise English description (`desc_en`) and optional Turkish description (`desc_tr`) without hype or marketing superlatives.
- **Automated CI checks pass** — valid JSON schema, reachable `https://github.com/...` URL, matching repository metadata, and liveness verification.
- **No spam, affiliate links, malware, credential harvesting, or thin wrappers** around unrelated prompts.
- **Maintainer approval** — final merge decision rests with `@hasanyahsitr`.

## Submission Workflow (V1.1)

Once the `Community` registry launches in V1.1:

1. Fork this repository and add one entry under the community registry JSON (schema & CI validator will live in `data/` and `.github/workflows/`).
2. Run the local validator script before pushing.
3. Open a pull request explaining:
   - What problem your project solves.
   - How it integrates with the Google agent ecosystem.
   - Verification proof (screenshot, CLI output, or quick test snippet).

Found an issue with an **official** repository description, category layer, or missing link across Google's 12+ orgs? Open an Issue or edit [`data/latest.json`](data/latest.json) (and [`src/data/field-notes.ts`](src/data/field-notes.ts) for Curator's Field Notes), run `npm run validate:data`, and submit a PR with the repository URL and rationale.

---

### Türkçe Özet

Topluluk katmanı (V1.1) yüksek kalite çıtasıyla yönetilir; **her PR kabul edilmez**. Önerilen her araç:
- OSI onaylı açık kaynak lisansa sahip olmalı,
- Arşivlenmemiş ve aktif olarak geliştiriliyor olmalı,
- Çalışan kurulum/kullanım talimatlarını içeren temiz bir `README` sunmalı,
- Google ajan ekosistemine (Gemini, Antigravity, ADK, A2A, Genkit, Firebase, Workspace vb.) gerçek bir entegrasyon sağlamalı,
- Otomatik CI şema/canlılık kontrollerinden ve `@hasanyahsitr` manuel onayından geçmelidir.
