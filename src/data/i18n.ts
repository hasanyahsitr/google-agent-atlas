import type { Locale } from "../types/atlas";

export interface Dictionary {
  skipToContent: string;
  docTitle: { atlas: string; stack: string; builder: string; pulse: string };
  tabLabel: string;
  tabs: { atlas: string; stack: string; builder: string; pulse: string };
  scopeDisciplines: string;
  scopeLayers: string;
  scopeOrgs: string;
  scopeAria: string;
  allLayers: string;
  allLangs: string;
  allEcosystems: string;
  ecoGoogle: string;
  ecoClaude: string;
  ecoOpenai: string;
  ecoOpen: string;
  kindAll: string;
  kindCourse: string;
  kindDocs: string;
  kindSkill: string;
  kindRepo: string;
  kindPaper: string;
  levelAll: string;
  levelBeginner: string;
  levelIntermediate: string;
  levelAdvanced: string;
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
  captionBuilder: string;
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
  pulseSubRadar: string;
  pulseSubCommunity: string;
  pulseSubBuilders: string;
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
  rdOpenResource: string;
  rdDocsLink: string;
  rdQuickstartLabel: string;
  rdCompareBtn: string;
  rdTopicsLabel: string;
  copyCloneAria: (name: string) => string;
  markExplored: string;
  exploredDone: string;
  exploredLabel: string;
  masteredLabel: string;
  markMastered: string;
  masteredDone: string;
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
  disciplinesUnit: string;
  skillsUnit: string;
  resourcesUnit: string;
  orgTag: string;
  layerTag: string;
  builderTag: string;
  disciplineTag: string;
  skillTag: string;
  resourceTag: string;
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
  markAllSkillsMastered: (n: number) => string;
  unmarkAllSkillsMastered: (n: number) => string;
  connectedSectors: string;
  connectedOrgs: string;
  connectedDisciplines: string;
  stackRingMode: string;
  stackGridMode: string;
  stackLabelsOn: string;
  stackLabelsOff: string;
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
  disciplineStatsLine: (skills: number, resources: string) => string;
  loadingResources: string;
  loadResourcesError: string;
  retryBtn: string;
  loadMoreBtn: (remaining: number) => string;
  showingOf: (shown: number, total: number) => string;
  compareTitle: string;
  compareSubtitle: string;
  compareLeftLabel: string;
  compareRightLabel: string;
  compareMetric: string;
  comparePresets: string;
  compareInstall: string;
  compareEcosystem: string;
  compareLicense: string;
  compareNote: string;
  builderHeading: string;
  builderSubtitle: string;
  builderPresets: string;
  builderEcosystem: string;
  builderLanguage: string;
  builderPattern: string;
  builderIntegrations: string;
  builderRecommendedTools: string;
  builderLearningPath: string;
  builderArchFlow: string;
  builderQuickstart: string;
  builderCopyUrl: string;
  digestTitle: string;
  digestSubtitle: string;
  digestCopyMd: string;
  digestOpenFile: string;
  communityTitle: string;
  communitySubtitle: string;
  communityOfficialBadge: string;
  communityBadge: string;
  communityEmptyTitle: string;
  communityEmptyBody: string;
  communityRulesTitle: string;
  communityCopyJson: string;
  communityOpenPr: string;
  buildersTitle: string;
  buildersSubtitle: string;
  buildersSearchPlaceholder: string;
  buildersCommitsUnit: string;
  buildersReposUnit: string;
  trackLabels: [string, string, string, string];
  modeTree: string;
  modeAllMap: string;
  modeLayers: string;
  modeOrgs: string;
  openInDrawer: string;
  transferRoutes: string;
  selectSkillHint: string;
  searchResourcesShort: string;
  matrixHoverHint: string;
  matrixConnectedTo: string;
  matrixHeading: string;
  matrixSubtitle: string;
  allMapHeading: string;
  allMapSubtitle: string;
}

