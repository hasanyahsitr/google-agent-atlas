import { getCuratorNote } from "../data/field-notes";
import { I18N, formatCompact, formatNumber } from "../data/i18n";
import { LAYERS } from "../data/layers";
import {
  ZENITH_ANGLE,
  buildLayerStations,
  buildOrgStations,
  modIndex,
  wrappedDelta,
  type ArchStation,
} from "../lib/arch-math";
import { clearChildren, el, svgIcon } from "../lib/dom";
import { getCanvasPalette } from "../lib/theme";
import type { AtlasDataset, Locale } from "../types/atlas";

export type ArchScope = "layers" | "orgs";

export interface AtlasViewState {
  locale: Locale;
  scope: ArchScope;
  explored: Set<string>;
}

export interface AtlasViewCallbacks {
  onOpenRepo: (fullName: string) => void;
  onStationAnnounce: (label: string) => void;
}

export interface AtlasViewRefs {
  panel: HTMLElement;
  render: (state: AtlasViewState) => void;
  redraw: () => void;
  pause: () => void;
  selectStationById: (id: string) => void;
  selectStationForRepo: (fullName: string) => void;
  goStep: (delta: number) => void;
  goEdge: (which: "first" | "last") => void;
}

interface HitStation {
  station: ArchStation;
  idx: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

export function createAtlasView(
  dataset: AtlasDataset,
  callbacks: AtlasViewCallbacks
): AtlasViewRefs {
  const motionQuery =
    typeof window !== "undefined"
      ? window.matchMedia("(prefers-reduced-motion: reduce)")
      : null;
  let reducedMotion = motionQuery?.matches ?? false;

  let currentState: AtlasViewState | null = null;
  let stations: ArchStation[] = [];
  let lastScope: ArchScope | null = null;
  let lastRenderedKey = "";

  let orbitPos = 1; // Default to Foundation & Orchestration (index 1 of 5)
  let targetPos = 1;
  let velocity = 0;
  let animRaf = 0;
  let lastAnimTs = 0;

  let isDragging = false;
  let activePointerId: number | null = null;
  let dragStartX = 0;
  let dragStartPos = 0;
  let lastDragX = 0;
  let lastDragTs = 0;
  let dragDist = 0;
  let wheelAccum = 0;
  let wheelTimer: number | null = null;

  let hoverStationIdx: number | null = null;

  // Cached layout measurements (updated on resize / DOM sync, never inside 60fps draw)
  let stageW = 0;
  let stageH = 0;
  let navBottom = 0;
  let dpr = 1;
  let hitStations: HitStation[] = [];

  // === Centered serene focus stage ===
  const eyebrowEl = el(
    "div",
    {
      id: "arch-hero-eyebrow",
      class:
        "font-mono text-[10.5px] sm:text-[11px] uppercase tracking-[0.14em] text-[var(--muted)] text-center px-4",
    },
    [""]
  );

  const titleEl = el(
    "h1",
    {
      id: "arch-hero-title",
      class:
        "font-display text-[clamp(1.85rem,1.15rem+3.1vw,4.1rem)] text-[var(--ink)] text-center m-0 max-w-[900px] px-4",
    },
    ["Google Agent Atlas"]
  );

  const subTextEl = el("span", {}, [""]);
  const subOrgLink = el(
    "a",
    {
      target: "_blank",
      rel: "noopener noreferrer",
      class:
        "pointer-events-auto text-[var(--accent)] hover:underline font-mono text-[13px] ml-1.5 whitespace-nowrap",
    },
    [""]
  );
  const subEl = el(
    "p",
    {
      id: "arch-hero-sub",
      class:
        "text-[13.5px] sm:text-[16px] leading-[1.5] text-[var(--mid)] text-center max-w-[560px] m-0 text-balance px-4",
    },
    [subTextEl]
  );

  const chipsWrap = el("div", {
    id: "arch-skills",
    class:
      "pointer-events-auto flex items-center justify-center flex-wrap gap-1.5 sm:gap-2 max-w-[780px] px-3 sm:px-4 pt-0.5",
  });

  // Reserved single-line whisper caption (zero layout shift on hover/focus)
  const whisperEl = el(
    "div",
    {
      id: "arch-whisper",
      class:
        "min-h-[1.375rem] max-w-[680px] w-full px-4 flex items-center justify-center gap-1.5 text-[11.5px] text-[var(--muted)] text-center overflow-hidden",
    },
    []
  );

  let defaultWhisperNodes: Node[] = [];
  function restoreWhisper(): void {
    whisperEl.replaceChildren(...defaultWhisperNodes);
  }
  function showRepoWhisper(fullName: string, desc: string): void {
    whisperEl.replaceChildren(
      el(
        "span",
        { class: "truncate font-sans" },
        [
          el("span", { class: "font-mono text-[var(--accent)] mr-1.5" }, [fullName]),
          el("span", { class: "text-[var(--mid)]" }, [`— ${desc}`]),
        ]
      )
    );
  }

  const prevBtn = el(
    "button",
    {
      type: "button",
      id: "arch-prev",
      "aria-label": "Previous section",
      class:
        "inline-flex items-center justify-center w-8 h-8 rounded-full border border-[var(--border)] bg-[var(--panel)] text-[var(--mid)] hover:text-[var(--ink)] hover:border-[var(--accent-border)] cursor-pointer transition-colors",
    },
    [
      svgIcon(
        "0 0 24 24",
        [{ d: "m15 18-6-6 6-6", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" }],
        "w-3.5 h-3.5"
      ),
    ]
  );

  const nextBtn = el(
    "button",
    {
      type: "button",
      id: "arch-next",
      "aria-label": "Next section",
      class:
        "inline-flex items-center justify-center w-8 h-8 rounded-full border border-[var(--border)] bg-[var(--panel)] text-[var(--mid)] hover:text-[var(--ink)] hover:border-[var(--accent-border)] cursor-pointer transition-colors",
    },
    [
      svgIcon(
        "0 0 24 24",
        [{ d: "m9 18 6-6-6-6", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" }],
        "w-3.5 h-3.5"
      ),
    ]
  );

  const navHintDesktop = el("span", {
    class: "hidden sm:inline text-[11px] font-mono text-[var(--muted)] tracking-wide px-1 whitespace-nowrap",
  });
  const navHintMobile = el("span", {
    class: "sm:hidden text-[11px] font-mono text-[var(--muted)] tracking-wide px-1 whitespace-nowrap",
  });

  const navRow = el(
    "div",
    { class: "pointer-events-auto flex items-center justify-center gap-2 pt-1" },
    [prevBtn, navHintDesktop, navHintMobile, nextBtn]
  );

  const focusStage = el(
    "div",
    {
      class:
        "arch-focus relative z-10 pointer-events-none flex flex-col items-center gap-2.5 sm:gap-3 pt-[64px] sm:pt-[11vh] pb-[155px] sm:pb-[215px]",
    },
    [eyebrowEl, titleEl, subEl, chipsWrap, whisperEl, navRow]
  );

  const canvas = el("canvas", {
    id: "arch-stage",
    class: "absolute inset-0 w-full h-full block",
    role: "img",
    "aria-label": I18N.en.atlasCanvasAria,
  }) as HTMLCanvasElement;

  const stageSection = el(
    "div",
    {
      id: "arch-stage-wrap",
      class: "relative w-full min-h-[100dvh] overflow-x-clip flex flex-col justify-between",
    },
    [canvas, focusStage]
  );

  const panel = el(
    "section",
    {
      id: "panel-atlas",
      role: "tabpanel",
      "aria-labelledby": "tab-atlas",
      tabindex: "0",
      class: "relative",
    },
    [stageSection]
  );

  function measureLayout(): void {
    const rect = stageSection.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    stageW = rect.width;
    stageH = rect.height;
    navBottom = navRow.getBoundingClientRect().bottom - rect.top;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const nextW = Math.round(stageW * dpr);
    const nextH = Math.round(stageH * dpr);
    if (canvas.width !== nextW || canvas.height !== nextH) {
      canvas.width = nextW;
      canvas.height = nextH;
    }
  }

  function rebuildStations(state: AtlasViewState): void {
    stations =
      state.scope === "layers"
        ? buildLayerStations(dataset.repos, LAYERS, state.locale).filter((s) => s.count > 0)
        : buildOrgStations(dataset.repos, dataset.orgs, state.locale);

    if (stations.length === 0) {
      stations = buildLayerStations(dataset.repos, LAYERS, state.locale);
    }

    if (state.scope !== lastScope) {
      lastScope = state.scope;
      const startIdx = state.scope === "layers" && stations.length > 1 ? 1 : 0;
      orbitPos = startIdx;
      targetPos = startIdx;
      velocity = 0;
      lastRenderedKey = "";
    }
  }

  function getActiveIndex(): number {
    if (stations.length === 0) return 0;
    return modIndex(Math.round(orbitPos), stations.length);
  }

  function syncFocusDom(force = false, announce = false): void {
    if (!currentState || stations.length === 0) return;
    const t = I18N[currentState.locale];
    const idx = getActiveIndex();
    const st = stations[idx];
    const exploredKey = Array.from(currentState.explored).sort().join(",");
    const key = `${currentState.locale}:${currentState.scope}:${st.id}:${exploredKey}`;
    if (!force && key === lastRenderedKey) return;
    lastRenderedKey = key;

    canvas.setAttribute("aria-label", t.atlasCanvasAria);
    eyebrowEl.textContent =
      currentState.scope === "layers"
        ? t.eyebrowLayer(idx + 1, stations.length)
        : t.eyebrowOrg(idx + 1, stations.length);
    titleEl.textContent = st.title;
    subTextEl.textContent = st.subtitle;

    if (st.orgUrl) {
      subOrgLink.href = st.orgUrl;
      subOrgLink.textContent = `github.com/${st.id} ↗`;
      subEl.replaceChildren(subTextEl, subOrgLink);
    } else {
      subEl.replaceChildren(subTextEl);
    }

    navHintDesktop.textContent = t.navHint(idx + 1, stations.length);
    navHintMobile.textContent = t.navHintMobile(idx + 1, stations.length);
    prevBtn.setAttribute("aria-label", t.prevStation);
    nextBtn.setAttribute("aria-label", t.nextStation);

    let anyNote = false;
    clearChildren(chipsWrap);
    for (const repo of st.repos) {
      const hasNote = getCuratorNote(repo.full_name) !== null;
      if (hasNote) anyNote = true;
      const isDone = currentState.explored.has(repo.full_name);
      const desc = currentState.locale === "tr" ? repo.desc_tr : repo.desc_en;

      const chip = el(
        "button",
        {
          type: "button",
          "data-repo": repo.full_name,
          class: [
            "skill-chip inline-flex items-center gap-1.5 sm:gap-2 px-2.5 py-1.5 sm:px-3 sm:py-[7px] text-left cursor-pointer",
            hasNote ? "skill-chip-noted" : "",
          ]
            .filter(Boolean)
            .join(" "),
        },
        [
          isDone
            ? el("span", { class: "text-[11px] font-mono text-[var(--accent)]" }, [
                el("span", { "aria-hidden": "true" }, ["✓"]),
                el("span", { class: "sr-only" }, [`${t.exploredDone}: `]),
              ])
            : null,
          el(
            "span",
            {
              class: [
                "text-[12.5px] sm:text-[13.5px] font-medium tracking-[-0.01em]",
                repo.archived ? "text-[var(--muted)] line-through decoration-[var(--border)]" : "text-[var(--ink)]",
              ].join(" "),
            },
            [repo.name]
          ),
          el(
            "span",
            { class: "text-[11px] sm:text-[11.5px] font-mono text-[var(--muted)] tabular-nums" },
            [formatCompact(repo.stars, currentState.locale)]
          ),
          repo.archived
            ? el(
                "span",
                { class: "text-[10px] font-mono text-[var(--muted)] sr-only" },
                [`(${t.archivedBadge})`]
              )
            : null,
          hasNote
            ? el("span", {
                class: "w-1 h-1 rounded-full bg-[var(--accent)] shrink-0",
                title: t.curatorDotLegend,
                "aria-hidden": "true",
              })
            : null,
        ]
      );
      chip.addEventListener("click", () => callbacks.onOpenRepo(repo.full_name));
      chip.addEventListener("mouseenter", () => showRepoWhisper(repo.full_name, desc));
      chip.addEventListener("mouseleave", restoreWhisper);
      chip.addEventListener("focus", () => showRepoWhisper(repo.full_name, desc));
      chip.addEventListener("blur", restoreWhisper);
      chipsWrap.appendChild(chip);
    }

    defaultWhisperNodes = anyNote
      ? [
          el("span", {
            class: "w-1.5 h-1.5 rounded-full bg-[var(--accent)] shrink-0",
            "aria-hidden": "true",
          }),
          el("span", { class: "font-mono text-[11px] text-[var(--muted)]" }, [t.curatorDotLegend]),
        ]
      : [];
    restoreWhisper();

    measureLayout();
    if (announce) {
      callbacks.onStationAnnounce(`${st.title} (${idx + 1} / ${stations.length})`);
    }
  }

  function stopAnim(): void {
    if (animRaf) {
      cancelAnimationFrame(animRaf);
      animRaf = 0;
    }
    lastAnimTs = 0;
  }

  function stepOrbit(now: number): void {
    animRaf = 0;
    const dt = lastAnimTs ? Math.min(50, Math.max(4, now - lastAnimTs)) / 16.667 : 1;
    lastAnimTs = now;
    let keepGoing = false;

    if (!isDragging) {
      if (reducedMotion) {
        orbitPos = Math.round(targetPos);
        targetPos = orbitPos;
        velocity = 0;
      } else if (Math.abs(velocity) > 0.004) {
        orbitPos += velocity * dt;
        velocity *= Math.pow(0.88, dt);
        targetPos = Math.round(orbitPos + velocity * 3.5);
        keepGoing = true;
      } else {
        const diff = targetPos - orbitPos;
        if (Math.abs(diff) > 0.002) {
          orbitPos += diff * (1 - Math.pow(1 - 0.14, dt));
          keepGoing = true;
        } else {
          orbitPos = targetPos;
          velocity = 0;
        }
      }
    }

    const prevIdx = getActiveIndex();
    syncFocusDom(false, false);
    const nextIdx = getActiveIndex();
    if (!keepGoing && nextIdx !== prevIdx && stations[nextIdx]) {
      callbacks.onStationAnnounce(`${stations[nextIdx].title} (${nextIdx + 1} / ${stations.length})`);
    }
    draw();

    if (keepGoing) {
      animRaf = requestAnimationFrame(stepOrbit);
    } else {
      lastAnimTs = 0;
    }
  }

  function scheduleAnim(): void {
    if (!animRaf) {
      lastAnimTs = 0;
      animRaf = requestAnimationFrame(stepOrbit);
    }
  }

  function goStep(delta: number): void {
    velocity = 0;
    targetPos = Math.round(targetPos) + delta;
    if (reducedMotion) {
      orbitPos = targetPos;
      syncFocusDom(false, true);
      draw();
    } else {
      scheduleAnim();
    }
  }

  function goEdge(which: "first" | "last"): void {
    if (stations.length === 0) return;
    const goal = which === "first" ? 0 : stations.length - 1;
    const curIdx = getActiveIndex();
    goStep(goal - curIdx);
  }

  function draw(): void {
    if (!currentState) return;
    if (stageW < 10 || stageH < 10) measureLayout();
    if (stageW < 10 || stageH < 10) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, stageW, stageH);

    const pal = getCanvasPalette();
    const W = stageW;
    const H = stageH;
    const tiny = W < 640;
    const tablet = W >= 640 && W < 1024;
    const cx = W / 2;

    const R = tiny ? Math.max(540, W * 1.45) : tablet ? Math.max(820, W * 1.1) : Math.max(980, W * 0.88);
    const crestY = Math.max(
      tiny ? navBottom + 28 : navBottom + 48,
      H * (tiny ? 0.68 : 0.66)
    );
    const cy = crestY + R;

    // 1) Wide warm solar-amber atmospheric corona (pure radial gradient — zero ctx.filter)
    ctx.save();
    const coronaRadius = Math.min(W * 0.58, 660);
    const corona = ctx.createRadialGradient(cx, crestY + 10, 6, cx, crestY + 10, coronaRadius);
    if (pal.dark) {
      corona.addColorStop(0, "rgba(255, 246, 234, 0.44)");
      corona.addColorStop(0.11, "rgba(255, 154, 82, 0.30)");
      corona.addColorStop(0.32, "rgba(176, 62, 22, 0.12)");
      corona.addColorStop(0.65, "rgba(58, 28, 26, 0.035)");
      corona.addColorStop(1, "rgba(7, 7, 10, 0)");
    } else {
      corona.addColorStop(0, "rgba(255, 238, 214, 0.62)");
      corona.addColorStop(0.18, "rgba(196, 98, 42, 0.18)");
      corona.addColorStop(0.45, "rgba(163, 70, 20, 0.06)");
      corona.addColorStop(1, "rgba(246, 243, 237, 0)");
    }
    ctx.fillStyle = corona;
    ctx.fillRect(0, Math.max(0, crestY - coronaRadius), W, coronaRadius + 160);
    ctx.restore();

    // 2) Opaque obsidian planetary dome cleanly occluding background star dust
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    const bodyGrad = ctx.createLinearGradient(cx, crestY, cx, Math.min(H, crestY + 360));
    if (pal.dark) {
      bodyGrad.addColorStop(0, "#0a090d");
      bodyGrad.addColorStop(0.28, "#050507");
      bodyGrad.addColorStop(1, "#030305");
    } else {
      bodyGrad.addColorStop(0, "#ece7dc");
      bodyGrad.addColorStop(1, "#e2dcd0");
    }
    ctx.fillStyle = bodyGrad;
    ctx.fill();
    ctx.restore();

    // 3) Subtle astronomical hairlines & degree ticks inside planet shadow
    const rimSpan = 0.62;
    ctx.save();
    [R - 72, R - 148].forEach((rr, idx) => {
      if (rr < 100) return;
      ctx.beginPath();
      ctx.arc(cx, cy, rr, -Math.PI * 0.85, -Math.PI * 0.15);
      ctx.strokeStyle = pal.dark
        ? `rgba(245, 180, 126, ${idx === 0 ? 0.075 : 0.04})`
        : `rgba(20, 18, 22, ${idx === 0 ? 0.095 : 0.05})`;
      ctx.lineWidth = 0.8;
      ctx.setLineDash(idx === 1 ? [2, 6] : []);
      ctx.stroke();
    });
    ctx.setLineDash([]);

    // Delicate astronomical degree ticks curving inward along the visible rim arc
    const tickStep = 0.025;
    const tickMax = rimSpan * 0.96;
    const numSteps = Math.floor(tickMax / tickStep);
    ctx.lineWidth = 0.85;
    for (let k = -numSteps; k <= numSteps; k++) {
      const da = k * tickStep;
      const ang = ZENITH_ANGLE + da;
      const isMajor = Math.abs(k) % 4 === 0;
      const innerOffset = isMajor ? 8 : 4;
      const fade = Math.max(0, 1 - Math.pow(Math.abs(da) / tickMax, 1.8));
      const xOuter = cx + Math.cos(ang) * (R - 2);
      const yOuter = cy + Math.sin(ang) * (R - 2);
      const xInner = cx + Math.cos(ang) * (R - 2 - innerOffset);
      const yInner = cy + Math.sin(ang) * (R - 2 - innerOffset);
      ctx.beginPath();
      ctx.moveTo(xOuter, yOuter);
      ctx.lineTo(xInner, yInner);
      ctx.strokeStyle = pal.dark
        ? `rgba(245, 180, 126, ${(0.14 * fade).toFixed(3)})`
        : `rgba(20, 18, 22, ${(0.14 * fade).toFixed(3)})`;
      ctx.stroke();
    }
    ctx.restore();

    // 4) Safari-safe multi-pass concentric translucent solar rim (NO ctx.filter blur!)
    ctx.save();
    const makeRimGrad = (alphaScale: number) => {
      const g = ctx.createLinearGradient(cx - W * 0.45, crestY, cx + W * 0.45, crestY);
      if (pal.dark) {
        g.addColorStop(0, "rgba(176, 62, 22, 0)");
        g.addColorStop(0.2, `rgba(218, 98, 44, ${(0.34 * alphaScale).toFixed(3)})`);
        g.addColorStop(0.5, `rgba(245, 186, 134, ${(0.95 * alphaScale).toFixed(3)})`);
        g.addColorStop(0.8, `rgba(218, 98, 44, ${(0.34 * alphaScale).toFixed(3)})`);
        g.addColorStop(1, "rgba(176, 62, 22, 0)");
      } else {
        g.addColorStop(0, "rgba(163, 70, 20, 0)");
        g.addColorStop(0.5, `rgba(163, 70, 20, ${(0.82 * alphaScale).toFixed(3)})`);
        g.addColorStop(1, "rgba(163, 70, 20, 0)");
      }
      return g;
    };

    const passes = pal.dark
      ? [
          { w: 30, a: 0.1 },
          { w: 16, a: 0.18 },
          { w: 8, a: 0.34 },
          { w: 2.6, a: 0.92 },
        ]
      : [
          { w: 12, a: 0.1 },
          { w: 5, a: 0.22 },
          { w: 1.8, a: 0.85 },
        ];

    for (const p of passes) {
      ctx.beginPath();
      ctx.arc(cx, cy, R, ZENITH_ANGLE - rimSpan, ZENITH_ANGLE + rimSpan);
      ctx.strokeStyle = makeRimGrad(p.a);
      ctx.lineWidth = p.w;
      ctx.stroke();
    }

    // Incandescent razor-thin inner rim highlight
    const rimCore = ctx.createLinearGradient(cx - W * 0.36, crestY, cx + W * 0.36, crestY);
    if (pal.dark) {
      rimCore.addColorStop(0, "rgba(255, 250, 240, 0)");
      rimCore.addColorStop(0.28, "rgba(255, 224, 194, 0.45)");
      rimCore.addColorStop(0.5, "rgba(255, 252, 248, 0.99)");
      rimCore.addColorStop(0.72, "rgba(255, 224, 194, 0.45)");
      rimCore.addColorStop(1, "rgba(255, 250, 240, 0)");
    } else {
      rimCore.addColorStop(0, "rgba(255, 248, 238, 0)");
      rimCore.addColorStop(0.5, "rgba(255, 248, 238, 0.95)");
      rimCore.addColorStop(1, "rgba(255, 248, 238, 0)");
    }
    ctx.beginPath();
    ctx.arc(cx, cy, R, ZENITH_ANGLE - rimSpan * 0.9, ZENITH_ANGLE + rimSpan * 0.9);
    ctx.strokeStyle = rimCore;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();

    // 5) Crisp anamorphic 4-point optical diffraction cross-flare at zenith crest
    if (pal.dark) {
      ctx.save();
      const hLen = tiny ? 115 : 210;
      const hGrad = ctx.createLinearGradient(cx - hLen, crestY, cx + hLen, crestY);
      hGrad.addColorStop(0, "rgba(255, 244, 232, 0)");
      hGrad.addColorStop(0.35, "rgba(245, 188, 140, 0.36)");
      hGrad.addColorStop(0.5, "rgba(255, 255, 255, 0.98)");
      hGrad.addColorStop(0.65, "rgba(245, 188, 140, 0.36)");
      hGrad.addColorStop(1, "rgba(255, 244, 232, 0)");
      ctx.fillStyle = hGrad;
      ctx.fillRect(cx - hLen, crestY - 1, hLen * 2, 2);

      const vLen = tiny ? 54 : 96;
      const vGrad = ctx.createLinearGradient(cx, crestY - vLen, cx, crestY + vLen * 0.72);
      vGrad.addColorStop(0, "rgba(224, 236, 255, 0)");
      vGrad.addColorStop(0.45, "rgba(238, 245, 255, 0.42)");
      vGrad.addColorStop(0.58, "rgba(255, 255, 255, 0.97)");
      vGrad.addColorStop(0.76, "rgba(245, 198, 160, 0.25)");
      vGrad.addColorStop(1, "rgba(245, 198, 160, 0)");
      ctx.fillStyle = vGrad;
      ctx.fillRect(cx - 0.9, crestY - vLen, 1.8, vLen * 1.72);

      const core = ctx.createRadialGradient(cx, crestY, 0, cx, crestY, 26);
      core.addColorStop(0, "rgba(255, 255, 255, 1)");
      core.addColorStop(0.28, "rgba(255, 232, 210, 0.56)");
      core.addColorStop(1, "rgba(245, 174, 118, 0)");
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(cx, crestY, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      // Gentle copperplate zenith crest glint in archival light theme
      ctx.save();
      const crest = ctx.createRadialGradient(cx, crestY, 0, cx, crestY, 20);
      crest.addColorStop(0, "rgba(255, 251, 244, 0.96)");
      crest.addColorStop(0.35, "rgba(163, 70, 20, 0.26)");
      crest.addColorStop(1, "rgba(163, 70, 20, 0)");
      ctx.fillStyle = crest;
      ctx.beginPath();
      ctx.arc(cx, crestY, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 6) Horizontal upright typographic stations along the sweeping arch (zero mid-word clipping)
    hitStations = [];
    const stationArcStep = tiny ? 0.34 : tablet ? 0.28 : 0.205;
    const maxVisibleD = tiny ? 1.15 : tablet ? 1.35 : 2.35;
    const count = stations.length;
    const activeIdx = getActiveIndex();
    const t = I18N[currentState.locale];
    const hitHalfW = tiny ? Math.min(72, Math.floor((W / 3) * 0.48)) : tablet ? 90 : 96;
    const isLayers = currentState.scope === "layers";

    for (let i = 0; i < count; i++) {
      const st = stations[i];
      const dIdx = wrappedDelta(i, orbitPos, count);
      const absD = Math.abs(dIdx);
      if (absD > maxVisibleD) continue;

      const a = ZENITH_ANGLE + dIdx * stationArcStep;
      const x = cx + Math.cos(a) * R;
      const y = cy + Math.sin(a) * R;
      const isActive = i === activeIdx && Math.abs(orbitPos - Math.round(orbitPos)) < 0.35;
      const isHovered = !isActive && hoverStationIdx === i;

      // Active zenith station uses concise shortTitle on layers to avoid repeating the giant H1 above
      const rawLabel = isActive && isLayers ? st.shortTitle : st.title;
      const labelText = tiny
        ? st.shortTitle.length > 15
          ? `${st.shortTitle.slice(0, 14)}…`
          : st.shortTitle
        : rawLabel;

      ctx.save();
      ctx.font = `${isActive || isHovered ? "600" : "500"} ${tiny ? 11.5 : 13}px "Geist Variable", -apple-system, BlinkMacSystemFont, sans-serif`;
      const textW = ctx.measureText(labelText).width;
      // Skip any non-active flanking label that would clip past viewport edges
      if (!isActive && (x - textW / 2 < 10 || x + textW / 2 > W - 10)) {
        ctx.restore();
        continue;
      }

      const alpha = Math.max(0, Math.min(1, 1 - Math.pow(absD / (maxVisibleD + 0.4), 1.9)));

      // Delicate radial highlight tick for hovered flanking stations
      if (isHovered) {
        const tx = cx + Math.cos(a) * (R - 14);
        const ty = cy + Math.sin(a) * (R - 14);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(tx, ty);
        ctx.strokeStyle = pal.accent;
        ctx.lineWidth = 1.4;
        ctx.globalAlpha = 0.85;
        ctx.stroke();
      }

      // Delicate rim dot on flanking stations (and light-mode active crest)
      if (!isActive || !pal.dark) {
        ctx.globalAlpha = isHovered ? 1 : alpha * (isActive ? 0.96 : 0.7);
        ctx.beginPath();
        ctx.arc(x, y, isActive ? 3.2 : isHovered ? 3.4 : 2, 0, Math.PI * 2);
        ctx.fillStyle = isActive || isHovered ? pal.accent : pal.mid;
        ctx.fill();
      }

      const labelY = y + (tiny ? 22 : 30);
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillStyle = isActive || isHovered ? pal.ink : pal.mid;
      ctx.globalAlpha = isActive || isHovered ? 1 : alpha * (pal.dark ? 0.85 : 0.9);
      ctx.fillText(labelText, x, labelY);

      const metaStr = tiny
        ? t.repoCount(st.count)
        : isActive && isLayers
          ? `${t.repoCount(st.count)} · ★ ${formatNumber(st.stars, currentState.locale)}`
          : `${st.count} · ★ ${formatNumber(st.stars, currentState.locale)}`;
      ctx.font = `400 11px "Geist Mono Variable", ui-monospace, SFMono-Regular, Menlo, monospace`;
      ctx.fillStyle = isActive || isHovered ? pal.accent : pal.muted;
      ctx.globalAlpha = isActive || isHovered ? 0.98 : alpha * (pal.dark ? 0.78 : 0.86);
      ctx.fillText(metaStr, x, labelY + 19);
      ctx.restore();

      hitStations.push({
        station: st,
        idx: i,
        x: x - hitHalfW,
        y: y - 16,
        w: hitHalfW * 2,
        h: 72,
      });
    }
  }

  function resetDrag(): void {
    isDragging = false;
    activePointerId = null;
    canvas.classList.remove("is-dragging");
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || activePointerId !== null) return;
    isDragging = true;
    activePointerId = e.pointerId;
    velocity = 0;
    dragDist = 0;
    dragStartX = e.clientX;
    lastDragX = e.clientX;
    dragStartPos = orbitPos;
    lastDragTs = performance.now();
    canvas.classList.add("is-dragging");
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture errors on synthetic events
    }
  });

  canvas.addEventListener("pointermove", (e) => {
    if (isDragging && e.pointerId === activePointerId) {
      const dx = e.clientX - dragStartX;
      dragDist = Math.max(dragDist, Math.abs(dx));
      const now = performance.now();
      const dt = Math.max(8, now - lastDragTs);
      const stepDx = e.clientX - lastDragX;
      const pxPerStation = Math.max(150, Math.min(270, stageW * 0.19));
      orbitPos = dragStartPos - dx / pxPerStation;
      targetPos = Math.round(orbitPos);
      velocity = (-stepDx / pxPerStation) * (16 / dt) * 0.65;
      lastDragX = e.clientX;
      lastDragTs = now;
      if (hoverStationIdx !== null) hoverStationIdx = null;
      syncFocusDom(false, false);
      draw();
      return;
    }

    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const hit = hitStations.find(
      (h) => mx >= h.x && mx <= h.x + h.w && my >= h.y && my <= h.y + h.h
    );
    const nextHover = hit ? hit.idx : null;
    canvas.classList.toggle("is-hovering", nextHover !== null);
    if (nextHover !== hoverStationIdx) {
      hoverStationIdx = nextHover;
      draw();
    }
  });

  canvas.addEventListener("pointerleave", () => {
    canvas.classList.remove("is-hovering");
    if (hoverStationIdx !== null) {
      hoverStationIdx = null;
      draw();
    }
  });

  const finishDrag = (e: PointerEvent, allowClick: boolean) => {
    if (!isDragging || e.pointerId !== activePointerId) return;
    const moved = dragDist;
    resetDrag();
    try {
      if (canvas.hasPointerCapture(e.pointerId)) {
        canvas.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }

    if (allowClick && moved < 6) {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const hit = hitStations.find(
        (h) => mx >= h.x && mx <= h.x + h.w && my >= h.y && my <= h.y + h.h
      );
      if (hit) {
        const curIdx = getActiveIndex();
        const delta = wrappedDelta(hit.idx, curIdx, stations.length);
        if (delta !== 0) {
          goStep(delta);
        }
      }
      return;
    }

    if (reducedMotion) {
      orbitPos = Math.round(orbitPos);
      targetPos = orbitPos;
      velocity = 0;
      syncFocusDom(false, true);
      draw();
    } else {
      scheduleAnim();
    }
  };

  canvas.addEventListener("pointerup", (e) => finishDrag(e, true));
  canvas.addEventListener("pointercancel", (e) => finishDrag(e, false));
  canvas.addEventListener("lostpointercapture", () => {
    if (isDragging) {
      resetDrag();
      scheduleAnim();
    }
  });

  // Trackpad horizontal wheel, Shift+Wheel, and vertical wheel when page cannot scroll
  canvas.addEventListener(
    "wheel",
    (e) => {
      const canVertScroll = document.documentElement.scrollHeight > window.innerHeight + 2;
      const useHorizontal = Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.shiftKey;
      const raw = useHorizontal ? e.deltaX || e.deltaY : !canVertScroll ? e.deltaY : 0;
      if (raw === 0) return;

      e.preventDefault();
      if (useHorizontal) {
        orbitPos += raw / 240;
        targetPos = Math.round(orbitPos);
        velocity = 0;
        syncFocusDom(false, false);
        draw();
        if (wheelTimer !== null) window.clearTimeout(wheelTimer);
        wheelTimer = window.setTimeout(() => {
          wheelTimer = null;
          scheduleAnim();
        }, 120);
      } else {
        wheelAccum += raw;
        if (Math.abs(wheelAccum) >= 48) {
          goStep(wheelAccum > 0 ? 1 : -1);
          wheelAccum = 0;
        }
      }
    },
    { passive: false }
  );

  prevBtn.addEventListener("click", () => goStep(-1));
  nextBtn.addEventListener("click", () => goStep(1));

  motionQuery?.addEventListener("change", (e) => {
    reducedMotion = e.matches;
    if (reducedMotion) {
      stopAnim();
      orbitPos = Math.round(targetPos);
      targetPos = orbitPos;
      velocity = 0;
      syncFocusDom(false, false);
      draw();
    }
  });

  if (typeof window !== "undefined" && "ResizeObserver" in window) {
    const ro = new ResizeObserver(() => {
      measureLayout();
      draw();
    });
    ro.observe(stageSection);
  }

  return {
    panel,
    render(state) {
      currentState = state;
      rebuildStations(state);
      syncFocusDom(true, false);
      measureLayout();
      draw();
    },
    redraw() {
      measureLayout();
      draw();
    },
    pause() {
      stopAnim();
    },
    selectStationById(id) {
      const idx = stations.findIndex((s) => s.id === id);
      if (idx >= 0) {
        const curIdx = getActiveIndex();
        const delta = wrappedDelta(idx, curIdx, stations.length);
        goStep(delta);
      }
    },
    selectStationForRepo(fullName) {
      const idx = stations.findIndex((s) => s.repos.some((r) => r.full_name === fullName));
      if (idx >= 0) {
        const curIdx = getActiveIndex();
        const delta = wrappedDelta(idx, curIdx, stations.length);
        if (delta !== 0) goStep(delta);
      }
    },
    goStep,
    goEdge,
  };
}
