import type { Locale } from "../types/atlas";

export interface Dictionary {
  skipToContent: string;
  docTitle: { atlas: string; stack: string; pulse: string };
  tabLabel: string;
  tabs: { atlas: string; stack: string; pulse: string };
  scopeLayers: string;
  scopeOrgs: string;
  scopeAria: string;
  allLayers: string;
  allLangs: string;
  notesFilter: string;
  exploredFilter: string;
  orgFilterActive: (org: string) => string;
  clearOrgFilter: string;
  findBtn: string;
  findTitle: string;
  findPlaceholder: string;
  themeSwitchToDark: string;
  themeSwitchToLight: string;
  langToggleLabel: string;
  langToggleAria: string;
  githubRepoAria: string;
  sponsorLabel: string;
  sponsorShort: string;
  layerStripAria: string;
  closeLabel: string;
  backLabel: string;
  sidebarSearchPlaceholder: string;
  sidebarSearchAria: string;
  atlasCanvasAria: string;
  atlasHeroTitle: string;
  atlasHeroSubtitle: string;
  atlasMapAria: string;
  atlasScrollShowcase: string;
  atlasInspectorFull: string;
  atlasLocateOnMap: string;
  atlasViewAllStack: string;
  atlasLivePush: string;
  atlasZoomIn: string;
  atlasZoomOut: string;
  atlasZoomReset: string;
  atlasMapScale: string;
  atlasSelectedConnections: (n: number) => string;
  atlasNoConnections: string;
  atlasShowcaseSearchPlaceholder: string;
  atlasAllOrgs: string;
  atlasTourPlay: string;
  atlasTourPause: string;
  atlasTourStartAria: string;
  atlasTourStopAria: string;
  captionAtlas: string;
  eyebrowLayer: (idx: number, total: number) => string;
  eyebrowOrg: (idx: number, total: number) => string;
  navHint: (idx: number, total: number) => string;
  navHintMobile: (idx: number, total: number) => string;
  prevStation: string;
  nextStation: string;
  curatorDotLegend: string;
  archivedBadge: string;
  stackHeading: string;
  stackSubtitle: string;
  notesCountLabel: (n: number) => string;
  connectionsCount: (n: number) => string;
  pulseHeading: string;
  pulseSubtitle: string;
  pulseKpiActive7: string;
  pulseKpiStars: string;
  pulseKpiReleases: string;
  pulseKpiNew: string;
  pulseCadenceLabel: string;
  searchHints: string;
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
  pulseDialAria: string;
  pulseDialLegend: { d7: string; d30: string; older: string };
  pulseDialActive7: (n: number) => string;
  pulseRisingTitle: string;
  pulseRisingBaseline: (date: string) => string;
  pulseRisingWindowNote: (date: string, days: number) => string;
  pulseNoRising30: (days: number) => string;
  pulseNoRising: string;
  pulseTopActiveSub: string;
  pulseReleasesTitle: string;
  pulseNoReleases: string;
  pulsePushesTitle: string;
  pulseNoPushes: string;
  pulseTabPushes: string;
  pulseTabDiscovered: string;
  pulseNoDiscovered: string;
  pulseLedgerHeading: string;
  pulseEmptyLedger: string;
  win7d: string;
  win30d: string;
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
  rdStars: string;
  rdForks: string;
  rdIssues: string;
  rdPush: string;
  rdLatestRelease: string;
  rdNoteHeading: string;
  rdContribs: string;
  rdLinks: string;
  rdCopy: string;
  cloneBtn: string;
  rdCopied: string;
  copyFailed: string;
  rdOpenGh: string;
  rdOpenRelease: string;
  copyCloneAria: (name: string) => string;
  markExplored: string;
  exploredDone: string;
  exploredLabel: string;
  resetExplored: string;
  resetExploredAria: string;
  noResults: string;
  emptyFilterTitle: string;
  emptyFilterReset: string;
  reposLabel: string;
  repoCount: (n: number) => string;
  starsUnit: string;
  orgsUnit: string;
  layersUnit: string;
  orgTag: string;
  layerTag: string;
  builderTag: string;
  daysAgo: (d: number) => string;
  footerMaintainer: string;
  footerWebsite: string;
  footerRepo: string;
  footerData: string;
  footerDataShort: string;
  footerSponsorCta: string;
  footerDisclaimer: string;
  footerDisclaimerShort: string;
  footerMetaPrefix: string;
  atlasTagline: string;
  atlasTaglineSub: string;
  backToFullMap: string;
  backToStation: (title: string) => string;
  markAllExplored: (n: number) => string;
  unmarkAllExplored: (n: number) => string;
  connectedSectors: string;
  connectedOrgs: string;
  stackRingMode: string;
  stackGridMode: string;
  stackCenterTitle: string;
  stackDirectoryFilter: string;
  stackAllBadge: (n: number) => string;
  stackSearchPlaceholder: string;
  contributeTitle: string;
  contributeBody: string;
  contributeGhBtn: string;
  contributeGuideBtn: string;
  directoryOpenHint: string;
  reposCountWord: string;
  stationStatsLine: (repos: number, stars: string) => string;
}

