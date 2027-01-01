import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "./styles/main.css";
import latestData from "../data/latest.json";
import { I18N } from "./data/i18n";
import { createAtlasView, type ArchScope } from "./components/AtlasView";
import { createCosmicBackdrop } from "./components/CosmicBackdrop";
import { createFooter } from "./components/Footer";
import { createHeader } from "./components/Header";
import { createLayerStrip } from "./components/LayerStrip";
import { createPulseView } from "./components/PulseView";
import { createRepoSidebar } from "./components/RepoSidebar";
import { createSearchModal } from "./components/SearchModal";
import { createStackView } from "./components/StackView";
import { buildAtlasIndex, computeKpis, filterRepos } from "./lib/atlas-index";
import { el } from "./lib/dom";
import {
  clearExplored,
  getExploredSet,
  markExploredBatch,
  subscribeExploredChanges,
  toggleExplored,
} from "./lib/explored";
import {
  bindAccessibleTabs,
  getInitialRepoFromUrl,
  getInitialViewFromUrl,
  syncUrlState,
} from "./lib/tabs";
import { subscribeThemeChanges, toggleColorScheme } from "./lib/theme";
import type {
  AtlasDataset,
  LayerId,
  Locale,
  PulseSort,
  RecencyFilter,
  StackSort,
  ViewId,
} from "./types/atlas";

const LANG_STORAGE_KEY = "atlas-lang";

function getInitialLocale(): Locale {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === "tr" || saved === "en") return saved;
  } catch {
    // Ignore storage access errors
  }
  return "en";
}

function saveLocale(locale: Locale): void {
  try {
    localStorage.setItem(LANG_STORAGE_KEY, locale);
  } catch {
    // Ignore storage access errors
  }
}

const dataset = latestData as unknown as AtlasDataset;
const index = buildAtlasIndex(dataset);

const state: {
  locale: Locale;
  view: ViewId;
  scope: ArchScope;
  layer: LayerId | "all";
  org: string | "all";
  stackLang: string;
  onlyNotes: boolean;
  onlyExplored: boolean;
  stackSort: StackSort;
  recency: RecencyFilter;
  pulseSort: PulseSort;
  risingWindow: "7d" | "30d";
  pushTab: "pushes" | "discovered";
  explored: Set<string>;
  openRepo: string | null;
} = {
  locale: getInitialLocale(),
  view: getInitialViewFromUrl(),
  scope: "layers",
  layer: "all",
  org: "all",
  stackLang: "all",
  onlyNotes: false,
  onlyExplored: false,
  stackSort: "stars",
  recency: "all",
  pulseSort: "pushed",
  risingWindow: "7d",
  pushTab: "pushes",
  explored: getExploredSet(),
  openRepo: null,
};

function getValidExploredCount(): number {
  let count = 0;
  for (const name of state.explored) {
    if (index.repoMap.has(name)) count++;
  }
  return count;
}

const liveRegion = el("div", {
  id: "a11y-announcer",
  role: "status",
  "aria-live": "polite",
  "aria-atomic": "true",
  class: "sr-only",
});
let announceTimer: number | null = null;
function announce(message: string): void {
  if (announceTimer !== null) window.clearTimeout(announceTimer);
  liveRegion.textContent = "";
  announceTimer = window.setTimeout(() => {
    liveRegion.textContent = message;
  }, 40);
}

const cosmicBackdrop = createCosmicBackdrop();

const skipLink = el(
  "a",
  { id: "skip-link", href: "#main-content" },
  [I18N[state.locale].skipToContent]
);

const tooltip = el("div", {
  id: "viz-tooltip",
  role: "tooltip",
  hidden: true,
  class: "fixed z-40 max-w-[260px] hud-bar px-3 py-2 text-xs text-[var(--ink)]",
});

function showTooltip(clientX: number, clientY: number, content: Node[]): void {
  tooltip.replaceChildren(...content);
  tooltip.hidden = false;
  const pad = 14;
  const tw = tooltip.offsetWidth || 220;
  const th = tooltip.offsetHeight || 72;
  let left = clientX + pad;
  let top = clientY + pad;
  if (left + tw > window.innerWidth - 12) left = clientX - tw - pad;
  if (top + th > window.innerHeight - 12) top = clientY - th - pad;
  tooltip.style.left = `${Math.max(8, left)}px`;
  tooltip.style.top = `${Math.max(8, top)}px`;
}

function hideTooltip(): void {
  tooltip.hidden = true;
}

