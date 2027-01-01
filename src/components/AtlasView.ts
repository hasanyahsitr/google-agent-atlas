import { getCuratorNote } from "../data/field-notes";
import { I18N, daysSince, formatCompact, formatNumber } from "../data/i18n";
import { LAYERS } from "../data/layers";
import {
  ZENITH_ANGLE,
  buildDisciplineStations,
  buildLayerStations,
  buildOrgStations,
  modIndex,
  wrappedDelta,
  type ArchStation,
} from "../lib/arch-math";
import { type AtlasIndex } from "../lib/atlas-index";
import { clearChildren, el, svgIcon } from "../lib/dom";
import { getCanvasPalette } from "../lib/theme";
import type { CatalogManifest, LayerId, Locale, RepoRecord, SkillManifest } from "../types/atlas";

export type ArchScope = "disciplines" | "layers" | "orgs";

export interface AtlasViewState {
  locale: Locale;
  scope: ArchScope;
  explored: Set<string>;
}

export interface AtlasViewCallbacks {
  onOpenRepo: (fullName: string) => void;
  onOpenStation: (station: ArchStation, scope: ArchScope) => void;
  onOpenSkill: (disciplineId: string, skillId: string) => void;
  onToggleExplored: (fullName: string) => Set<string>;
  onOpenSearch: () => void;
  onOpenStackLayer: (layer: LayerId) => void;
  onClearExplored: () => void;
  onStationAnnounce: (label: string) => void;
  onShowTooltip?: (x: number, y: number, content: Node[]) => void;
  onHideTooltip?: () => void;
}

export interface AtlasViewRefs {
  panel: HTMLElement;
  render: (state: AtlasViewState) => void;
  redraw: () => void;
  pause: () => void;
  selectRepo: (fullName: string, openDrawer?: boolean) => void;
  selectDiscipline: (disciplineId: string) => void;
  filterLayer: (layer: LayerId | "all") => void;
  filterOrg: (org: string) => void;
  setDrawerState: (open: boolean, activeRepo: string | null) => void;
  goStep: (delta: number) => void;
  goEdge: (edge: "first" | "last") => void;
}

interface BarHit {
  repo?: RepoRecord;
  skill?: SkillManifest;
  disciplineId?: string;
  stationIdx: number;
  x: number;
  y: number;
  angle: number;
  radius: number;
  barCount: number;
}

interface StationHit {
  idx: number;
  station: ArchStation;
  orbX: number;
  orbY: number;
  labelX: number;
  labelY: number;
  angle: number;
  isActive: boolean;
}

interface DustPoint {
  a: number;
  rNorm: number;
  s: number;
  al: number;
}

function createDomeDust(count: number): DustPoint[] {
  let seed = 42071;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  return Array.from({ length: count }, () => ({
    a: -Math.PI * 0.98 + rand() * Math.PI * 0.96,
    rNorm: 0.56 + rand() * 0.43,
    s: 0.5 + rand() * 1.15,
    al: 0.06 + rand() * 0.22,
  }));
}

function buildYearSvg(digits: string, variant: "left" | "right"): SVGSVGElement {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 218 152");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", "w-[clamp(130px,15.5vw,238px)] h-auto overflow-visible");

  const gradId = `year-grad-${variant}`;
  const clipId = `year-clip-${variant}`;

  const defs = document.createElementNS(ns, "defs");
  const grad = document.createElementNS(ns, "linearGradient");
  grad.setAttribute("id", gradId);
  grad.setAttribute("x1", "0%");
  grad.setAttribute("y1", "0%");
  grad.setAttribute("x2", "0%");
  grad.setAttribute("y2", "100%");
  const stops: [string, string][] = [
    ["0%", "#ffffff"],
    ["26%", "#d8fff0"],
    ["58%", "#34d399"],
    ["84%", "#10b981"],
    ["100%", "#065f46"],
  ];
  for (const [offset, color] of stops) {
    const st = document.createElementNS(ns, "stop");
    st.setAttribute("offset", offset);
    st.setAttribute("stop-color", color);
    grad.appendChild(st);
  }
  defs.appendChild(grad);

  const glow = document.createElementNS(ns, "linearGradient");
  glow.setAttribute("id", `year-rim-${variant}`);
  glow.setAttribute("x1", "0%");
  glow.setAttribute("y1", "0%");
  glow.setAttribute("x2", "100%");
  glow.setAttribute("y2", "0%");
  for (const [o, c, a] of [
    ["0%", "#34d399", "0"],
    ["50%", "#ecfdf5", "0.95"],
    ["100%", "#34d399", "0"],
  ] as [string, string, string][]) {
    const st = document.createElementNS(ns, "stop");
    st.setAttribute("offset", o);
    st.setAttribute("stop-color", c);
    st.setAttribute("stop-opacity", a);
    glow.appendChild(st);
  }
  defs.appendChild(glow);

  // Subtle geometric silhouette clipping the lower 13% edge like a horizon ridge
  const clip = document.createElementNS(ns, "clipPath");
  clip.setAttribute("id", clipId);
  const clipText = document.createElementNS(ns, "text");
  clipText.setAttribute("x", "109");
  clipText.setAttribute("y", "124");
  clipText.setAttribute("text-anchor", "middle");
  clipText.setAttribute("font-family", '"Geist Variable", -apple-system, BlinkMacSystemFont, sans-serif');
  clipText.setAttribute("font-size", "156");
  clipText.setAttribute("font-weight", "700");
  clipText.setAttribute("letter-spacing", "-9");
  clipText.textContent = digits;
  clip.appendChild(clipText);
  defs.appendChild(clip);

  svg.appendChild(defs);

  // Base gradient numeral
  const text = document.createElementNS(ns, "text");
  text.setAttribute("x", "109");
  text.setAttribute("y", "124");
  text.setAttribute("text-anchor", "middle");
  text.setAttribute("font-family", '"Geist Variable", -apple-system, BlinkMacSystemFont, sans-serif');
  text.setAttribute("font-size", "156");
  text.setAttribute("font-weight", "700");
  text.setAttribute("letter-spacing", "-9");
  text.setAttribute("fill", `url(#${gradId})`);
  text.setAttribute("stroke", "rgba(236,253,245,0.22)");
  text.setAttribute("stroke-width", "1");
  text.textContent = digits;
  svg.appendChild(text);

  // Crisp glowing aurora ridge near the foot of the numerals
  const ridgeGroup = document.createElementNS(ns, "g");
  ridgeGroup.setAttribute("clip-path", `url(#${clipId})`);
  const horizonBand = document.createElementNS(ns, "path");
  horizonBand.setAttribute(
    "d",
    variant === "left"
      ? "M0 116 L24 114 L46 117 L70 112 L94 116 L120 110 L144 115 L172 111 L198 115 L218 113 L218 148 L0 148 Z"
      : "M0 114 L28 111 L54 116 L84 110 L114 115 L140 112 L166 116 L194 111 L218 115 L218 148 L0 148 Z"
  );
  horizonBand.setAttribute("fill", "#064e3b");
  horizonBand.setAttribute("fill-opacity", "0.8");
  ridgeGroup.appendChild(horizonBand);

  const rimLine = document.createElementNS(ns, "path");
  rimLine.setAttribute(
    "d",
    variant === "left"
      ? "M0 116 L24 114 L46 117 L70 112 L94 116 L120 110 L144 115 L172 111 L198 115 L218 113"
      : "M0 114 L28 111 L54 116 L84 110 L114 115 L140 112 L166 116 L194 111 L218 115"
  );
  rimLine.setAttribute("fill", "none");
  rimLine.setAttribute("stroke", `url(#year-rim-${variant})`);
  rimLine.setAttribute("stroke-width", "1.4");
  ridgeGroup.appendChild(rimLine);

  svg.appendChild(ridgeGroup);
  return svg;
}