export const I18N: Record<Locale, Dictionary> = {
  en: {
    skipToContent: "Skip to main content",
    docTitle: {
      atlas: "Google Agent Atlas — Horizon Map, Stack & Pulse",
      stack: "Stack Blueprint & Field Notes — Google Agent Atlas",
      pulse: "Live Momentum Radar — Google Agent Atlas",
    },
    tabLabel: "View selector",
    tabs: { atlas: "Atlas", stack: "Stack", pulse: "Pulse" },
    scopeLayers: "Layers",
    scopeOrgs: "Orgs",
    scopeAria: "Constellation grouping",
    allLayers: "All Layers",
    allLangs: "All Languages",
    notesFilter: "Curator's Notes",
    exploredFilter: "Explored",
    orgFilterActive: (org) => `Org: ${org}`,
    clearOrgFilter: "Clear org filter",
    findBtn: "Find",
    findTitle: "Search Atlas",
    findPlaceholder: "Search repos, orgs, layers, builders, or notes...",
    themeSwitchToDark: "Switch to dark theme",
    themeSwitchToLight: "Switch to light theme",
    langToggleLabel: "TR",
    langToggleAria: "TR — Switch language to Turkish",
    githubRepoAria: "GitHub — Source repository",
    sponsorLabel: "Sponsor on GitHub",
    sponsorShort: "Sponsor",
    layerStripAria: "Filter by architectural layer",
    closeLabel: "Close",
    backLabel: "Back",
    sidebarSearchPlaceholder: "Search inside drawer...",
    sidebarSearchAria: "Filter repositories",
    atlasCanvasAria:
      "Interactive orbital constellation map of official Google AI agent repositories and their ecosystem connections.",
    atlasHeroTitle: "Google Agent Atlas",
    atlasHeroSubtitle:
      "44 official repos across 12 Google organizations — mapped on one open horizon with daily GitHub telemetry.",
    atlasMapAria:
      "Interactive constellation node graph connecting 44 Google agent repositories across 5 layers and 12 organizations. Click a node to inspect links, double-click for full details.",
    atlasScrollShowcase: "Explore Flagship Showcase",
    atlasInspectorFull: "Full details",
    atlasLocateOnMap: "Locate",
    atlasViewAllStack: "View full Stack →",
    atlasLivePush: "Live push",
    atlasZoomIn: "Zoom in",
    atlasZoomOut: "Zoom out",
    atlasZoomReset: "Reset zoom",
    atlasMapScale: "Scale",
    atlasSelectedConnections: (n) => `Connections (${n})`,
    atlasNoConnections: "Standalone repository in this snapshot.",
    atlasShowcaseSearchPlaceholder: "Search repos, orgs, or @hasanyahsitr notes...",
    atlasAllOrgs: "All Orgs",
    atlasTourPlay: "Tour",
    atlasTourPause: "Pause",
    atlasTourStartAria: "Start guided constellation tour",
    atlasTourStopAria: "Pause guided constellation tour",
    captionAtlas:
      "Interactive constellation map and curated showcase mapping official Google AI agent repositories across 12 GitHub organizations with open JSON telemetry under data/.",
    eyebrowLayer: (idx, total) =>
      `${String(idx).padStart(2, "0")} / ${String(total).padStart(2, "0")} · Architectural Layer`,
    eyebrowOrg: (idx, total) =>
      `${String(idx).padStart(2, "0")} / ${String(total).padStart(2, "0")} · Google Organization`,
    navHint: (idx, total) => `${idx} / ${total} · drag or ← →`,
    navHintMobile: (idx, total) => `${idx} / ${total} · swipe`,
    prevStation: "Previous section",
    nextStation: "Next section",
    curatorDotLegend: "Curator's Field Note",
    archivedBadge: "Archived",
    stackHeading: "Stack Blueprint",
    stackSubtitle:
      "Five architectural layers paired with engineering notes from real production builds.",
    notesCountLabel: (n) => `${n} field ${n === 1 ? "note" : "notes"}`,
    connectionsCount: (n) => `${n} ${n === 1 ? "link" : "links"}`,
    pulseHeading: "Momentum Radar",
    pulseSubtitle:
      "Daily GitHub telemetry across official Google agent repositories and organizations.",
    pulseKpiActive7: "Active ≤7d",
    pulseKpiStars: "Total Stars",
    pulseKpiReleases: "Tagged Releases",
    pulseKpiNew: "New in Orgs",
    pulseCadenceLabel: "Push Cadence",
    searchHints: "↑↓ Navigate · ↵ Open · Esc Close",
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
    pulseDialAria:
      "Astronomical momentum dial ordering tracked Google agent repositories clockwise by most recent push date.",
    pulseDialLegend: { d7: "≤7d", d30: "≤30d", older: ">30d" },
    pulseDialActive7: (n) => `${n} active ≤7d`,
    pulseRisingTitle: "Rising Momentum",
    pulseRisingBaseline: (date) =>
      `Baseline snapshot recorded (${date}). Star deltas activate automatically once a prior daily snapshot is available.`,
    pulseRisingWindowNote: (date, days) => `vs ${date} (${days}d window)`,
    pulseNoRising30: (days) =>
      `30d star deltas unlock automatically once snapshot history reaches 14+ days (currently ${days}d).`,
    pulseNoRising: "No positive star delta in this filter window.",
    pulseTopActiveSub: "Top starred repos active in last 7 days:",
    pulseReleasesTitle: "Latest Releases",
    pulseNoReleases: "No tagged releases returned yet.",
    pulsePushesTitle: "Recent Pushes & Discovery",
    pulseNoPushes: "No pushes recorded in the last 7 days for this filter.",
    pulseTabPushes: "Pushed ≤7d",
    pulseTabDiscovered: "New in Orgs",
    pulseNoDiscovered:
      "No additional high-signal agent repos discovered outside the curated list for this filter.",
    pulseLedgerHeading: "Live Repository Momentum Ledger",
    pulseEmptyLedger: "No repositories match the active layer, org, or recency filter.",
    win7d: "7d",
    win30d: "30d",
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
    rdStars: "Stars",
    rdForks: "Forks",
    rdIssues: "Open Issues",
    rdPush: "Last Push",
    rdLatestRelease: "Latest Release",
    rdNoteHeading: "Curator's Field Note · @hasanyahsitr",
    rdContribs: "Top Contributors",
    rdLinks: "Ecosystem Connections",
    rdCopy: "Copy",
    cloneBtn: "Clone",
    rdCopied: "Copied!",
    copyFailed: "Copy failed",
    rdOpenGh: "Open on GitHub",
    rdOpenRelease: "Release notes",
    copyCloneAria: (name) => `Copy clone command for ${name}`,
    markExplored: "Mark explored",
    exploredDone: "Explored",
    exploredLabel: "explored",
    resetExplored: "Reset",
    resetExploredAria: "Clear explored repository progress",
    noResults: "No matching repos, orgs, layers, or builders found.",
    emptyFilterTitle: "No repositories match the active filters.",
    emptyFilterReset: "Reset filters",
    reposLabel: "repos",
    repoCount: (n) => `${n} ${n === 1 ? "repo" : "repos"}`,
    starsUnit: "stars",
    orgsUnit: "orgs",
    layersUnit: "layers",
    orgTag: "Org filter →",
    layerTag: "Layer filter →",
    builderTag: "Top repo →",
    daysAgo: (d) => (d === 0 ? "Today" : `${d}d ago`),
    footerMaintainer: "Curated & maintained by Hasan Yahşi (@hasanyahsitr)",
    footerWebsite: "hasanyahsi.com",
    footerRepo: "Source Repo",
    footerData: "Open Data JSON",
    footerDataShort: "Open JSON",
    footerSponsorCta: "Sponsor @hasanyahsitr",
    footerDisclaimer:
      "Independent community-curated developer resource. Not affiliated with, sponsored by, or endorsed by Google LLC. Metadata belongs to respective repository owners via public GitHub APIs.",
    footerDisclaimerShort: "Not affiliated with Google LLC",
    footerMetaPrefix: "GitHub API",
    atlasTagline: "Every Google AI agent repo,",
    atlasTaglineSub: "mapped across 12 orgs.",
    backToFullMap: "Back to full map",
    backToStation: (title) => `Back to ${title}`,
    markAllExplored: (n) => `Mark all ${n} explored`,
    unmarkAllExplored: (n) => `Clear ${n} explored`,
    connectedSectors: "Connected Layers",
    connectedOrgs: "Connected Orgs",
    stackRingMode: "Ring",
    stackGridMode: "Blueprint",
    stackCenterTitle: "AGENT STACK",
    stackDirectoryFilter: "Filter repositories...",
    stackAllBadge: (n) => `All (${n})`,
    stackSearchPlaceholder: "Filter stack...",
    contributeTitle: "Open Source & Community",
    contributeBody:
      "Google Agent Atlas is an independent MIT-licensed observatory synced daily from GitHub. Propose a repo, report stale telemetry, or support ongoing curation.",
    contributeGhBtn: "View on GitHub",
    contributeGuideBtn: "Contributing Guide",
    directoryOpenHint: "Open checklist",
    reposCountWord: "official repos",
    stationStatsLine: (repos, stars) => `${repos} repos · ${stars} stars`,
  },
  tr: {
    skipToContent: "Ana içeriğe geç",
    docTitle: {
      atlas: "Google Agent Atlas — Ufuk Haritası, Yığın & Pulse",
      stack: "Mimari Harita & Saha Notları — Google Agent Atlas",
      pulse: "Canlı İvme Radarı — Google Agent Atlas",
    },
    tabLabel: "Görünüm seçici",
    tabs: { atlas: "Atlas", stack: "Stack", pulse: "Pulse" },
    scopeLayers: "Katman",
    scopeOrgs: "Org",
    scopeAria: "Takımyıldız gruplaması",
    allLayers: "Tüm Katmanlar",
    allLangs: "Tüm Diller",
    notesFilter: "Küratör Notları",
    exploredFilter: "İncelenen",
    orgFilterActive: (org) => `Org: ${org}`,
    clearOrgFilter: "Org filtresini temizle",
    findBtn: "Ara",
    findTitle: "Atlas'ta Ara",
    findPlaceholder: "Repo, org, katman, katkıcı veya not ara...",
    themeSwitchToDark: "Karanlık temaya geç",
    themeSwitchToLight: "Aydınlık temaya geç",
    langToggleLabel: "EN",
    langToggleAria: "EN — Dili İngilizceye çevir",
    githubRepoAria: "GitHub — Kaynak repo",
    sponsorLabel: "GitHub'da Sponsor Ol",
    sponsorShort: "Sponsor",
    layerStripAria: "Mimari katmana göre filtrele",
    closeLabel: "Kapat",
    backLabel: "Geri",
    sidebarSearchPlaceholder: "Repolar içinde ara...",
    sidebarSearchAria: "Repoları filtrele",
    atlasCanvasAria:
      "Resmi Google AI ajan repolarını ve ekosistem bağlantılarını gösteren etkileşimli yörünge takımyıldız haritası.",
    atlasHeroTitle: "Google Agent Atlas",
    atlasHeroSubtitle:
      "12 resmi Google organizasyonundaki 44 repo — günlük GitHub telemetrisiyle tek açık haritada.",
    atlasMapAria:
      "5 katman ve 12 organizasyondaki 44 Google ajan reposunu bağlayan etkileşimli takımyıldız grafiği. Bağlantıları incelemek için bir düğüme tıklayın, tam detay için çift tıklayın.",
    atlasScrollShowcase: "Öne Çıkanları Keşfet",
    atlasInspectorFull: "Tüm detaylar",
    atlasLocateOnMap: "Haritada bul",
    atlasViewAllStack: "Tüm Stack'i Gör →",
    atlasLivePush: "Son push",
    atlasZoomIn: "Yakınlaştır",
    atlasZoomOut: "Uzaklaştır",
    atlasZoomReset: "Yakınlaştırmayı sıfırla",
    atlasMapScale: "Ölçek",
    atlasSelectedConnections: (n) => `Bağlantılar (${n})`,
    atlasNoConnections: "Bu anlık görüntüde bağımsız repo.",
    atlasShowcaseSearchPlaceholder: "Repo, org veya @hasanyahsitr notlarında ara...",
    atlasAllOrgs: "Tüm Org'lar",
    atlasTourPlay: "Tur",
    atlasTourPause: "Duraklat",
    atlasTourStartAria: "Otomatik takımyıldız turunu başlat",
    atlasTourStopAria: "Otomatik takımyıldız turunu duraklat",
    captionAtlas:
      "12 GitHub organizasyonundaki resmi Google AI ajan repolarını data/ altındaki açık JSON telemetrisiyle haritalayan etkileşimli takımyıldız ve küratörlü vitrin.",
    eyebrowLayer: (idx, total) =>
      `${String(idx).padStart(2, "0")} / ${String(total).padStart(2, "0")} · Mimari Katman`,
    eyebrowOrg: (idx, total) =>
      `${String(idx).padStart(2, "0")} / ${String(total).padStart(2, "0")} · Google Organizasyonu`,
    navHint: (idx, total) => `${idx} / ${total} · sürükle veya ← →`,
    navHintMobile: (idx, total) => `${idx} / ${total} · kaydır`,
    prevStation: "Önceki bölüm",
    nextStation: "Sonraki bölüm",
    curatorDotLegend: "Küratör Saha Notu",
    archivedBadge: "Arşivlendi",
    stackHeading: "Mimari Yığın",
    stackSubtitle:
      "Gerçek geliştirme deneyiminden saha notlarıyla zenginleştirilmiş 5 mimari katman.",
    notesCountLabel: (n) => `${n} saha notu`,
    connectionsCount: (n) => `${n} bağlantı`,
    pulseHeading: "İvme Radarı",
    pulseSubtitle:
      "Resmi Google ajan repoları ve organizasyonlarında günlük GitHub telemetrisi.",
    pulseKpiActive7: "Aktif ≤7g",
    pulseKpiStars: "Toplam Yıldız",
    pulseKpiReleases: "Sürüm Etiketi",
    pulseKpiNew: "Yeni Keşif",
    pulseCadenceLabel: "Push Dağılımı",
    searchHints: "↑↓ Gezin · ↵ Aç · Esc Kapat",
    captionStack:
      "Yetenekler, Temel, Altyapı & SDK, Güvenlik ve Kitler & Live katmanlarında tam mimari harita — @hasanyahsitr tarafından hazırlanan saha deneyimi notlarıyla birlikte.",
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
    pulseDialAria:
      "İzlenen Google ajan repolarını son push tarihine göre saat yönünde sıralayan astronomik ivme kadranı.",
    pulseDialLegend: { d7: "≤7g", d30: "≤30g", older: ">30g" },
    pulseDialActive7: (n) => `${n} repo son 7g`,
    pulseRisingTitle: "Yükselen İvme",
    pulseRisingBaseline: (date) =>
      `Başlangıç kaydı oluşturuldu (${date}). Yıldız artışları (Δ) bir sonraki günlük senkronizasyondan itibaren otomatik görünür.`,
    pulseRisingWindowNote: (date, days) => `${date} tarihine göre (${days}g aralık)`,
    pulseNoRising30: (days) =>
      `30 günlük yıldız farkları geçmiş veri 14+ güne ulaştığında otomatik açılır (şu an ${days}g).`,
    pulseNoRising: "Bu filtre aralığında pozitif yıldız artışı yok.",
    pulseTopActiveSub: "Son 7 günde aktif en çok yıldızlı repolar:",
    pulseReleasesTitle: "Son Sürümler",
    pulseNoReleases: "Henüz etiketlenmiş sürüm bulunamadı.",
    pulsePushesTitle: "Son Push ve Keşifler",
    pulseNoPushes: "Bu filtrede son 7 günde push kaydı yok.",
    pulseTabPushes: "Push ≤7g",
    pulseTabDiscovered: "Yeni Keşifler",
    pulseNoDiscovered:
      "Bu filtrede küratörlü liste dışında yüksek sinyalli yeni ajan reposu tespit edilmedi.",
    pulseLedgerHeading: "Canlı Repo İvme Defteri",
    pulseEmptyLedger: "Seçili katman, org veya güncellik filtresiyle eşleşen repo yok.",
    win7d: "7g",
    win30d: "30g",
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
    rdStars: "Yıldız",
    rdForks: "Fork",
    rdIssues: "Açık Issue",
    rdPush: "Son Push",
    rdLatestRelease: "Son Sürüm",
    rdNoteHeading: "Küratör Saha Notu · @hasanyahsitr",
    rdContribs: "Öne Çıkan Katkıcılar",
    rdLinks: "Ekosistem Bağlantıları",
    rdCopy: "Kopyala",
    cloneBtn: "Klonla",
    rdCopied: "Kopyalandı!",
    copyFailed: "Kopyalanamadı",
    rdOpenGh: "GitHub'da Aç",
    rdOpenRelease: "Sürüm notları",
    copyCloneAria: (name) => `${name} için klonlama komutunu kopyala`,
    markExplored: "İşaretle",
    exploredDone: "İncelendi",
    exploredLabel: "incelendi",
    resetExplored: "Sıfırla",
    resetExploredAria: "İncelenen repo ilerlemesini temizle",
    noResults: "Eşleşen repo, org, katman veya katkıcı bulunamadı.",
    emptyFilterTitle: "Seçili filtrelerle eşleşen repo bulunamadı.",
    emptyFilterReset: "Filtreleri sıfırla",
    reposLabel: "repo",
    repoCount: (n) => `${n} repo`,
    starsUnit: "yıldız",
    orgsUnit: "org",
    layersUnit: "katman",
    orgTag: "Org filtresi →",
    layerTag: "Katman filtresi →",
    builderTag: "Ana repo →",
    daysAgo: (d) => (d === 0 ? "Bugün" : `${d}g önce`),
    footerMaintainer: "Hazırlayan ve sürdüren: Hasan Yahşi (@hasanyahsitr)",
    footerWebsite: "hasanyahsi.com",
    footerRepo: "Kaynak Repo",
    footerData: "Açık Veri JSON",
    footerDataShort: "Açık JSON",
    footerSponsorCta: "@hasanyahsitr'a Sponsor Ol",
    footerDisclaimer:
      "Bağımsız ve topluluk kürasyonlu geliştirici kaynağıdır. Google LLC ile bağlantılı değildir veya desteklenmemektedir. Depo metaverileri açık GitHub API üzerinden ilgili sahiplerine aittir.",
    footerDisclaimerShort: "Google ile bağlantısızdır",
    footerMetaPrefix: "GitHub API",
    atlasTagline: "Tüm Google AI ajan repoları,",
    atlasTaglineSub: "12 organizasyonda tek haritada.",
    backToFullMap: "Tam haritaya dön",
    backToStation: (title) => `${title} listesine dön`,
    markAllExplored: (n) => `${n} reponun tümünü işaretle`,
    unmarkAllExplored: (n) => `${n} işareti kaldır`,
    connectedSectors: "Bağlı Katmanlar",
    connectedOrgs: "Bağlı Organizasyonlar",
    stackRingMode: "Halka",
    stackGridMode: "Liste",
    stackCenterTitle: "AJAN YIĞINI",
    stackDirectoryFilter: "Repoları filtrele...",
    stackAllBadge: (n) => `Tümü (${n})`,
    stackSearchPlaceholder: "Yığında ara...",
    contributeTitle: "Açık Kaynak & Topluluk",
    contributeBody:
      "Google Agent Atlas, GitHub'dan günlük senkronize edilen MIT lisanslı bağımsız bir gözlemevidir. Repo önerin, eksik telemetri bildirin veya kürasyonu destekleyin.",
    contributeGhBtn: "GitHub'da Gör",
    contributeGuideBtn: "Katkı Rehberi",
    directoryOpenHint: "Listeyi aç",
    reposCountWord: "resmi repo",
    stationStatsLine: (repos, stars) => `${repos} repo · ${stars} yıldız`,
  },
};

export function formatNumber(n: number, locale: Locale): string {
  return n.toLocaleString(locale === "tr" ? "tr-TR" : "en-US");
}

export function formatCompact(n: number, locale: Locale = "en"): string {
  if (n >= 100000) return `${Math.round(n / 1000)}K`;
  if (n >= 1000) {
    const val = (n / 1000).toFixed(1).replace(/\.0$/, "");
    return `${locale === "tr" ? val.replace(".", ",") : val}K`;
  }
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