const repoSidebar = createRepoSidebar(index, {
  onToggleExplored(fullName) {
    state.explored = toggleExplored(fullName);
    renderChromeAndView();
    return state.explored;
  },
  onToggleExploreBatch(fullNames) {
    state.explored = markExploredBatch(fullNames);
    renderChromeAndView();
    return state.explored;
  },
  onNavigateRepo(fullName) {
    state.openRepo = fullName;
    syncUrlState(state.view, fullName, "push");
  },
  onSelectStation(stationId, scope) {
    if (state.view === "atlas") {
      state.scope = scope;
      renderChromeAndView();
      if (scope === "layers") atlasView.filterLayer(stationId as LayerId);
      else atlasView.filterOrg(stationId);
    } else if (scope === "layers") {
      state.layer = stationId as LayerId;
      renderChromeAndView();
    }
  },
  onOpenStateChange(open, activeRepo) {
    header.setDrawerOpen(open);
    atlasView.setDrawerState(open, activeRepo);
    stackView.setDrawerState(open, activeRepo);
  },
  onClose() {
    state.openRepo = null;
    syncUrlState(state.view, null, "replace");
  },
  onAnnounce: announce,
});

function openRepo(fullName: string, urlMode: "push" | "replace" = "push"): void {
  if (!index.repoMap.has(fullName)) return;
  state.openRepo = fullName;
  syncUrlState(state.view, fullName, urlMode);
  repoSidebar.open(fullName, state.locale, state.explored);
}

const searchModal = createSearchModal(index, {
  onSelectRepo(fullName) {
    if (state.view === "atlas") {
      atlasView.selectRepo(fullName, false);
    }
    openRepo(fullName, "push");
  },
  onSelectOrg(org) {
    if (state.view === "atlas") {
      state.scope = "orgs";
      renderChromeAndView();
      atlasView.filterOrg(org);
    } else {
      state.org = org;
      renderChromeAndView();
      announce(I18N[state.locale].orgFilterActive(org));
    }
  },
  onSelectLayer(layer) {
    if (state.view === "atlas") {
      state.scope = "layers";
      renderChromeAndView();
      atlasView.filterLayer(layer);
    } else {
      state.layer = layer;
      renderChromeAndView();
    }
  },
  onSelectBuilder(login) {
    const b = index.builderMap.get(login);
    if (b && b.repos[0]) {
      if (state.view === "atlas") atlasView.selectRepo(b.repos[0], false);
      openRepo(b.repos[0], "push");
    }
  },
});

const header = createHeader({
  onSetScope(scope) {
    if (state.scope === scope) return;
    state.scope = scope;
    renderChromeAndView();
  },
  onResetHome() {
    state.layer = "all";
    state.org = "all";
    state.scope = "layers";
    if (repoSidebar.isOpen()) repoSidebar.close();
    switchView("atlas");
  },
  onToggleTheme() {
    toggleColorScheme();
    requestAnimationFrame(() => {
      cosmicBackdrop.redraw();
      atlasView.redraw();
      pulseView.redraw();
    });
  },
  onToggleLang() {
    state.locale = state.locale === "en" ? "tr" : "en";
    saveLocale(state.locale);
    renderChromeAndView();
    repoSidebar.refresh(state.locale, state.explored);
  },
  onOpenSearch() {
    if (repoSidebar.isOpen() && window.innerWidth < 1024) repoSidebar.close();
    searchModal.open(state.locale);
  },
});

const layerStrip = createLayerStrip(
  (layer) => {
    state.layer = layer;
    renderChromeAndView();
  },
  () => {
    state.org = "all";
    renderChromeAndView();
    announce(I18N[state.locale].clearOrgFilter);
  }
);

const atlasView = createAtlasView(index, {
  onOpenRepo: (name) => openRepo(name, "push"),
  onOpenStation(station, scope) {
    repoSidebar.openStation(station, scope, state.locale, state.explored);
  },
  onToggleExplored(fullName) {
    state.explored = toggleExplored(fullName);
    renderChromeAndView();
    return state.explored;
  },
  onOpenSearch() {
    if (repoSidebar.isOpen() && window.innerWidth < 1024) repoSidebar.close();
    searchModal.open(state.locale);
  },
  onOpenStackLayer(layer) {
    state.layer = layer;
    state.org = "all";
    switchView("stack");
  },
  onClearExplored() {
    state.explored = clearExplored();
    state.onlyExplored = false;
    renderChromeAndView();
    repoSidebar.refresh(state.locale, state.explored);
    announce(I18N[state.locale].resetExploredAria);
  },
  onStationAnnounce: announce,
  onShowTooltip: showTooltip,
  onHideTooltip: hideTooltip,
});

