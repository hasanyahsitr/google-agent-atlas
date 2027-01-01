import type { Locale } from "../types/atlas";

export interface Dictionary {
  siteTitle: string;
  byline: string;
  tabLabel: string;
  tabs: { atlas: string; stack: string; pulse: string };
  allLayers: string;
  allOrgs: string;
  allLangs: string;
  notesFilter: string;
  findBtn: string;
  findTitle: string;
  findPlaceholder: string;
  findGroups: { repos: string; orgs: string; layers: string; builders: string };
  themeSwitchToDark: string;
  themeSwitchToLight: string;
  langToggleLabel: string;
  githubLabel: string;
  sponsorLabel: string;
  sponsorShort: string;
  orgFilterAria: string;
  layerStripAria: string;
  closeLabel: string;
  ensembleHint: string;
  heroTitle: string;
  heroSubtitle: string;
  rotateLeftLabel: string;
  rotateRightLabel: string;
  dragHint: string;
  legendLeft: string;
  legendRight: string;
  chordModes: { both: string; arch: string; contrib: string };
  clearPin: string;
  pinnedContrib: string;
  mobileBuildersHeading: string;
  mobileReposHeading: string;
  captionAtlas: string;
  captionStack: string;
  captionPulse: string;
  kpiRepos: string;
  kpiLayers: string;
  kpiStars: string;
  kpiForks: string;
  kpiActive: string;
  recencyAll: string;
  recency7: string;
  recency30: string;
  recencyOld: string;
  pulseSyncedPrefix: string;
  pulseOpenData: string;
  pulseRisingTitle: string;
  pulseRisingBaseline: (date: string) => string;
  pulseTopActiveSub: string;
  pulseReleasesTitle: string;
  pulseNoReleases: string;
  pulsePushesTitle: string;
  pulseTabPushes: string;
  pulseTabDiscovered: string;
  pulseNoDiscovered: string;
  pulseLedgerHeading: string;
  sortLabel: string;
  sortPushed: string;
  sortStars: string;
  sortDelta7: string;
  sortForks: string;
  sortName: string;
  thRepo: string;
  thLayer: string;
  thLang: string;
  thStars: string;
  thDelta7: string;
  thForks: string;
  thRelease: string;
  thPush: string;
  rdOfficial: string;
  rdStars: string;
  rdForks: string;
  rdIssues: string;
  rdPush: string;
  rdLatestRelease: string;
  rdNoteHeading: string;
  rdContribs: string;
  rdLinks: string;
  rdCopy: string;
  rdCopied: string;
  rdOpenGh: string;
  rdOpenRelease: string;
  copyCloneAria: (name: string) => string;
  noResults: string;
  emptyFilterTitle: string;
  emptyFilterReset: string;
  commitsLabel: string;
  reposLabel: string;
  layersLabel: string;
  reposUpper: string;
  orgTag: string;
  layerTag: string;
  builderTag: string;
  daysAgo: (d: number) => string;
  footerMaintainer: string;
  footerWebsite: string;
  footerRepo: string;
  footerData: string;
  footerSponsorCta: string;
  footerDisclaimer: string;
  footerMetaPrefix: string;
}

