import { getCuratorNote } from "../data/field-notes";
import { I18N, daysSince, formatCompact, formatDelta, formatNumber } from "../data/i18n";
import { LAYERS } from "../data/layers";
import { safeGithubUrl, type AtlasIndex } from "../lib/atlas-index";
import {
  buildConstellationLayout,
  getFlagshipReposForLayer,
  type ConstellationGraph,
  type ConstellationNode,
} from "../lib/constellation-layout";
import { clearChildren, el, svgIcon } from "../lib/dom";
import { getCanvasPalette } from "../lib/theme";
import type { LayerId, Locale, RepoRecord } from "../types/atlas";

export type ArchScope = "layers" | "orgs";

export interface AtlasViewState {
  locale: Locale;
  scope: ArchScope;
  explored: Set<string>;
}

export interface AtlasViewCallbacks {
  onOpenRepo: (fullName: string) => void;
  onToggleExplored: (fullName: string) => Set<string>;
  onOpenSearch: () => void;
  onOpenStackLayer: (layer: LayerId) => void;
  onClearExplored: () => void;
  onStationAnnounce: (label: string) => void;
}

export interface AtlasViewRefs {
  panel: HTMLElement;
  render: (state: AtlasViewState) => void;
  redraw: () => void;
  pause: () => void;
  selectRepo: (fullName: string, scrollTop?: boolean) => void;
  filterLayer: (layer: LayerId | "all") => void;
  filterOrg: (org: string) => void;
}

interface ScreenNode {
  node: ConstellationNode;
  x: number;
  y: number;
  baseX: number;
  baseY: number;
  r: number;
  hoverW: number;
  sweepPing: number;
  filteredIn: boolean;
}

interface Shockwave {
  repoId: string;
  bornAt: number;
}

interface LabelBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

const MIN_ZOOM = 0.8;
const MAX_ZOOM = 2.6;
const MORPH_DURATION_MS = 240;
const ARC_DRAW_S = 0.38;
const SHOCKWAVE_S = 0.62;
const TOUR_INTERVAL_S = 4.5;