function repoBarCount(stars: number): number {
  const scaled = 2 + (Math.log10(Math.max(stars, 80)) - 1.9) * 2.8;
  return Math.max(2, Math.min(11, Math.round(scaled)));
}

function skillBarCount(resources: number): number {
  const scaled = 2 + Math.log10(Math.max(resources, 1) + 1) * 3.1;
  return Math.max(2, Math.min(11, Math.round(scaled)));
}

function drawCurvedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  radius: number,
  centerAngle: number,
  trackingPx: number
): void {
  if (!text) return;
  const chars = Array.from(text);
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const totalWidth =
    widths.reduce((sum, w) => sum + w, 0) + Math.max(0, chars.length - 1) * trackingPx;
  const totalAngle = totalWidth / Math.max(radius, 1);
  let cursor = centerAngle - totalAngle / 2;

  for (let i = 0; i < chars.length; i++) {
    const w = widths[i];
    const halfA = (w * 0.5) / Math.max(radius, 1);
    const charA = cursor + halfA;
    ctx.save();
    ctx.translate(cx + Math.cos(charA) * radius, cy + Math.sin(charA) * radius);
    ctx.rotate(charA + Math.PI / 2);
    ctx.fillText(chars[i], 0, 0);
    ctx.restore();
    cursor += (w + trackingPx) / Math.max(radius, 1);
  }
}