export const I18N: Record<Locale, Dictionary> = {
  en: {
    skipToContent: "Skip to main content",
    docTitle: {
      atlas: "AI Skill Atlas — Free AI Courses, Skills & Agent Observatory",
      stack: "Tools Architectural Matrix & Blueprint — AI Skill Atlas",
      builder: "Stack & Learning Path Builder — AI Skill Atlas",
      pulse: "Live Radar, Community & Builders — AI Skill Atlas",
    },
    tabLabel: "View selector",
    tabs: { atlas: "Skills", stack: "Tools", builder: "Builder", pulse: "Pulse" },
    scopeDisciplines: "Tree",
    scopeLayers: "Layers",
    scopeOrgs: "Orgs",
    scopeAria: "Horizon wheel grouping",
    allLayers: "All Layers",
    allLangs: "All Languages",
    allEcosystems: "All",
    ecoGoogle: "Google",
    ecoClaude: "Claude",
    ecoOpenai: "OpenAI",
    ecoOpen: "Open Source",
    kindAll: "All",
    kindCourse: "Course",
    kindDocs: "Docs",
    kindSkill: "SKILL.md",
    kindRepo: "Repo",
    kindPaper: "Paper",
    levelAll: "All levels",
    levelBeginner: "Beginner",
    levelIntermediate: "Intermediate",
    levelAdvanced: "Advanced",
    notesFilter: "Field Notes",
    exploredFilter: "Explored",
    orgFilterActive: (org) => `Org: ${org}`,
    clearOrgFilter: "Clear org filter",
    findBtn: "Find",
    findTitle: "Search AI Skill Atlas",
    findPlaceholder: "Search 16 disciplines, 72 skills, courses, SKILL.md, repos, papers...",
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
    sidebarSearchPlaceholder: "Filter resources inside...",
    sidebarSearchAria: "Filter drawer entries",
    atlasCanvasAria:
      "Interactive horizon wheel mapping 16 AI disciplines, 72 skills, and thousands of free learning resources across Google, Claude, OpenAI, and Open Source.",
    atlasHeroTitle: "AI Skill Atlas",
    atlasHeroSubtitle:
      "16 disciplines, 72 skills, and thousands of verified free courses, SKILL.md modules, repos & papers across Google, Claude, OpenAI & Open Source.",
    atlasMapAria: "Interactive orbital horizon map.",
    atlasScrollShowcase: "Explore Showcase",
    atlasInspectorFull: "Full details",
    atlasLocateOnMap: "Locate",
    atlasViewAllStack: "View full Tools →",
    atlasLivePush: "Live push",
    atlasZoomIn: "Zoom in",
    atlasZoomOut: "Zoom out",
    atlasZoomReset: "Reset zoom",
    atlasMapScale: "Scale",
    atlasSelectedConnections: (n) => `Connections (${n})`,
    atlasNoConnections: "Standalone repository in this snapshot.",
    atlasShowcaseSearchPlaceholder: "Search tools, orgs, or @hasanyahsitr notes...",
    atlasAllOrgs: "All Orgs",
    atlasTourPlay: "Tour",
    atlasTourPause: "Pause",
    atlasTourStartAria: "Start guided tour",
    atlasTourStopAria: "Pause guided tour",
    captionAtlas:
      "Independent AI Skill Atlas mapping official Google, Anthropic, OpenAI & open-source learning resources with transparent JSON shards under data/.",
    captionBuilder:
      "Interactive multi-vendor Stack & Learning Path Builder generating toolkits, skill checklists, quickstart commands, and shareable URLs.",
    eyebrowLayer: (idx, total) => `${String(idx).padStart(2, "0")} / ${String(total).padStart(2, "0")} · Layer`,
    eyebrowOrg: (idx, total) => `${String(idx).padStart(2, "0")} / ${String(total).padStart(2, "0")} · Org`,
    navHint: (idx, total) => `${idx} / ${total} · drag or ← →`,
    navHintMobile: (idx, total) => `${idx} / ${total} · swipe`,
    prevStation: "Previous section",
    nextStation: "Next section",
    curatorDotLegend: "Curator's Field Note",
    archivedBadge: "Archived",
    stackHeading: "Tools Blueprint",
    stackSubtitle:
      "Flagship official repositories across Google, Claude, OpenAI, MCP, and Open Source with Field Notes.",
    notesCountLabel: (n) => `${n} field ${n === 1 ? "note" : "notes"}`,
    connectionsCount: (n) => `${n} ${n === 1 ? "link" : "links"}`,
    pulseHeading: "Momentum & Community",
    pulseSubtitle:
      "Daily GitHub telemetry across official Google agent repos, verified community registry, and builders directory.",
    pulseKpiActive7: "Active ≤7d",
    pulseKpiStars: "Total Stars",
    pulseKpiReleases: "Tagged Releases",
    pulseKpiNew: "New in Orgs",
    pulseCadenceLabel: "Push Cadence",
    pulseSubRadar: "Radar",
    pulseSubCommunity: "Community",
    pulseSubBuilders: "Builders",
    searchHints: "↑↓ Navigate · ↵ Open · Esc Close",
    captionStack:
      "Concentric monogram ring and 5-layer blueprint comparing Google, Claude, OpenAI, and open-source agent tools with @hasanyahsitr Field Notes.",
    captionPulse:
      "Automated GitHub Actions radar, weekly ecosystem digest, strict community PR registry, and searchable human builders directory.",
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
      "Astronomical momentum dial ordering tracked official Google agent repositories clockwise by most recent push date.",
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
    pulseLedgerHeading: "Live Google Repository Momentum Ledger",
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
    rdOpenResource: "Open resource",
    rdDocsLink: "Docs",
    rdQuickstartLabel: "Quickstart / Install",
    rdCompareBtn: "Compare",
    rdTopicsLabel: "Topics (click to search)",
    copyCloneAria: (name) => `Copy clone command for ${name}`,
    markExplored: "Mark explored",
    exploredDone: "Explored",
    exploredLabel: "explored",
    masteredLabel: "mastered",
    markMastered: "Mark mastered",
    masteredDone: "Mastered",
    resetExplored: "Reset",
    resetExploredAria: "Clear saved learning progress",
    noResults: "No matching disciplines, skills, tools, or resources found.",
    emptyFilterTitle: "No entries match the active filters.",
    emptyFilterReset: "Reset filters",
    reposLabel: "repos",
    repoCount: (n) => `${n} ${n === 1 ? "repo" : "repos"}`,
    starsUnit: "stars",
    orgsUnit: "orgs",
    layersUnit: "layers",
    disciplinesUnit: "disciplines",
    skillsUnit: "skills",
    resourcesUnit: "resources",
    orgTag: "Org filter →",
    layerTag: "Layer filter →",
    builderTag: "Top repo →",
    disciplineTag: "Discipline →",
    skillTag: "Skill library →",
    resourceTag: "Open →",
    daysAgo: (d) => (d === 0 ? "Today" : `${d}d ago`),
    footerMaintainer: "Curated & maintained by Hasan Yahşi (@hasanyahsitr)",
    footerWebsite: "hasanyahsi.com",
    footerRepo: "Source Repo",
    footerData: "Open Data JSON",
    footerDataShort: "Open JSON",
    footerSponsorCta: "Sponsor @hasanyahsitr",
    footerDisclaimer:
      "Independent community-curated atlas. Not affiliated with, sponsored by, or endorsed by Google LLC, Anthropic, or OpenAI. Metadata pulled from public official APIs and open documentation.",
    footerDisclaimerShort: "Independent · Not Google/Anthropic/OpenAI",
    footerMetaPrefix: "Open APIs",
    atlasTagline: "Every AI skill & free resource,",
    atlasTaglineSub: "mapped across Google, Claude, OpenAI & OSS.",
    backToFullMap: "Back to full tree",
    backToStation: (title) => `Back to ${title}`,
    markAllExplored: (n) => `Mark all ${n} explored`,
    unmarkAllExplored: (n) => `Clear ${n} explored`,
    markAllSkillsMastered: (n) => `Mark all ${n} skills mastered`,
    unmarkAllSkillsMastered: (n) => `Clear ${n} mastered skills`,
    connectedSectors: "Connected Layers",
    connectedOrgs: "Connected Orgs",
    connectedDisciplines: "Connected Disciplines",
    stackRingMode: "Matrix",
    stackGridMode: "Blueprint",
    stackLabelsOn: "Labels on",
    stackLabelsOff: "Labels",
    stackCenterTitle: "AI TOOL STACK",
    stackDirectoryFilter: "Filter entries...",
    stackAllBadge: (n) => `All (${n})`,
    stackSearchPlaceholder: "Filter tools...",
    contributeTitle: "Open Source & Community",
    contributeBody:
      "AI Skill Atlas is MIT-licensed and updated automatically from GitHub, official SKILL.md catalogs, and arXiv. Propose a verified resource or support curation.",
    contributeGhBtn: "View on GitHub",
    contributeGuideBtn: "Contributing Guide",
    directoryOpenHint: "Open skill library",
    reposCountWord: "official repos",
    stationStatsLine: (repos, stars) => `${repos} repos · ${stars} stars`,
    disciplineStatsLine: (skills, resources) => `${skills} skills · ${resources} free resources`,
    loadingResources: "Loading verified resources...",
    loadResourcesError: "Could not load this discipline shard.",
    retryBtn: "Retry",
    loadMoreBtn: (remaining) => `Load more (${remaining} left)`,
    showingOf: (shown, total) => `Showing ${shown} of ${total}`,
    compareTitle: "Compare AI Tools Side-by-Side",
    compareSubtitle: "Compare Google, Claude, OpenAI, and open-source frameworks, CLIs, and protocols.",
    compareLeftLabel: "Tool A",
    compareRightLabel: "Tool B",
    compareMetric: "Metric",
    comparePresets: "Quick presets",
    compareInstall: "Install",
    compareEcosystem: "Ecosystem",
    compareLicense: "License",
    compareNote: "Curator Note",
    builderHeading: "Stack & Learning Path Builder",
    builderSubtitle:
      "Choose your ecosystem, language, pattern, and integrations to get a recommended toolkit and matching free learning path.",
    builderPresets: "Starter Blueprints",
    builderEcosystem: "Ecosystem",
    builderLanguage: "Language",
    builderPattern: "Pattern",
    builderIntegrations: "Integrations",
    builderRecommendedTools: "Recommended Tool Stack",
    builderLearningPath: "Matched Learning Path (Skills)",
    builderArchFlow: "Minimal Architecture Flow",
    builderQuickstart: "Combined Quickstart",
    builderCopyUrl: "Copy shareable URL",
    digestTitle: "Weekly Ecosystem Digest",
    digestSubtitle: "Auto-generated Markdown summary ready to share on X or LinkedIn.",
    digestCopyMd: "Copy Markdown",
    digestOpenFile: "Open digest",
    communityTitle: "Verified Community Registry",
    communitySubtitle:
      "Zero fabricated entries: community repos appear here only after passing automated CI checks and manual review by @hasanyahsitr.",
    communityOfficialBadge: "Official",
    communityBadge: "Community",
    communityEmptyTitle: "Ready for first verified community PRs",
    communityEmptyBody:
      "Submit an active, OSI-licensed AI skill or agent repository via pull request to data/community-repos.json. Automated CI validates URLs, license, schema, and duplicates.",
    communityRulesTitle: "Strict Quality Bar",
    communityCopyJson: "Copy JSON Template",
    communityOpenPr: "Submit via GitHub PR",
    buildersTitle: "Human Builders Directory",
    buildersSubtitle:
      "Searchable directory of real non-bot contributors across Google's tracked official AI agent repositories.",
    buildersSearchPlaceholder: "Search contributor login or repo...",
    buildersCommitsUnit: "commits",
    buildersReposUnit: "repos",
    trackLabels: [
      "I · Agentic Systems",
      "II · Model Foundations",
      "III · Production & Safety",
      "IV · Applied & Physical AI",
    ],
    modeTree: "Skill Tree",
    modeAllMap: "All 16 Map",
    modeLayers: "Google Layers",
    modeOrgs: "Google Orgs",
    openInDrawer: "Pin in drawer",
    transferRoutes: "Connected disciplines",
    selectSkillHint: "Select any branch node to inspect verified free resources",
    searchResourcesShort: "Filter this skill...",
    matrixHoverHint: "Hover any tool to trace cross-layer connections",
    matrixConnectedTo: "Connected to",
    matrixHeading: "Tools Architectural Matrix",
    matrixSubtitle:
      "96 curated tools across Google, Claude, OpenAI, and open source — arranged across 5 architectural layers with live cross-layer dependency tracing.",
    allMapHeading: "Full 16-Discipline Atlas",
    allMapSubtitle:
      "Bird's-eye view of all 4 tracks, 16 disciplines, and 72 clickable skills. Filter by ecosystem or click any branch to inspect resources.",
  },
  tr: {
    skipToContent: "Ana içeriğe geç",
    docTitle: {
      atlas: "AI Skill Atlas — Ücretsiz AI Kursları, Skill'ler ve Ajan Gözlemevi",
      stack: "Araçlar Mimari Matrisi — AI Skill Atlas",
      builder: "Stack & Öğrenme Yolu Oluşturucu — AI Skill Atlas",
      pulse: "Canlı Radar, Topluluk ve Katkıcılar — AI Skill Atlas",
    },
    tabLabel: "Görünüm seçici",
    tabs: { atlas: "Beceriler", stack: "Araçlar", builder: "Oluşturucu", pulse: "Pulse" },
    scopeDisciplines: "Ağaç",
    scopeLayers: "Katman",
    scopeOrgs: "Org",
    scopeAria: "Ufuk çarkı gruplaması",
    allLayers: "Tüm Katmanlar",
    allLangs: "Tüm Diller",
    allEcosystems: "Tümü",
    ecoGoogle: "Google",
    ecoClaude: "Claude",
    ecoOpenai: "OpenAI",
    ecoOpen: "Açık Kaynak",
    kindAll: "Tümü",
    kindCourse: "Kurs",
    kindDocs: "Doküman",
    kindSkill: "SKILL.md",
    kindRepo: "Repo",
    kindPaper: "Makale",
    levelAll: "Tüm seviyeler",
    levelBeginner: "Başlangıç",
    levelIntermediate: "Orta",
    levelAdvanced: "İleri",
    notesFilter: "Saha Notu",
    exploredFilter: "İncelenen",
    orgFilterActive: (org) => `Org: ${org}`,
    clearOrgFilter: "Org filtresini temizle",
    findBtn: "Ara",
    findTitle: "AI Skill Atlas'ta Ara",
    findPlaceholder: "16 disiplin, 72 beceri, kurs, SKILL.md, repo veya makale ara...",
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
    sidebarSearchPlaceholder: "İçeride filtrele...",
    sidebarSearchAria: "Panel öğelerini filtrele",
    atlasCanvasAria:
      "Google, Claude, OpenAI ve Açık Kaynak ekosistemlerindeki 16 AI disiplini, 72 beceri ve binlerce ücretsiz kaynağı gösteren etkileşimli ufuk çarkı.",
    atlasHeroTitle: "AI Skill Atlas",
    atlasHeroSubtitle:
      "Google, Claude, OpenAI ve Açık Kaynak genelinde 16 disiplin, 72 beceri ve binlerce doğrulanmış ücretsiz kurs, SKILL.md, repo ve makale.",
    atlasMapAria: "Etkileşimli yörünge ufuk haritası.",
    atlasScrollShowcase: "Vitrini Keşfet",
    atlasInspectorFull: "Tüm detaylar",
    atlasLocateOnMap: "Bul",
    atlasViewAllStack: "Tüm Araçları Gör →",
    atlasLivePush: "Son push",
    atlasZoomIn: "Yakınlaştır",
    atlasZoomOut: "Uzaklaştır",
    atlasZoomReset: "Sıfırla",
    atlasMapScale: "Ölçek",
    atlasSelectedConnections: (n) => `Bağlantılar (${n})`,
    atlasNoConnections: "Bu anlık görüntüde bağımsız repo.",
    atlasShowcaseSearchPlaceholder: "Araç, org veya @hasanyahsitr notu ara...",
    atlasAllOrgs: "Tüm Org'lar",
    atlasTourPlay: "Tur",
    atlasTourPause: "Duraklat",
    atlasTourStartAria: "Turu başlat",
    atlasTourStopAria: "Turu duraklat",
    captionAtlas:
      "data/ altındaki parçalı açık JSON verisiyle Google, Anthropic, OpenAI ve açık kaynak öğrenme kaynaklarını haritalayan bağımsız AI Skill Atlas.",
    captionBuilder:
      "Çok sağlayıcılı araç yığını, beceri öğrenme yolu, kurulum komutları ve paylaşılabilir URL üreten etkileşimli oluşturucu.",
    eyebrowLayer: (idx, total) => `${String(idx).padStart(2, "0")} / ${String(total).padStart(2, "0")} · Katman`,
    eyebrowOrg: (idx, total) => `${String(idx).padStart(2, "0")} / ${String(total).padStart(2, "0")} · Org`,
    navHint: (idx, total) => `${idx} / ${total} · sürükle veya ← →`,
    navHintMobile: (idx, total) => `${idx} / ${total} · kaydır`,
    prevStation: "Önceki bölüm",
    nextStation: "Sonraki bölüm",
    curatorDotLegend: "Küratör Saha Notu",
    archivedBadge: "Arşivlendi",
    stackHeading: "Araç Mimarisi",
    stackSubtitle:
      "Google, Claude, OpenAI, MCP ve Açık Kaynak ekosistemindeki öne çıkan resmi araçlar ve saha notları.",
    notesCountLabel: (n) => `${n} saha notu`,
    connectionsCount: (n) => `${n} bağlantı`,
    pulseHeading: "İvme ve Topluluk",
    pulseSubtitle:
      "Resmi Google ajan repolarında günlük GitHub telemetrisi, doğrulanmış topluluk kaydı ve katkıcı dizini.",
    pulseKpiActive7: "Aktif ≤7g",
    pulseKpiStars: "Toplam Yıldız",
    pulseKpiReleases: "Sürüm Etiketi",
    pulseKpiNew: "Yeni Keşif",
    pulseCadenceLabel: "Push Dağılımı",
    pulseSubRadar: "Radar",
    pulseSubCommunity: "Topluluk",
    pulseSubBuilders: "Katkıcılar",
    searchHints: "↑↓ Gezin · ↵ Aç · Esc Kapat",
    captionStack:
      "@hasanyahsitr saha notlarıyla Google, Claude, OpenAI ve açık kaynak ajan araçlarını karşılaştıran iç içe monogram halkası ve mimari liste.",
    captionPulse:
      "Otomatik GitHub Actions radarı, haftalık ekosistem özeti, sıkı topluluk PR kaydı ve aranabilir insan katkıcı dizini.",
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
      "İzlenen resmi Google ajan repolarını son push tarihine göre saat yönünde sıralayan ivme kadranı.",
    pulseDialLegend: { d7: "≤7g", d30: "≤30g", older: ">30g" },
    pulseDialActive7: (n) => `${n} repo son 7g`,
    pulseRisingTitle: "Yükselen İvme",
    pulseRisingBaseline: (date) =>
      `Başlangıç kaydı oluşturuldu (${date}). Yıldız farkları bir sonraki günlük senkronizasyonda açılır.`,
    pulseRisingWindowNote: (date, days) => `${date} tarihine göre (${days}g aralık)`,
    pulseNoRising30: (days) =>
      `30 günlük farklar geçmiş veri 14+ güne ulaştığında otomatik açılır (şu an ${days}g).`,
    pulseNoRising: "Bu filtrede pozitif yıldız artışı yok.",
    pulseTopActiveSub: "Son 7 günde aktif en çok yıldızlı repolar:",
    pulseReleasesTitle: "Son Sürümler",
    pulseNoReleases: "Henüz etiketlenmiş sürüm bulunamadı.",
    pulsePushesTitle: "Son Push ve Keşifler",
    pulseNoPushes: "Bu filtrede son 7 günde push kaydı yok.",
    pulseTabPushes: "Push ≤7g",
    pulseTabDiscovered: "Yeni Keşifler",
    pulseNoDiscovered: "Bu filtrede yeni keşfedilen repo yok.",
    pulseLedgerHeading: "Canlı Google Repo İvme Defteri",
    pulseEmptyLedger: "Seçili filtreyle eşleşen repo yok.",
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
    rdOpenResource: "Kaynağı aç",
    rdDocsLink: "Doküman",
    rdQuickstartLabel: "Hızlı Kurulum",
    rdCompareBtn: "Karşılaştır",
    rdTopicsLabel: "Konular (aramak için tıkla)",
    copyCloneAria: (name) => `${name} için klonlama komutunu kopyala`,
    markExplored: "İşaretle",
    exploredDone: "İncelendi",
    exploredLabel: "incelendi",
    masteredLabel: "tamamlandı",
    markMastered: "Tamamlandı işaretle",
    masteredDone: "Tamamlandı",
    resetExplored: "Sıfırla",
    resetExploredAria: "Kayıtlı öğrenme ilerlemesini temizle",
    noResults: "Eşleşen disiplin, beceri, araç veya kaynak bulunamadı.",
    emptyFilterTitle: "Seçili filtrelerle eşleşen kayıt bulunamadı.",
    emptyFilterReset: "Filtreleri sıfırla",
    reposLabel: "repo",
    repoCount: (n) => `${n} repo`,
    starsUnit: "yıldız",
    orgsUnit: "org",
    layersUnit: "katman",
    disciplinesUnit: "disiplin",
    skillsUnit: "beceri",
    resourcesUnit: "kaynak",
    orgTag: "Org filtresi →",
    layerTag: "Katman filtresi →",
    builderTag: "Ana repo →",
    disciplineTag: "Disiplin →",
    skillTag: "Beceri arşivi →",
    resourceTag: "Aç →",
    daysAgo: (d) => (d === 0 ? "Bugün" : `${d}g önce`),
    footerMaintainer: "Hazırlayan ve sürdüren: Hasan Yahşi (@hasanyahsitr)",
    footerWebsite: "hasanyahsi.com",
    footerRepo: "Kaynak Repo",
    footerData: "Açık Veri JSON",
    footerDataShort: "Açık JSON",
    footerSponsorCta: "@hasanyahsitr'a Sponsor Ol",
    footerDisclaimer:
      "Bağımsız topluluk kürasyonlu atlas. Google LLC, Anthropic veya OpenAI ile bağlantılı değildir. Tüm metaveriler açık resmi API ve dokümanlardan alınmıştır.",
    footerDisclaimerShort: "Bağımsız · Resmi kurumlarla bağlantısız",
    footerMetaPrefix: "Açık API",
    atlasTagline: "Tüm AI beceri ve ücretsiz kaynaklar,",
    atlasTaglineSub: "Google, Claude, OpenAI ve Açık Kaynak.",
    backToFullMap: "Tam ağaca dön",
    backToStation: (title) => `${title} listesine dön`,
    markAllExplored: (n) => `${n} reponun tümünü işaretle`,
    unmarkAllExplored: (n) => `${n} işareti kaldır`,
    markAllSkillsMastered: (n) => `${n} beceriyi tamamla`,
    unmarkAllSkillsMastered: (n) => `${n} işareti kaldır`,
    connectedSectors: "Bağlı Katmanlar",
    connectedOrgs: "Bağlı Organizasyonlar",
    connectedDisciplines: "Bağlı Disiplinler",
    stackRingMode: "Matris",
    stackGridMode: "Şema",
    stackLabelsOn: "Etiket açık",
    stackLabelsOff: "Etiket",
    stackCenterTitle: "AI ARAÇ YIĞINI",
    stackDirectoryFilter: "Kayıtları filtrele...",
    stackAllBadge: (n) => `Tümü (${n})`,
    stackSearchPlaceholder: "Araçlarda ara...",
    contributeTitle: "Açık Kaynak & Topluluk",
    contributeBody:
      "AI Skill Atlas, MIT lisanslıdır; GitHub, resmi SKILL.md katalogları ve arXiv'den otomatik güncellenir. Doğrulanmış kaynak önerebilir veya projeyi destekleyebilirsiniz.",
    contributeGhBtn: "GitHub'da Gör",
    contributeGuideBtn: "Katkı Rehberi",
    directoryOpenHint: "Beceri arşivini aç",
    reposCountWord: "resmi repo",
    stationStatsLine: (repos, stars) => `${repos} repo · ${stars} yıldız`,
    disciplineStatsLine: (skills, resources) => `${skills} beceri · ${resources} ücretsiz kaynak`,
    loadingResources: "Doğrulanmış kaynaklar yükleniyor...",
    loadResourcesError: "Bu disiplin paketi yüklenemedi.",
    retryBtn: "Tekrar dene",
    loadMoreBtn: (remaining) => `Daha fazla yükle (${remaining} kaldı)`,
    showingOf: (shown, total) => `${total} kayıttan ${shown} gösteriliyor`,
    compareTitle: "AI Araçlarını Yan Yana Karşılaştır",
    compareSubtitle: "Google, Claude, OpenAI ve açık kaynak çatı, CLI ve protokolleri karşılaştırın.",
    compareLeftLabel: "Araç A",
    compareRightLabel: "Araç B",
    compareMetric: "Metrik",
    comparePresets: "Hızlı seçimler",
    compareInstall: "Kurulum",
    compareEcosystem: "Ekosistem",
    compareLicense: "Lisans",
    compareNote: "Küratör Notu",
    builderHeading: "Stack & Öğrenme Yolu Oluşturucu",
    builderSubtitle:
      "Ekosistem, dil, mimari kalıp ve entegrasyon seçin; önerilen araç yığını ve eşleşen ücretsiz öğrenme yolunu alın.",
    builderPresets: "Hazır Şablonlar",
    builderEcosystem: "Ekosistem",
    builderLanguage: "Dil",
    builderPattern: "Mimari Kalıp",
    builderIntegrations: "Entegrasyonlar",
    builderRecommendedTools: "Önerilen Araç Yığını",
    builderLearningPath: "Eşleşen Öğrenme Yolu (Beceriler)",
    builderArchFlow: "Minimal Mimari Akışı",
    builderQuickstart: "Birleşik Hızlı Kurulum",
    builderCopyUrl: "Paylaşılabilir URL'yi kopyala",
    digestTitle: "Haftalık Ekosistem Özeti",
    digestSubtitle: "X ve LinkedIn'de paylaşmaya hazır otomatik Markdown özeti.",
    digestCopyMd: "Markdown Kopyala",
    digestOpenFile: "Özeti aç",
    communityTitle: "Doğrulanmış Topluluk Kaydı",
    communitySubtitle:
      "Sıfır uydurma kayıt: topluluk repoları yalnızca otomatik CI doğrulaması ve @hasanyahsitr incelemesinden sonra listelenir.",
    communityOfficialBadge: "Resmi",
    communityBadge: "Topluluk",
    communityEmptyTitle: "İlk doğrulanmış topluluk PR'larına hazır",
    communityEmptyBody:
      "Aktif ve OSI lisanslı AI skill veya ajan reponuzu data/community-repos.json için PR olarak gönderin. Otomatik CI URL, lisans, şema ve tekrar kontrolü yapar.",
    communityRulesTitle: "Sıkı Kalite Çıtası",
    communityCopyJson: "JSON Şablonunu Kopyala",
    communityOpenPr: "GitHub PR ile Gönder",
    buildersTitle: "İnsan Katkıcılar Dizini",
    buildersSubtitle:
      "İzlenen resmi Google AI ajan repolarındaki gerçek (bot dışı) katkıcıların aranabilir dizini.",
    buildersSearchPlaceholder: "Katkıcı veya repo ara...",
    buildersCommitsUnit: "commit",
    buildersReposUnit: "repo",
    trackLabels: [
      "I · Ajansal Sistemler",
      "II · Model Temelleri",
      "III · Üretim ve Güvenlik",
      "IV · Uygulamalı ve Fiziksel AI",
    ],
    modeTree: "Beceri Ağacı",
    modeAllMap: "16 Disiplin Haritası",
    modeLayers: "Google Katmanları",
    modeOrgs: "Google Kurumları",
    openInDrawer: "Çekmecede sabitle",
    transferRoutes: "Bağlı disiplinler",
    selectSkillHint: "Doğrulanmış ücretsiz kaynakları görmek için bir beceri dalı seçin",
    searchResourcesShort: "Bu beceride ara...",
    matrixHoverHint: "Katmanlar arası bağlantıları görmek için bir aracın üzerine gelin",
    matrixConnectedTo: "Bağlantılı:",
    matrixHeading: "Araçlar Mimari Matrisi",
    matrixSubtitle:
      "Google, Claude, OpenAI ve açık kaynak genelinde 96 seçkin araç — canlı katmanlar arası bağımlılık izlemeli 5 mimari katman.",
    allMapHeading: "16 Disiplinlik Tam Atlas",
    allMapSubtitle:
      "4 hat, 16 disiplin ve 72 tıklanabilir becerinin kuş bakışı haritası. Ekosisteme göre vurgulayın veya herhangi bir dala tıklayın.",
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