const stackView = createStackView(index, {
  onSelectLayer(layer) {
    state.layer = layer;
    renderChromeAndView();
  },
  onSelectLang(lang) {
    state.stackLang = lang;
    renderStack();
  },
  onToggleNotesOnly() {
    state.onlyNotes = !state.onlyNotes;
    renderStack();
  },
  onToggleExploredOnly() {
    state.onlyExplored = !state.onlyExplored;
    renderStack();
  },
  onChangeSort(sort) {
    state.stackSort = sort;
    renderStack();
  },
  onResetFilters() {
    state.layer = "all";
    state.org = "all";
    state.stackLang = "all";
    state.onlyNotes = false;
    state.onlyExplored = false;
    renderChromeAndView();
  },
  onOpenRepo: (name) => openRepo(name, "push"),
  onOpenStation(station) {
    repoSidebar.openStation(station, "layers", state.locale, state.explored);
  },
  onModeChange() {
    renderChromeAndView();
  },
  onShowTooltip: showTooltip,
  onHideTooltip: hideTooltip,
  onAnnounce: announce,
});

const pulseView = createPulseView(index, {
  onSelectRecency(recency) {
    state.recency = recency;
    renderPulse();
  },
  onChangeSort(sort) {
    state.pulseSort = sort;
    renderPulse();
  },
  onSelectRisingWindow(win) {
    state.risingWindow = win;
    renderPulse();
  },
  onSelectPushTab(tab) {
    state.pushTab = tab;
    renderPulse();
  },
  onOpenRepo: (name) => openRepo(name, "push"),
  onShowTooltip: showTooltip,
  onHideTooltip: hideTooltip,
});

const footer = createFooter({
  onClearExplored() {
    state.explored = clearExplored();
    state.onlyExplored = false;
    renderChromeAndView();
    repoSidebar.refresh(state.locale, state.explored);
    announce(I18N[state.locale].resetExploredAria);
  },
});

function renderStack(): void {
  stackView.render({
    locale: state.locale,
    layer: state.layer,
    org: state.org,
    lang: state.stackLang,
    onlyNotes: state.onlyNotes,
    onlyExplored: state.onlyExplored,
    sort: state.stackSort,
    explored: state.explored,
  });
}

function renderPulse(): void {
  pulseView.render({
    locale: state.locale,
    layer: state.layer,
    org: state.org,
    recency: state.recency,
    sort: state.pulseSort,
    risingWindow: state.risingWindow,
    pushTab: state.pushTab,
  });
}

const contentShell = el(
  "div",
  {
    id: "content-shell",
    class: "max-w-[1440px] w-full mx-auto px-3 sm:px-6 pt-[70px] pb-2 space-y-3 relative z-10 flex-1",
  },
  [layerStrip.root, stackView.panel, pulseView.panel]
);

const footerShell = el(
  "div",
  {
    id: "footer-shell",
    class: "max-w-[1440px] w-full mx-auto px-3 sm:px-6 pb-10 pt-2 relative z-10",
  },
  [footer.root]
);

const mainEl = el("main", { id: "main-content", class: "relative z-10 min-w-0 flex-1 flex flex-col" }, [
  atlasView.panel,
  contentShell,
  footerShell,
]);

const appRoot = document.getElementById("app");
if (appRoot) {
  appRoot.replaceChildren(skipLink, cosmicBackdrop.canvas, header.root, mainEl, liveRegion);
}
document.body.append(tooltip, searchModal.dialog, repoSidebar.scrim, repoSidebar.drawer);

const tabsController = bindAccessibleTabs(
  header.tabs,
  {
    atlas: atlasView.panel,
    stack: stackView.panel,
    pulse: pulseView.panel,
  },
  (nextView) => switchView(nextView)
);

function switchView(nextView: ViewId, urlMode: "push" | "replace" = "push"): void {
  state.view = nextView;
  hideTooltip();
  if (nextView !== "atlas") atlasView.pause();
  syncUrlState(nextView, state.openRepo, urlMode);
  renderChromeAndView();
  window.scrollTo({ top: 0 });
}