export function createAtlasView(
  index: AtlasIndex,
  manifest: CatalogManifest,
  callbacks: AtlasViewCallbacks
): AtlasViewRefs {
  const canvas = el("canvas", {
    id: "horizon-wheel-canvas",
    role: "img",
    "aria-label": I18N.en.atlasCanvasAria,
    class: "absolute inset-0 w-full h-full block",
  }) as HTMLCanvasElement;

  const snapYear = String(manifest.snapshot_date || index.dataset.snapshot_date || "").slice(0, 4);
  const yearLeftDigits = /^\d{4}$/.test(snapYear) ? snapYear.slice(0, 2) : "20";
  const yearRightDigits = /^\d{4}$/.test(snapYear) ? snapYear.slice(2, 4) : "27";

  const yearLeft = el(
    "div",
    {
      class: "year-flank hidden lg:block absolute left-[3.8%] top-[12%] z-10",
      "aria-hidden": "true",
    },
    [buildYearSvg(yearLeftDigits, "left")]
  );
  const yearRight = el(
    "div",
    {
      class: "year-flank hidden lg:block absolute right-[3.8%] top-[12%] z-10",
      "aria-hidden": "true",
    },
    [buildYearSvg(yearRightDigits, "right")]
  );

  // Upper centered hero station heading, description & dark bordered repo pills
  const heroTitleBtn = el(
    "button",
    {
      type: "button",
      id: "horizon-station-trigger",
      class:
        "bg-transparent border-0 p-0 cursor-pointer text-center group focus-visible:outline-2",
    },
    [
      el(
        "h1",
        {
          id: "horizon-station-title",
          class:
            "font-display text-[clamp(1.95rem,4vw,3.45rem)] text-[var(--ink)] group-hover:text-[var(--accent)] transition-colors m-0 leading-[1.06] tracking-[-0.038em]",
        },
        [""]
      ),
    ]
  );
  const heroTitle = heroTitleBtn.querySelector("h1") as HTMLHeadingElement;

  const heroSubtitle = el("p", {
    id: "horizon-station-subtitle",
    class:
      "text-xs sm:text-[15px] leading-[1.45] text-[var(--mid)] max-w-[540px] mx-auto m-0 line-clamp-2",
  });

  const pillsWrap = el("div", {
    id: "horizon-repo-pills",
    class: "flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 max-w-[740px] mx-auto pt-1.5",
  });

  const heroWrap = el(
    "div",
    {
      class:
        "relative z-20 pt-[66px] sm:pt-[80px] px-4 sm:px-8 max-w-[820px] mx-auto text-center flex flex-col items-center gap-2 sm:gap-2.5 pointer-events-none",
    },
    [
      el("div", { class: "pointer-events-auto flex flex-col items-center gap-1.5 sm:gap-2" }, [
        heroTitleBtn,
        heroSubtitle,
      ]),
      el("div", { class: "pointer-events-auto w-full" }, [pillsWrap]),
    ]
  );

  // Subtle flanking wheel stepper buttons (touch & keyboard accessible)
  const prevBtn = el(
    "button",
    {
      type: "button",
      id: "horizon-prev",
      "aria-label": I18N.en.prevStation,
      class:
        "absolute left-3 sm:left-5 top-[44%] sm:top-[58%] z-20 inline-flex items-center justify-center w-9 h-9 rounded-full glass-pill text-[var(--mid)] hover:text-[var(--ink)] hover:border-[var(--accent-border)] cursor-pointer transition-colors",
    },
    [
      svgIcon(
        "0 0 24 24",
        [{ d: "m15 18-6-6 6-6", stroke: "currentColor", strokeWidth: 1.9, strokeLinecap: "round", strokeLinejoin: "round" }],
        "w-4 h-4"
      ),
    ]
  );
  const nextBtn = el(
    "button",
    {
      type: "button",
      id: "horizon-next",
      "aria-label": I18N.en.nextStation,
      class:
        "absolute right-3 sm:right-5 top-[44%] sm:top-[58%] z-20 inline-flex items-center justify-center w-9 h-9 rounded-full glass-pill text-[var(--mid)] hover:text-[var(--ink)] hover:border-[var(--accent-border)] cursor-pointer transition-colors",
    },
    [
      svgIcon(
        "0 0 24 24",
        [{ d: "m9 18 6-6-6-6", stroke: "currentColor", strokeWidth: 1.9, strokeLinecap: "round", strokeLinejoin: "round" }],
        "w-4 h-4"
      ),
    ]
  );

  // Bare bottom-left tagline + personal credits (no heavy card frame)
  const taglineLine1 = el("div", { class: "text-[13px] sm:text-[15px] font-semibold tracking-[-0.02em] text-[var(--ink)] leading-snug" });
  const taglineLine2 = el("div", { class: "text-[13px] sm:text-[15px] font-semibold tracking-[-0.02em] text-[var(--ink)] leading-snug" });
  const creditSponsor = el(
    "a",
    {
      href: "https://github.com/sponsors/hasanyahsitr",
      target: "_blank",
      rel: "noopener noreferrer",
      class: "inline-flex items-center min-h-[24px] text-[var(--accent)] hover:underline",
    },
    ["Sponsor"]
  );
  const creditData = el(
    "a",
    {
      href: "/data/latest.json",
      target: "_blank",
      rel: "noopener noreferrer",
      class: "inline-flex items-center min-h-[24px] hover:text-[var(--ink)] transition-colors",
    },
    ["Open JSON"]
  );
  const creditDisclaimer = el("span", { class: "hidden sm:inline-flex items-center min-h-[24px]" });
  const bottomLeft = el(
    "div",
    {
      class:
        "absolute left-4 sm:left-6 bottom-3 sm:bottom-4 z-20 max-w-[380px] space-y-1 pointer-events-auto",
    },
    [
      el("div", {}, [taglineLine1, taglineLine2]),
      el(
        "div",
        {
          class:
            "flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] sm:text-[11px] text-[var(--muted)]",
        },
        [
          el(
            "a",
            {
              href: "https://github.com/hasanyahsitr",
              target: "_blank",
              rel: "noopener noreferrer",
              class: "inline-flex items-center min-h-[24px] text-[var(--mid)] hover:text-[var(--ink)] transition-colors font-medium",
            },
            ["@hasanyahsitr"]
          ),
          el("span", { "aria-hidden": "true" }, ["·"]),
          el(
            "a",
            {
              href: "https://github.com/hasanyahsitr/google-agent-atlas",
              target: "_blank",
              rel: "noopener noreferrer",
              class: "inline-flex items-center min-h-[24px] hover:text-[var(--ink)] transition-colors",
            },
            ["GitHub"]
          ),
          el("span", { "aria-hidden": "true" }, ["·"]),
          el(
            "a",
            {
              href: "https://hasanyahsi.com",
              target: "_blank",
              rel: "noopener noreferrer",
              class: "hidden sm:inline-flex items-center min-h-[24px] hover:text-[var(--ink)] transition-colors",
            },
            ["hasanyahsi.com"]
          ),
          el("span", { class: "hidden sm:inline", "aria-hidden": "true" }, ["·"]),
          creditSponsor,
          el("span", { "aria-hidden": "true" }, ["·"]),
          creditData,
          el("span", { class: "hidden sm:inline", "aria-hidden": "true" }, ["·"]),
          creditDisclaimer,
        ]
      ),
    ]
  );

  // Bare bottom-right KPI strip matching aiskilltree.xyz
  function bareKpi(lblText: string, valText: string) {
    const lbl = el("div", { class: "text-[10.5px] text-[var(--muted)] lowercase tracking-[0.01em]" }, [lblText]);
    const val = el("div", { class: "text-[18px] lg:text-[22px] font-medium tabular-nums tracking-[-0.03em] text-[var(--ink)] leading-none" }, [valText]);
    return { node: el("div", { class: "text-right space-y-1" }, [lbl, val]), lbl, val };
  }
  const k1 = bareKpi("disciplines", String(manifest.stats.disciplines));
  const k2 = bareKpi("skills", String(manifest.stats.skills));
  const k3 = bareKpi("resources", formatNumber(manifest.stats.resources, "en"));
  const k4 = bareKpi("mastered", `0/${manifest.stats.skills}`);

  const progressFill = el("div", {
    class: "h-full bg-[var(--accent)] transition-all duration-300",
    style: "width: 0%",
  });
  const progressBar = el(
    "div",
    {
      class: "w-full h-[2px] rounded-full bg-[var(--border)] overflow-hidden mt-1.5",
      "aria-hidden": "true",
    },
    [progressFill]
  );

  const bottomRight = el(
    "div",
    {
      class:
        "hidden sm:flex flex-col items-end absolute right-5 sm:right-6 bottom-4 sm:bottom-5 z-20 pointer-events-none",
    },
    [
      el("div", { class: "flex items-end gap-5 lg:gap-7" }, [k1.node, k2.node, k3.node, k4.node]),
      progressBar,
    ]
  );

  const stageInner = el(
    "div",
    {
      id: "horizon-stage-inner",
      class: "relative w-full h-full overflow-hidden",
    },
    [canvas, yearLeft, yearRight, heroWrap, prevBtn, nextBtn, bottomLeft, bottomRight]
  );

  const panel = el(
    "section",
    {
      id: "panel-atlas",
      role: "tabpanel",
      "aria-labelledby": "tab-atlas",
      class: "relative w-full h-[100dvh] min-h-[650px] overflow-hidden stage-split-shift",
    },
    [stageInner]
  );

  const domeDust = createDomeDust(220);
  const motionQuery =
    typeof window !== "undefined"
      ? window.matchMedia("(prefers-reduced-motion: reduce)")
      : null;

  let reducedMotion = motionQuery?.matches ?? false;
  let currentLocale: Locale = "en";
  let currentScope: ArchScope = "disciplines";
  let currentExplored = new Set<string>();
  let stations: ArchStation[] = buildDisciplineStations(manifest, "en");
  let stationLinks: Array<{ a: number; b: number; weight: number }> = [];

  // Continuous wheel index (e.g. 0..N-1 wrapping)
  let wheelPos = 0;
  let targetPos = 0;
  let velocity = 0;
  let activeIdx = 0;
  let drawerOpen = false;
  let activeRepoName: string | null = null;
  let hoveredRepoName: string | null = null;
  let hoveredStationIdx: number | null = null;

  let isDragging = false;
  let dragMoved = false;
  let dragStartX = 0;
  let dragLastX = 0;
  let dragLastTs = 0;
  let lastWheelSnapAt = 0;

  let rafId = 0;
  let lastTs = 0;
  let phase = 0;
  let stageW = 0;
  let stageH = 0;
  let dpr = 1;
  let barHits: BarHit[] = [];
  let stationHits: StationHit[] = [];

  function countMasteredSkills(): number {
    let n = 0;
    for (const d of manifest.disciplines) {
      for (const s of d.skills) {
        if (currentExplored.has(`skill:${s.id}`)) n++;
      }
    }
    return n;
  }

  function countExploredRepos(): number {
    let n = 0;
    for (const r of index.dataset.repos) {
      if (currentExplored.has(r.full_name)) n++;
    }
    return n;
  }

  function rebuildStationLinks(): void {
    const pairWeight = new Map<string, number>();

    if (currentScope === "disciplines") {
      const idToIdx = new Map(stations.map((st, idx) => [st.id, idx]));
      for (let i = 0; i < stations.length; i++) {
        for (const targetId of stations[i].links || []) {
          const j = idToIdx.get(targetId);
          if (j === undefined || j === i) continue;
          const lo = Math.min(i, j);
          const hi = Math.max(i, j);
          const key = `${lo}:${hi}`;
          pairWeight.set(key, (pairWeight.get(key) ?? 0) + 1);
        }
      }
    } else {
      const repoToStations = new Map<string, number[]>();
      stations.forEach((st, idx) => {
        for (const r of st.repos) {
          const list = repoToStations.get(r.full_name) ?? [];
          list.push(idx);
          repoToStations.set(r.full_name, list);
        }
      });
      for (const [aName, bName] of index.dataset.ensemble_links) {
        const aList = repoToStations.get(aName) ?? [];
        const bList = repoToStations.get(bName) ?? [];
        for (const ai of aList) {
          for (const bi of bList) {
            if (ai === bi) continue;
            const lo = Math.min(ai, bi);
            const hi = Math.max(ai, bi);
            const key = `${lo}:${hi}`;
            pairWeight.set(key, (pairWeight.get(key) ?? 0) + 1);
          }
        }
      }
    }

    stationLinks = Array.from(pairWeight.entries()).map(([k, weight]) => {
      const [a, b] = k.split(":").map(Number);
      return { a, b, weight };
    });
  }

  function renderHeroAndPills(): void {
    const station = stations[activeIdx];
    if (!station) return;
    const t = I18N[currentLocale];

    heroTitle.textContent = station.title;
    heroTitleBtn.setAttribute("aria-label", `${station.title} — ${t.directoryOpenHint}`);
    heroSubtitle.textContent = station.subtitle;
    clearChildren(pillsWrap);

    if (currentScope === "disciplines" && station.skills) {
      const maxSkills = stageW > 0 && stageW < 640 ? 4 : 7;
      const shown = station.skills.slice(0, maxSkills);
      const overflow = Math.max(0, station.skills.length - shown.length);

      for (const sk of shown) {
        const key = `skill:${sk.id}`;
        const isDone = currentExplored.has(key);
        const isSelected = activeRepoName === key;
        const pill = el(
          "button",
          {
            type: "button",
            "data-skill": sk.id,
            class: `repo-pill${isSelected ? " is-active" : ""}`,
          },
          [
            isDone
              ? el("span", { class: "text-[var(--accent)] text-[10px]", "aria-hidden": "true" }, ["✓"])
              : null,
            el("span", { class: "truncate max-w-[195px]" }, [
              currentLocale === "tr" ? sk.title_tr : sk.title_en,
            ]),
            el(
              "span",
              { class: "font-mono text-[10.5px] text-[var(--accent)] tabular-nums shrink-0" },
              [formatNumber(sk.resource_count, currentLocale)]
            ),
          ]
        );
        pill.addEventListener("pointerenter", () => {
          hoveredRepoName = key;
          draw();
        });
        pill.addEventListener("pointerleave", () => {
          if (hoveredRepoName === key) {
            hoveredRepoName = null;
            draw();
          }
        });
        pill.addEventListener("click", () => callbacks.onOpenSkill(station.id, sk.id));
        pillsWrap.appendChild(pill);
      }
      if (overflow > 0) {
        const moreBtn = el(
          "button",
          {
            type: "button",
            class: "repo-pill border-[var(--accent-border)] text-[var(--accent)]",
          },
          [`+${overflow} ${t.skillsUnit}`]
        );
        moreBtn.addEventListener("click", () => callbacks.onOpenStation(station, currentScope));
        pillsWrap.appendChild(moreBtn);
      }
      return;
    }

    const maxVisible = stageW > 0 && stageW < 640 ? 4 : station.repos.length <= 8 ? 8 : 7;
    const shown = station.repos.slice(0, maxVisible);
    const overflow = Math.max(0, station.repos.length - shown.length);

    for (const r of shown) {
      const isSelected = activeRepoName === r.full_name;
      const isDone = currentExplored.has(r.full_name);
      const hasNote = Boolean(getCuratorNote(r.full_name, r));

      const pill = el(
        "button",
        {
          type: "button",
          "data-repo": r.full_name,
          class: `repo-pill${isSelected ? " is-active" : ""}`,
        },
        [
          isDone
            ? el("span", { class: "text-[var(--accent)] text-[10px]", "aria-hidden": "true" }, ["✓"])
            : null,
          el("span", { class: "truncate max-w-[165px]" }, [r.name]),
          el(
            "span",
            { class: "font-mono text-[10.5px] text-[var(--accent)] tabular-nums shrink-0" },
            [formatCompact(r.stars, currentLocale)]
          ),
          hasNote
            ? el("span", {
                class: "w-1.5 h-1.5 rounded-full bg-[var(--accent)] shrink-0 opacity-85",
                "aria-hidden": "true",
                title: t.curatorDotLegend,
              })
            : null,
        ]
      );

      pill.addEventListener("pointerenter", () => {
        hoveredRepoName = r.full_name;
        draw();
      });
      pill.addEventListener("pointerleave", () => {
        if (hoveredRepoName === r.full_name) {
          hoveredRepoName = null;
          draw();
        }
      });
      pill.addEventListener("click", () => callbacks.onOpenRepo(r.full_name));
      pillsWrap.appendChild(pill);
    }

    if (overflow > 0) {
      const overflowUnit =
        currentLocale === "tr" ? t.reposLabel : overflow === 1 ? "repo" : t.reposLabel;
      const moreBtn = el(
        "button",
        {
          type: "button",
          class: "repo-pill border-[var(--accent-border)] text-[var(--accent)]",
        },
        [`+${overflow} ${overflowUnit}`]
      );
      moreBtn.addEventListener("click", () => callbacks.onOpenStation(station, currentScope));
      pillsWrap.appendChild(moreBtn);
    }
  }

  function syncCornerCopy(): void {
    const t = I18N[currentLocale];
    canvas.setAttribute("aria-label", t.atlasCanvasAria);
    prevBtn.setAttribute("aria-label", t.prevStation);
    nextBtn.setAttribute("aria-label", t.nextStation);
    taglineLine1.textContent = t.atlasTagline;
    taglineLine2.textContent = t.atlasTaglineSub;
    creditSponsor.textContent = t.sponsorShort;
    creditData.textContent = t.footerDataShort;
    creditDisclaimer.textContent = t.footerDisclaimerShort;

    if (currentScope === "disciplines") {
      const done = countMasteredSkills();
      const total = manifest.stats.skills;
      k1.lbl.textContent = t.disciplinesUnit;
      k1.val.textContent = String(manifest.stats.disciplines);
      k2.lbl.textContent = t.skillsUnit;
      k2.val.textContent = String(total);
      k3.lbl.textContent = t.resourcesUnit;
      k3.val.textContent = formatNumber(manifest.stats.resources, currentLocale);
      k4.lbl.textContent = t.masteredLabel;
      k4.val.textContent = `${done}/${total}`;
      progressFill.style.width = `${total > 0 ? Math.round((done / total) * 100) : 0}%`;
    } else {
      const done = countExploredRepos();
      const total = index.dataset.repos.length;
      k1.lbl.textContent = t.layersUnit;
      k1.val.textContent = String(LAYERS.length);
      k2.lbl.textContent = t.orgsUnit;
      k2.val.textContent = String(index.allOrgs.length);
      k3.lbl.textContent = t.reposLabel;
      k3.val.textContent = String(total);
      k4.lbl.textContent = t.exploredLabel;
      k4.val.textContent = `${done}/${total}`;
      progressFill.style.width = `${total > 0 ? Math.round((done / total) * 100) : 0}%`;
    }
  }

  function measureCanvas(): void {
    const rect = stageInner.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    stageW = rect.width;
    stageH = rect.height;
    const nw = Math.round(stageW * dpr);
    const nh = Math.round(stageH * dpr);
    if (canvas.width !== nw || canvas.height !== nh) {
      canvas.width = nw;
      canvas.height = nh;
    }
  }

  function draw(): void {
    if (stageW < 10 || stageH < 10) measureCanvas();
    if (stageW < 10 || stageH < 10) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, stageW, stageH);

    const pal = getCanvasPalette();
    const dark = pal.dark;
    const W = stageW;
    const H = stageH;
    const count = stations.length;
    if (count === 0) return;

    const isMobile = W < 640;
    const stepAngle =
      currentScope === "disciplines"
        ? isMobile
          ? 0.44
          : 0.34
        : currentScope === "layers"
          ? isMobile
            ? 0.62
            : 0.49
          : isMobile
            ? 0.5
            : 0.36;
    const R = isMobile
      ? Math.max(300, Math.min(W * 0.94, H * 0.56))
      : Math.max(410, Math.min(W * 0.46, H * 0.72, 640));
    const horizonTop = isMobile
      ? Math.max(320, Math.min(H * 0.54, H - 290))
      : Math.max(296, Math.min(H * 0.435, H - 375));
    const cx = W * 0.5;
    const cy = horizonTop + R;

    // 1. Coral-rose atmospheric corona rising above the horizon rim (no ctx.filter!)
    const corona = ctx.createRadialGradient(
      cx,
      horizonTop + 26,
      R * 0.04,
      cx,
      horizonTop + 34,
      R * 0.72
    );
    if (dark) {
      corona.addColorStop(0, "rgba(167, 243, 208, 0.30)");
      corona.addColorStop(0.24, "rgba(52, 211, 153, 0.22)");
      corona.addColorStop(0.55, "rgba(13, 148, 136, 0.09)");
      corona.addColorStop(1, "rgba(5, 10, 12, 0)");
    } else {
      corona.addColorStop(0, "rgba(13, 110, 82, 0.14)");
      corona.addColorStop(0.35, "rgba(13, 110, 82, 0.06)");
      corona.addColorStop(1, "rgba(245, 247, 244, 0)");
    }
    ctx.fillStyle = corona;
    ctx.fillRect(0, 0, W, H);

    // Subtle concentric upper halo arcs
    for (const [lw, al] of (dark
      ? [
          [26, 0.09],
          [11, 0.2],
        ]
      : [
          [18, 0.06],
          [8, 0.1],
        ]) as [number, number][]) {
      ctx.beginPath();
      ctx.arc(cx, cy, R + 2, ZENITH_ANGLE - 1.18, ZENITH_ANGLE + 1.18);
      ctx.strokeStyle = dark ? `rgba(52, 211, 153, ${al})` : `rgba(13, 110, 82, ${al})`;
      ctx.lineWidth = lw;
      ctx.stroke();
    }

    // 2. Opaque cosmic dome interior clipped to wheel circle
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.clip();

    const domeGrad = ctx.createRadialGradient(cx, horizonTop + 18, 0, cx, cy, R * 1.05);
    if (dark) {
      domeGrad.addColorStop(0, "#0b2421");
      domeGrad.addColorStop(0.18, "#071417");
      domeGrad.addColorStop(0.45, "#050c0e");
      domeGrad.addColorStop(1, "#030709");
    } else {
      domeGrad.addColorStop(0, "#f0faf6");
      domeGrad.addColorStop(0.28, "#eef3ef");
      domeGrad.addColorStop(1, "#e2ebe5");
    }
    ctx.fillStyle = domeGrad;
    ctx.fillRect(cx - R - 2, horizonTop - 2, R * 2 + 4, H - horizonTop + R);

    // Fine dome interior star dust texture
    for (const p of domeDust) {
      const dr = p.rNorm * R;
      const dx = cx + Math.cos(p.a) * dr;
      const dy = cy + Math.sin(p.a) * dr;
      if (dy < horizonTop || dy > H + 10) continue;
      ctx.fillStyle = dark ? "#dcfce7" : "#3a5049";
      ctx.globalAlpha = dark ? p.al * 0.45 : p.al * 0.14;
      ctx.fillRect(dx, dy, p.s, p.s);
    }
    ctx.globalAlpha = 1;

    // Precompute visible station geometry
    const labelR = R - (isMobile ? 20 : 25);
    const numR = R - (isMobile ? 48 : 62);
    const barOuterR = R - (isMobile ? 70 : 90);
    const orbR = R - (isMobile ? 166 : Math.min(208, Math.max(170, R * 0.36)));
    const barStep = isMobile ? 4.4 : 5.6;
    const barThick = isMobile ? 2.1 : 2.5;
    const barHalfW = isMobile ? 2.9 : 4.2;

    const visibleMap = new Map<
      number,
      { angle: number; d: number; orbX: number; orbY: number; activeAmt: number }
    >();
    const activeNearest = modIndex(Math.round(wheelPos), count);

    stationHits = [];
    barHits = [];

    for (let i = 0; i < count; i++) {
      const d = wrappedDelta(i, wheelPos, count);
      const angle = ZENITH_ANGLE + d * stepAngle;
      if (Math.abs(angle - ZENITH_ANGLE) > 1.16) continue;
      const orbX = cx + Math.cos(angle) * orbR;
      const orbY = cy + Math.sin(angle) * orbR;
      const activeAmt = Math.max(0, 1 - Math.abs(d) / 0.52);
      visibleMap.set(i, { angle, d, orbX, orbY, activeAmt });
      stationHits.push({
        idx: i,
        station: stations[i],
        orbX,
        orbY,
        labelX: cx + Math.cos(angle) * (labelR + 6),
        labelY: cy + Math.sin(angle) * (labelR + 6),
        angle,
        isActive: i === activeNearest,
      });
    }

    // Subtle circular orbital guide under the focal orbs
    ctx.beginPath();
    ctx.arc(cx, cy, orbR, ZENITH_ANGLE - 1.32, ZENITH_ANGLE + 1.32);
    ctx.strokeStyle = dark ? "rgba(220, 255, 244, 0.06)" : "rgba(12, 18, 16, 0.08)";
    ctx.lineWidth = 1;
    ctx.stroke();

    // 3. Cross-sector root web filaments (ensemble_links) with live aurora photon pulses
    const pullY = Math.min(H + 140, horizonTop + R * 0.72);
    for (const link of stationLinks) {
      const pa = visibleMap.get(link.a);
      const pb = visibleMap.get(link.b);
      if (!pa || !pb) continue;
      const touchesActive = link.a === activeNearest || link.b === activeNearest;
      const cpx = (pa.orbX + pb.orbX) * 0.5;
      const cpy = (pa.orbY + pb.orbY) * 0.42 + pullY * 0.58;

      ctx.beginPath();
      ctx.moveTo(pa.orbX, pa.orbY);
      ctx.quadraticCurveTo(cpx, cpy, pb.orbX, pb.orbY);
      if (touchesActive) {
        ctx.strokeStyle = dark
          ? `rgba(52, 211, 153, ${(0.24 + Math.min(0.24, link.weight * 0.05)).toFixed(3)})`
          : `rgba(13, 110, 82, ${(0.28 + Math.min(0.22, link.weight * 0.05)).toFixed(3)})`;
        ctx.lineWidth = 1.05 + Math.min(0.8, link.weight * 0.14);
      } else {
        ctx.strokeStyle = dark ? "rgba(190, 224, 214, 0.075)" : "rgba(12, 18, 16, 0.08)";
        ctx.lineWidth = 0.85;
      }
      ctx.stroke();

      // Gentle travelling photon dot along active sector links
      if (touchesActive && !reducedMotion && dark) {
        const speed = 0.16 + ((link.a * 7 + link.b * 3) % 5) * 0.03;
        const tRaw = (phase * speed + link.a * 0.31 + link.b * 0.17) % 1;
        const t = link.a === activeNearest ? tRaw : 1 - tRaw;
        const inv = 1 - t;
        const qx = inv * inv * pa.orbX + 2 * inv * t * cpx + t * t * pb.orbX;
        const qy = inv * inv * pa.orbY + 2 * inv * t * cpy + t * t * pb.orbY;
        const pulseA = Math.sin(t * Math.PI);
        ctx.fillStyle = "#a7f3d0";
        ctx.globalAlpha = 0.72 * pulseA;
        ctx.beginPath();
        ctx.arc(qx, qy, 1.85, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }

    // 4. Curved uppercase sector labels + 5. bold star totals + 6. segmented radial LED bars
    for (const [i, v] of visibleMap.entries()) {
      const station = stations[i];
      const angleDiff = Math.abs(v.angle - ZENITH_ANGLE);
      const distNorm = Math.min(1, angleDiff / 1.25);
      const edgeFade = Math.max(0, 1 - Math.max(0, angleDiff - 0.9) / 0.25);
      const alpha = Math.max(0.24, 1 - distNorm * 0.68) * edgeFade;
      const isHoveredSt = hoveredStationIdx === i;
      const isActiveSt = i === activeNearest;
      const blend = Math.max(v.activeAmt, isHoveredSt ? 0.65 : 0);

      // Curved sector title
      ctx.save();
      ctx.font = `600 ${isMobile ? 9 : 10.5}px "Geist Variable", -apple-system, BlinkMacSystemFont, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const labelStr = station.shortTitle.toLocaleUpperCase(currentLocale === "tr" ? "tr-TR" : "en-US");
      ctx.fillStyle = isActiveSt || isHoveredSt
        ? dark
          ? `rgba(52, 211, 153, ${Math.min(1, alpha + 0.14).toFixed(3)})`
          : pal.accent
        : dark
          ? `rgba(220, 238, 232, ${(alpha * 0.76).toFixed(3)})`
          : `rgba(41, 54, 50, ${(alpha * 0.8).toFixed(3)})`;
      drawCurvedText(ctx, labelStr, cx, cy, labelR, v.angle, isMobile ? 1.0 : 1.55);
      ctx.restore();

      // Big bold star count curved just inside label
      ctx.save();
      const numSize = isMobile ? 17 : Math.round(Math.min(28, Math.max(21, R * 0.044)));
      ctx.font = `600 ${numSize}px "Geist Variable", -apple-system, BlinkMacSystemFont, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const numStr = isMobile
        ? formatCompact(station.stars, currentLocale)
        : formatNumber(station.stars, currentLocale);
      ctx.fillStyle = isActiveSt
        ? dark
          ? "#34d399"
          : pal.accent
        : dark
          ? `rgba(243, 250, 247, ${(alpha * 0.92).toFixed(3)})`
          : `rgba(12, 18, 16, ${(alpha * 0.9).toFixed(3)})`;
      drawCurvedText(ctx, numStr, cx, cy, numR, v.angle, -0.35);
      ctx.restore();

      // Segmented radial LED-bar equalizer columns (1 column per sub-skill or repo)
      const isDiscMode = currentScope === "disciplines" && Boolean(station.skills);
      const colItems = isDiscMode
        ? (station.skills || []).map((skill) => ({
            key: `skill:${skill.id}`,
            bars: skillBarCount(skill.resource_count),
            skill,
            repo: undefined as RepoRecord | undefined,
          }))
        : station.repos.map((repo) => ({
            key: repo.full_name,
            bars: repoBarCount(repo.stars),
            skill: undefined as SkillManifest | undefined,
            repo,
          }));
      const colCount = colItems.length;
      const colArcSpan = Math.min(stepAngle * 0.64, Math.max(0.06, (colCount - 1) * (isMobile ? 0.044 : 0.036)));

      for (let ri = 0; ri < colCount; ri++) {
        const item = colItems[ri];
        const frac = colCount <= 1 ? 0 : ri / (colCount - 1) - 0.5;
        const colAngle = v.angle + frac * colArcSpan;
        const bars = item.bars;
        const isRepoHi = hoveredRepoName === item.key || activeRepoName === item.key;

        // Inner converging filament connecting active station bars into glowing focal orb
        const innerMostR = barOuterR - (bars - 1) * barStep - 6;
        if (blend > 0.15) {
          const sx = cx + Math.cos(colAngle) * innerMostR;
          const sy = cy + Math.sin(colAngle) * innerMostR;
          const midR = (innerMostR + orbR) * 0.52;
          const pullA = colAngle * 0.68 + v.angle * 0.32;
          const fcx = cx + Math.cos(pullA) * midR;
          const fcy = cy + Math.sin(pullA) * midR;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.quadraticCurveTo(fcx, fcy, v.orbX, v.orbY);
          ctx.strokeStyle = isRepoHi
            ? dark
              ? "rgba(236, 253, 245, 0.88)"
              : pal.accent
            : dark
              ? `rgba(52, 211, 153, ${(0.22 * blend).toFixed(3)})`
              : `rgba(13, 110, 82, ${(0.24 * blend).toFixed(3)})`;
          ctx.lineWidth = isRepoHi ? 1.4 : 0.8;
          ctx.stroke();
        }

        // Draw segmented rounded bars radially inward
        for (let bi = 0; bi < bars; bi++) {
          const br = barOuterR - bi * barStep;
          const bx = cx + Math.cos(colAngle) * br;
          const by = cy + Math.sin(colAngle) * br;
          const barFalloff = 1 - (bi / Math.max(1, bars)) * 0.48;

          ctx.save();
          ctx.translate(bx, by);
          ctx.rotate(colAngle + Math.PI / 2);

          if (isRepoHi) {
            ctx.fillStyle = dark ? "#ecfdf5" : pal.accent;
            ctx.globalAlpha = 1;
          } else if (isActiveSt) {
            const gAlpha = Math.max(0.45, alpha * barFalloff);
            ctx.fillStyle = dark
              ? bi < 2
                ? "#86efce"
                : bi < 5
                  ? "#34d399"
                  : "#059669"
              : pal.accent;
            ctx.globalAlpha = gAlpha;
          } else {
            ctx.fillStyle = dark ? "#d8ebe5" : "#293632";
            ctx.globalAlpha = alpha * 0.62 * barFalloff;
          }

          ctx.beginPath();
          const w = isRepoHi ? barHalfW * 1.18 : barHalfW;
          ctx.roundRect(-w, -barThick * 0.5, w * 2, barThick, 1.2);
          ctx.fill();
          ctx.restore();
        }

        if (isActiveSt || isHoveredSt) {
          const midBarR = barOuterR - ((bars - 1) * barStep) * 0.5;
          barHits.push({
            repo: item.repo,
            skill: item.skill,
            disciplineId: isDiscMode ? station.id : undefined,
            stationIdx: i,
            x: cx + Math.cos(colAngle) * midBarR,
            y: cy + Math.sin(colAngle) * midBarR,
            angle: colAngle,
            radius: midBarR,
            barCount: bars,
          });
        }
      }

      // 7. Focal orb node per visible sector
      if (isActiveSt) {
        const pulse = reducedMotion ? 1 : 0.94 + Math.sin(phase * 2.2) * 0.08;
        const glowR = 26 * pulse;
        const og = ctx.createRadialGradient(v.orbX, v.orbY, 1, v.orbX, v.orbY, glowR);
        og.addColorStop(0, dark ? "rgba(236, 253, 245, 0.92)" : "rgba(13, 110, 82, 0.42)");
        og.addColorStop(0.32, dark ? "rgba(52, 211, 153, 0.46)" : "rgba(13, 110, 82, 0.16)");
        og.addColorStop(1, "rgba(52, 211, 153, 0)");
        ctx.fillStyle = og;
        ctx.beginPath();
        ctx.arc(v.orbX, v.orbY, glowR, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = dark ? "#6ee7b7" : pal.accent;
        ctx.beginPath();
        ctx.arc(v.orbX, v.orbY, isMobile ? 6.2 : 7.6, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = dark ? "#ecfdf5" : "#ffffff";
        ctx.beginPath();
        ctx.arc(v.orbX, v.orbY, isMobile ? 2.4 : 2.9, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const orbGlow = ctx.createRadialGradient(v.orbX, v.orbY, 0, v.orbX, v.orbY, 11);
        orbGlow.addColorStop(0, dark ? "rgba(243, 250, 247, 0.42)" : "rgba(12, 18, 16, 0.12)");
        orbGlow.addColorStop(1, "rgba(243, 250, 247, 0)");
        ctx.fillStyle = orbGlow;
        ctx.beginPath();
        ctx.arc(v.orbX, v.orbY, 11, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = dark
          ? `rgba(243, 250, 247, ${(Math.max(0.5, alpha)).toFixed(3)})`
          : `rgba(41, 54, 50, ${(Math.max(0.5, alpha)).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(v.orbX, v.orbY, isMobile ? 3.5 : 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore(); // end dome clip

    // 8. Multi-pass glowing emerald-aurora horizon rim
    const rimGrad = ctx.createLinearGradient(cx - R * 0.9, horizonTop, cx + R * 0.9, horizonTop);
    if (dark) {
      rimGrad.addColorStop(0, "rgba(13, 148, 136, 0.08)");
      rimGrad.addColorStop(0.22, "rgba(52, 211, 153, 0.45)");
      rimGrad.addColorStop(0.5, "rgba(236, 253, 245, 0.98)");
      rimGrad.addColorStop(0.78, "rgba(52, 211, 153, 0.45)");
      rimGrad.addColorStop(1, "rgba(13, 148, 136, 0.08)");
    } else {
      rimGrad.addColorStop(0, "rgba(13, 110, 82, 0.06)");
      rimGrad.addColorStop(0.26, "rgba(13, 110, 82, 0.34)");
      rimGrad.addColorStop(0.5, "rgba(13, 110, 82, 0.85)");
      rimGrad.addColorStop(0.74, "rgba(13, 110, 82, 0.34)");
      rimGrad.addColorStop(1, "rgba(13, 110, 82, 0.06)");
    }

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R, ZENITH_ANGLE - 1.32, ZENITH_ANGLE + 1.32);
    ctx.strokeStyle = dark ? "rgba(52, 211, 153, 0.28)" : "rgba(13, 110, 82, 0.14)";
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, R, ZENITH_ANGLE - 1.32, ZENITH_ANGLE + 1.32);
    ctx.strokeStyle = rimGrad;
    ctx.lineWidth = 1.65;
    ctx.stroke();

    // 4-point celestial zenith star flare sitting directly on the crest
    const breathe = reducedMotion ? 1 : 0.94 + Math.sin(phase * 1.9) * 0.07;
    const fx = cx;
    const fy = horizonTop;
    const horizSpan = (isMobile ? 68 : 124) * breathe;
    const vertSpan = (isMobile ? 28 : 46) * breathe;

    const flareHalo = ctx.createRadialGradient(fx, fy, 0, fx, fy, isMobile ? 34 : 58);
    if (dark) {
      flareHalo.addColorStop(0, "rgba(236, 253, 245, 0.95)");
      flareHalo.addColorStop(0.18, "rgba(110, 231, 183, 0.56)");
      flareHalo.addColorStop(0.52, "rgba(52, 211, 153, 0.16)");
      flareHalo.addColorStop(1, "rgba(52, 211, 153, 0)");
    } else {
      flareHalo.addColorStop(0, "rgba(13, 110, 82, 0.45)");
      flareHalo.addColorStop(0.45, "rgba(13, 110, 82, 0.10)");
      flareHalo.addColorStop(1, "rgba(13, 110, 82, 0)");
    }
    ctx.fillStyle = flareHalo;
    ctx.beginPath();
    ctx.arc(fx, fy, isMobile ? 34 : 58, 0, Math.PI * 2);
    ctx.fill();

    // Horizontal flare spike
    const hg = ctx.createLinearGradient(fx - horizSpan, fy, fx + horizSpan, fy);
    hg.addColorStop(0, dark ? "rgba(167, 243, 208, 0)" : "rgba(13, 110, 82, 0)");
    hg.addColorStop(0.35, dark ? "rgba(110, 231, 183, 0.48)" : "rgba(13, 110, 82, 0.25)");
    hg.addColorStop(0.5, dark ? "rgba(236, 253, 245, 0.98)" : "rgba(13, 110, 82, 0.8)");
    hg.addColorStop(0.65, dark ? "rgba(110, 231, 183, 0.48)" : "rgba(13, 110, 82, 0.25)");
    hg.addColorStop(1, dark ? "rgba(167, 243, 208, 0)" : "rgba(13, 110, 82, 0)");
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.moveTo(fx - horizSpan, fy);
    ctx.quadraticCurveTo(fx, fy - 2.6, fx + horizSpan, fy);
    ctx.quadraticCurveTo(fx, fy + 2.6, fx - horizSpan, fy);
    ctx.fill();

    // Vertical flare spike
    const vg = ctx.createLinearGradient(fx, fy - vertSpan, fx, fy + vertSpan * 0.85);
    vg.addColorStop(0, dark ? "rgba(167, 243, 208, 0)" : "rgba(13, 110, 82, 0)");
    vg.addColorStop(0.45, dark ? "rgba(209, 250, 229, 0.86)" : "rgba(13, 110, 82, 0.65)");
    vg.addColorStop(0.55, dark ? "rgba(236, 253, 245, 0.98)" : "rgba(13, 110, 82, 0.8)");
    vg.addColorStop(1, dark ? "rgba(110, 231, 183, 0)" : "rgba(13, 110, 82, 0)");
    ctx.fillStyle = vg;
    ctx.beginPath();
    ctx.moveTo(fx, fy - vertSpan);
    ctx.quadraticCurveTo(fx + 2.2, fy, fx, fy + vertSpan * 0.85);
    ctx.quadraticCurveTo(fx - 2.2, fy, fx, fy - vertSpan);
    ctx.fill();

    ctx.restore();
  }

  function step(now: number): void {
    rafId = 0;
    if (document.hidden || panel.hidden) {
      lastTs = 0;
      return;
    }
    const dt = lastTs ? Math.min(0.05, Math.max(0.004, (now - lastTs) / 1000)) : 0.016;
    lastTs = now;
    if (!reducedMotion) {
      phase += dt;
    }

    if (!isDragging) {
      // Smooth spring snap toward targetPos + gentle momentum decay
      const diff = targetPos - wheelPos;
      if (Math.abs(velocity) > 0.02) {
        wheelPos += velocity * dt;
        velocity *= Math.pow(0.08, dt);
        if (Math.abs(velocity) <= 0.14) {
          velocity = 0;
          targetPos = Math.round(wheelPos);
        }
      } else if (Math.abs(diff) > 0.001) {
        const lerp = reducedMotion ? 1 : 1 - Math.exp(-10 * dt);
        wheelPos += diff * lerp;
        if (Math.abs(targetPos - wheelPos) <= 0.001) wheelPos = targetPos;
      }
    }

    const nextActive = modIndex(Math.round(wheelPos), stations.length);
    if (nextActive !== activeIdx) {
      activeIdx = nextActive;
      renderHeroAndPills();
    }

    draw();

    const animating =
      !reducedMotion ||
      isDragging ||
      Math.abs(targetPos - wheelPos) > 0.001 ||
      Math.abs(velocity) > 0.01;
    if (animating) {
      rafId = requestAnimationFrame(step);
    } else {
      lastTs = 0;
    }
  }

  function ensureLoop(): void {
    if (rafId || document.hidden || panel.hidden) return;
    lastTs = 0;
    rafId = requestAnimationFrame(step);
  }

  function stopLoop(): void {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    lastTs = 0;
  }

  function snapToStation(idx: number, announceMove = false): void {
    const count = stations.length;
    if (count === 0) return;
    const norm = modIndex(idx, count);
    const delta = wrappedDelta(norm, wheelPos, count);
    targetPos = wheelPos + delta;
    velocity = 0;
    if (reducedMotion) {
      wheelPos = targetPos;
      activeIdx = norm;
      renderHeroAndPills();
      draw();
    } else {
      ensureLoop();
    }
    if (announceMove) {
      callbacks.onStationAnnounce(stations[norm].title);
    }
  }

  function hitBar(mx: number, my: number): BarHit | null {
    let best: BarHit | null = null;
    let bestDist = 26;
    for (const h of barHits) {
      const d = Math.hypot(mx - h.x, my - h.y);
      if (d < bestDist) {
        bestDist = d;
        best = h;
      }
    }
    return best;
  }

  function hitStation(mx: number, my: number): StationHit | null {
    for (const sh of stationHits) {
      if (Math.hypot(mx - sh.orbX, my - sh.orbY) < (sh.isActive ? 26 : 20)) {
        return sh;
      }
    }
    for (const sh of stationHits) {
      if (Math.hypot(mx - sh.labelX, my - sh.labelY) < 42) {
        return sh;
      }
    }
    return null;
  }

  // Event bindings
  heroTitleBtn.addEventListener("click", () => {
    const st = stations[activeIdx];
    if (st) callbacks.onOpenStation(st, currentScope);
  });

  prevBtn.addEventListener("click", () => snapToStation(activeIdx - 1, true));
  nextBtn.addEventListener("click", () => snapToStation(activeIdx + 1, true));

  canvas.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    isDragging = true;
    dragMoved = false;
    dragStartX = e.clientX;
    dragLastX = e.clientX;
    dragLastTs = performance.now();
    velocity = 0;
    canvas.classList.add("is-dragging");
    canvas.setPointerCapture(e.pointerId);
    ensureLoop();
  });

  canvas.addEventListener("pointermove", (e) => {
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    if (isDragging) {
      const dx = e.clientX - dragLastX;
      if (Math.abs(e.clientX - dragStartX) > 6) dragMoved = true;
      const now = performance.now();
      const dt = Math.max(0.008, (now - dragLastTs) / 1000);
      const pxPerSector = Math.max(115, Math.min(240, rect.width * 0.19));
      const dIdx = -dx / pxPerSector;
      wheelPos += dIdx;
      targetPos = wheelPos;
      velocity = dIdx / dt;
      dragLastX = e.clientX;
      dragLastTs = now;
      callbacks.onHideTooltip?.();
      draw();
      return;
    }

    const bar = hitBar(mx, my);
    if (bar) {
      const t = I18N[currentLocale];
      canvas.classList.add("is-hovering");
      hoveredStationIdx = null;
      if (bar.skill && bar.disciplineId) {
        hoveredRepoName = `skill:${bar.skill.id}`;
        callbacks.onShowTooltip?.(e.clientX, e.clientY, [
          el("div", { class: "font-medium" }, [
            currentLocale === "tr" ? bar.skill.title_tr : bar.skill.title_en,
          ]),
          el("div", { class: "font-mono text-[11px] text-[var(--accent)] tabular-nums mt-0.5" }, [
            `${formatNumber(bar.skill.resource_count, currentLocale)} ${t.resourcesUnit}`,
          ]),
        ]);
      } else if (bar.repo) {
        hoveredRepoName = bar.repo.full_name;
        const dAgo = daysSince(bar.repo.pushed_at, index.dataset.snapshot_date);
        callbacks.onShowTooltip?.(e.clientX, e.clientY, [
          el("div", { class: "font-medium" }, [bar.repo.full_name]),
          el("div", { class: "font-mono text-[11px] text-[var(--accent)] tabular-nums mt-0.5" }, [
            `${formatNumber(bar.repo.stars, currentLocale)} ${t.starsUnit} · ${t.daysAgo(dAgo)}`,
          ]),
        ]);
      }
      draw();
      return;
    }

    const sh = hitStation(mx, my);
    if (hoveredRepoName !== null || hoveredStationIdx !== (sh?.idx ?? null)) {
      hoveredRepoName = null;
      hoveredStationIdx = sh?.idx ?? null;
      draw();
    }
    if (sh) {
      canvas.classList.add("is-hovering");
      if (sh.isActive) {
        const t = I18N[currentLocale];
        callbacks.onShowTooltip?.(e.clientX, e.clientY, [
          el("div", { class: "font-medium" }, [sh.station.title]),
          el("div", { class: "text-[11px] text-[var(--accent)] mt-0.5" }, [
            `${t.directoryOpenHint} →`,
          ]),
        ]);
      } else {
        callbacks.onHideTooltip?.();
      }
    } else {
      canvas.classList.remove("is-hovering");
      callbacks.onHideTooltip?.();
    }
  });

  function finishDrag(e: PointerEvent): void {
    if (!isDragging) return;
    isDragging = false;
    canvas.classList.remove("is-dragging");
    if (canvas.hasPointerCapture(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId);
    }

    if (!dragMoved) {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const bar = hitBar(mx, my);
      if (bar) {
        if (bar.skill && bar.disciplineId) {
          callbacks.onOpenSkill(bar.disciplineId, bar.skill.id);
        } else if (bar.repo) {
          callbacks.onOpenRepo(bar.repo.full_name);
        }
        return;
      }
      const sh = hitStation(mx, my);
      if (sh) {
        if (sh.isActive) callbacks.onOpenStation(sh.station, currentScope);
        else snapToStation(sh.idx, true);
        return;
      }
      // Also allow clicking safe URL edge fallback
      return;
    }

    if (Math.abs(velocity) < 0.3) {
      velocity = 0;
      targetPos = Math.round(wheelPos);
    } else {
      velocity = Math.max(-4.5, Math.min(4.5, velocity));
    }
    ensureLoop();
  }

  canvas.addEventListener("pointerup", finishDrag);
  canvas.addEventListener("pointercancel", finishDrag);
  canvas.addEventListener("pointerleave", () => {
    hoveredRepoName = null;
    hoveredStationIdx = null;
    canvas.classList.remove("is-hovering");
    callbacks.onHideTooltip?.();
    draw();
  });

  canvas.addEventListener(
    "wheel",
    (e) => {
      if (panel.hidden) return;
      const absX = Math.abs(e.deltaX);
      const absY = Math.abs(e.deltaY);
      if (absX < 4 && absY < 4) return;
      const now = performance.now();
      if (now - lastWheelSnapAt < 180) {
        e.preventDefault();
        return;
      }
      e.preventDefault();
      lastWheelSnapAt = now;
      const delta = absX > absY ? e.deltaX : e.deltaY;
      snapToStation(activeIdx + (delta > 0 ? 1 : -1), false);
    },
    { passive: false }
  );

  // Subtle resize observer keeps wheel centered when drawer docks/undocks or viewport changes
  let ro: ResizeObserver | null = null;
  if (typeof window !== "undefined" && "ResizeObserver" in window) {
    ro = new ResizeObserver(() => {
      measureCanvas();
      renderHeroAndPills();
      draw();
    });
    ro.observe(stageInner);
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopLoop();
    else if (!panel.hidden) ensureLoop();
  });

  motionQuery?.addEventListener("change", (e) => {
    reducedMotion = e.matches;
    if (reducedMotion) {
      stopLoop();
      draw();
    } else if (!panel.hidden) {
      ensureLoop();
    }
  });

  function applyDrawerChrome(): void {
    panel.classList.toggle("has-drawer", drawerOpen);
    yearLeft.classList.toggle("is-hidden", drawerOpen);
    yearRight.classList.toggle("is-hidden", drawerOpen);
  }

  function rebuildStations(nextScope: ArchScope, nextLocale: Locale, preserveId?: string): void {
    const prevId = preserveId ?? stations[activeIdx]?.id;
    currentScope = nextScope;
    currentLocale = nextLocale;
    stations =
      nextScope === "disciplines"
        ? buildDisciplineStations(manifest, nextLocale)
        : nextScope === "layers"
          ? buildLayerStations(index.dataset.repos, LAYERS, nextLocale)
          : buildOrgStations(index.dataset.repos, index.allOrgs, nextLocale);
    rebuildStationLinks();

    let nextIdx = prevId ? stations.findIndex((s) => s.id === prevId) : 0;
    if (nextIdx < 0) nextIdx = 0;
    activeIdx = nextIdx;
    wheelPos = nextIdx;
    targetPos = nextIdx;
    velocity = 0;
  }

  rebuildStationLinks();
  syncCornerCopy();

  return {
    panel,
    render(state) {
      const scopeChanged = state.scope !== currentScope;
      const localeChanged = state.locale !== currentLocale;
      currentExplored = state.explored;

      if (scopeChanged || localeChanged) {
        rebuildStations(state.scope, state.locale, scopeChanged ? undefined : stations[activeIdx]?.id);
      }

      syncCornerCopy();
      measureCanvas();
      renderHeroAndPills();
      applyDrawerChrome();
      draw();
      if (!reducedMotion) ensureLoop();
    },
    redraw() {
      measureCanvas();
      renderHeroAndPills();
      draw();
    },
    pause() {
      stopLoop();
      callbacks.onHideTooltip?.();
    },
    selectRepo(fullName, openDrawer = false) {
      const repo = index.repoMap.get(fullName);
      if (!repo) return;
      if (currentScope !== "disciplines") {
        const targetId = currentScope === "layers" ? repo.layer : repo.org;
        const idx = stations.findIndex((s) => s.id === targetId);
        if (idx >= 0) snapToStation(idx, false);
      }
      activeRepoName = fullName;
      hoveredRepoName = fullName;
      renderHeroAndPills();
      draw();
      if (openDrawer) callbacks.onOpenRepo(fullName);
    },
    selectDiscipline(disciplineId) {
      if (currentScope !== "disciplines") rebuildStations("disciplines", currentLocale, disciplineId);
      const idx = stations.findIndex((s) => s.id === disciplineId);
      if (idx >= 0) snapToStation(idx, true);
    },
    filterLayer(layer) {
      if (layer === "all") return;
      if (currentScope !== "layers") rebuildStations("layers", currentLocale, layer);
      const idx = stations.findIndex((s) => s.id === layer);
      if (idx >= 0) snapToStation(idx, true);
    },
    filterOrg(org) {
      if (currentScope !== "orgs") rebuildStations("orgs", currentLocale, org);
      const idx = stations.findIndex((s) => s.id === org);
      if (idx >= 0) snapToStation(idx, true);
    },
    setDrawerState(open, activeRepo) {
      drawerOpen = open;
      activeRepoName = activeRepo;
      applyDrawerChrome();
      renderHeroAndPills();
      draw();
    },
    goStep(delta) {
      snapToStation(activeIdx + delta, true);
    },
    goEdge(edge) {
      snapToStation(edge === "first" ? 0 : stations.length - 1, true);
    },
  };
}
