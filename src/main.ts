import "./styles/main.css";
import latestData from "../data/latest.json";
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
import { getExploredSet, toggleExplored } from "./lib/explored";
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
  stackSort: "stars",
  recency: "all",
  pulseSort: "pushed",
  risingWindow: "7d",
  pushTab: "pushes",
  explored: getExploredSet(),
  openRepo: null,
};

const cosmicBackdrop = createCosmicBackdrop();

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
    renderAll();
    return state.explored;
  },
  onClose() {
    state.openRepo = null;
    syncUrlState(state.view, null);
  },
});

function openRepo(fullName: string): void {
  if (!index.repoMap.has(fullName)) return;
  state.openRepo = fullName;
  syncUrlState(state.view, fullName);
  repoSidebar.open(fullName, state.locale, state.explored);
}

const searchModal = createSearchModal(index, {
  onSelectRepo: openRepo,
  onSelectOrg(org) {
    if (state.view === "atlas") {
      state.scope = "orgs";
      renderAll();
      atlasView.selectStationById(org);
    } else {
      state.org = org;
      renderAll();
    }
  },
  onSelectLayer(layer) {
    if (state.view === "atlas") {
      state.scope = "layers";
      renderAll();
      atlasView.selectStationById(layer);
    } else {
      state.layer = layer;
      renderAll();
    }
  },
  onSelectBuilder(login) {
    const b = index.builderMap.get(login);
    if (b && b.repos[0]) openRepo(b.repos[0]);
  },
});

const header = createHeader({
  onSelectView: (view) => switchView(view),
  onToggleScope() {
    state.scope = state.scope === "layers" ? "orgs" : "layers";
    renderAll();
  },
  onResetHome() {
    state.layer = "all";
    state.org = "all";
    state.scope = "layers";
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
    renderAll();
  },
  onOpenSearch: () => searchModal.open(state.locale),
});

const layerStrip = createLayerStrip((layer) => {
  state.layer = layer;
  renderAll();
});

const atlasView = createAtlasView(dataset, {
  onOpenRepo: openRepo,
  onActiveStationChange() {
    // Keep HUD subtle and calm
  },
});

const stackView = createStackView(index, {
  onSelectLang(lang) {
    state.stackLang = lang;
    renderStack();
  },
  onToggleNotesOnly() {
    state.onlyNotes = !state.onlyNotes;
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
    renderAll();
  },
  onOpenRepo: openRepo,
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
  onOpenRepo: openRepo,
  onShowTooltip: showTooltip,
  onHideTooltip: hideTooltip,
});

const footer = createFooter();

function renderStack(): void {
  stackView.render({
    locale: state.locale,
    layer: state.layer,
    org: state.org,
    lang: state.stackLang,
    onlyNotes: state.onlyNotes,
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
  { class: "max-w-[1440px] w-full mx-auto px-3 sm:px-6 pt-[70px] pb-10 space-y-3 relative z-10 flex-1" },
  [layerStrip.root, stackView.panel, pulseView.panel, footer.root]
);

const mainEl = el("main", { class: "relative z-10 min-w-0 flex-1 flex flex-col" }, [
  atlasView.panel,
  contentShell,
]);

const appRoot = document.getElementById("app");
if (appRoot) {
  appRoot.replaceChildren(cosmicBackdrop.canvas, header.root, mainEl, footer.atlasHud);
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

function switchView(nextView: ViewId): void {
  state.view = nextView;
  hideTooltip();
  tabsController.updateDom(nextView);
  syncUrlState(nextView, state.openRepo);
  renderAll();
  if (nextView !== "atlas") window.scrollTo({ top: 0 });
}

function renderAll(): void {
  document.documentElement.lang = state.locale;
  const isAtlas = state.view === "atlas";
  const orgFiltered =
    state.org === "all" ? dataset.repos : dataset.repos.filter((r) => r.org === state.org);
  const filtered = filterRepos(dataset.repos, state.layer, state.org);

  contentShell.hidden = isAtlas;

  header.update({
    locale: state.locale,
    view: state.view,
    scope: state.scope,
  });

  layerStrip.update({
    locale: state.locale,
    activeLayer: state.layer,
    orgFilteredRepos: orgFiltered,
  });

  tabsController.updateDom(state.view);

  if (isAtlas) {
    atlasView.render({
      locale: state.locale,
      scope: state.scope,
      orgFilter: state.org,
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
    orgCount: index.allOrgs.length,
    exploredCount: state.explored.size,
    kpis: computeKpis(isAtlas ? dataset.repos : filtered, dataset.snapshot_date),
  });
}

// Keyboard shortcuts: Cmd/Ctrl+K, F, or / to search
document.addEventListener("keydown", (e) => {
  const typing = ["INPUT", "TEXTAREA", "SELECT"].includes(
    document.activeElement?.tagName ?? ""
  );
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    if (searchModal.isOpen()) searchModal.close();
    else searchModal.open(state.locale);
  } else if (
    !typing &&
    !searchModal.isOpen() &&
    !repoSidebar.isOpen() &&
    (e.key === "/" || (e.key.toLowerCase() === "f" && !e.metaKey && !e.ctrlKey && !e.altKey))
  ) {
    e.preventDefault();
    searchModal.open(state.locale);
  }
});

subscribeThemeChanges(() => {
  requestAnimationFrame(() => {
    cosmicBackdrop.redraw();
    atlasView.redraw();
    pulseView.redraw();
  });
});

renderAll();

const initialRepo = getInitialRepoFromUrl();
if (initialRepo && index.repoMap.has(initialRepo)) {
  openRepo(initialRepo);
}
