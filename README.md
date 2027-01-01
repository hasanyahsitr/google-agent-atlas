# Google Agent Atlas

**Independent live atlas, momentum radar, and stack builder for Google's agent ecosystem — curated by [Hasan Yahşi (`@hasanyahsitr`)](https://github.com/hasanyahsitr).**

[![Live Site](https://img.shields.io/badge/live-atlas.hasanyahsi.com-0b57d0?style=flat-square)](https://atlas.hasanyahsi.com)
[![GitHub Stars](https://img.shields.io/github/stars/hasanyahsitr/google-agent-atlas?style=flat-square)](https://github.com/hasanyahsitr/google-agent-atlas/stargazers)
[![License: MIT](https://img.shields.io/badge/license-MIT-green?style=flat-square)](LICENSE)
[![Sponsor @hasanyahsitr](https://img.shields.io/badge/sponsor-%40hasanyahsitr-ea4aaa?style=flat-square&logo=githubsponsors)](https://github.com/sponsors/hasanyahsitr)

> **Independent project disclaimer:** Google Agent Atlas is an independent, community-curated developer resource built and maintained by Hasan Yahşi (`@hasanyahsitr`). It is **not** affiliated with, sponsored by, or endorsed by Google LLC. All repository metadata belongs to its respective owners and is pulled from public GitHub APIs.

---

## Why This Exists

Google's AI agent tooling is powerful, fast-moving, and **scattered across 12+ separate GitHub organizations**:

`google-antigravity` · `google-gemini` · `google` · `googleapis` · `googleworkspace` · `firebase` · `genkit-ai` · `a2aproject` · `google-labs-code` · `gemini-cli-extensions` · `GoogleCloudPlatform` · `google-github-actions`

Finding out how Antigravity, Gemini CLI, ADK, A2A, Genkit, MCP Toolbox, Stitch, Firebase, and Workspace fit together shouldn't take twelve browser tabs. **Google Agent Atlas** brings them into one fast, open-source, daily-updated map — starting with **44 verified official repositories** (**446,996 stars** and **58,014 forks** in the [`data/seed-repos.json`](data/seed-repos.json) snapshot dated `2027-01-01`).

- **Default English (`en`)** with a **1-click Turkish (`tr`)** toggle.
- **Open data:** Every daily snapshot will live directly in this repository for researchers, builders, and tooling authors.
- **Zero-cost static stack:** Vite + TypeScript + Tailwind CSS + HiDPI Canvas, synced via GitHub Actions and served from Cloudflare Pages at `atlas.hasanyahsi.com`.

---

## Roadmap (2-Wave Rollout)

### V1 — Launch Wave
- **`Atlas`** — Interactive radial ensemble map linking 12+ Google GitHub organizations, core repositories, and top human contributors.
- **`Stack`** — 5-layer architectural blueprint (*Skills*, *Foundation*, *Infra*, *Security*, *Kits*) enriched with short **Curator's Field Notes** by `@hasanyahsitr`.
- **`Pulse`** — Automated daily GitHub Actions sync tracking 7-day / 30-day star deltas, latest releases, and newly launched repos across tracked orgs.
- **Brand & Access** — `⌘K` instant search, repo inspector modal, prominent `@hasanyahsitr` attribution & GitHub Sponsors CTAs, and default EN + 1-click TR toggle.

### V1.1 — Utility & Community Wave
- **`Stack Builder`** — Capability-pill selector generating curated stack recommendations, copyable quickstart commands, and shareable `?stack=...` recipe URLs.
- **`Community` Registry** — Visually separated from official Google repos (`Official` vs `Community` badges) with strict PR curation and automated CI validation.
- **Weekly Pulse Digest** — Automated Markdown draft summarizing top risers, new releases, and newly added skills/extensions for X and LinkedIn.

See [`PROJECT_BRIEF.md`](PROJECT_BRIEF.md) for the full technical and product specification.

---

## Contributing

V1.1 opens curated PR submissions for high-quality **Antigravity Skills**, **Gemini CLI Extensions**, **Google-ecosystem MCP Servers**, and **Starter Kits**. Please review the mandatory quality bar in [`CONTRIBUTING.md`](CONTRIBUTING.md) before opening a pull request — every submission passes automated checks and manual maintainer review.

---

## Türkçe Özet

**Google Agent Atlas**, Google'ın 12+ farklı GitHub organizasyonuna dağılmış Gemini, Antigravity, ADK, A2A, Genkit, MCP, Firebase ve Workspace ajan araçlarını tek bir canlı haritada birleştiren bağımsız ve açık kaynaklı bir geliştirici kaynağıdır.

- **Varsayılan dil İngilizce (`en`)**, üst çubuktan **tek tıkla Türkçe (`tr`)** geçiş destekler.
- **2 dalgalı yayın:** **V1** (`Atlas` + `Stack` + Küratör Notları + canlı `Pulse` radarı) ve **V1.1** (interaktif `Stack Builder` + yüksek kaliteli `Community` PR kayıt defteri + haftalık X/LinkedIn özeti).
- Proje planı ve mimari detaylar için [`PROJECT_BRIEF.md`](PROJECT_BRIEF.md), topluluk PR kabul kriterleri için [`CONTRIBUTING.md`](CONTRIBUTING.md), doğrulanmış başlangıç veri seti için [`data/seed-repos.json`](data/seed-repos.json) dosyasına göz atabilirsiniz.

---

## Maintainer & Sponsor

Built and maintained by **Hasan Yahşi** (`@hasanyahsitr`) — Systems & Full-Stack Engineer · Founder @ AEONAVIS.

- GitHub: [github.com/hasanyahsitr](https://github.com/hasanyahsitr)
- Website: [hasanyahsi.com](https://hasanyahsi.com)
- Sponsor this project: [github.com/sponsors/hasanyahsitr](https://github.com/sponsors/hasanyahsitr)

If Google Agent Atlas saves you time navigating the ecosystem, consider starring the repo or [sponsoring `@hasanyahsitr` on GitHub](https://github.com/sponsors/hasanyahsitr).

Licensed under the [MIT License](LICENSE).
