# Google Agent Atlas — Project Brief

> Kickoff specification for building and shipping **Google Agent Atlas** inside its dedicated Antigravity project.

## 1. Locked-In Decisions

| Decision | Choice |
| :--- | :--- |
| **Product Name** | **Google Agent Atlas** (independent community-curated atlas; **not** affiliated with or endorsed by Google LLC) |
| **GitHub Repository** | [`https://github.com/hasanyahsitr/google-agent-atlas`](https://github.com/hasanyahsitr/google-agent-atlas) (public, MIT License) |
| **Personal Brand** | Prominent **Hasan Yahşi (`@hasanyahsitr`)** credit in header/footer, repo links, Curator's Field Notes, and README |
| **Monetization / Support** | GitHub Sponsors ([`https://github.com/sponsors/hasanyahsitr`](https://github.com/sponsors/hasanyahsitr)) + `.github/FUNDING.yml` |
| **Domain** | **`atlas.hasanyahsi.com`** (subdomain matches existing `rattle.hasanyahsi.com` pattern, keeps private Next.js `hasanyahsi-com` decoupled, maps via a single Cloudflare CNAME to static Pages deploy). Alternative: `google-agents.hasanyahsi.com`. |
| **Language** | Default **English (`en`)** + **1-click Turkish (`tr`)** toggle (`TR / EN` persisted in `localStorage`) |
| **Community Curation** | Strict quality bar: OSI license, active non-archived repo, working README/install, genuine Google agent relevance, automated CI schema/liveness check, manual merge approval by `@hasanyahsitr` |
| **Rollout** | **2-wave launch**: **V1** (`Atlas` + `Stack` + `Pulse`) → **V1.1** (`Stack Builder` + `Community` PR registry + weekly Pulse digest) |

## 2. Core Problem & Opportunity

Unlike single-org ecosystems, Google's AI agent stack is distributed across **12+ separate GitHub organizations**. Developers struggle to see which tools are official, which layer they belong to, how they connect, and which repos actually shipped updates this week.

### Tracked Official Google Organizations (12)

1. `google-antigravity`
2. `google-gemini`
3. `google`
4. `googleapis`
5. `googleworkspace`
6. `firebase`
7. `genkit-ai`
8. `a2aproject`
9. `google-labs-code`
10. `gemini-cli-extensions`
11. `GoogleCloudPlatform`
12. `google-github-actions`

*(Keep org discovery extensible so new Google agent orgs or repositories can be added cleanly in V1/V1.1.)*

## 3. Product Scope — Two-Wave Rollout

### V1 — Launch Wave (Build First)
1. **`Atlas` View (Default — Shareable "Wow" Surface)**
   - HiDPI `<canvas>` radial ensemble visualization connecting core human builders (left arc) and official repos grouped into 5 layers (right arcs), with cross-layer relationship chords (`ensemble_links`).
   - Interactive hover tooltips, click-to-pin builder/repo highlighting, org/layer filters, mobile companion list, and dark/light theme support.
2. **`Stack` View (Architectural Blueprint + Curator's Field Notes)**
   - 5 layers: `skills`, `foundation`, `infra`, `security`, `kits`.
   - Language filter, sorting (`stars`, `pushed_at`, `name`), clone command copy, and repo inspector modal (`<dialog closedby="any">`).
   - **Curator's Field Notes by `@hasanyahsitr`**: concise, experience-backed 1–2 sentence engineering notes on key repos (e.g., *when to pick ADK vs. Genkit*, *Workspace DWD exact-scope pitfall*, *pairing Antigravity Skills with MCP Toolbox*).
3. **`Pulse` View (Live Momentum Radar)**
   - Powered by a scheduled GitHub Actions workflow (`daily` or `2x/day` cron) querying GitHub APIs across the tracked repos/orgs.
   - Displays **Rising** repos (7-day & 30-day star deltas), latest **Releases**, and newly discovered repositories/recent push momentum (`pushed_at`).
   - Historical snapshots persisted in-repo under `data/` so delta calculation stays transparent and auditable with zero database.
4. **Global Brand, Search & Accessibility**
   - `⌘K` / `/` instant command search modal across repos, orgs, layers, and builders.
   - Prominent header/footer branding for `@hasanyahsitr`, direct GitHub repo CTA, and **Sponsor on GitHub** CTA (`https://github.com/sponsors/hasanyahsitr`).
   - Default English (`en`) with 1-click Turkish (`tr`) toggle.
   - Independent project disclaimer (not affiliated with Google LLC).
   - Keyboard-accessible tablist (`role="tablist"`), `prefers-reduced-motion` support, responsive mobile layout, and crisp OG/social share cards for X/Reddit/HN.

### V1.1 — Utility & Growth Wave (Build ~1 Week After V1 Launch)
1. **Interactive `Stack Builder`**
   - Capability pill selector (e.g., *Language: Python/TS/Go*, *Surface: Web/CLI/IDE*, *Pattern: Single Agent/Multi-Agent/Voice Live*, *Integrations: Firebase/Workspace/MCP/Cloud Run*).
   - Outputs recommended official stack, minimal architecture overview, copyable quickstart commands, and shareable URLs (`?stack=adk-workspace`).
2. **Verified `Community` Registry**
   - Distinct tab/layer with clear `Official` vs `Community` badges.
   - Structured community JSON + PR template + GitHub Actions CI validator checking OSI license, repo status (not archived), reachable URL, schema validity, and duplicate detection.
   - Final manual merge review by `@hasanyahsitr` following [`CONTRIBUTING.md`](CONTRIBUTING.md).
3. **Weekly Pulse Digest Generator**
   - Automated Markdown draft committed/attached weekly (*"This Week in Google's Agent Ecosystem"*: top 3 risers, notable releases, new repos/skills) ready for quick human review and posting to X / LinkedIn.

## 4. Technical Architecture (Zero-Cost Static Stack)

- **Frontend:** Vite + TypeScript + Tailwind CSS + HiDPI HTML5 `<canvas>` (no backend server, no database).
- **Data Pipeline:** GitHub Actions scheduled workflow (`sync-data.yml`) using `GITHUB_TOKEN` (no extra paid API keys needed) to update `data/latest.json` and append lightweight history under `data/history/YYYY-MM-DD.json`.
- **Hosting & DNS:** Cloudflare Pages deployed directly from `hasanyahsitr/google-agent-atlas`, bound to custom subdomain `atlas.hasanyahsi.com` (`CNAME` in Cloudflare DNS). Free tier ($0).
- **Open Data:** Public JSON snapshots live right in `data/` so other developers can consume and star the repo.

## 5. Seed Dataset & Visual Reference

- **`data/seed-repos.json`** (included in this repo):
  - Snapshot date: `2027-01-01`
  - **44 verified official repos** across **12 GitHub organizations**
  - **446,996 stars** · **58,014 forks**
  - **44 curated cross-layer `ensemble_links`**
  - Bilingual `desc_en` and `desc_tr` descriptions cleaned and validated (`0` missing link IDs, `0` empty descriptions, `0` leading whitespace).
- **`visual-prototype-reference.html`** (attached in Antigravity project resources):
  - Standalone interactive HTML reference prototype generated during brainstorming (`Atlas` / `Ensemble`, `Activity`, `Stack`, `⌘K` search, inspector dialog, TR/EN toggle). Use it as visual/interaction inspiration — migrate into clean modular Vite + TypeScript components rather than shipping one monolithic HTML file.

## 6. Step-by-Step V1 Kickoff Checklist (Next Conversation in This Project)

1. Scaffold Vite + TypeScript + Tailwind CSS project inside `hasanyahsitr/google-agent-atlas` (preserving `data/seed-repos.json`, `.github/FUNDING.yml`, `CONTRIBUTING.md`, `LICENSE`, `README.md`, `PROJECT_BRIEF.md`).
2. Add clean TypeScript data types and migrate the verified seed dataset into `data/latest.json` (plus initial baseline `data/history/2027-01-01.json`).
3. Implement modular UI components:
   - Header / Nav (`Atlas`, `Stack`, `Pulse`, `⌘K`, `EN/TR` toggle, GitHub + Sponsor links)
   - `Atlas` HiDPI Canvas radial ensemble + hover/pin/filter + mobile list
   - `Stack` 5-layer blueprint + Curator's Field Notes JSON (`src/data/field-notes.ts`)
   - `Pulse` radar view (7d/30d rising, recent releases, recent pushes)
   - Search & Repo Inspector `<dialog closedby="any">` modals
   - Footer with `@hasanyahsitr`, `hasanyahsi.com`, GitHub Sponsors CTA, and independent disclaimer
4. Build `.github/workflows/sync-data.yml` (scheduled daily fetch via GitHub API, star deltas, latest releases, schema check, auto-commit data updates) and test the sync script locally in dry-run mode.
5. Configure SEO / Open Graph meta tags & social preview image (`og-image.png`) targeting X/Reddit/HN sharing.
6. Run build/typecheck/tests and Lighthouse/accessibility checks (contrast, keyboard navigation, reduced motion, mobile layout).
7. Connect repository to Cloudflare Pages and map `atlas.hasanyahsi.com` CNAME in Cloudflare DNS.
8. Launch Wave 1 (V1) publicly; open V1.1 branch for `Stack Builder`, `Community` PR CI validator, and weekly Pulse digest generator.