export const I18N: Record<Locale, Dictionary> = {
  en: {
    siteTitle: "GOOGLE AGENT ATLAS",
    byline: "by @hasanyahsitr",
    tabLabel: "View selector",
    tabs: { atlas: "Atlas", stack: "Stack", pulse: "Pulse" },
    allLayers: "All Layers",
    allOrgs: "All Orgs",
    allLangs: "All Languages",
    notesFilter: "Curator's Notes",
    findBtn: "Find",
    findTitle: "Search Atlas",
    findPlaceholder: "Search repos, orgs, layers, builders, or notes...",
    findGroups: {
      repos: "Repositories",
      orgs: "Organizations",
      layers: "Layers",
      builders: "Top Builders",
    },
    themeSwitchToDark: "Switch to dark theme",
    themeSwitchToLight: "Switch to light theme",
    langToggleLabel: "TR",
    githubLabel: "GitHub",
    sponsorLabel: "Sponsor on GitHub",
    sponsorShort: "Sponsor",
    orgFilterAria: "Filter by Google GitHub organization",
    layerStripAria: "Filter by architectural layer",
    closeLabel: "Close",
    ensembleHint: "Drag the glowing horizon to orbit · Click a repo to inspect · Click a builder to pin",
    heroTitle: "Google Agent Atlas",
    heroSubtitle:
      "Every official Gemini, Antigravity, ADK, A2A, Genkit, MCP, Firebase, and Workspace repo across 12 Google orgs — mapped on one open horizon.",
    rotateLeftLabel: "Rotate arch left",
    rotateRightLabel: "Rotate arch right",
    dragHint: "Drag to orbit",
    legendLeft: "Top Builders (Inner Arc)",
    legendRight: "Official Repos (Right Arc)",
    chordModes: {
      both: "Stack + Builders",
      arch: "Architecture Only",
      contrib: "Builders Only",
    },
    clearPin: "Clear Pin",
    pinnedContrib: "Pinned:",
    mobileBuildersHeading: "Multi-repo Builders",
    mobileReposHeading: "Official Repositories",
    captionAtlas:
      "How Google's open-source AI agent stack connects across 12 GitHub organizations. Multi-repo human builders sit on the left arc; official repos grouped into 5 layers sit on the right with live cross-layer chords.",
    captionStack:
      "Complete 5-layer architectural blueprint covering Skills, Foundation, Infra, Security, and Kits — enriched with experience-backed Curator's Field Notes by @hasanyahsitr.",
    captionPulse:
      "Daily automated momentum radar powered by GitHub Actions and transparent in-repo JSON snapshots under data/. Track star deltas, latest releases, recent pushes, and newly discovered repos.",
    kpiRepos: "Repos",
    kpiLayers: "Layers",
    kpiStars: "Stars",
    kpiForks: "Forks",
    kpiActive: "Active (30d)",
    recencyAll: "All",
    recency7: "Last 7 Days",
    recency30: "Last 30 Days",
    recencyOld: "Earlier",
    pulseSyncedPrefix: "Snapshot",
    pulseOpenData: "Open JSON",
    pulseRisingTitle: "Rising Momentum",
    pulseRisingBaseline: (date) =>
      `Baseline snapshot recorded (${date}). Star deltas activate automatically once a prior daily snapshot is available.`,
    pulseTopActiveSub: "Top starred repos active in last 7 days:",
    pulseReleasesTitle: "Latest Releases",
    pulseNoReleases: "No tagged releases returned yet.",
    pulsePushesTitle: "Recent Pushes & Discovery",
    pulseTabPushes: "Pushed ≤7d",
    pulseTabDiscovered: "New in Orgs",
    pulseNoDiscovered: "No additional agent repos discovered outside the curated list in the latest scan.",
    pulseLedgerHeading: "Live Repository Momentum Ledger",
    sortLabel: "Sort:",
    sortPushed: "Last Push",
    sortStars: "Stars",
    sortDelta7: "7d Delta",
    sortForks: "Forks",
    sortName: "Name",
    thRepo: "Repository",
    thLayer: "Layer",
    thLang: "Language",
    thStars: "Stars",
    thDelta7: "7d Δ",
    thForks: "Forks",
    thRelease: "Release",
    thPush: "Last Push",
    rdOfficial: "Official Google Org",
    rdStars: "Stars",
    rdForks: "Forks",
    rdIssues: "Open Issues",
    rdPush: "Last Push",
    rdLatestRelease: "Latest Release",
    rdNoteHeading: "Curator's Field Note · @hasanyahsitr",
    rdContribs: "Top Contributors",
    rdLinks: "Ensemble Connections",
    rdCopy: "Copy",
    rdCopied: "Copied!",
    rdOpenGh: "Open on GitHub",
    rdOpenRelease: "Release notes",
    copyCloneAria: (name) => `Copy clone command for ${name}`,
    noResults: "No matching repos, orgs, layers, or builders found.",
    emptyFilterTitle: "No repositories match the active filters.",
    emptyFilterReset: "Reset filters",
    commitsLabel: "commits",
    reposLabel: "repos",
    layersLabel: "LAYERS",
    reposUpper: "REPOS",
    orgTag: "Org filter →",
    layerTag: "Layer filter →",
    builderTag: "Pin in Atlas →",
    daysAgo: (d) => (d === 0 ? "Today" : `${d}d ago`),
    footerMaintainer: "Curated & maintained by Hasan Yahşi (@hasanyahsitr)",
    footerWebsite: "hasanyahsi.com",
    footerRepo: "Source Repo",
    footerData: "Open Data JSON",
    footerSponsorCta: "Sponsor @hasanyahsitr",
    footerDisclaimer:
      "Independent community-curated developer resource. Not affiliated with, sponsored by, or endorsed by Google LLC. Metadata belongs to respective repository owners via public GitHub APIs.",
    footerMetaPrefix: "GitHub API",
  },
  tr: {
    siteTitle: "GOOGLE AGENT ATLAS",
    byline: "@hasanyahsitr tarafından",
    tabLabel: "Görünüm seçici",
    tabs: { atlas: "Atlas", stack: "Stack", pulse: "Pulse" },
    allLayers: "Tüm Katmanlar",
    allOrgs: "Tüm Org'lar",
    allLangs: "Tüm Diller",
    notesFilter: "Küratör Notları",
    findBtn: "Ara",
    findTitle: "Atlas'ta Ara",
    findPlaceholder: "Repo, org, katman, katkıcı veya not ara...",
    findGroups: {
      repos: "Repolar",
      orgs: "Organizasyonlar",
      layers: "Katmanlar",
      builders: "Öne Çıkan Katkıcılar",
    },
    themeSwitchToDark: "Karanlık temaya geç",
    themeSwitchToLight: "Aydınlık temaya geç",
    langToggleLabel: "EN",
    githubLabel: "GitHub",
    sponsorLabel: "GitHub'da Sponsor Ol",
    sponsorShort: "Sponsor",
    orgFilterAria: "Google GitHub organizasyonuna göre filtrele",
    layerStripAria: "Mimari katmana göre filtrele",
    closeLabel: "Kapat",
    ensembleHint: "Yörüngeyi döndürmek için sürükle · Repoya tıkla incele · Katkıcıya tıkla sabitle",
    heroTitle: "Google Agent Atlas",
    heroSubtitle:
      "12 Google organizasyonundaki resmi Gemini, Antigravity, ADK, A2A, Genkit, MCP, Firebase ve Workspace depolarının tek açık ufuk haritası.",
    rotateLeftLabel: "Yayı sola döndür",
    rotateRightLabel: "Yayı sağa döndür",
    dragHint: "Sürükleyerek döndür",
    legendLeft: "Öne Çıkan Katkıcılar (İç Yay)",
    legendRight: "Resmi Repolar (Sağ Yay)",
    chordModes: {
      both: "Katman + Katkıcı",
      arch: "Sadece Mimari",
      contrib: "Sadece Katkıcı",
    },
    clearPin: "Seçimi Temizle",
    pinnedContrib: "Sabitli:",
    mobileBuildersHeading: "Çoklu Repo Katkıcıları",
    mobileReposHeading: "Resmi Repolar",
    captionAtlas:
      "Google'ın 12 GitHub organizasyonuna dağılmış açık kaynak AI ajan yığınının canlı bağlantıları. Sol yayda çoklu repo katkıcıları, sağ yayda ise 5 mimari katmandaki resmi repolar yer alır.",
    captionStack:
      "Skills, Foundation, Infra, Security ve Kits katmanlarında tam mimari harita — @hasanyahsitr tarafından hazırlanan saha deneyimi notlarıyla birlikte.",
    captionPulse:
      "GitHub Actions ile günlük güncellenen ve data/ altındaki şeffaf JSON anlık görüntüleriyle çalışan canlı ivme radarı. Yıldız farklarını, sürümleri ve yeni keşfedilen repoları takip edin.",
    kpiRepos: "Repo",
    kpiLayers: "Katman",
    kpiStars: "Yıldız",
    kpiForks: "Fork",
    kpiActive: "Aktif (30g)",
    recencyAll: "Tümü",
    recency7: "Son 7 Gün",
    recency30: "Son 30 Gün",
    recencyOld: "Önceki",
    pulseSyncedPrefix: "Güncelleme",
    pulseOpenData: "Açık JSON",
    pulseRisingTitle: "Yükselen İvme",
    pulseRisingBaseline: (date) =>
      `Başlangıç kaydı oluşturuldu (${date}). Yıldız artışları (Δ) bir sonraki günlük senkronizasyondan itibaren otomatik görünür.`,
    pulseTopActiveSub: "Son 7 günde aktif en çok yıldızlı repolar:",
    pulseReleasesTitle: "Son Sürümler",
    pulseNoReleases: "Henüz etiketlenmiş sürüm bulunamadı.",
    pulsePushesTitle: "Son Push ve Keşifler",
    pulseTabPushes: "Push ≤7g",
    pulseTabDiscovered: "Yeni Keşifler",
    pulseNoDiscovered: "Son taramada küratörlü liste dışında yeni ajan reposu tespit edilmedi.",
    pulseLedgerHeading: "Canlı Repo İvme Defteri",
    sortLabel: "Sırala:",
    sortPushed: "Son Push",
    sortStars: "Yıldız",
    sortDelta7: "7g Fark",
    sortForks: "Fork",
    sortName: "Ad",
    thRepo: "Repo",
    thLayer: "Katman",
    thLang: "Dil",
    thStars: "Yıldız",
    thDelta7: "7g Δ",
    thForks: "Fork",
    thRelease: "Sürüm",
    thPush: "Son Push",
    rdOfficial: "Resmi Google Org",
    rdStars: "Yıldız",
    rdForks: "Fork",
    rdIssues: "Açık Issue",
    rdPush: "Son Push",
    rdLatestRelease: "Son Sürüm",
    rdNoteHeading: "Küratör Saha Notu · @hasanyahsitr",
    rdContribs: "Öne Çıkan Katkıcılar",
    rdLinks: "Ensemble Bağlantıları",
    rdCopy: "Kopyala",
    rdCopied: "Kopyalandı!",
    rdOpenGh: "GitHub'da Aç",
    rdOpenRelease: "Sürüm notları",
    copyCloneAria: (name) => `${name} için klonlama komutunu kopyala`,
    noResults: "Eşleşen repo, org, katman veya katkıcı bulunamadı.",
    emptyFilterTitle: "Seçili filtrelerle eşleşen repo bulunamadı.",
    emptyFilterReset: "Filtreleri sıfırla",
    commitsLabel: "katkı",
    reposLabel: "repo",
    layersLabel: "KATMAN",
    reposUpper: "REPO",
    orgTag: "Org filtresi →",
    layerTag: "Katman filtresi →",
    builderTag: "Atlas'ta sabitle →",
    daysAgo: (d) => (d === 0 ? "Bugün" : `${d}g önce`),
    footerMaintainer: "Hazırlayan ve sürdüren: Hasan Yahşi (@hasanyahsitr)",
    footerWebsite: "hasanyahsi.com",
    footerRepo: "Kaynak Repo",
    footerData: "Açık Veri JSON",
    footerSponsorCta: "@hasanyahsitr'a Sponsor Ol",
    footerDisclaimer:
      "Bağımsız ve topluluk kürasyonlu geliştirici kaynağıdır. Google LLC ile bağlantılı değildir veya desteklenmemektedir. Depo metaverileri açık GitHub API üzerinden ilgili sahiplerine aittir.",
    footerMetaPrefix: "GitHub API",
  },
};

export function formatNumber(n: number, locale: Locale): string {
  return n.toLocaleString(locale === "tr" ? "tr-TR" : "en-US");
}

export function formatCompact(n: number): string {
  if (n >= 100000) return `${Math.round(n / 1000)}K`;
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace(/\.0$/, "")}K`;
  return String(n);
}

export function daysSince(dateStr: string, snapshotDate: string): number {
  const snapMs = Date.parse(`${snapshotDate}T00:00:00Z`);
  const ms = Date.parse(`${dateStr}T00:00:00Z`);
  if (!Number.isFinite(snapMs) || !Number.isFinite(ms)) return 0;
  return Math.max(0, Math.round((snapMs - ms) / 86400000));
}

export function formatDelta(delta: number | null | undefined, locale: Locale): string {
  if (typeof delta !== "number") return "—";
  if (delta === 0) return "0";
  const prefix = delta > 0 ? "+" : "";
  return `${prefix}${formatNumber(delta, locale)}`;
}