function renderChromeAndView(): void {
  const t = I18N[state.locale];
  document.documentElement.lang = state.locale;
  document.title = t.docTitle[state.view];
  skipLink.textContent = t.skipToContent;

  const isAtlas = state.view === "atlas";
  const isStackRing =
    state.view === "stack" &&
    stackView.getMode() === "ring" &&
    (typeof window === "undefined" || window.innerWidth >= 768);
  const fullBleedStage = isAtlas || isStackRing;

  const orgFiltered =
    state.org === "all" ? dataset.repos : dataset.repos.filter((r) => r.org === state.org);
  const filtered = filterRepos(dataset.repos, state.layer, state.org);

  if (isAtlas) {
    contentShell.className = "max-w-[1440px] w-full mx-auto px-3 sm:px-6 h-0 overflow-hidden relative z-10";
  } else if (isStackRing) {
    contentShell.className = "w-full min-h-[100dvh] relative z-10 flex-1";
  } else {
    contentShell.className =
      "max-w-[1440px] w-full mx-auto px-3 sm:px-6 pt-[68px] sm:pt-[76px] pb-2 space-y-3 relative z-10 flex-1";
  }

  layerStrip.root.hidden = fullBleedStage;
  footerShell.hidden = fullBleedStage;

  header.update({
    locale: state.locale,
    view: state.view,
    scope: state.scope,
    transparent: fullBleedStage,
  });

  layerStrip.update({
    locale: state.locale,
    activeLayer: state.layer,
    activeOrg: state.org,
    orgFilteredRepos: orgFiltered,
  });

  tabsController.updateDom(state.view);

  if (isAtlas) {
    atlasView.render({
      locale: state.locale,
      scope: state.scope,
      explored: state.explored,
    });
  } else if (state.view === "stack") {
    renderStack();
  } else {
    renderPulse();
  }

  footer.update({
    locale: state.locale,
    view: state.view,
    snapshotDate: dataset.snapshot_date,
    exploredCount: getValidExploredCount(),
    kpis: computeKpis(fullBleedStage ? dataset.repos : filtered, dataset.snapshot_date),
  });
}

// Browser Back / Forward sync
window.addEventListener("popstate", () => {
  const nextView = getInitialViewFromUrl();
  const nextRepo = getInitialRepoFromUrl();
  if (nextView !== state.view) {
    state.view = nextView;
    hideTooltip();
    if (nextView !== "atlas") atlasView.pause();
    renderChromeAndView();
  }
  if (nextRepo && index.repoMap.has(nextRepo)) {
    state.openRepo = nextRepo;
    repoSidebar.open(nextRepo, state.locale, state.explored, false);
  } else if (repoSidebar.isOpen()) {
    repoSidebar.close();
  }
});

// Keyboard shortcuts: Cmd/Ctrl+K, F, /, plus Arrow/Home/End wheel rotation on Atlas
document.addEventListener("keydown", (e) => {
  const active = document.activeElement;
  const typing = ["INPUT", "TEXTAREA", "SELECT"].includes(active?.tagName ?? "");
  const inTablist = Boolean(active?.closest("#view-tablist"));

  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    if (searchModal.isOpen()) {
      searchModal.close();
    } else {
      if (repoSidebar.isOpen() && window.innerWidth < 1024) repoSidebar.close();
      searchModal.open(state.locale);
    }
    return;
  }

  if (searchModal.isOpen() || typing) return;

  if (e.key === "/" || (e.key.toLowerCase() === "f" && !e.metaKey && !e.ctrlKey && !e.altKey)) {
    e.preventDefault();
    searchModal.open(state.locale);
    return;
  }

  // Allow wheel keyboard stepping on Atlas even when docked drawer is open on desktop
  const modalDrawer = repoSidebar.isOpen() && window.innerWidth < 1024;
  if (state.view === "atlas" && !inTablist && !modalDrawer && !e.metaKey && !e.ctrlKey && !e.altKey) {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      atlasView.goStep(-1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      atlasView.goStep(1);
    } else if (e.key === "Home") {
      e.preventDefault();
      atlasView.goEdge("first");
    } else if (e.key === "End") {
      e.preventDefault();
      atlasView.goEdge("last");
    }
  }
});

// Cross-tab sync for theme, explored progress, and locale
subscribeThemeChanges(() => {
  requestAnimationFrame(() => {
    cosmicBackdrop.redraw();
    atlasView.redraw();
    pulseView.redraw();
  });
});

subscribeExploredChanges((next) => {
  state.explored = next;
  renderChromeAndView();
  repoSidebar.refresh(state.locale, state.explored);
});

window.addEventListener("storage", (e) => {
  if (e.key === LANG_STORAGE_KEY && (e.newValue === "en" || e.newValue === "tr")) {
    state.locale = e.newValue;
    renderChromeAndView();
    repoSidebar.refresh(state.locale, state.explored);
  }
});

// Keep header/footer chrome aligned across desktop/mobile breakpoint transitions in Stack view
window.addEventListener(
  "resize",
  () => {
    if (state.view === "stack") renderChromeAndView();
  },
  { passive: true }
);

renderChromeAndView();

if (typeof document !== "undefined" && "fonts" in document) {
  void document.fonts.ready.then(() => {
    atlasView.redraw();
    pulseView.redraw();
  });
}

const initialRepo = getInitialRepoFromUrl();
if (initialRepo && index.repoMap.has(initialRepo)) {
  openRepo(initialRepo, "replace");
}
