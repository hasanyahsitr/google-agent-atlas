# Google Agent Atlas

**Independent live horizon atlas, 5-layer architectural blueprint, and daily GitHub momentum radar for Google's AI agent ecosystem — curated by [Hasan Yahşi (`@hasanyahsitr`)](https://github.com/hasanyahsitr).**

[![Live Site](https://img.shields.io/badge/live-atlas.hasanyahsi.com-ffba87?style=flat-square&labelColor=0f0b18)](https://atlas.hasanyahsi.com)
[![GitHub Stars](https://img.shields.io/github/stars/hasanyahsitr/google-agent-atlas?style=flat-square)](https://github.com/hasanyahsitr/google-agent-atlas/stargazers)
[![License: MIT](https://img.shields.io/badge/license-MIT-green?style=flat-square)](LICENSE)
[![Sponsor @hasanyahsitr](https://img.shields.io/badge/sponsor-%40hasanyahsitr-ea4aaa?style=flat-square&logo=githubsponsors)](https://github.com/sponsors/hasanyahsitr)

> **Independent project disclaimer:** Google Agent Atlas is an independent, community-curated developer resource built and maintained by Hasan Yahşi (`@hasanyahsitr`). It is **not** affiliated with, sponsored by, or endorsed by Google LLC. All repository metadata belongs to its respective owners and is pulled from public GitHub APIs.

---

## Why This Exists

Google's AI agent tooling is powerful, fast-moving, and **scattered across 12+ separate GitHub organizations**:

`google-antigravity` · `google-gemini` · `google` · `googleapis` · `googleworkspace` · `firebase` · `genkit-ai` · `a2aproject` · `google-labs-code` · `gemini-cli-extensions` · `GoogleCloudPlatform` · `google-github-actions`

Finding out how Antigravity, Gemini CLI, ADK, A2A, Genkit, MCP Toolbox, Stitch, Firebase, and Workspace fit together shouldn't take twelve browser tabs. **Google Agent Atlas** brings them into one fast, open-source, daily-updated horizon — tracking **44 verified official repositories** (**447,077 stars** and **58,022 forks** in [`data/latest.json`](data/latest.json) as of `2027-01-01`).

- **Default English (`en`)** with a **1-click Turkish (`tr`)** toggle (persisted in `localStorage`).
- **Open data:** Every daily snapshot and historical baseline lives directly under [`data/`](data/) for researchers, builders, and tooling authors.
- **Zero-cost static stack:** Vite + TypeScript + Tailwind CSS v4 + HiDPI Canvas, synced via GitHub Actions and served from Cloudflare Pages at `atlas.hasanyahsi.com`.

---

## Shipped V1 Features

- **`Atlas`** — Interactive solar-eclipse planetary horizon wheel with draggable, mouse-wheel, and keyboard (`←`/`→`/`Home`/`End`) station browsing across **5 Layers** or **12 Organizations**, plus a slide-over detail drawer (`RepoSidebar`) with sticky clone/GitHub CTAs, ecosystem connections, back-stack history, human contributors, and local `Explored` progress tracking.
- **`Stack`** — Filterable 5-layer architectural blueprint (*Skills*, *Foundation*, *Infra*, *Security*, *Kits*) with full language filtering, Curator's Notes toggle, Explored filter, Archived indicators, and experience-backed **Curator's Field Notes** by `@hasanyahsitr`.
- **`Pulse`** — Daily automated GitHub Actions radar featuring an astronomical horology dial, 7d/30d rising momentum with transparent baseline dates, latest tagged releases across all layers, recent pushes, and high-signal newly discovered org repos.
- **Search & Access** — `⌘K` / `F` / `/` combobox search across repos, orgs, layers, contributors, and notes; Turkish-aware case/diacritic folding; dark nocturnal & warm archival light themes; and full deep-linkable URLs (`?view=stack`, `?view=pulse`, `?repo=...`) with browser Back/Forward support.

## Roadmap — V1.1 (Planned, Not Yet Shipped)

- **`Stack Builder`** — Capability-pill selector generating curated stack recommendations, copyable quickstart commands, and shareable `?stack=...` recipe URLs.
- **`Community` Registry** — Visually separated from official Google repos (`Official` vs `Community` badges) with strict PR curation and automated CI validation.
- **Weekly Pulse Digest** — Automated Markdown draft summarizing top risers, new releases, and newly added skills/extensions for X and LinkedIn.

See [`PROJECT_BRIEF.md`](PROJECT_BRIEF.md) for the full specification.

---

## Local Development

```bash
npm ci
npm run dev          # local Vite dev server
npm run typecheck    # strict TypeScript check
npm run validate:data # validate seed, latest, and history snapshots
npm run test         # Vitest unit tests
npm run build        # typecheck + validate + vite build + copy open data
npm run sync:dry-run # test GitHub metadata sync without writing files
npm run generate:og  # regenerate OG cards and icons from live data
```

---

## Contributing

V1.1 will open curated PR submissions for high-quality **Antigravity Skills**, **Gemini CLI Extensions**, **Google-ecosystem MCP Servers**, and **Starter Kits**. In the meantime, fixes to official repository descriptions, layers, or Curator notes are welcome — please read [`CONTRIBUTING.md`](CONTRIBUTING.md) and run `npm run validate:data` before opening a PR.

---

## Türkçe Özet

**Google Agent Atlas**, Google'ın 12+ farklı GitHub organizasyonuna dağılmış Gemini, Antigravity, ADK, A2A, Genkit, MCP, Firebase ve Workspace ajan araçlarını tek bir canlı ufuk haritasında birleştiren bağımsız ve açık kaynaklı bir geliştirici kaynağıdır.

- **Varsayılan dil İngilizce (`en`)**, üst çubuktan **tek tıkla Türkçe (`tr`)** geçiş ve Türkçe duyarlı arama destekler.
- **V1 (Yayında):** Etkileşimli `Atlas` ufuk çarkı, sağ detay çekmecesi (`RepoSidebar`), `Stack` (5 katman + `@hasanyahsitr` Küratör Saha Notları) ve günlük GitHub Actions senkronlu canlı `Pulse` radarı.
- **V1.1 (Planlandı):** İnteraktif `Stack Builder`, `Community` PR kayıt defteri ve haftalık X/LinkedIn özeti.

---

## Maintainer & Sponsor

Built and maintained by **Hasan Yahşi** (`@hasanyahsitr`) — Systems & Full-Stack Engineer · Founder @ AEONAVIS.

- GitHub: [github.com/hasanyahsitr](https://github.com/hasanyahsitr)
- Website: [hasanyahsi.com](https://hasanyahsi.com)
- Sponsor this project: [github.com/sponsors/hasanyahsitr](https://github.com/sponsors/hasanyahsitr)

Licensed under the [MIT License](LICENSE).
