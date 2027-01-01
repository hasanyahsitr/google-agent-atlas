import "./styles/main.css";
import latestData from "../data/latest.json";
import { createAtlasView } from "./components/AtlasView";
import { createCosmicBackdrop } from "./components/CosmicBackdrop";
import { createFooter } from "./components/Footer";
import { createHeader } from "./components/Header";
import { createLayerStrip } from "./components/LayerStrip";
import { createPulseView } from "./components/PulseView";
import { createRepoModal } from "./components/RepoModal";
import { createSearchModal } from "./components/SearchModal";
import { createStackView } from "./components/StackView";
import { buildAtlasIndex, computeKpis, filterRepos } from "./lib/atlas-index";
import { el } from "./lib/dom";
import {
  bindAccessibleTabs,
  getInitialRepoFromUrl,
  getInitialViewFromUrl,
  syncUrlState,
} from "./lib/tabs";
import { subscribeThemeChanges, toggleColorScheme } from "./lib/theme";
import type {
  AtlasDataset,
  ChordMode,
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

const repoCountsByOrg = new Map<string, number>();
for (const r of dataset.repos) {
  repoCountsByOrg.set(r.org, (repoCountsByOrg.get(r.org) ?? 0) + 1);
}

const state: {
  locale: Locale;
  view: ViewId;
  layer: LayerId | "all";
  org: string | "all";
  stackLang: string;
  onlyNotes: boolean;
  stackSort: StackSort;
  recency: RecencyFilter;
  pulseSort: PulseSort;
  risingWindow: "7d" | "30d";
  pushTab: "pushes" | "discovered";
  chordMode: ChordMode;
  pinnedBuilder: string | null;
  openRepo: string | null;
} = {
  locale: getInitialLocale(),
  view: getInitialViewFromUrl(),
  layer: "all",
  org: "all",
  stackLang: "all",
  onlyNotes: false,
  stackSort: "stars",
  recency: "all",
  pulseSort: "pushed",
  risingWindow: "7d",
  pushTab: "pushes",
  chordMode: "both",
  pinnedBuilder: null,
  openRepo: null,
};

const cosmicBackdrop = createCosmicBackdrop();

// Floating tooltip element
const tooltip = el("div", {
  id: "viz-tooltip",
  role: "tooltip",
  hidden: true,
  class:
    "fixed z-40 max-w-[270px] rounded-xl px-3 py-2 text-xs glass-hud text-[var(--ink)] shadow-2xl",
});

function showTooltip(clientX: number, clientY: number, content: Node[]): void {
  tooltip.replaceChildren(...content);
  tooltip.hidden = false;
  const pad = 14;
  const tw = tooltip.offsetWidth || 230;
  const th = tooltip.offsetHeight || 84;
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

const repoModal = createRepoModal(index, {
  onPinBuilder(login) {
    state.pinnedBuilder = login;
    switchView("atlas");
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
  repoModal.open(fullName, state.locale);
}

const searchModal = createSearchModal(index, {
  onSelectRepo: (fullName) => openRepo(fullName),
  onSelectOrg(org) {
    state.org = org;
    renderAll();
  },
  onSelectLayer(layer) {
    state.layer = layer;
    renderAll();
  },
  onSelectBuilder(login) {
    state.pinnedBuilder = login;
    switchView("atlas");
  },
});

const header = createHeader({
  onSelectView: (view) => switchView(view),
  onResetHome() {
    state.layer = "all";
    state.org = "all";
    state.pinnedBuilder = null;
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
  onSelectOrg(org) {
    state.org = org;
    renderAll();
  },
});

const layerStrip = createLayerStrip((layer) => {
  state.layer = layer;
  renderAll();
});

const atlasView = createAtlasView(index, {
  onSelectLayer(layer) {
    state.layer = layer;
    renderAll();
  },
  onOpenRepo: openRepo,
  onPinBuilder(login) {
    state.pinnedBuilder = login;
    renderAll();
  },
  onCycleChordMode() {
    const order: ChordMode[] = ["both", "arch", "contrib"];
    state.chordMode = order[(order.indexOf(state.chordMode) + 1) % order.length];
    atlasView.render({
      locale: state.locale,
      layer: state.layer,
      org: state.org,
      chordMode: state.chordMode,
      pinnedBuilder: state.pinnedBuilder,
    });
  },
  onShowTooltip: showTooltip,
  onHideTooltip: hideTooltip,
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

// Secondary views live inside a padded frosted container below the floating HUD
const contentShell = el(
  "div",
  { class: "max-w-[1440px] w-full mx-auto px-3 sm:px-6 pt-16 pb-8 space-y-3 relative z-10 flex-1" },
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
document.body.append(tooltip, searchModal.dialog, repoModal.dialog);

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
  if (nextView !== "atlas") {
    window.scrollTo({ top: 0 });
  }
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
    org: state.org,
    orgs: index.allOrgs,
    repoCountsByOrg,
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
      layer: state.layer,
      org: state.org,
      chordMode: state.chordMode,
      pinnedBuilder: state.pinnedBuilder,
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
    kpis: computeKpis(filtered, dataset.snapshot_date),
  });
}

// Global keyboard shortcuts (Cmd/Ctrl+K, /, Esc to unpin)
document.addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    if (searchModal.isOpen()) searchModal.close();
    else searchModal.open(state.locale);
  } else if (
    e.key === "/" &&
    !searchModal.isOpen() &&
    !repoModal.isOpen() &&
    !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName ?? "")
  ) {
    e.preventDefault();
    searchModal.open(state.locale);
  } else if (
    e.key === "Escape" &&
    !searchModal.isOpen() &&
    !repoModal.isOpen() &&
    state.pinnedBuilder
  ) {
    state.pinnedBuilder = null;
    renderAll();
  }
});

// React to cross-tab theme changes
subscribeThemeChanges(() => {
  requestAnimationFrame(() => {
    cosmicBackdrop.redraw();
    atlasView.redraw();
    pulseView.redraw();
  });
});

// Boot
renderAll();

// Open deep-linked repo (?repo=owner/name) if provided
const initialRepo = getInitialRepoFromUrl();
if (initialRepo && index.repoMap.has(initialRepo)) {
  openRepo(initialRepo);
}