function boxesOverlap(a: LabelBox, b: LabelBox): boolean {
  return !(a.x + a.w < b.x || b.x + b.w < a.x || a.y + a.h < b.y || b.y + b.h < a.y);
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function evalQuadBezier(
  p0x: number,
  p0y: number,
  cpx: number,
  cpy: number,
  p2x: number,
  p2y: number,
  t: number
): [number, number] {
  const mt = 1 - t;
  return [
    mt * mt * p0x + 2 * mt * t * cpx + t * t * p2x,
    mt * mt * p0y + 2 * mt * t * cpy + t * t * p2y,
  ];
}

function drawPartialQuadBezier(
  ctx: CanvasRenderingContext2D,
  p0x: number,
  p0y: number,
  cpx: number,
  cpy: number,
  p2x: number,
  p2y: number,
  progress: number
): void {
  const t = Math.max(0, Math.min(1, progress));
  if (t <= 0.001) return;
  ctx.moveTo(p0x, p0y);
  if (t >= 0.999) {
    ctx.quadraticCurveTo(cpx, cpy, p2x, p2y);
    return;
  }
  // Exact de Casteljau subdivision at t
  const q0x = p0x + (cpx - p0x) * t;
  const q0y = p0y + (cpy - p0y) * t;
  const [ex, ey] = evalQuadBezier(p0x, p0y, cpx, cpy, p2x, p2y, t);
  ctx.quadraticCurveTo(q0x, q0y, ex, ey);
}

function trailingAngleDiff(sweep: number, target: number): number {
  let d = (sweep - target) % (Math.PI * 2);
  if (d < 0) d += Math.PI * 2;
  return d;
}

function copyWithFeedback(
  cmd: string,
  btn: HTMLButtonElement,
  labelNode: HTMLElement | null,
  locale: Locale,
  onAnnounce: (msg: string) => void
): void {
  const t = I18N[locale];
  const original = btn.dataset.defaultLabel ?? t.cloneBtn;
  const setText = (txt: string) => {
    if (labelNode) labelNode.textContent = txt;
    else btn.textContent = txt;
  };
  const restore = () => setText(original);
  const fail = () => {
    setText(t.copyFailed);
    onAnnounce(t.copyFailed);
    window.setTimeout(restore, 1600);
  };
  if (!navigator.clipboard?.writeText) {
    fail();
    return;
  }
  navigator.clipboard
    .writeText(cmd)
    .then(() => {
      setText(t.rdCopied);
      onAnnounce(t.rdCopied);
      window.setTimeout(restore, 1400);
    })
    .catch(fail);
}

export function createAtlasView(
  index: AtlasIndex,
  callbacks: AtlasViewCallbacks
): AtlasViewRefs {
  const { dataset } = index;
  const motionQuery =
    typeof window !== "undefined"
      ? window.matchMedia("(prefers-reduced-motion: reduce)")
      : null;
  let reducedMotion = motionQuery?.matches ?? false;
  motionQuery?.addEventListener("change", (e) => {
    reducedMotion = e.matches;
    if (reducedMotion) {
      stopLiveLoop();
      morphProgress = 1;
      zoom = targetZoom;
      panX = targetPanX;
      panY = targetPanY;
      parallaxX = 0;
      parallaxY = 0;
      ptrNormX = 0;
      ptrNormY = 0;
      shockwaves = [];
      selectStartTime = -10;
      stopTour();
      drawConstellation();
    } else {
      startLiveLoop();
    }
  });

  let currentState: AtlasViewState | null = null;
  let lastScope: ArchScope | null = null;
  let lastLocale: Locale | null = null;
  let activeLayerFilter: LayerId | "all" = "all";
  let activeOrgFilter: string | "all" = "all";
  let activeShowcaseLayer: LayerId = "skills";

  let selectedRepoId = index.repoMap.has("google-gemini/gemini-cli")
    ? "google-gemini/gemini-cli"
    : (dataset.repos[0]?.full_name ?? "");
  let hoveredRepoId: string | null = null;
  let lastInspectorRepoId = "";

  let activeGraph: ConstellationGraph = buildConstellationLayout(dataset, "layers", "en");
  let prevPositions = new Map<string, { x: number; y: number }>();
  let morphProgress = 1;
  let morphStartTs = 0;

  // Smart 60fps living loop state
  let liveRaf = 0;
  let lastFrameTs = 0;
  let simTime = 0;
  let isInViewport = true;
  let isPanelActive = true;

  // Spring camera & damped 3D depth parallax
  let zoom = 1;
  let targetZoom = 1;
  let panX = 0;
  let panY = 0;
  let targetPanX = 0;
  let targetPanY = 0;
  let ptrNormX = 0;
  let ptrNormY = 0;
  let parallaxX = 0;
  let parallaxY = 0;

  // Magnetic hover weights, selection reveal, shockwaves & guided tour
  const hoverWeights = new Map<string, number>();
  let nodeIndexMap = new Map<string, number>();
  let selectStartTime = -10;
  let shockwaves: Shockwave[] = [];
  let tourActive = false;
  let tourElapsed = 0;

  let isPanning = false;
  let activePointerId: number | null = null;
  let panStartX = 0;
  let panStartY = 0;
  let panOriginX = 0;
  let panOriginY = 0;
  let pointerMoved = 0;

  // Canvas cached sizes & hit map
  let mapW = 0;
  let mapH = 0;
  let mapDpr = 1;
  let screenNodes: ScreenNode[] = [];
  let showcaseW = 0;
  let showcaseH = 0;
  let showcaseDpr = 1;

  // =========================================================================
  // SECTION 1: KONSEPT A — Interactive Constellation Observatory
  // =========================================================================
  const h1El = el(
    "h1",
    {
      class:
        "text-[15px] sm:text-base font-medium tracking-[-0.025em] text-[var(--ink)] m-0 whitespace-nowrap shrink-0",
    },
    [I18N.en.atlasHeroTitle]
  );

  const stageTelemetryEl = el("span", {
    class: "font-mono text-[11px] tabular-nums text-[var(--muted)] whitespace-nowrap shrink-0",
  });

  const filterStripEl = el("div", {
    id: "constellation-filters",
    role: "group",
    "aria-label": I18N.en.layerStripAria,
    class:
      "flex items-center gap-1 overflow-x-auto no-scrollbar scroll-fade-x whitespace-nowrap py-0.5 min-w-0",
  });

  const stageTopBar = el(
    "div",
    {
      class:
        "relative z-10 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 px-4 sm:px-6 pt-3 pb-2 border-b border-[var(--border-subtle)]",
    },
    [
      el("div", { class: "flex items-baseline gap-2.5 min-w-0" }, [h1El, stageTelemetryEl]),
      filterStripEl,
    ]
  );

  const mapCanvas = el("canvas", {
    id: "constellation-canvas",
    role: "img",
    "aria-label": I18N.en.atlasMapAria,
    class: "w-full h-full block",
  }) as HTMLCanvasElement;

  const zoomOutBtn = el(
    "button",
    {
      type: "button",
      "aria-label": I18N.en.atlasZoomOut,
      class:
        "inline-flex items-center justify-center w-7 h-7 rounded-md text-xs font-mono text-[var(--mid)] hover:text-[var(--ink)] hover:bg-[var(--subtle)] bg-transparent border-0 cursor-pointer transition-colors",
    },
    ["−"]
  );
  const zoomReadout = el(
    "span",
    {
      class:
        "font-mono text-[10.5px] tabular-nums text-[var(--muted)] min-w-[38px] text-center select-none",
    },
    ["100%"]
  );
  const zoomInBtn = el(
    "button",
    {
      type: "button",
      "aria-label": I18N.en.atlasZoomIn,
      class:
        "inline-flex items-center justify-center w-7 h-7 rounded-md text-xs font-mono text-[var(--mid)] hover:text-[var(--ink)] hover:bg-[var(--subtle)] bg-transparent border-0 cursor-pointer transition-colors",
    },
    ["+"]
  );
  const zoomResetBtn = el(
    "button",
    {
      type: "button",
      "aria-label": I18N.en.atlasZoomReset,
      class:
        "px-2 h-7 rounded-md text-[10.5px] font-mono text-[var(--mid)] hover:text-[var(--ink)] hover:bg-[var(--subtle)] bg-transparent border-0 border-l border-[var(--border-subtle)] cursor-pointer transition-colors whitespace-nowrap",
    },
    ["Reset"]
  );

  const tourBtn = el(
    "button",
    {
      type: "button",
      id: "constellation-tour-btn",
      "aria-pressed": "false",
      "aria-label": I18N.en.atlasTourStartAria,
      class:
        "inline-flex items-center gap-1.5 px-2.5 h-7 rounded-md text-[10.5px] font-mono text-[var(--mid)] hover:text-[var(--ink)] hover:bg-[var(--subtle)] bg-transparent border-0 cursor-pointer transition-colors whitespace-nowrap",
    },
    [
      el("span", { "aria-hidden": "true", class: "text-[9px] text-[var(--accent)]" }, ["▶"]),
      el("span", {}, [I18N.en.atlasTourPlay]),
    ]
  );
  tourBtn.addEventListener("click", () => {
    if (tourActive) {
      stopTour();
    } else {
      tourActive = true;
      tourElapsed = 0;
      renderTourBtn();
      const order = getTourOrder();
      if (order.length > 0 && !order.includes(selectedRepoId)) {
        selectRepoInternal(order[0], false, true);
      }
      startLiveLoop();
    }
  });

  const zoomControls = el(
    "div",
    {
      class:
        "inline-flex items-center gap-0.5 hud-bar p-0.5 absolute bottom-3 left-4 sm:left-6 z-10",
    },
    [
      el("div", { class: "hidden sm:inline-flex items-center gap-0.5" }, [
        zoomOutBtn,
        zoomReadout,
        zoomInBtn,
        zoomResetBtn,
      ]),
      el("span", { class: "hidden sm:inline w-px h-4 bg-[var(--border-subtle)] mx-0.5", "aria-hidden": "true" }),
      tourBtn,
    ]
  );

  const mapWrap = el(
    "div",
    {
      id: "constellation-canvas-wrap",
      class: "relative w-full h-[390px] sm:h-[460px] lg:h-auto lg:absolute lg:inset-0",
    },
    [mapCanvas, zoomControls]
  );

  // Floating Right Quick-Inspector (Konsept A)
  const inspOrgEl = el("span", {
    class: "text-[11px] font-mono text-[var(--muted)] truncate block",
  });
  const inspNameEl = el("h2", {
    class:
      "text-[16px] font-medium tracking-[-0.02em] text-[var(--ink)] truncate m-0 group-hover:text-[var(--accent)] transition-colors",
  });
  const inspTitleBtn = el(
    "button",
    {
      type: "button",
      class:
        "group text-left bg-transparent border-0 p-0 cursor-pointer min-w-0 flex-1 space-y-0.5",
    },
    [inspOrgEl, inspNameEl]
  );
  inspTitleBtn.addEventListener("click", () => {
    if (selectedRepoId) callbacks.onOpenRepo(selectedRepoId);
  });

  const inspExploredBtn = el(
    "button",
    {
      type: "button",
      id: "inspector-explored-toggle",
      "aria-pressed": "false",
      class:
        "inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[var(--border)] bg-transparent text-[var(--muted)] hover:text-[var(--ink)] hover:border-[var(--accent-border)] cursor-pointer transition-colors shrink-0 text-sm font-mono",
    },
    ["○"]
  );
  inspExploredBtn.addEventListener("click", () => {
    if (!selectedRepoId || !currentState) return;
    currentState = {
      ...currentState,
      explored: callbacks.onToggleExplored(selectedRepoId),
    };
    renderInspector();
    renderHudBar();
    drawConstellation();
  });

  const inspBody = el("div", {
    class: "px-4 py-3 space-y-3 overflow-y-auto flex-1 min-h-0",
  });

  const inspCloneText = el("code", {
    class: "font-mono text-[11px] text-[var(--mid)] truncate select-all flex-1 min-w-0",
  });
  const inspCloneLabel = el("span", { class: "sr-only" }, [I18N.en.rdCopy]);
  const inspCloneBtn = el(
    "button",
    {
      type: "button",
      "data-default-label": I18N.en.rdCopy,
      class:
        "inline-flex items-center justify-center px-2 h-6 rounded border border-[var(--border-subtle)] bg-[var(--subtle)] text-[10.5px] font-mono text-[var(--mid)] hover:text-[var(--ink)] hover:border-[var(--border)] cursor-pointer transition-colors shrink-0",
    },
    [I18N.en.rdCopy]
  );
  inspCloneBtn.addEventListener("click", () => {
    if (!selectedRepoId || !currentState) return;
    copyWithFeedback(
      `gh repo clone ${selectedRepoId}`,
      inspCloneBtn,
      null,
      currentState.locale,
      callbacks.onStationAnnounce
    );
  });

  const inspFullBtn = el(
    "button",
    {
      type: "button",
      class:
        "flex-1 inline-flex items-center justify-center px-3 py-1.5 min-h-[2rem] text-xs font-medium rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)] hover:opacity-90 cursor-pointer transition-opacity whitespace-nowrap",
    },
    [I18N.en.atlasInspectorFull]
  );
  inspFullBtn.addEventListener("click", () => {
    if (selectedRepoId) callbacks.onOpenRepo(selectedRepoId);
  });

  const inspGhLink = el(
    "a",
    {
      target: "_blank",
      rel: "noopener noreferrer",
      class:
        "inline-flex items-center justify-center px-3 py-1.5 min-h-[2rem] text-xs font-medium rounded-lg border border-[var(--border)] bg-transparent text-[var(--mid)] hover:text-[var(--ink)] hover:bg-[var(--subtle)] transition-colors whitespace-nowrap",
    },
    ["GitHub ↗"]
  );

  const inspectorCard = el(
    "aside",
    {
      id: "constellation-inspector",
      "aria-label": "Repository quick inspector",
      class:
        "inspector-card relative z-10 mx-4 mb-3 lg:m-0 lg:absolute lg:top-3 lg:right-6 lg:w-[344px] xl:w-[368px] lg:max-h-[calc(100%-24px)] flex flex-col overflow-hidden",
    },
    [
      el(
        "div",
        {
          class:
            "px-4 pt-3.5 pb-2.5 border-b border-[var(--border-subtle)] flex items-start justify-between gap-2 shrink-0",
        },
        [inspTitleBtn, inspExploredBtn]
      ),
      inspBody,
      el(
        "div",
        {
          class:
            "px-4 py-3 border-t border-[var(--border-subtle)] bg-[var(--panel-solid)] space-y-2 shrink-0",
        },
        [
          el(
            "div",
            {
              class:
                "flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--subtle)]",
            },
            [inspCloneText, inspCloneLabel, inspCloneBtn]
          ),
          el("div", { class: "flex items-center gap-2" }, [inspFullBtn, inspGhLink]),
        ]
      ),
    ]
  );

  const stageMiddle = el(
    "div",
    { class: "relative flex-1 flex flex-col lg:block min-h-[390px] sm:min-h-[460px]" },
    [mapWrap, inspectorCard]
  );

  // In-stage bottom HUD bar
  const hudLeft = el("div", { class: "flex flex-wrap items-center gap-x-2.5 gap-y-1" });
  const hudScrollBtn = el(
    "button",
    {
      type: "button",
      id: "scroll-to-showcase",
      class:
        "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-transparent border border-transparent hover:border-[var(--border-subtle)] text-[11px] font-mono text-[var(--mid)] hover:text-[var(--accent)] cursor-pointer transition-colors whitespace-nowrap",
    },
    [
      el("span", { "aria-hidden": "true" }, ["↓"]),
      el("span", {}, [I18N.en.atlasScrollShowcase]),
    ]
  );
  hudScrollBtn.addEventListener("click", () => {
    showcaseSection.scrollIntoView({
      behavior: reducedMotion ? "auto" : "smooth",
      block: "start",
    });
  });
  const hudRight = el("div", { class: "flex flex-wrap items-center gap-x-2.5 gap-y-1" });

  const stageHudBar = el(
    "div",
    {
      class:
        "relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 sm:px-6 py-2.5 border-t border-[var(--border-subtle)] text-[11px] font-mono text-[var(--muted)]",
    },
    [hudLeft, hudScrollBtn, hudRight]
  );

  const constellationSection = el(
    "section",
    {
      id: "atlas-constellation",
      class:
        "mt-[52px] min-h-[calc(100dvh-52px)] flex flex-col justify-between relative border-b border-[var(--border-subtle)] overflow-x-clip",
    },
    [stageTopBar, stageMiddle, stageHudBar]
  );

  // =========================================================================
  // SECTION 2: KONSEPT C — Editorial Solar Showcase + 5-Layer Flagship Cards
  // =========================================================================
  const showcaseCanvas = el("canvas", {
    id: "showcase-horizon-canvas",
    "aria-hidden": "true",
    class: "absolute inset-0 w-full h-full pointer-events-none block",
  }) as HTMLCanvasElement;

  const showcaseScrim = el("div", {
    id: "showcase-scrim",
    "aria-hidden": "true",
    class: "absolute inset-0 pointer-events-none",
  });

  const showcaseHeading = el(
    "h2",
    {
      class:
        "font-display text-[clamp(2.35rem,1.5rem+3.2vw,4.5rem)] text-[var(--ink)] m-0 max-w-[680px]",
    },
    [I18N.en.atlasHeroTitle]
  );
  const showcaseSubtitle = el(
    "p",
    {
      class:
        "text-[15px] sm:text-[17px] leading-[1.55] text-[var(--mid)] m-0 max-w-[540px] text-pretty",
    },
    [I18N.en.atlasHeroSubtitle]
  );

  const showcaseSearchText = el("span", { class: "truncate flex-1 text-left" }, [
    I18N.en.atlasShowcaseSearchPlaceholder,
  ]);
  const showcaseSearchBtn = el(
    "button",
    {
      type: "button",
      id: "showcase-search-btn",
      class:
        "hud-bar inline-flex items-center gap-2.5 w-full max-w-[460px] px-3.5 py-2.5 text-xs sm:text-[13px] text-[var(--muted)] hover:text-[var(--ink)] hover:border-[var(--accent-border)] cursor-pointer transition-colors",
    },
    [
      svgIcon(
        "0 0 24 24",
        [
          { cx: 11, cy: 11, r: 7, stroke: "currentColor", strokeWidth: 1.8 },
          { d: "m20 20-3.5-3.5", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" },
        ],
        "w-4 h-4 shrink-0 text-[var(--mid)]"
      ),
      showcaseSearchText,
      el(
        "kbd",
        {
          "aria-hidden": "true",
          class:
            "font-mono text-[10.5px] px-1.5 py-0.5 rounded border border-[var(--border-subtle)] bg-[var(--subtle)] text-[var(--mid)] shrink-0",
        },
        ["⌘K"]
      ),
    ]
  );
  showcaseSearchBtn.addEventListener("click", callbacks.onOpenSearch);

  const showcaseMetrics = el("div", {
    class: "font-mono text-xs tabular-nums text-[var(--muted)] flex flex-wrap items-center gap-x-2 gap-y-1",
  });

  const showcaseHero = el(
    "div",
    {
      id: "showcase-hero-wrap",
      class:
        "relative overflow-hidden min-h-[340px] sm:min-h-[400px] border-b border-[var(--border-subtle)] flex items-center",
    },
    [
      showcaseCanvas,
      showcaseScrim,
      el(
        "div",
        {
          class:
            "relative z-10 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-5",
        },
        [showcaseHeading, showcaseSubtitle, showcaseSearchBtn, showcaseMetrics]
      ),
    ]
  );

  const showcaseTabsWrap = el("div", {
    id: "showcase-layer-tabs",
    role: "tablist",
    "aria-label": I18N.en.layerStripAria,
    class:
      "flex items-center gap-4 sm:gap-6 overflow-x-auto no-scrollbar scroll-fade-x whitespace-nowrap min-w-0",
  });

  const viewStackBtn = el(
    "button",
    {
      type: "button",
      id: "showcase-view-stack-btn",
      class:
        "px-2.5 py-1 min-h-[1.875rem] rounded-md bg-transparent border border-transparent hover:border-[var(--border-subtle)] text-xs font-mono text-[var(--accent)] hover:text-[var(--accent-hover)] cursor-pointer transition-colors whitespace-nowrap shrink-0",
    },
    [I18N.en.atlasViewAllStack]
  );
  viewStackBtn.addEventListener("click", () => callbacks.onOpenStackLayer(activeShowcaseLayer));

  const flagshipGrid = el("div", {
    id: "showcase-flagship-grid",
    class: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4",
  });

  const showcaseSection = el(
    "section",
    {
      id: "atlas-showcase",
      class: "relative bg-[var(--bg)] scroll-mt-[52px]",
    },
    [
      showcaseHero,
      el("div", { class: "max-w-[1440px] w-full mx-auto px-4 sm:px-6 pt-8 pb-8 space-y-5" }, [
        el(
          "div",
          {
            class:
              "flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border-subtle)]",
          },
          [showcaseTabsWrap, viewStackBtn]
        ),
        flagshipGrid,
      ]),
    ]
  );

  const panel = el(
    "div",
    {
      id: "panel-atlas",
      role: "tabpanel",
      "aria-labelledby": "tab-atlas",
      tabindex: "0",
      class: "relative",
    },
    [constellationSection, showcaseSection]
  );

  // =========================================================================
  // Helpers: Filtering, Morphing, Coordinate Projection
  // =========================================================================
  function isRepoFilteredIn(repo: RepoRecord): boolean {
    if (activeOrgFilter !== "all" && repo.org !== activeOrgFilter) return false;
    if (activeLayerFilter !== "all" && repo.layer !== activeLayerFilter) return false;
    return true;
  }

  function getDisplayPos(node: ConstellationNode): { x: number; y: number } {
    if (morphProgress >= 1) return { x: node.x, y: node.y };
    const prev = prevPositions.get(node.id);
    if (!prev) return { x: node.x, y: node.y };
    const e = easeOutCubic(morphProgress);
    return {
      x: prev.x + (node.x - prev.x) * e,
      y: prev.y + (node.y - prev.y) * e,
    };
  }

  function rebuildNodeIndexMap(): void {
    nodeIndexMap = new Map();
    activeGraph.nodes.forEach((n, i) => nodeIndexMap.set(n.id, i));
  }
  rebuildNodeIndexMap();

  function getTourOrder(): string[] {
    return activeGraph.nodes
      .filter((n) => n.isHub && isRepoFilteredIn(n.repo))
      .sort((a, b) => b.importance - a.importance || b.repo.stars - a.repo.stars)
      .slice(0, 10)
      .map((n) => n.id);
  }

  function renderTourBtn(): void {
    if (!currentState) return;
    const t = I18N[currentState.locale];
    tourBtn.setAttribute("aria-pressed", String(tourActive));
    tourBtn.setAttribute("aria-label", tourActive ? t.atlasTourStopAria : t.atlasTourStartAria);
    tourBtn.className = [
      "inline-flex items-center gap-1.5 px-2.5 h-7 rounded-md text-[10.5px] font-mono border-0 cursor-pointer transition-colors whitespace-nowrap",
      tourActive
        ? "bg-[var(--accent-soft)] text-[var(--accent)] font-medium"
        : "bg-transparent text-[var(--mid)] hover:text-[var(--ink)] hover:bg-[var(--subtle)]",
    ].join(" ");
    tourBtn.replaceChildren(
      el("span", { "aria-hidden": "true", class: "text-[9px] text-[var(--accent)]" }, [
        tourActive ? "❚❚" : "▶",
      ]),
      el("span", {}, [tourActive ? t.atlasTourPause : t.atlasTourPlay])
    );
  }

  function stopTour(): void {
    if (!tourActive) return;
    tourActive = false;
    tourElapsed = 0;
    renderTourBtn();
  }

  function stopLiveLoop(): void {
    if (liveRaf) {
      cancelAnimationFrame(liveRaf);
      liveRaf = 0;
    }
    lastFrameTs = 0;
  }

  function tickLive(now: number): void {
    liveRaf = 0;
    if (reducedMotion || !isPanelActive || !isInViewport || document.hidden) {
      lastFrameTs = 0;
      return;
    }
    const dt = lastFrameTs ? Math.min(0.05, Math.max(0.004, (now - lastFrameTs) / 1000)) : 1 / 60;
    lastFrameTs = now;
    simTime += dt;

    // 1) Advance scope morph
    if (morphProgress < 1) {
      morphProgress = Math.min(1, (now - morphStartTs) / MORPH_DURATION_MS);
    }

    // 2) Spring camera zoom & pan
    const camLerp = 1 - Math.exp(-10 * dt);
    zoom += (targetZoom - zoom) * camLerp;
    if (Math.abs(targetZoom - zoom) < 0.0005) zoom = targetZoom;
    if (!isPanning) {
      panX += (targetPanX - panX) * camLerp;
      panY += (targetPanY - panY) * camLerp;
      if (Math.abs(targetPanX - panX) < 0.08) panX = targetPanX;
      if (Math.abs(targetPanY - panY) < 0.08) panY = targetPanY;
    }

    // 3) Damped 3D depth parallax (max ±10px)
    const pLerp = 1 - Math.exp(-5.5 * dt);
    parallaxX += (ptrNormX * 10 - parallaxX) * pLerp;
    parallaxY += (ptrNormY * 8 - parallaxY) * pLerp;

    // 4) Smooth per-node magnetic hover weights
    const hLerp = 1 - Math.exp(-12 * dt);
    for (const node of activeGraph.nodes) {
      const targetW = hoveredRepoId === node.id ? 1 : 0;
      const curW = hoverWeights.get(node.id) ?? 0;
      const nextW = curW + (targetW - curW) * hLerp;
      if (nextW < 0.003 && targetW === 0) {
        hoverWeights.delete(node.id);
      } else {
        hoverWeights.set(node.id, Math.min(1, nextW));
      }
    }

    // 5) Prune completed shockwaves
    if (shockwaves.length > 0) {
      shockwaves = shockwaves.filter((sw) => simTime - sw.bornAt < SHOCKWAVE_S);
    }

    // 6) Guided auto-tour advancement
    if (tourActive) {
      tourElapsed += dt;
      if (tourElapsed >= TOUR_INTERVAL_S) {
        tourElapsed = 0;
        const order = getTourOrder();
        if (order.length > 1) {
          const idx = order.indexOf(selectedRepoId);
          const nextId = order[(idx + 1) % order.length];
          selectRepoInternal(nextId, false, true);
        }
      }
    }

    drawConstellation();
    liveRaf = requestAnimationFrame(tickLive);
  }

  function startLiveLoop(): void {
    if (reducedMotion || !isPanelActive || !isInViewport || document.hidden) return;
    if (!liveRaf) {
      lastFrameTs = 0;
      liveRaf = requestAnimationFrame(tickLive);
    }
  }

  function startMorph(): void {
    rebuildNodeIndexMap();
    if (reducedMotion) {
      morphProgress = 1;
      drawConstellation();
      return;
    }
    morphProgress = 0;
    morphStartTs = performance.now();
    startLiveLoop();
  }

  function measureMap(): void {
    const rect = mapWrap.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    mapW = rect.width;
    mapH = rect.height;
    mapDpr = Math.min(window.devicePixelRatio || 1, 2);
    const nw = Math.round(mapW * mapDpr);
    const nh = Math.round(mapH * mapDpr);
    if (mapCanvas.width !== nw || mapCanvas.height !== nh) {
      mapCanvas.width = nw;
      mapCanvas.height = nh;
    }
  }

  function measureShowcase(): void {
    const rect = showcaseHero.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    showcaseW = rect.width;
    showcaseH = rect.height;
    showcaseDpr = Math.min(window.devicePixelRatio || 1, 2);
    const nw = Math.round(showcaseW * showcaseDpr);
    const nh = Math.round(showcaseH * showcaseDpr);
    if (showcaseCanvas.width !== nw || showcaseCanvas.height !== nh) {
      showcaseCanvas.width = nw;
      showcaseCanvas.height = nh;
    }
  }

  function clampPan(): void {
    if (targetZoom <= 1.01) {
      targetPanX = 0;
      targetPanY = 0;
      return;
    }
    const maxPan = 280 * (targetZoom - 1);
    targetPanX = Math.max(-maxPan, Math.min(maxPan, targetPanX));
    targetPanY = Math.max(-maxPan, Math.min(maxPan, targetPanY));
  }

  function setZoom(next: number): void {
    targetZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.round(next * 100) / 100));
    clampPan();
    zoomReadout.textContent = `${Math.round(targetZoom * 100)}%`;
    if (reducedMotion) {
      zoom = targetZoom;
      panX = targetPanX;
      panY = targetPanY;
    }
    updateCanvasCursor();
    drawConstellation();
    startLiveLoop();
  }

  function updateCanvasCursor(): void {
    mapCanvas.classList.toggle("is-panning", isPanning);
    mapCanvas.classList.toggle("is-hovering", !isPanning && hoveredRepoId !== null);
    if (!isPanning && hoveredRepoId === null) {
      mapCanvas.style.cursor = targetZoom > 1.01 ? "grab" : "default";
    } else {
      mapCanvas.style.cursor = "";
    }
  }

  // =========================================================================
  // Rendering: Living Constellation Canvas (Dark Obsidian + Swiss Light)
  // =========================================================================
  function drawConstellation(): void {
    if (!currentState) return;
    if (mapW < 10 || mapH < 10) measureMap();
    if (mapW < 10 || mapH < 10) return;

    const ctx = mapCanvas.getContext("2d");
    if (!ctx) return;

    ctx.setTransform(mapDpr, 0, 0, mapDpr, 0, 0);
    ctx.clearRect(0, 0, mapW, mapH);

    const pal = getCanvasPalette();
    const W = mapW;
    const H = mapH;
    const desktop = W >= 1024;
    const rightReserve = W >= 1280 ? 408 : desktop ? 380 : 0;
    const availW = W - rightReserve;
    const baseCx = availW / 2;
    const baseCy = H * 0.5;
    const baseR = desktop
      ? Math.min(availW * 0.37, H * 0.41)
      : Math.min(W * 0.37, H * 0.38);

    const cx = baseCx + panX;
    const cy = baseCy + panY;
    const R = baseR * zoom;
    const gridOffX = parallaxX * 0.25;
    const gridOffY = parallaxY * 0.25;
    const ringCx = cx + parallaxX * 0.5;
    const ringCy = cy + parallaxY * 0.5;
    const live = !reducedMotion;
    const sweepAngle = (simTime * 0.28) % (Math.PI * 2);

    // 1) Crisp coordinate drafting grid (subtle depth parallax)
    ctx.save();
    const gridStep = desktop ? 48 : 36;
    ctx.strokeStyle = pal.dark ? "rgba(255, 255, 255, 0.032)" : "rgba(14, 14, 17, 0.052)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    const startX = ((baseCx + gridOffX) % gridStep) - gridStep;
    for (let x = startX; x < W + gridStep; x += gridStep) {
      const gx = Math.round(x) + 0.5;
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, H);
    }
    const startY = ((baseCy + gridOffY) % gridStep) - gridStep;
    for (let y = startY; y < H + gridStep; y += gridStep) {
      const gy = Math.round(y) + 0.5;
      ctx.moveTo(0, gy);
      ctx.lineTo(W, gy);
    }
    ctx.stroke();

    // Precision crosshair through astrolabe center
    ctx.strokeStyle = pal.dark ? "rgba(255, 255, 255, 0.06)" : "rgba(14, 14, 17, 0.11)";
    ctx.beginPath();
    ctx.moveTo(ringCx - R * 1.12, ringCy);
    ctx.lineTo(ringCx + R * 1.12, ringCy);
    ctx.moveTo(ringCx, ringCy - R * 1.12);
    ctx.lineTo(ringCx, ringCy + R * 1.12);
    ctx.stroke();
    ctx.restore();

    // 2) Whisper-soft central nebula (Dark mode only, pure radial gradient)
    if (pal.dark) {
      ctx.save();
      const neb = ctx.createRadialGradient(ringCx, ringCy, 4, ringCx, ringCy, R * 0.65);
      neb.addColorStop(0, "rgba(245, 180, 126, 0.055)");
      neb.addColorStop(0.45, "rgba(196, 98, 42, 0.018)");
      neb.addColorStop(1, "rgba(6, 6, 9, 0)");
      ctx.fillStyle = neb;
      ctx.beginPath();
      ctx.arc(ringCx, ringCy, R * 0.65, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3) Subtle bottom-edge solar horizon arc
    if (desktop || H >= 360) {
      ctx.save();
      const arcR = Math.max(780, availW * 1.25);
      const crestY = H - (desktop ? 22 : 12);
      const arcCy = crestY + arcR;
      if (pal.dark) {
        const glow = ctx.createRadialGradient(
          baseCx,
          crestY + 6,
          4,
          baseCx,
          crestY + 6,
          Math.min(availW * 0.48, 360)
        );
        glow.addColorStop(0, "rgba(245, 180, 126, 0.22)");
        glow.addColorStop(0.35, "rgba(196, 86, 36, 0.08)");
        glow.addColorStop(1, "rgba(6, 6, 9, 0)");
        ctx.fillStyle = glow;
        ctx.fillRect(0, Math.max(0, crestY - 120), W, 140);

        const rim = ctx.createLinearGradient(
          baseCx - availW * 0.42,
          crestY,
          baseCx + availW * 0.42,
          crestY
        );
        rim.addColorStop(0, "rgba(245, 180, 126, 0)");
        rim.addColorStop(0.5, "rgba(245, 186, 134, 0.62)");
        rim.addColorStop(1, "rgba(245, 180, 126, 0)");
        ctx.beginPath();
        ctx.arc(baseCx, arcCy, arcR, -Math.PI / 2 - 0.52, -Math.PI / 2 + 0.52);
        ctx.strokeStyle = rim;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(baseCx, arcCy, arcR, -Math.PI / 2 - 0.46, -Math.PI / 2 + 0.46);
        ctx.strokeStyle = "rgba(161, 59, 13, 0.5)";
        ctx.lineWidth = 1.25;
        ctx.stroke();
      }
      ctx.restore();
    }

    // 4) Observatory radar sweep arm (fading angular wedge trail)
    if (live) {
      ctx.save();
      const slices = 4;
      const wedgeSpan = 0.66; // ~38 deg
      const sliceSpan = wedgeSpan / slices;
      for (let s = 0; s < slices; s++) {
        const a1 = sweepAngle - s * sliceSpan;
        const a0 = a1 - sliceSpan;
        const t = 1 - s / slices;
        ctx.beginPath();
        ctx.moveTo(ringCx, ringCy);
        ctx.arc(ringCx, ringCy, R * 0.995, a0, a1);
        ctx.closePath();
        ctx.fillStyle = pal.dark
          ? `rgba(245, 180, 126, ${(0.055 * t * t).toFixed(4)})`
          : `rgba(161, 59, 13, ${(0.036 * t * t).toFixed(4)})`;
        ctx.fill();
      }
      // Crisp leading hairline
      ctx.beginPath();
      ctx.moveTo(ringCx + Math.cos(sweepAngle) * 22, ringCy + Math.sin(sweepAngle) * 22);
      ctx.lineTo(ringCx + Math.cos(sweepAngle) * R, ringCy + Math.sin(sweepAngle) * R);
      ctx.strokeStyle = pal.dark
        ? "rgba(245, 186, 134, 0.28)"
        : "rgba(161, 59, 13, 0.22)";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }

    // 5) Orbital rings, rotating outer astrolabe dial & 72 perimeter degree ticks
    ctx.save();
    [0.36, 0.63, 0.87, 1.0].forEach((ratio, idx) => {
      ctx.beginPath();
      ctx.arc(ringCx, ringCy, R * ratio, 0, Math.PI * 2);
      if (idx === 3) {
        ctx.setLineDash([4, 6]);
        ctx.lineDashOffset = live ? -simTime * 8 : 0;
        ctx.strokeStyle = pal.dark ? "rgba(255, 255, 255, 0.13)" : "rgba(14, 14, 17, 0.22)";
      } else {
        ctx.setLineDash([]);
        ctx.strokeStyle = pal.dark ? "rgba(255, 255, 255, 0.068)" : "rgba(14, 14, 17, 0.105)";
      }
      ctx.lineWidth = 1;
      ctx.stroke();
    });
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;

    // 72 revolving perimeter degree ticks around 1.0R
    const tickRot = live ? simTime * 0.025 : 0;
    ctx.beginPath();
    for (let k = 0; k < 72; k++) {
      const a = (k / 72) * Math.PI * 2 + tickRot;
      const major = k % 6 === 0;
      const rIn = R - (major ? 8 : 4);
      const rOut = R + (major ? 3 : 0);
      ctx.moveTo(ringCx + Math.cos(a) * rIn, ringCy + Math.sin(a) * rIn);
      ctx.lineTo(ringCx + Math.cos(a) * rOut, ringCy + Math.sin(a) * rOut);
    }
    ctx.strokeStyle = pal.dark ? "rgba(245, 180, 126, 0.22)" : "rgba(14, 14, 17, 0.22)";
    ctx.lineWidth = 1;
    ctx.stroke();

    // Central astrolabe emblem (tiny calibration rings + 4 counter-rotating ticks)
    ctx.beginPath();
    ctx.arc(ringCx, ringCy, 10, 0, Math.PI * 2);
    ctx.arc(ringCx, ringCy, 22, 0, Math.PI * 2);
    ctx.strokeStyle = pal.dark ? "rgba(245, 180, 126, 0.18)" : "rgba(14, 14, 17, 0.16)";
    ctx.lineWidth = 1;
    ctx.stroke();

    const innerRot = live ? -simTime * 0.18 : 0;
    ctx.beginPath();
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2 + innerRot;
      ctx.moveTo(ringCx + Math.cos(a) * 13, ringCy + Math.sin(a) * 13);
      ctx.lineTo(ringCx + Math.cos(a) * 20, ringCy + Math.sin(a) * 20);
    }
    ctx.strokeStyle = pal.dark ? "rgba(245, 180, 126, 0.36)" : "rgba(161, 59, 13, 0.34)";
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(ringCx, ringCy, 2.2, 0, Math.PI * 2);
    ctx.fillStyle = pal.accent;
    ctx.fill();

    // Sector radial guides & outer labels
    const showSectorLabels = W >= 480;
    ctx.font = `500 10px "Geist Mono Variable", ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.textBaseline = "middle";
    for (const sector of activeGraph.sectors) {
      const isSectorActive =
        (currentState.scope === "layers" && activeLayerFilter === sector.id) ||
        (currentState.scope === "orgs" && activeOrgFilter === sector.id);

      const x0 = ringCx + Math.cos(sector.angle) * (R * 0.22);
      const y0 = ringCy + Math.sin(sector.angle) * (R * 0.22);
      const x1 = ringCx + Math.cos(sector.angle) * (R * 1.02);
      const y1 = ringCy + Math.sin(sector.angle) * (R * 1.02);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.strokeStyle = isSectorActive
        ? pal.dark
          ? "rgba(245, 180, 126, 0.30)"
          : "rgba(161, 59, 13, 0.36)"
        : pal.dark
          ? "rgba(255, 255, 255, 0.045)"
          : "rgba(14, 14, 17, 0.075)";
      ctx.lineWidth = isSectorActive ? 1.2 : 1;
      ctx.stroke();

      if (showSectorLabels) {
        const lr = R * (currentState.scope === "orgs" ? 1.13 : 1.12);
        const lx = ringCx + Math.cos(sector.angle) * lr;
        const ly = ringCy + Math.sin(sector.angle) * lr;
        if (lx > 12 && lx < W - rightReserve + (desktop ? 10 : -12) && ly > 12 && ly < H - 14) {
          const cosA = Math.cos(sector.angle);
          ctx.textAlign = cosA > 0.25 ? "left" : cosA < -0.25 ? "right" : "center";
          ctx.fillStyle = isSectorActive
            ? pal.accent
            : pal.dark
              ? "rgba(184, 186, 196, 0.58)"
              : "rgba(45, 45, 52, 0.72)";
          const lbl = currentState.scope === "orgs" ? sector.label : `${sector.label} · ${sector.count}`;
          ctx.fillText(lbl, lx, ly);
        }
      }
    }
    ctx.restore();

    // 6) Compute node screen positions (base coords for anti-flicker culling + organic drift for display)
    screenNodes = [];
    const screenMap = new Map<string, ScreenNode>();
    for (const node of activeGraph.nodes) {
      const pos = getDisplayPos(node);
      const nIdx = nodeIndexMap.get(node.id) ?? 0;
      const hoverW = hoverWeights.get(node.id) ?? 0;
      const depthScale = node.isHub ? 1.15 : 0.85;
      const baseX = cx + pos.x * R + parallaxX * depthScale;
      const baseY = cy + pos.y * R + parallaxY * depthScale;

      let driftX = 0;
      let driftY = 0;
      if (live) {
        const phase = nIdx * 1.618;
        const amp = (node.isHub ? 2.4 : 3.2) * (1 - hoverW);
        driftX = Math.cos(simTime * 0.68 + phase) * amp;
        driftY = Math.sin(simTime * 0.52 + phase * 1.3) * amp * 0.8;
      }

      const x = baseX + driftX;
      const y = baseY + driftY;
      const nodeAngle = Math.atan2(y - ringCy, x - ringCx);
      const tDiff = live ? trailingAngleDiff(sweepAngle, nodeAngle) : 99;
      const sweepPing = live && tDiff < 0.42 ? Math.pow(1 - tDiff / 0.42, 2) : 0;

      const baseR = Math.max(4, node.radius * (desktop ? 1 : 0.85) * Math.min(1.18, Math.pow(zoom, 0.25)));
      const sn: ScreenNode = {
        node,
        x,
        y,
        baseX,
        baseY,
        r: baseR + hoverW * 2.8,
        hoverW,
        sweepPing,
        filteredIn: isRepoFilteredIn(node.repo),
      };
      screenNodes.push(sn);
      screenMap.set(node.id, sn);
    }

    const focusId = hoveredRepoId ?? selectedRepoId;
    const focusNeighbors = new Set<string>();
    if (focusId) {
      const adj = index.archAdj.get(focusId);
      if (adj) adj.forEach((n) => focusNeighbors.add(n));
    }

    // 7) Curved quadratic Bezier ensemble_links + ambient micro-sparks
    const activeLinks: Array<[ScreenNode, ScreenNode]> = [];
    const bgLinks: Array<[ScreenNode, ScreenNode]> = [];
    ctx.save();
    for (const [aId, bId] of activeGraph.links) {
      const a = screenMap.get(aId);
      const b = screenMap.get(bId);
      if (!a || !b) continue;
      if (focusId && (aId === focusId || bId === focusId)) {
        // Orient P0 = focusId, P2 = neighbor so arc-draw & comets flow outward
        activeLinks.push(aId === focusId ? [a, b] : [b, a]);
        continue;
      }
      bgLinks.push([a, b]);
      const bothIn = a.filteredIn && b.filteredIn;
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      const ctrlX = mx + (ringCx - mx) * 0.24;
      const ctrlY = my + (ringCy - my) * 0.24;

      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo(ctrlX, ctrlY, b.x, b.y);
      ctx.strokeStyle = pal.dark
        ? bothIn
          ? "rgba(255, 255, 255, 0.095)"
          : "rgba(255, 255, 255, 0.025)"
        : bothIn
          ? "rgba(14, 14, 17, 0.115)"
          : "rgba(14, 14, 17, 0.03)";
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }

    // 8 quiet ambient ecosystem pulses along background links
    if (live && bgLinks.length > 0) {
      const step = Math.max(1, Math.floor(bgLinks.length / 8));
      let count = 0;
      for (let i = 0; i < bgLinks.length && count < 8; i += step, count++) {
        const [a, b] = bgLinks[i];
        if (!a.filteredIn || !b.filteredIn) continue;
        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2;
        const ctrlX = mx + (ringCx - mx) * 0.24;
        const ctrlY = my + (ringCy - my) * 0.24;
        const t = (simTime * 0.18 + count * 0.137) % 1;
        const [px, py] = evalQuadBezier(a.x, a.y, ctrlX, ctrlY, b.x, b.y, t);
        const fade = Math.sin(t * Math.PI);
        ctx.beginPath();
        ctx.arc(px, py, 1.5, 0, Math.PI * 2);
        ctx.fillStyle = pal.dark
          ? `rgba(245, 194, 152, ${(0.34 * fade).toFixed(3)})`
          : `rgba(161, 59, 13, ${(0.28 * fade).toFixed(3)})`;
        ctx.fill();
      }
    }

    // Active arcs: progressive draw reveal + luminous double-pass + staggered flowing comets
    const drawProgress =
      live && focusId === selectedRepoId && simTime - selectStartTime < ARC_DRAW_S
        ? easeOutCubic(Math.max(0, (simTime - selectStartTime) / ARC_DRAW_S))
        : 1;

    activeLinks.forEach(([a, b], edgeIdx) => {
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      const ctrlX = mx + (ringCx - mx) * 0.24;
      const ctrlY = my + (ringCy - my) * 0.24;

      if (pal.dark) {
        ctx.beginPath();
        drawPartialQuadBezier(ctx, a.x, a.y, ctrlX, ctrlY, b.x, b.y, drawProgress);
        ctx.strokeStyle = "rgba(245, 180, 126, 0.24)";
        ctx.lineWidth = 4.6;
        ctx.stroke();
      }

      ctx.beginPath();
      drawPartialQuadBezier(ctx, a.x, a.y, ctrlX, ctrlY, b.x, b.y, drawProgress);
      ctx.strokeStyle = pal.accent;
      ctx.lineWidth = 1.65;
      ctx.stroke();

      // 2 staggered luminous flowing comets traveling outward from focusId -> neighbor
      if (live && drawProgress > 0.25) {
        const t1 = (simTime * 0.44 + edgeIdx * 0.19) % 1;
        const t2 = (t1 + 0.5) % 1;
        for (const tHead of [t1, t2]) {
          if (tHead > drawProgress) continue;
          // 5-step tapering tail
          for (let s = 5; s >= 1; s--) {
            const tTail = tHead - s * 0.02;
            if (tTail < 0) continue;
            const [tx, ty] = evalQuadBezier(a.x, a.y, ctrlX, ctrlY, b.x, b.y, tTail);
            const tf = (6 - s) / 6;
            ctx.beginPath();
            ctx.arc(tx, ty, 0.9 + tf * 1.15, 0, Math.PI * 2);
            ctx.fillStyle = pal.dark
              ? `rgba(245, 180, 126, ${(0.45 * tf).toFixed(3)})`
              : `rgba(161, 59, 13, ${(0.38 * tf).toFixed(3)})`;
            ctx.fill();
          }
          // Bright comet head
          const [hx, hy] = evalQuadBezier(a.x, a.y, ctrlX, ctrlY, b.x, b.y, tHead);
          if (pal.dark) {
            const cGlow = ctx.createRadialGradient(hx, hy, 0, hx, hy, 9);
            cGlow.addColorStop(0, "rgba(255, 250, 240, 0.95)");
            cGlow.addColorStop(0.35, "rgba(245, 180, 126, 0.5)");
            cGlow.addColorStop(1, "rgba(245, 180, 126, 0)");
            ctx.fillStyle = cGlow;
            ctx.beginPath();
            ctx.arc(hx, hy, 9, 0, Math.PI * 2);
            ctx.fill();

            ctx.beginPath();
            ctx.arc(hx, hy, 2.3, 0, Math.PI * 2);
            ctx.fillStyle = "#fff8ee";
            ctx.fill();
          } else {
            ctx.beginPath();
            ctx.arc(hx, hy, 3.2, 0, Math.PI * 2);
            ctx.fillStyle = "#a13b0d";
            ctx.fill();

            ctx.beginPath();
            ctx.arc(hx, hy, 1.3, 0, Math.PI * 2);
            ctx.fillStyle = "#fdfcf9";
            ctx.fill();
          }
        }
      }
    });
    ctx.restore();

    // 8) Selection shockwaves (expanding concentric rings)
    if (live && shockwaves.length > 0) {
      ctx.save();
      for (const sw of shockwaves) {
        const sn = screenMap.get(sw.repoId);
        if (!sn) continue;
        const p = Math.max(0, Math.min(1, (simTime - sw.bornAt) / SHOCKWAVE_S));
        const eased = easeOutCubic(p);
        const rr = sn.r + eased * 52;
        ctx.beginPath();
        ctx.arc(sn.x, sn.y, rr, 0, Math.PI * 2);
        ctx.strokeStyle = pal.accent;
        ctx.globalAlpha = (1 - p) * (pal.dark ? 0.8 : 0.72);
        ctx.lineWidth = 1.6 * (1 - p * 0.5);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 9) Draw nodes (refined Swiss porcelain Light hubs + starlight Dark hubs + breathing reticle)
    const explored = currentState.explored;
    for (const sn of screenNodes) {
      const { node, x, y, r, hoverW, sweepPing, filteredIn } = sn;
      const isSelected = node.id === selectedRepoId;
      const isHovered = node.id === hoveredRepoId;
      const isNeighbor = focusNeighbors.has(node.id);
      const isDone = explored.has(node.id);
      const hasNote = getCuratorNote(node.id) !== null;

      ctx.save();
      if (!filteredIn && !isSelected && !isHovered && !isNeighbor) {
        ctx.globalAlpha = 0.16;
      }

      // Sweep radar glint ring
      if (sweepPing > 0.04 && (filteredIn || isNeighbor)) {
        ctx.beginPath();
        ctx.arc(x, y, r + 6 + (1 - sweepPing) * 8, 0, Math.PI * 2);
        ctx.strokeStyle = pal.accent;
        ctx.globalAlpha = sweepPing * (pal.dark ? 0.55 : 0.42);
        ctx.lineWidth = 1.1;
        ctx.stroke();
        ctx.globalAlpha = !filteredIn && !isSelected && !isHovered && !isNeighbor ? 0.16 : 1;
      }

      // Selected reticle: rotating dashed circle + 4 cardinal ticks + periodic sonar pulse
      if (isSelected) {
        if (pal.dark) {
          const halo = ctx.createRadialGradient(x, y, r * 0.5, x, y, r + 28);
          halo.addColorStop(0, "rgba(245, 180, 126, 0.36)");
          halo.addColorStop(0.5, "rgba(245, 180, 126, 0.1)");
          halo.addColorStop(1, "rgba(245, 180, 126, 0)");
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(x, y, r + 28, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const halo = ctx.createRadialGradient(x, y, r * 0.4, x, y, r + 22);
          halo.addColorStop(0, "rgba(161, 59, 13, 0.16)");
          halo.addColorStop(1, "rgba(161, 59, 13, 0)");
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(x, y, r + 22, 0, Math.PI * 2);
          ctx.fill();
        }

        // Periodic subtle sonar pulse
        if (live) {
          const pulseP = (simTime * 0.42) % 1;
          ctx.beginPath();
          ctx.arc(x, y, r + 8 + pulseP * 24, 0, Math.PI * 2);
          ctx.strokeStyle = pal.accent;
          ctx.globalAlpha = (1 - pulseP) * (pal.dark ? 0.38 : 0.3);
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.globalAlpha = 1;
        }

        const retR = r + 11;
        const retRot = live ? simTime * 0.35 : 0;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(retRot);
        ctx.beginPath();
        ctx.setLineDash([3.5, 4]);
        ctx.arc(0, 0, retR, 0, Math.PI * 2);
        ctx.strokeStyle = pal.accent;
        ctx.globalAlpha = pal.dark ? 0.78 : 0.88;
        ctx.lineWidth = 1.1;
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();

        ctx.globalAlpha = pal.dark ? 0.92 : 0.95;
        ctx.beginPath();
        ctx.moveTo(x - retR - 5, y);
        ctx.lineTo(x - retR + 2, y);
        ctx.moveTo(x + retR - 2, y);
        ctx.lineTo(x + retR + 5, y);
        ctx.moveTo(x, y - retR - 5);
        ctx.lineTo(x, y - retR + 2);
        ctx.moveTo(x, y + retR - 2);
        ctx.lineTo(x, y + retR + 5);
        ctx.strokeStyle = pal.accent;
        ctx.lineWidth = 1.1;
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else if (hoverW > 0.05) {
        // Magnetic hover aura ring
        ctx.beginPath();
        ctx.arc(x, y, r + 5 + hoverW * 3, 0, Math.PI * 2);
        ctx.strokeStyle = pal.accent;
        ctx.globalAlpha = hoverW * (pal.dark ? 0.48 : 0.42);
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      if (pal.dark) {
        // Dark Mode starlight hubs
        if (node.isHub && !isSelected) {
          const hg = ctx.createRadialGradient(x, y, 0, x, y, r + 14);
          hg.addColorStop(0, "rgba(245, 180, 126, 0.22)");
          hg.addColorStop(1, "rgba(245, 180, 126, 0)");
          ctx.fillStyle = hg;
          ctx.beginPath();
          ctx.arc(x, y, r + 14, 0, Math.PI * 2);
          ctx.fill();

          ctx.beginPath();
          ctx.arc(x, y, r + 3.5, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(245, 180, 126, 0.22)";
          ctx.lineWidth = 0.9;
          ctx.stroke();
        }

        ctx.beginPath();
        ctx.arc(x, y, isSelected ? r + 1.5 : r, 0, Math.PI * 2);
        ctx.fillStyle = isSelected ? "#1e140e" : isHovered ? "#1a1a22" : "#0b0b0f";
        ctx.fill();
        ctx.strokeStyle =
          isSelected || isHovered || isNeighbor
            ? pal.accent
            : node.isHub || hasNote
              ? "rgba(245, 180, 126, 0.68)"
              : "rgba(255, 255, 255, 0.36)";
        ctx.lineWidth = isSelected ? 2.5 : isHovered || isNeighbor ? 1.9 : node.isHub ? 1.6 : 1.1;
        ctx.stroke();

        if (isSelected) {
          ctx.beginPath();
          ctx.arc(x, y, Math.max(2.6, r * 0.34), 0, Math.PI * 2);
          ctx.fillStyle = "#fff6eb";
          ctx.fill();
        } else if (isDone) {
          ctx.beginPath();
          ctx.arc(x, y, Math.max(2.2, r * 0.34), 0, Math.PI * 2);
          ctx.fillStyle = pal.accent;
          ctx.fill();
        } else if (node.isHub) {
          ctx.beginPath();
          ctx.arc(x, y, 2.2, 0, Math.PI * 2);
          ctx.fillStyle = "#ffe6cc";
          ctx.fill();
        }
      } else {
        // Light Mode Konsept D Swiss Precision Instrument nodes (porcelain fill, zero heavy black dots!)
        if (node.isHub && !isSelected) {
          ctx.beginPath();
          ctx.arc(x, y, r + 3.5, 0, Math.PI * 2);
          ctx.strokeStyle = isHovered || isNeighbor
            ? "rgba(161, 59, 13, 0.34)"
            : "rgba(14, 14, 17, 0.18)";
          ctx.lineWidth = 1;
          ctx.stroke();
        }

        ctx.beginPath();
        ctx.arc(x, y, isSelected ? r + 1.5 : r, 0, Math.PI * 2);
        ctx.fillStyle = "#fdfcf9";
        ctx.fill();
        ctx.strokeStyle =
          isSelected || isHovered || isNeighbor
            ? pal.accent
            : node.isHub || hasNote
              ? "#0e0e11"
              : "rgba(14, 14, 17, 0.52)";
        ctx.lineWidth = isSelected ? 2.4 : isHovered || isNeighbor ? 1.9 : node.isHub ? 1.6 : 1.15;
        ctx.stroke();

        if (isSelected) {
          ctx.beginPath();
          ctx.arc(x, y, Math.max(2.6, r * 0.34), 0, Math.PI * 2);
          ctx.fillStyle = pal.accent;
          ctx.fill();
          ctx.beginPath();
          ctx.arc(x, y, r - 2.6, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(161, 59, 13, 0.32)";
          ctx.lineWidth = 0.9;
          ctx.stroke();
        } else if (node.isHub) {
          ctx.beginPath();
          ctx.arc(x, y, 2.5, 0, Math.PI * 2);
          ctx.fillStyle = isDone || isHovered || isNeighbor ? pal.accent : "#0e0e11";
          ctx.fill();
        } else if (isDone) {
          ctx.beginPath();
          ctx.arc(x, y, Math.max(2.2, r * 0.34), 0, Math.PI * 2);
          ctx.fillStyle = pal.accent;
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // 10) Anti-flicker labels (collision culling on base coords, rendered at drifted coords)
    const placedBoxes: LabelBox[] = [];
    const labelPriority = (sn: ScreenNode): number => {
      if (sn.node.id === selectedRepoId) return 0;
      if (sn.node.id === hoveredRepoId) return 1;
      if (focusNeighbors.has(sn.node.id)) return 2;
      if (!sn.filteredIn) return 9;
      if (sn.node.isHub) return 3;
      return 4;
    };

    const sortedForLabels = [...screenNodes].sort(
      (a, b) => labelPriority(a) - labelPriority(b) || b.node.importance - a.node.importance
    );

    let hoveredPill: { sn: ScreenNode; text: string; tw: number } | null = null;
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.lineJoin = "round";

    for (const sn of sortedForLabels) {
      const { node, x, y, baseX, baseY, r, filteredIn } = sn;
      const isSelected = node.id === selectedRepoId;
      const isHovered = node.id === hoveredRepoId;
      const isNeighbor = focusNeighbors.has(node.id);
      if (!filteredIn && !isSelected && !isHovered && !isNeighbor) continue;
      if (!desktop && !isSelected && !isHovered && !isNeighbor && !node.isHub) continue;

      if (isHovered && !isSelected) {
        const t = I18N[currentState.locale];
        const linkCnt = index.archAdj.get(node.id)?.size ?? 0;
        const pillText = `${node.repo.name} · ${formatCompact(node.repo.stars, currentState.locale)} · ${t.connectionsCount(linkCnt)}`;
        ctx.font = `600 11px "Geist Mono Variable", ui-monospace, SFMono-Regular, Menlo, monospace`;
        hoveredPill = { sn, text: pillText, tw: ctx.measureText(pillText).width };
        // Reserve hover pill base box so neighboring labels step aside cleanly
        const pyBase = baseY + r + 10;
        placedBoxes.push({ x: baseX - hoveredPill.tw / 2 - 10, y: pyBase - 4, w: hoveredPill.tw + 20, h: 24 });
        continue;
      }

      const labelText = isSelected
        ? `${node.repo.name} · ${formatCompact(node.repo.stars, currentState.locale)}`
        : desktop && node.isHub
          ? `${node.repo.name} · ${formatCompact(node.repo.stars, currentState.locale)}`
          : node.repo.name;

      const fontSize = isSelected ? 11.5 : 10.5;
      ctx.font = `${isSelected ? "600" : "500"} ${fontSize}px "Geist Mono Variable", ui-monospace, SFMono-Regular, Menlo, monospace`;
      const tw = ctx.measureText(labelText).width;
      const yOff = r + (isSelected ? 19 : 7);
      const baseLy = baseY + yOff;
      const ly = y + yOff;

      const box: LabelBox = { x: baseX - tw / 2 - 4, y: baseLy - 2, w: tw + 8, h: fontSize + 6 };
      if (box.x < 4 || box.x + box.w > W - rightReserve + (desktop ? 24 : -4) || box.y + box.h > H - 4) {
        if (!isSelected) continue;
      }
      if (!isSelected && placedBoxes.some((b) => boxesOverlap(b, box))) {
        continue;
      }
      placedBoxes.push(box);

      ctx.strokeStyle = pal.dark ? "#060609" : "#f7f5f0";
      ctx.lineWidth = 4;
      ctx.strokeText(labelText, x, ly);

      ctx.fillStyle = isSelected
        ? pal.accent
        : isNeighbor
          ? pal.ink
          : pal.dark
            ? "rgba(244, 244, 246, 0.8)"
            : "rgba(14, 14, 17, 0.86)";
      ctx.fillText(labelText, x, ly);
    }

    // 11) Live hover telemetry pill (drawn on top of all labels & nodes)
    if (hoveredPill) {
      const { sn, text, tw } = hoveredPill;
      const padX = 8;
      const pillW = tw + padX * 2;
      const pillH = 22;
      const rawPx = sn.x - pillW / 2;
      const px = Math.max(8, Math.min(W - rightReserve - pillW - 8, rawPx));
      const py = Math.min(H - pillH - 8, sn.y + sn.r + 9);

      ctx.beginPath();
      ctx.roundRect(px, py, pillW, pillH, 6);
      ctx.fillStyle = pal.dark ? "rgba(11, 11, 15, 0.96)" : "rgba(253, 252, 249, 0.98)";
      ctx.fill();
      ctx.strokeStyle = pal.accent;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.font = `600 11px "Geist Mono Variable", ui-monospace, SFMono-Regular, Menlo, monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = pal.ink;
      ctx.fillText(text, px + pillW / 2, py + pillH / 2 + 0.5);
    }
    ctx.restore();
  }

  // =========================================================================
  // Rendering: Showcase Asymmetric Solar-Eclipse Horizon Canvas (Konsept C / D)
  // =========================================================================
  function drawShowcaseHorizon(): void {
    if (showcaseW < 10 || showcaseH < 10) measureShowcase();
    if (showcaseW < 10 || showcaseH < 10) return;

    const ctx = showcaseCanvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(showcaseDpr, 0, 0, showcaseDpr, 0, 0);
    ctx.clearRect(0, 0, showcaseW, showcaseH);

    const pal = getCanvasPalette();
    const W = showcaseW;
    const H = showcaseH;
    const tiny = W < 640;

    if (!pal.dark) {
      // Konsept D Swiss editorial schematic horizon (zero blurry fog)
      showcaseScrim.style.background = "none";
      ctx.save();
      const step = 48;
      ctx.strokeStyle = "rgba(14, 14, 17, 0.055)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = W * 0.45; x < W; x += step) {
        const gx = Math.round(x) + 0.5;
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, H);
      }
      for (let y = step; y < H; y += step) {
        const gy = Math.round(y) + 0.5;
        ctx.moveTo(W * 0.45, gy);
        ctx.lineTo(W, gy);
      }
      ctx.stroke();

      const R = Math.max(460, W * 0.62);
      const cx = tiny ? W * 0.92 : W * 0.86;
      const cy = H + R * 0.72;

      // Concentric architectural guide arcs
      [R - 46, R - 96].forEach((rr, idx) => {
        ctx.beginPath();
        ctx.arc(cx, cy, rr, -Math.PI * 0.92, -Math.PI * 0.42);
        ctx.setLineDash(idx === 1 ? [3, 6] : []);
        ctx.strokeStyle = idx === 0 ? "rgba(14, 14, 17, 0.14)" : "rgba(14, 14, 17, 0.1)";
        ctx.lineWidth = 1;
        ctx.stroke();
      });
      ctx.setLineDash([]);

      // Razor-sharp copper vermilion horizon arc
      ctx.beginPath();
      ctx.arc(cx, cy, R, -Math.PI * 0.94, -Math.PI * 0.4);
      ctx.strokeStyle = "#a13b0d";
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Engraved degree ticks along the entire visible arc
      ctx.strokeStyle = "rgba(14, 14, 17, 0.34)";
      ctx.lineWidth = 1;
      for (let k = 0; k <= 24; k++) {
        const ang = -Math.PI * 0.94 + k * 0.022;
        const major = k % 4 === 0;
        const inner = major ? 12 : 6;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * R, cy + Math.sin(ang) * R);
        ctx.lineTo(cx + Math.cos(ang) * (R - inner), cy + Math.sin(ang) * (R - inner));
        ctx.stroke();
      }
      ctx.restore();
      return;
    }

    // Dark Mode: Dramatic asymmetric solar-eclipse horizon (Konsept C)
    showcaseScrim.style.background =
      "linear-gradient(to right, rgba(6,6,9,0.92) 0%, rgba(6,6,9,0.72) 44%, rgba(6,6,9,0) 76%)";

    const R = tiny ? Math.max(420, W * 1.15) : Math.max(700, W * 0.66);
    const cx = tiny ? W * 0.94 : W * 0.88;
    const cy = H * 0.95 + R * 0.72;
    // Flare positioned dramatically along the right upper crest, clear of left headline/search
    const flareAng = -Math.PI * (tiny ? 0.61 : 0.64);
    const fx = cx + Math.cos(flareAng) * R;
    const fy = cy + Math.sin(flareAng) * R;

    // 1) Broad warm golden-amber atmospheric corona
    ctx.save();
    const coronaR = Math.min(W * 0.58, 680);
    const corona = ctx.createRadialGradient(fx, fy, 4, fx, fy, coronaR);
    corona.addColorStop(0, "rgba(255, 250, 238, 0.68)");
    corona.addColorStop(0.11, "rgba(255, 168, 88, 0.44)");
    corona.addColorStop(0.3, "rgba(194, 72, 24, 0.22)");
    corona.addColorStop(0.62, "rgba(74, 30, 18, 0.06)");
    corona.addColorStop(1, "rgba(6, 6, 9, 0)");
    ctx.fillStyle = corona;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();

    // 2) Opaque obsidian planetary body
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    const bodyGrad = ctx.createLinearGradient(cx - R * 0.4, fy, cx, H);
    bodyGrad.addColorStop(0, "#0b090c");
    bodyGrad.addColorStop(0.32, "#050507");
    bodyGrad.addColorStop(1, "#030305");
    ctx.fillStyle = bodyGrad;
    ctx.fill();
    ctx.restore();

    // 3) Safari-safe multi-pass luminous solar rim
    ctx.save();
    const startA = -Math.PI * 0.94;
    const endA = -Math.PI * 0.42;
    const passes = [
      { w: 34, a: 0.14 },
      { w: 16, a: 0.26 },
      { w: 7, a: 0.52 },
      { w: 2.4, a: 0.98 },
    ];
    for (const p of passes) {
      const grad = ctx.createLinearGradient(W * 0.3, H, fx + 240, Math.max(0, fy - 50));
      grad.addColorStop(0, "rgba(176, 62, 22, 0)");
      grad.addColorStop(0.36, `rgba(222, 102, 42, ${(0.44 * p.a).toFixed(3)})`);
      grad.addColorStop(0.74, `rgba(248, 198, 148, ${(0.98 * p.a).toFixed(3)})`);
      grad.addColorStop(1, "rgba(255, 250, 240, 0)");
      ctx.beginPath();
      ctx.arc(cx, cy, R, startA, endA);
      ctx.strokeStyle = grad;
      ctx.lineWidth = p.w;
      ctx.stroke();
    }

    // Incandescent inner rim filament
    ctx.beginPath();
    ctx.arc(cx, cy, R, flareAng - 0.24, flareAng + 0.18);
    ctx.strokeStyle = "rgba(255, 252, 246, 0.98)";
    ctx.lineWidth = 1.35;
    ctx.stroke();
    ctx.restore();

    // 4) Crisp 4-point optical diffraction cross-flare
    ctx.save();
    const hLen = tiny ? 120 : 240;
    const hGrad = ctx.createLinearGradient(fx - hLen, fy, fx + hLen, fy);
    hGrad.addColorStop(0, "rgba(255, 242, 224, 0)");
    hGrad.addColorStop(0.34, "rgba(248, 194, 142, 0.46)");
    hGrad.addColorStop(0.5, "rgba(255, 255, 255, 1)");
    hGrad.addColorStop(0.66, "rgba(248, 194, 142, 0.46)");
    hGrad.addColorStop(1, "rgba(255, 242, 224, 0)");
    ctx.fillStyle = hGrad;
    ctx.fillRect(fx - hLen, fy - 1, hLen * 2, 2);

    const vLen = tiny ? 95 : 190;
    const vGrad = ctx.createLinearGradient(fx, fy - vLen, fx, fy + vLen * 0.65);
    vGrad.addColorStop(0, "rgba(224, 236, 255, 0)");
    vGrad.addColorStop(0.44, "rgba(238, 245, 255, 0.5)");
    vGrad.addColorStop(0.6, "rgba(255, 255, 255, 1)");
    vGrad.addColorStop(0.8, "rgba(245, 194, 152, 0.3)");
    vGrad.addColorStop(1, "rgba(245, 194, 152, 0)");
    ctx.fillStyle = vGrad;
    ctx.fillRect(fx - 1, fy - vLen, 2, vLen * 1.65);

    const core = ctx.createRadialGradient(fx, fy, 0, fx, fy, 34);
    core.addColorStop(0, "rgba(255, 255, 255, 1)");
    core.addColorStop(0.28, "rgba(255, 236, 210, 0.68)");
    core.addColorStop(1, "rgba(245, 174, 118, 0)");
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(fx, fy, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // =========================================================================
  // DOM Sync Functions: Filters, Inspector, HUD Bar, Showcase
  // =========================================================================
  function renderFilters(): void {
    if (!currentState) return;
    const t = I18N[currentState.locale];
    clearChildren(filterStripEl);

    if (currentState.scope === "layers") {
      const btnCls = (active: boolean) =>
        [
          "px-2 py-1 min-h-[1.75rem] rounded-md text-[11px] font-mono border cursor-pointer shrink-0 transition-colors",
          active
            ? "bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent-border)] font-medium"
            : "bg-transparent text-[var(--muted)] border-transparent hover:text-[var(--ink)] hover:bg-[var(--subtle)]",
        ].join(" ");

      const allBtn = el(
        "button",
        {
          type: "button",
          "aria-pressed": String(activeLayerFilter === "all"),
          class: btnCls(activeLayerFilter === "all"),
        },
        [t.allLayers]
      );
      allBtn.addEventListener("click", () => {
        stopTour();
        activeLayerFilter = "all";
        renderFilters();
        renderTelemetry();
        drawConstellation();
      });
      filterStripEl.appendChild(allBtn);

      LAYERS.forEach((layer, idx) => {
        const active = activeLayerFilter === layer.id;
        const short = currentState!.locale === "tr" ? layer.short_tr : layer.short_en;
        const btn = el(
          "button",
          {
            type: "button",
            "aria-pressed": String(active),
            class: btnCls(active),
          },
          [`0${idx + 1} ${short}`]
        );
        btn.addEventListener("click", () => {
          stopTour();
          activeLayerFilter = active ? "all" : layer.id;
          activeOrgFilter = "all";
          renderFilters();
          renderTelemetry();
          drawConstellation();
        });
        filterStripEl.appendChild(btn);
      });
    } else {
      const allOrgsBtn = el(
        "button",
        {
          type: "button",
          "aria-pressed": String(activeOrgFilter === "all"),
          class: [
            "px-2 py-1 min-h-[1.75rem] rounded-md text-[11px] font-mono border cursor-pointer shrink-0 transition-colors",
            activeOrgFilter === "all"
              ? "bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent-border)] font-medium"
              : "bg-transparent text-[var(--muted)] border-transparent hover:text-[var(--ink)]",
          ].join(" "),
        },
        [t.atlasAllOrgs]
      );
      allOrgsBtn.addEventListener("click", () => {
        stopTour();
        activeOrgFilter = "all";
        renderFilters();
        renderTelemetry();
        drawConstellation();
      });
      filterStripEl.appendChild(allOrgsBtn);

      if (activeOrgFilter !== "all") {
        const clearOrgBtn = el(
          "button",
          {
            type: "button",
            "aria-label": t.clearOrgFilter,
            class:
              "inline-flex items-center gap-1.5 px-2.5 py-1 min-h-[1.75rem] rounded-md text-[11px] font-mono border border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)] cursor-pointer shrink-0",
          },
          [activeOrgFilter, el("span", { "aria-hidden": "true" }, ["×"])]
        );
        clearOrgBtn.addEventListener("click", () => {
          stopTour();
          activeOrgFilter = "all";
          renderFilters();
          renderTelemetry();
          drawConstellation();
        });
        filterStripEl.appendChild(clearOrgBtn);
      }
    }
  }

  function renderTelemetry(): void {
    if (!currentState) return;
    const t = I18N[currentState.locale];
    const shownCount = dataset.repos.filter(isRepoFilteredIn).length;
    stageTelemetryEl.textContent = `${t.repoCount(shownCount)} · ${t.connectionsCount(activeGraph.links.length)}`;
  }

  function renderInspector(): void {
    if (!currentState) return;
    const t = I18N[currentState.locale];
    const repo = index.repoMap.get(selectedRepoId) ?? dataset.repos[0];
    if (!repo) return;
    selectedRepoId = repo.full_name;

    const isDone = currentState.explored.has(repo.full_name);
    const desc = currentState.locale === "tr" ? repo.desc_tr : repo.desc_en;
    const note = getCuratorNote(repo.full_name);
    const d = daysSince(repo.pushed_at, dataset.snapshot_date);
    const neighbors = Array.from(index.archAdj.get(repo.full_name) ?? [])
      .map((id) => index.repoMap.get(id))
      .filter((r): r is RepoRecord => Boolean(r))
      .sort((a, b) => b.stars - a.stars);

    inspOrgEl.textContent = `${repo.org} /`;
    inspNameEl.textContent = repo.name;
    inspTitleBtn.setAttribute("data-repo", repo.full_name);
    inspExploredBtn.textContent = isDone ? "✓" : "○";
    inspExploredBtn.setAttribute("aria-pressed", String(isDone));
    inspExploredBtn.setAttribute("aria-label", isDone ? t.exploredDone : t.markExplored);
    inspExploredBtn.title = isDone ? t.exploredDone : t.markExplored;
    inspExploredBtn.className = [
      "inline-flex items-center justify-center w-8 h-8 rounded-lg border cursor-pointer transition-colors shrink-0 text-sm font-mono",
      isDone
        ? "border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]"
        : "border-[var(--border)] bg-transparent text-[var(--muted)] hover:text-[var(--ink)] hover:border-[var(--accent-border)]",
    ].join(" ");

    inspCloneText.textContent = `gh repo clone ${repo.full_name}`;
    inspCloneBtn.dataset.defaultLabel = t.rdCopy;
    inspCloneBtn.textContent = t.rdCopy;
    inspCloneBtn.setAttribute("aria-label", t.copyCloneAria(repo.full_name));
    inspFullBtn.textContent = t.atlasInspectorFull;
    inspGhLink.href = safeGithubUrl(repo.url);

    clearChildren(inspBody);
    if (lastInspectorRepoId && lastInspectorRepoId !== repo.full_name && !reducedMotion) {
      inspBody.classList.remove("inspector-swap");
      void inspBody.offsetWidth;
      inspBody.classList.add("inspector-swap");
    }
    lastInspectorRepoId = repo.full_name;

    // Telemetry strip
    const deltaOk = typeof repo.delta_stars_7d === "number" && repo.delta_stars_7d > 0;
    inspBody.appendChild(
      el("div", { class: "flex flex-wrap items-baseline justify-between gap-2" }, [
        el("div", { class: "flex items-baseline gap-1.5" }, [
          el(
            "span",
            { class: "font-mono text-[20px] font-medium tabular-nums text-[var(--ink)]" },
            [formatNumber(repo.stars, currentState.locale)]
          ),
          el("span", { class: "text-[var(--accent)] text-sm", "aria-hidden": "true" }, ["★"]),
          deltaOk
            ? el("span", { class: "font-mono text-[11px] tabular-nums text-[var(--accent)] ml-1" }, [
                formatDelta(repo.delta_stars_7d, currentState.locale),
              ])
            : null,
        ]),
        el("div", { class: "flex items-center gap-2.5 text-[11px] font-mono tabular-nums text-[var(--muted)]" }, [
          el("span", {}, [`⑂ ${formatCompact(repo.forks, currentState.locale)}`]),
          el("span", {}, [t.daysAgo(d)]),
        ]),
      ])
    );

    if (repo.latest_release?.tag) {
      inspBody.appendChild(
        el("div", { class: "flex items-center gap-2 text-[11px] font-mono" }, [
          el(
            "span",
            {
              class:
                "px-1.5 py-0.5 rounded border border-[var(--border-subtle)] bg-[var(--subtle)] text-[var(--mid)] max-w-[180px] truncate",
            },
            [repo.latest_release.tag]
          ),
          el("span", { class: "text-[var(--muted)]" }, [repo.lang]),
        ])
      );
    } else {
      inspBody.appendChild(
        el("div", { class: "text-[11px] font-mono text-[var(--muted)]" }, [
          `${repo.lang} · ${repo.license || "OSI"}`,
        ])
      );
    }

    // Curator's Field Note (or description fallback)
    if (note) {
      inspBody.appendChild(
        el(
          "div",
          { class: "border-l-2 border-[var(--accent)] pl-3 py-0.5 space-y-1" },
          [
            el("div", { class: "flex items-center justify-between gap-2 text-[10.5px] font-mono" }, [
              el("span", { class: "text-[var(--accent)]" }, [t.rdNoteHeading]),
              el("span", { class: "text-[var(--muted)] truncate" }, [
                currentState.locale === "tr" ? note.tag_tr : note.tag_en,
              ]),
            ]),
            el("p", { class: "text-xs leading-relaxed text-[var(--mid)] m-0" }, [
              currentState.locale === "tr" ? note.note_tr : note.note_en,
            ]),
          ]
        )
      );
    } else {
      inspBody.appendChild(
        el("p", { class: "text-xs leading-relaxed text-[var(--mid)] m-0" }, [desc])
      );
    }

    // Connections (N)
    const connWrap = el("div", { class: "space-y-1.5 pt-1" }, [
      el(
        "div",
        {
          class:
            "font-mono text-[10.5px] uppercase tracking-[0.08em] text-[var(--muted)]",
        },
        [t.atlasSelectedConnections(neighbors.length)]
      ),
    ]);

    if (neighbors.length === 0) {
      connWrap.appendChild(
        el("p", { class: "text-xs text-[var(--muted)] m-0" }, [t.atlasNoConnections])
      );
    } else {
      const list = el("ul", { class: "list-none p-0 m-0 space-y-0.5" });
      for (const n of neighbors) {
        const liBtn = el(
          "button",
          {
            type: "button",
            "data-repo": n.full_name,
            class:
              "w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-md bg-transparent border-0 text-left hover:bg-[var(--subtle)] cursor-pointer transition-colors group",
          },
          [
            el("span", { class: "flex items-center gap-2 min-w-0" }, [
              el("span", {
                class: "w-1.5 h-1.5 rounded-full bg-[var(--accent)] shrink-0",
                "aria-hidden": "true",
              }),
              el(
                "span",
                {
                  class:
                    "text-xs font-mono text-[var(--mid)] group-hover:text-[var(--ink)] truncate",
                },
                [n.name]
              ),
            ]),
            el(
              "span",
              { class: "text-[11px] font-mono tabular-nums text-[var(--muted)] shrink-0" },
              [formatCompact(n.stars, currentState.locale)]
            ),
          ]
        );
        liBtn.addEventListener("click", () => {
          selectRepoInternal(n.full_name, false);
        });
        list.appendChild(el("li", {}, [liBtn]));
      }
      connWrap.appendChild(list);
    }
    inspBody.appendChild(connWrap);
  }

  function renderHudBar(): void {
    if (!currentState) return;
    const t = I18N[currentState.locale];
    const totalStars = dataset.repos.reduce((s, r) => s + r.stars, 0);
    const exploredCount = dataset.repos.filter((r) => currentState!.explored.has(r.full_name)).length;

    hudLeft.replaceChildren(
      el(
        "a",
        {
          href: "https://github.com/hasanyahsitr",
          target: "_blank",
          rel: "noopener noreferrer",
          class: "text-[var(--mid)] hover:text-[var(--ink)] transition-colors whitespace-nowrap",
        },
        ["@hasanyahsitr"]
      ),
      el("span", { "aria-hidden": "true", class: "opacity-40" }, ["·"]),
      el(
        "a",
        {
          href: "https://hasanyahsi.com",
          target: "_blank",
          rel: "noopener noreferrer",
          class: "hover:text-[var(--ink)] transition-colors whitespace-nowrap",
        },
        ["hasanyahsi.com"]
      ),
      el("span", { "aria-hidden": "true", class: "opacity-40" }, ["·"]),
      el(
        "a",
        {
          href: "/data/latest.json",
          target: "_blank",
          rel: "noopener noreferrer",
          class: "hover:text-[var(--ink)] transition-colors whitespace-nowrap",
        },
        [t.footerDataShort]
      )
    );

    const scrollText = hudScrollBtn.querySelector("span:last-child");
    if (scrollText) scrollText.textContent = t.atlasScrollShowcase;

    const rightItems: Node[] = [
      el("span", { class: "whitespace-nowrap" }, [`5 ${t.layersUnit}`]),
      el("span", { "aria-hidden": "true", class: "opacity-40" }, ["·"]),
      el("span", { class: "whitespace-nowrap" }, [`${index.allOrgs.length} ${t.orgsUnit}`]),
      el("span", { "aria-hidden": "true", class: "opacity-40" }, ["·"]),
      el("span", { class: "whitespace-nowrap" }, [t.repoCount(dataset.repos.length)]),
      el("span", { "aria-hidden": "true", class: "hidden md:inline opacity-40" }, ["·"]),
      el("span", { class: "hidden md:inline whitespace-nowrap tabular-nums text-[var(--ink)]" }, [
        `${formatNumber(totalStars, currentState.locale)} ${t.starsUnit}`,
      ]),
    ];

    if (exploredCount > 0) {
      const resetBtn = el(
        "button",
        {
          type: "button",
          "aria-label": t.resetExploredAria,
          class:
            "px-1.5 py-0.5 text-[10.5px] font-mono rounded border border-[var(--border-subtle)] bg-transparent text-[var(--muted)] hover:text-[var(--ink)] hover:border-[var(--border)] cursor-pointer transition-colors",
        },
        [t.resetExplored]
      );
      resetBtn.addEventListener("click", callbacks.onClearExplored);
      rightItems.push(
        el("span", { "aria-hidden": "true", class: "opacity-40" }, ["·"]),
        el("span", { class: "text-[var(--accent)] tabular-nums whitespace-nowrap" }, [
          `${exploredCount}/${dataset.repos.length} ${t.exploredLabel}`,
        ]),
        resetBtn
      );
    }

    hudRight.replaceChildren(...rightItems);
  }

  function renderShowcase(): void {
    if (!currentState) return;
    const t = I18N[currentState.locale];
    const totalStars = dataset.repos.reduce((s, r) => s + r.stars, 0);

    showcaseHeading.textContent = t.atlasHeroTitle;
    showcaseSubtitle.textContent = t.atlasHeroSubtitle;
    showcaseSearchText.textContent = t.atlasShowcaseSearchPlaceholder;
    viewStackBtn.textContent = t.atlasViewAllStack;

    showcaseMetrics.replaceChildren(
      el("span", { class: "text-[var(--accent)]" }, ["5"]),
      el("span", {}, [t.layersUnit]),
      el("span", { "aria-hidden": "true", class: "opacity-40" }, ["·"]),
      el("span", { class: "text-[var(--accent)]" }, [String(index.allOrgs.length)]),
      el("span", {}, [t.orgsUnit]),
      el("span", { "aria-hidden": "true", class: "opacity-40" }, ["·"]),
      el("span", { class: "text-[var(--accent)]" }, [String(dataset.repos.length)]),
      el("span", {}, [t.reposLabel]),
      el("span", { "aria-hidden": "true", class: "opacity-40" }, ["·"]),
      el("span", { class: "text-[var(--accent)]" }, [formatCompact(totalStars, currentState.locale)]),
      el("span", {}, [t.starsUnit])
    );

    // 5-Layer Showcase horizontal tabs (with roving tabindex + ArrowLeft/Right/Home/End)
    clearChildren(showcaseTabsWrap);
    const selectShowcaseTab = (nextIdx: number, focusNext: boolean) => {
      const clamped = (nextIdx + LAYERS.length) % LAYERS.length;
      activeShowcaseLayer = LAYERS[clamped].id;
      renderShowcase();
      if (focusNext) {
        const tabs = showcaseTabsWrap.querySelectorAll<HTMLButtonElement>('[role="tab"]');
        tabs[clamped]?.focus();
      }
    };
    LAYERS.forEach((layer, idx) => {
      const active = activeShowcaseLayer === layer.id;
      const short = currentState!.locale === "tr" ? layer.short_tr : layer.short_en;
      const tab = el(
        "button",
        {
          type: "button",
          role: "tab",
          "aria-selected": String(active),
          tabindex: active ? "0" : "-1",
          class:
            "showcase-tab py-2.5 px-1 text-xs font-mono text-[var(--muted)] hover:text-[var(--ink)] bg-transparent border-0 cursor-pointer shrink-0 whitespace-nowrap",
        },
        [`0${idx + 1} ${short}`]
      );
      tab.addEventListener("click", () => selectShowcaseTab(idx, false));
      tab.addEventListener("keydown", (e) => {
        if (e.key === "ArrowRight") {
          e.preventDefault();
          selectShowcaseTab(idx + 1, true);
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          selectShowcaseTab(idx - 1, true);
        } else if (e.key === "Home") {
          e.preventDefault();
          selectShowcaseTab(0, true);
        } else if (e.key === "End") {
          e.preventDefault();
          selectShowcaseTab(LAYERS.length - 1, true);
        }
      });
      showcaseTabsWrap.appendChild(tab);
    });

    // 4 flagship cards for the selected layer
    const flagship = getFlagshipReposForLayer(dataset.repos, activeShowcaseLayer, 4);
    clearChildren(flagshipGrid);

    for (const repo of flagship) {
      const d = daysSince(repo.pushed_at, dataset.snapshot_date);
      const note = getCuratorNote(repo.full_name);
      const desc = currentState.locale === "tr" ? repo.desc_tr : repo.desc_en;
      const cloneCmd = `gh repo clone ${repo.full_name}`;
      const isLive = d <= 7;

      const openCardBtn = el(
        "button",
        {
          type: "button",
          "data-repo": repo.full_name,
          class: "text-left flex-1 flex flex-col gap-2.5 bg-transparent border-0 p-0 cursor-pointer min-w-0",
        },
        [
          el("div", { class: "flex items-start justify-between gap-2 w-full" }, [
            el("div", { class: "min-w-0 space-y-0.5" }, [
              el("span", { class: "block text-[10.5px] font-mono text-[var(--muted)] truncate" }, [
                `${repo.org} /`,
              ]),
              el(
                "h3",
                { class: "text-[15px] font-medium tracking-[-0.015em] text-[var(--ink)] truncate m-0" },
                [repo.name]
              ),
            ]),
            el(
              "span",
              { class: "inline-flex items-center gap-1 text-xs font-mono tabular-nums text-[var(--mid)] shrink-0 pt-0.5" },
              [
                el("span", { class: "text-[var(--accent)]", "aria-hidden": "true" }, ["★"]),
                formatCompact(repo.stars, currentState.locale),
              ]
            ),
          ]),
          el("div", { class: "flex items-center gap-1.5 text-[11px] font-mono text-[var(--muted)]" }, [
            el("span", {}, [isLive ? t.atlasLivePush : t.rdPush]),
            el("span", { "aria-hidden": "true", class: "opacity-40" }, ["·"]),
            el("span", {
              class: `w-1.5 h-1.5 rounded-full shrink-0 ${isLive ? "bg-[var(--accent)]" : "bg-[var(--muted)] opacity-55"}`,
              "aria-hidden": "true",
            }),
            el("span", {}, [t.daysAgo(d)]),
          ]),
          note
            ? el("div", { class: "border-l-2 border-[var(--accent)] pl-3 py-0.5 space-y-0.5 w-full mt-1" }, [
                el("div", { class: "text-[10.5px] font-mono text-[var(--accent)]" }, [
                  "@hasanyahsitr:",
                ]),
                el("p", { class: "text-xs leading-snug text-[var(--mid)] line-clamp-3 m-0" }, [
                  currentState.locale === "tr" ? note.note_tr : note.note_en,
                ]),
              ])
            : el("div", { class: "space-y-2 mt-1 w-full" }, [
                el("p", { class: "text-xs leading-snug text-[var(--mid)] line-clamp-3 m-0" }, [desc]),
                repo.latest_release?.tag
                  ? el(
                      "span",
                      {
                        class:
                          "inline-block px-1.5 py-0.5 rounded border border-[var(--border-subtle)] bg-[var(--subtle)] text-[10.5px] font-mono text-[var(--muted)] max-w-[160px] truncate",
                      },
                      [repo.latest_release.tag]
                    )
                  : null,
              ]),
        ]
      );
      openCardBtn.addEventListener("click", () => callbacks.onOpenRepo(repo.full_name));

      const cloneBtn = el(
        "button",
        {
          type: "button",
          "data-default-label": t.cloneBtn,
          "aria-label": t.copyCloneAria(repo.full_name),
          title: cloneCmd,
          class:
            "px-2.5 py-1 min-h-[1.75rem] text-[11px] font-mono rounded-md border border-[var(--border-subtle)] bg-transparent text-[var(--mid)] hover:text-[var(--ink)] hover:border-[var(--border)] cursor-pointer transition-colors shrink-0",
        },
        [t.cloneBtn]
      );
      cloneBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        copyWithFeedback(cloneCmd, cloneBtn, null, currentState!.locale, callbacks.onStationAnnounce);
      });

      const locateBtn = el(
        "button",
        {
          type: "button",
          class:
            "inline-flex items-center gap-1 px-2.5 py-1 min-h-[1.75rem] text-[11px] font-mono rounded-md border border-transparent bg-transparent text-[var(--accent)] hover:bg-[var(--accent-soft)] cursor-pointer transition-colors shrink-0",
        },
        [t.atlasLocateOnMap, el("span", { "aria-hidden": "true" }, ["⌖"])]
      );
      locateBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        activeLayerFilter = "all";
        activeOrgFilter = "all";
        selectRepoInternal(repo.full_name, true);
      });

      flagshipGrid.appendChild(
        el("article", { class: "spec-card p-4 flex flex-col justify-between gap-4 min-w-0" }, [
          openCardBtn,
          el(
            "div",
            { class: "flex items-center justify-between gap-2 pt-2.5 border-t border-[var(--border-subtle)]" },
            [cloneBtn, locateBtn]
          ),
        ])
      );
    }
  }

  function selectRepoInternal(fullName: string, scrollTop: boolean, fromTour = false): void {
    const repo = index.repoMap.get(fullName);
    if (!repo) return;
    if (!fromTour) stopTour();
    const changed = selectedRepoId !== fullName;
    selectedRepoId = fullName;
    if (changed || fromTour) {
      selectStartTime = simTime;
      if (!reducedMotion) {
        shockwaves.push({ repoId: fullName, bornAt: simTime });
        if (shockwaves.length > 4) shockwaves.shift();
      }
    }
    if (scrollTop) {
      window.scrollTo({ top: 0, behavior: reducedMotion ? "auto" : "smooth" });
    }
    renderFilters();
    renderTelemetry();
    renderInspector();
    drawConstellation();
    startLiveLoop();
    callbacks.onStationAnnounce(`${repo.full_name}`);
  }

  // =========================================================================
  // Canvas Pointer / Wheel / Zoom Events
  // =========================================================================
  function hitTestNode(clientX: number, clientY: number): ScreenNode | null {
    const rect = mapCanvas.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    let best: ScreenNode | null = null;
    let bestDist = Infinity;
    for (const sn of screenNodes) {
      const d = Math.hypot(px - sn.x, py - sn.y);
      const hitR = Math.max(14, sn.r + 8);
      if (d <= hitR && d < bestDist) {
        best = sn;
        bestDist = d;
      }
    }
    return best;
  }

  mapCanvas.addEventListener("pointermove", (e) => {
    const rect = mapCanvas.getBoundingClientRect();
    if (rect.width > 10 && rect.height > 10) {
      ptrNormX = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width) * 2 - 1));
      ptrNormY = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height) * 2 - 1));
    }

    if (isPanning && activePointerId === e.pointerId) {
      const dx = e.clientX - panStartX;
      const dy = e.clientY - panStartY;
      pointerMoved = Math.max(pointerMoved, Math.hypot(dx, dy));
      targetPanX = panOriginX + dx;
      targetPanY = panOriginY + dy;
      clampPan();
      panX = targetPanX;
      panY = targetPanY;
      if (reducedMotion) drawConstellation();
      return;
    }

    const hit = hitTestNode(e.clientX, e.clientY);
    const nextHover = hit?.node.id ?? null;
    if (nextHover !== hoveredRepoId) {
      hoveredRepoId = nextHover;
      updateCanvasCursor();
      if (reducedMotion) drawConstellation();
    }
  });

  mapCanvas.addEventListener("pointerleave", () => {
    ptrNormX = 0;
    ptrNormY = 0;
    if (hoveredRepoId !== null) {
      hoveredRepoId = null;
      updateCanvasCursor();
      if (reducedMotion) drawConstellation();
    }
  });

  mapCanvas.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    pointerMoved = 0;
    if (targetZoom > 1.01) {
      isPanning = true;
      activePointerId = e.pointerId;
      panStartX = e.clientX;
      panStartY = e.clientY;
      panOriginX = targetPanX;
      panOriginY = targetPanY;
      try {
        mapCanvas.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture failure
      }
      updateCanvasCursor();
    }
  });

  const endPan = (e: PointerEvent) => {
    if (activePointerId !== e.pointerId) return;
    isPanning = false;
    activePointerId = null;
    try {
      mapCanvas.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore release failure
    }
    updateCanvasCursor();
  };
  mapCanvas.addEventListener("pointerup", endPan);
  mapCanvas.addEventListener("pointercancel", endPan);

  mapCanvas.addEventListener("click", (e) => {
    if (pointerMoved > 6) return;
    const hit = hitTestNode(e.clientX, e.clientY);
    if (hit) {
      selectRepoInternal(hit.node.id, false);
    }
  });

  mapCanvas.addEventListener("dblclick", (e) => {
    const hit = hitTestNode(e.clientX, e.clientY);
    if (hit) {
      selectRepoInternal(hit.node.id, false);
      callbacks.onOpenRepo(hit.node.id);
    }
  });

  // Zoom ONLY when Ctrl/Cmd is held — normal scroll passes freely to Section 2!
  mapCanvas.addEventListener(
    "wheel",
    (e) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.14 : 0.88;
      setZoom(targetZoom * factor);
    },
    { passive: false }
  );

  zoomInBtn.addEventListener("click", () => setZoom(targetZoom + 0.25));
  zoomOutBtn.addEventListener("click", () => setZoom(targetZoom - 0.25));
  zoomResetBtn.addEventListener("click", () => {
    targetPanX = 0;
    targetPanY = 0;
    setZoom(1);
  });

  // Responsive canvas observation & battery-friendly visibility gating
  if (typeof ResizeObserver !== "undefined") {
    const ro = new ResizeObserver(() => {
      measureMap();
      measureShowcase();
      drawConstellation();
      drawShowcaseHorizon();
    });
    ro.observe(mapWrap);
    ro.observe(showcaseHero);
  }

  if (typeof IntersectionObserver !== "undefined") {
    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        isInViewport = entry.isIntersecting;
        if (isInViewport) startLiveLoop();
        else stopLiveLoop();
      },
      { threshold: 0.02 }
    );
    io.observe(constellationSection);
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopLiveLoop();
    else startLiveLoop();
  });

  return {
    panel,
    render(state) {
      const t = I18N[state.locale];
      const scopeChanged = lastScope !== null && lastScope !== state.scope;
      const localeChanged = lastLocale !== state.locale;
      currentState = state;
      isPanelActive = true;

      h1El.textContent = t.atlasHeroTitle;
      mapCanvas.setAttribute("aria-label", t.atlasMapAria);
      filterStripEl.setAttribute("aria-label", t.layerStripAria);
      showcaseTabsWrap.setAttribute("aria-label", t.layerStripAria);
      zoomInBtn.setAttribute("aria-label", t.atlasZoomIn);
      zoomOutBtn.setAttribute("aria-label", t.atlasZoomOut);
      zoomResetBtn.setAttribute("aria-label", t.atlasZoomReset);
      zoomResetBtn.textContent = t.resetExplored;
      renderTourBtn();

      if (scopeChanged) {
        stopTour();
        prevPositions = new Map();
        for (const node of activeGraph.nodes) {
          prevPositions.set(node.id, getDisplayPos(node));
        }
        activeLayerFilter = "all";
        activeOrgFilter = "all";
        activeGraph = buildConstellationLayout(dataset, state.scope, state.locale);
        rebuildNodeIndexMap();
        lastScope = state.scope;
        lastLocale = state.locale;
        selectStartTime = simTime;
        if (!reducedMotion && selectedRepoId) {
          shockwaves.push({ repoId: selectedRepoId, bornAt: simTime });
        }
        renderFilters();
        renderTelemetry();
        renderInspector();
        renderHudBar();
        renderShowcase();
        startMorph();
        drawShowcaseHorizon();
        return;
      }

      if (lastScope === null || localeChanged) {
        activeGraph = buildConstellationLayout(dataset, state.scope, state.locale);
        rebuildNodeIndexMap();
        lastScope = state.scope;
        lastLocale = state.locale;
      }

      renderFilters();
      renderTelemetry();
      renderInspector();
      renderHudBar();
      renderShowcase();
      measureMap();
      measureShowcase();
      drawConstellation();
      drawShowcaseHorizon();
      startLiveLoop();
    },
    redraw() {
      measureMap();
      measureShowcase();
      drawConstellation();
      drawShowcaseHorizon();
    },
    pause() {
      isPanelActive = false;
      stopLiveLoop();
      morphProgress = 1;
    },
    selectRepo(fullName, scrollTop = true) {
      activeLayerFilter = "all";
      activeOrgFilter = "all";
      selectRepoInternal(fullName, scrollTop);
    },
    filterLayer(layer) {
      stopTour();
      activeLayerFilter = layer;
      activeOrgFilter = "all";
      if (layer !== "all") {
        const cur = index.repoMap.get(selectedRepoId);
        if (!cur || cur.layer !== layer) {
          const top = dataset.repos
            .filter((r) => r.layer === layer)
            .sort((a, b) => b.stars - a.stars)[0];
          if (top) {
            selectedRepoId = top.full_name;
            selectStartTime = simTime;
            if (!reducedMotion) shockwaves.push({ repoId: selectedRepoId, bornAt: simTime });
          }
        }
      }
      renderFilters();
      renderTelemetry();
      renderInspector();
      drawConstellation();
      startLiveLoop();
    },
    filterOrg(org) {
      stopTour();
      activeOrgFilter = org;
      activeLayerFilter = "all";
      const cur = index.repoMap.get(selectedRepoId);
      if (!cur || cur.org !== org) {
        const top = dataset.repos
          .filter((r) => r.org === org)
          .sort((a, b) => b.stars - a.stars)[0];
        if (top) {
          selectedRepoId = top.full_name;
          selectStartTime = simTime;
          if (!reducedMotion) shockwaves.push({ repoId: selectedRepoId, bornAt: simTime });
        }
      }
      renderFilters();
      renderTelemetry();
      renderInspector();
      drawConstellation();
      startLiveLoop();
    },
  };
}
