import { getCuratorNote } from "../data/field-notes";
import { formatCompact, formatNumber } from "../data/i18n";
import { LAYERS } from "../data/layers";
import {
  ZENITH_ANGLE,
  buildLayerStations,
  buildOrgStations,
  type ArchStation,
} from "../lib/arch-math";
import { clearChildren, el, svgIcon } from "../lib/dom";
import { getCanvasPalette } from "../lib/theme";
import type { AtlasDataset, Locale } from "../types/atlas";

export type ArchScope = "layers" | "orgs";

export interface AtlasViewState {
  locale: Locale;
  scope: ArchScope;
  orgFilter: string | "all";
  explored: Set<string>;
}

export interface AtlasViewCallbacks {
  onOpenRepo: (fullName: string) => void;
  onActiveStationChange: (station: ArchStation | null) => void;
}

export interface AtlasViewRefs {
  panel: HTMLElement;
  render: (state: AtlasViewState) => void;
  redraw: () => void;
  selectStationById: (id: string) => void;
}

interface HitStation {
  station: ArchStation;
  idx: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

function wrappedDelta(i: number, pos: number, count: number): number {
  let d = i - pos;
  while (d > count / 2) d -= count;
  while (d < -count / 2) d += count;
  return d;
}

function modIndex(i: number, count: number): number {
  return ((i % count) + count) % count;
}

export function createAtlasView(
  dataset: AtlasDataset,
  callbacks: AtlasViewCallbacks
): AtlasViewRefs {
  const reducedMotion =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let currentState: AtlasViewState | null = null;
  let stations: ArchStation[] = [];
  let lastScope: ArchScope | null = null;
  let lastOrgFilter: string | null = null;
  let lastRenderedKey = "";

  // Smooth continuous orbital position (float station index)
  let orbitPos = 1; // Default to Foundation & Orchestration (index 1 of 5)
  let targetPos = 1;
  let velocity = 0;
  let animRaf = 0;

  let isDragging = false;
  let dragStartX = 0;
  let dragStartPos = 0;
  let lastDragX = 0;
  let lastDragTs = 0;
  let dragDist = 0;

  let hitStations: HitStation[] = [];

  // === Centered serene focus stage (.arch-focus) ===
  const titleEl = el(
    "h1",
    {
      id: "arch-hero-title",
      class:
        "font-display text-[clamp(2.2rem,5.2vw,4.35rem)] text-[var(--ink)] text-center m-0 max-w-[900px] px-4",
    },
    ["Google Agent Atlas"]
  );

  const subEl = el(
    "p",
    {
      id: "arch-hero-sub",
      class:
        "text-[15px] sm:text-[17px] leading-[1.48] text-[var(--mid)] text-center max-w-[560px] m-0 text-balance px-4",
    },
    [""]
  );

  const chipsWrap = el("div", {
    id: "arch-skills",
    class:
      "pointer-events-auto flex items-center justify-center flex-wrap gap-2 max-w-[780px] px-4 pt-1",
  });

  // Subtle prev/next arrows sitting quietly near the horizon crest
  const prevBtn = el(
    "button",
    {
      type: "button",
      id: "arch-prev",
      "aria-label": "Previous station",
      class:
        "inline-flex items-center justify-center w-7 h-7 rounded-full border border-[var(--border)] bg-[var(--panel)] text-[var(--mid)] hover:text-[var(--ink)] hover:border-[var(--accent-border)] cursor-pointer transition-colors",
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
      "aria-label": "Next station",
      class:
        "inline-flex items-center justify-center w-7 h-7 rounded-full border border-[var(--border)] bg-[var(--panel)] text-[var(--mid)] hover:text-[var(--ink)] hover:border-[var(--accent-border)] cursor-pointer transition-colors",
    },
    [
      svgIcon(
        "0 0 24 24",
        [{ d: "m9 18 6-6-6-6", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" }],
        "w-3.5 h-3.5"
      ),
    ]
  );

  const navHint = el("span", {
    class: "text-[11px] font-mono text-[var(--muted)] tracking-wide px-1",
  });

  const navRow = el(
    "div",
    { class: "pointer-events-auto flex items-center justify-center gap-2 pt-2" },
    [prevBtn, navHint, nextBtn]
  );

  const focusStage = el(
    "div",
    {
      class:
        "arch-focus relative z-10 pointer-events-none flex flex-col items-center gap-3 pt-20 sm:pt-[15vh] pb-[215px] sm:pb-[240px]",
    },
    [titleEl, subEl, chipsWrap, navRow]
  );

  // Full-bleed photographic warm solar-eclipse horizon canvas
  const canvas = el("canvas", {
    id: "arch-stage",
    class: "absolute inset-0 w-full h-full block",
    role: "img",
    "aria-label":
      "Interactive warm solar-eclipse horizon wheel showing Google agent layers and organizations. Drag horizontally or use arrow buttons to navigate.",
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

  function rebuildStations(state: AtlasViewState): void {
    const filtered =
      state.orgFilter === "all"
        ? dataset.repos
        : dataset.repos.filter((r) => r.org === state.orgFilter);

    stations =
      state.scope === "layers"
        ? buildLayerStations(filtered, LAYERS, state.locale).filter((s) => s.count > 0)
        : buildOrgStations(filtered, dataset.orgs, state.locale);

    if (stations.length === 0) {
      stations = buildLayerStations(dataset.repos, LAYERS, state.locale);
    }

    if (state.scope !== lastScope || state.orgFilter !== lastOrgFilter) {
      lastScope = state.scope;
      lastOrgFilter = state.orgFilter;
      // Default Foundation (index 1) for Layers when unfiltered, else 0
      const startIdx =
        state.scope === "layers" && state.orgFilter === "all" && stations.length > 1 ? 1 : 0;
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

  function syncFocusDom(force = false): void {
    if (!currentState || stations.length === 0) return;
    const idx = getActiveIndex();
    const st = stations[idx];
    const key = `${currentState.locale}:${currentState.scope}:${st.id}:${currentState.explored.size}:${currentState.orgFilter}`;
    if (!force && key === lastRenderedKey) return;
    lastRenderedKey = key;

    titleEl.textContent = st.title;
    subEl.textContent = st.subtitle;

    navHint.textContent =
      currentState.locale === "tr"
        ? `${idx + 1} / ${stations.length} · sürükle`
        : `${idx + 1} / ${stations.length} · drag`;

    prevBtn.setAttribute(
      "aria-label",
      currentState.locale === "tr" ? "Önceki bölüm" : "Previous section"
    );
    nextBtn.setAttribute(
      "aria-label",
      currentState.locale === "tr" ? "Sonraki bölüm" : "Next section"
    );

    clearChildren(chipsWrap);
    for (const repo of st.repos) {
      const hasNote = getCuratorNote(repo.full_name) !== null;
      const isDone = currentState.explored.has(repo.full_name);

      const chip = el(
        "button",
        {
          type: "button",
          class:
            "skill-chip inline-flex items-center gap-2 text-left cursor-pointer",
        },
        [
          isDone
            ? el(
                "span",
                { class: "text-[11px] font-mono text-[var(--accent)]", "aria-label": "Explored" },
                ["✓"]
              )
            : null,
          el(
            "span",
            { class: "text-[13.5px] font-medium text-[var(--ink)] tracking-[-0.01em]" },
            [repo.name]
          ),
          el(
            "span",
            { class: "text-[11.5px] font-mono text-[var(--muted)] tabular-nums" },
            [formatCompact(repo.stars)]
          ),
          hasNote
            ? el(
                "span",
                {
                  class: "w-1 h-1 rounded-full bg-[var(--accent)]",
                  title: "Curator's Field Note by @hasanyahsitr",
                  "aria-hidden": "true",
                }
              )
            : null,
        ]
      );
      chip.addEventListener("click", () => callbacks.onOpenRepo(repo.full_name));
      chipsWrap.appendChild(chip);
    }

    callbacks.onActiveStationChange(st);
  }

  function stepOrbit(): void {
    animRaf = 0;
    let keepGoing = false;

    if (!isDragging) {
      if (reducedMotion) {
        orbitPos = Math.round(targetPos);
        targetPos = orbitPos;
        velocity = 0;
      } else if (Math.abs(velocity) > 0.004) {
        orbitPos += velocity;
        velocity *= 0.88;
        targetPos = Math.round(orbitPos + velocity * 3.5);
        keepGoing = true;
      } else {
        const diff = targetPos - orbitPos;
        if (Math.abs(diff) > 0.002) {
          orbitPos += diff * 0.14;
          keepGoing = true;
        } else {
          orbitPos = targetPos;
          velocity = 0;
        }
      }
    }

    syncFocusDom();
    draw();

    if (keepGoing) {
      animRaf = requestAnimationFrame(stepOrbit);
    }
  }

  function scheduleAnim(): void {
    if (!animRaf) animRaf = requestAnimationFrame(stepOrbit);
  }

  function goStep(delta: number): void {
    velocity = 0;
    targetPos = Math.round(targetPos) + delta;
    if (reducedMotion) {
      orbitPos = targetPos;
      syncFocusDom();
      draw();
    } else {
      scheduleAnim();
    }
  }

  function draw(): void {
    if (!currentState) return;
    const rect = stageSection.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = rect.width;
    const H = rect.height;
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const pal = getCanvasPalette();
    const tiny = W < 640;
    const cx = W / 2;

    // Sweeping planetary horizon matching library-2.png proportions
    const R = tiny ? Math.max(540, W * 1.45) : Math.max(980, W * 0.88);
    // Keep crest clearly below hero chips even on shorter viewports or mobile
    const navBottom = navRow.getBoundingClientRect().bottom - rect.top;
    const crestY = Math.max(tiny ? navBottom + 48 : navBottom + 78, H * (tiny ? 0.68 : 0.67));
    const cy = crestY + R;

    // 1) Wide warm solar-amber atmospheric corona bleeding above the limb
    ctx.save();
    const corona = ctx.createRadialGradient(
      cx,
      crestY + 12,
      8,
      cx,
      crestY + 12,
      Math.min(W * 0.56, 620)
    );
    if (pal.dark) {
      corona.addColorStop(0, "rgba(255, 244, 232, 0.38)");
      corona.addColorStop(0.11, "rgba(255, 162, 92, 0.30)");
      corona.addColorStop(0.32, "rgba(188, 76, 32, 0.13)");
      corona.addColorStop(0.65, "rgba(74, 34, 48, 0.04)");
      corona.addColorStop(1, "rgba(15, 11, 24, 0)");
    } else {
      corona.addColorStop(0, "rgba(180, 88, 30, 0.18)");
      corona.addColorStop(0.35, "rgba(166, 74, 23, 0.06)");
      corona.addColorStop(1, "rgba(245, 242, 236, 0)");
    }
    ctx.fillStyle = corona;
    ctx.fillRect(0, Math.max(0, crestY - 360), W, 520);
    ctx.restore();

    // 2) Pitch-dark opaque planet silhouette cleanly occluding background stars
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    const bodyGrad = ctx.createLinearGradient(cx, crestY, cx, Math.min(H, crestY + 340));
    if (pal.dark) {
      bodyGrad.addColorStop(0, "#100c18");
      bodyGrad.addColorStop(0.28, "#090710");
      bodyGrad.addColorStop(1, "#06040b");
    } else {
      bodyGrad.addColorStop(0, "#ede8de");
      bodyGrad.addColorStop(1, "#e5dfd3");
    }
    ctx.fillStyle = bodyGrad;
    ctx.fill();
    ctx.restore();

    // 3) Subtle astronomical hairlines inside the planet shadow
    ctx.save();
    [R - 72, R - 148].forEach((rr, idx) => {
      if (rr < 100) return;
      ctx.beginPath();
      ctx.arc(cx, cy, rr, -Math.PI * 0.85, -Math.PI * 0.15);
      ctx.strokeStyle = pal.dark
        ? `rgba(255, 198, 150, ${idx === 0 ? 0.075 : 0.04})`
        : `rgba(20, 17, 26, ${idx === 0 ? 0.08 : 0.045})`;
      ctx.lineWidth = 0.8;
      ctx.setLineDash(idx === 1 ? [2, 6] : []);
      ctx.stroke();
    });
    ctx.setLineDash([]);
    ctx.restore();

    // 4) Photorealistic multi-pass warm solar-eclipse rim (like library-2.png)
    const rimSpan = 0.62;
    ctx.save();
    // Soft amber outer bloom
    const rimGradOuter = ctx.createLinearGradient(cx - W * 0.45, crestY, cx + W * 0.45, crestY);
    if (pal.dark) {
      rimGradOuter.addColorStop(0, "rgba(180, 74, 32, 0)");
      rimGradOuter.addColorStop(0.22, "rgba(218, 98, 44, 0.35)");
      rimGradOuter.addColorStop(0.5, "rgba(255, 196, 140, 0.92)");
      rimGradOuter.addColorStop(0.78, "rgba(218, 98, 44, 0.35)");
      rimGradOuter.addColorStop(1, "rgba(180, 74, 32, 0)");
    } else {
      rimGradOuter.addColorStop(0, "rgba(166, 74, 23, 0)");
      rimGradOuter.addColorStop(0.5, "rgba(166, 74, 23, 0.45)");
      rimGradOuter.addColorStop(1, "rgba(166, 74, 23, 0)");
    }
    ctx.beginPath();
    ctx.arc(cx, cy, R, ZENITH_ANGLE - rimSpan, ZENITH_ANGLE + rimSpan);
    ctx.strokeStyle = rimGradOuter;
    ctx.lineWidth = pal.dark ? 11 : 5;
    ctx.filter = pal.dark ? "blur(8px)" : "blur(4px)";
    ctx.stroke();
    ctx.filter = "none";

    // Mid warm peach limb
    ctx.beginPath();
    ctx.arc(cx, cy, R, ZENITH_ANGLE - rimSpan, ZENITH_ANGLE + rimSpan);
    ctx.strokeStyle = rimGradOuter;
    ctx.lineWidth = pal.dark ? 2.4 : 1.6;
    ctx.stroke();

    // Incandescent razor-thin white-gold inner edge
    const rimCore = ctx.createLinearGradient(cx - W * 0.36, crestY, cx + W * 0.36, crestY);
    if (pal.dark) {
      rimCore.addColorStop(0, "rgba(255, 250, 240, 0)");
      rimCore.addColorStop(0.28, "rgba(255, 224, 194, 0.42)");
      rimCore.addColorStop(0.5, "rgba(255, 252, 248, 0.98)");
      rimCore.addColorStop(0.72, "rgba(255, 224, 194, 0.42)");
      rimCore.addColorStop(1, "rgba(255, 250, 240, 0)");
    } else {
      rimCore.addColorStop(0, "rgba(166, 74, 23, 0)");
      rimCore.addColorStop(0.5, "rgba(166, 74, 23, 0.9)");
      rimCore.addColorStop(1, "rgba(166, 74, 23, 0)");
    }
    ctx.beginPath();
    ctx.arc(cx, cy, R, ZENITH_ANGLE - rimSpan * 0.9, ZENITH_ANGLE + rimSpan * 0.9);
    ctx.strokeStyle = rimCore;
    ctx.lineWidth = 1.25;
    ctx.stroke();
    ctx.restore();

    // 5) Crisp anamorphic 4-point cross star flare at the zenith crest (dark mode)
    if (pal.dark) {
      ctx.save();
      // Horizontal thin light streak
      const hLen = tiny ? 105 : 190;
      const hGrad = ctx.createLinearGradient(cx - hLen, crestY, cx + hLen, crestY);
      hGrad.addColorStop(0, "rgba(255, 244, 232, 0)");
      hGrad.addColorStop(0.35, "rgba(255, 200, 152, 0.35)");
      hGrad.addColorStop(0.5, "rgba(255, 255, 255, 0.98)");
      hGrad.addColorStop(0.65, "rgba(255, 200, 152, 0.35)");
      hGrad.addColorStop(1, "rgba(255, 244, 232, 0)");
      ctx.fillStyle = hGrad;
      ctx.fillRect(cx - hLen, crestY - 1, hLen * 2, 2);

      // Vertical fine diffraction spike
      const vLen = tiny ? 48 : 82;
      const vGrad = ctx.createLinearGradient(cx, crestY - vLen, cx, crestY + vLen * 0.72);
      vGrad.addColorStop(0, "rgba(218, 232, 255, 0)");
      vGrad.addColorStop(0.48, "rgba(235, 244, 255, 0.35)");
      vGrad.addColorStop(0.58, "rgba(255, 255, 255, 0.95)");
      vGrad.addColorStop(0.75, "rgba(255, 214, 180, 0.25)");
      vGrad.addColorStop(1, "rgba(255, 214, 180, 0)");
      ctx.fillStyle = vGrad;
      ctx.fillRect(cx - 0.9, crestY - vLen, 1.8, vLen * 1.72);

      // Tight white core bloom
      const core = ctx.createRadialGradient(cx, crestY, 0, cx, crestY, 26);
      core.addColorStop(0, "rgba(255, 255, 255, 1)");
      core.addColorStop(0.28, "rgba(255, 232, 210, 0.55)");
      core.addColorStop(1, "rgba(255, 180, 120, 0)");
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(cx, crestY, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 6) Horizontal upright typographic stations along the sweeping arch
    hitStations = [];
    const stationArcStep = tiny ? 0.29 : 0.205;
    const count = stations.length;
    const activeIdx = getActiveIndex();

    for (let i = 0; i < count; i++) {
      const st = stations[i];
      const dIdx = wrappedDelta(i, orbitPos, count);
      const a = ZENITH_ANGLE + dIdx * stationArcStep;
      const absD = Math.abs(dIdx);
      if (absD > (tiny ? 1.5 : 2.8)) continue;

      const x = cx + Math.cos(a) * R;
      const y = cy + Math.sin(a) * R;
      if (x < -90 || x > W + 90) continue;

      const isActive = i === activeIdx && Math.abs(orbitPos - Math.round(orbitPos)) < 0.35;
      const alpha = Math.max(0, Math.min(1, 1 - Math.pow(absD / (tiny ? 1.55 : 2.85), 1.65)));

      // Delicate vertical tick mark on the rim
      ctx.save();
      ctx.globalAlpha = alpha * (isActive ? 1 : 0.55);
      ctx.beginPath();
      ctx.arc(x, y, isActive ? 3.2 : 2, 0, Math.PI * 2);
      ctx.fillStyle = isActive ? (pal.dark ? "#fffaf2" : pal.accent) : pal.mid;
      ctx.fill();

      // Upright horizontal label placed calmly below the rim inside the planet shadow
      const labelY = y + (tiny ? 24 : 30);
      ctx.textAlign = "center";
      ctx.textBaseline = "top";

      const shortTitle = tiny
        ? st.shortTitle.length > 16
          ? `${st.shortTitle.slice(0, 15)}…`
          : st.shortTitle
        : st.title;
      ctx.font = `${isActive ? "550" : "450"} ${tiny ? 12 : 13.5}px -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", sans-serif`;
      ctx.fillStyle = isActive ? pal.ink : pal.mid;
      ctx.globalAlpha = alpha * (isActive ? 1 : 0.72);
      ctx.fillText(shortTitle, x, labelY);

      const metaStr = `${st.count} · ★ ${formatNumber(st.stars, currentState.locale)}`;
      ctx.font = `400 11px ui-monospace, SFMono-Regular, Menlo, monospace`;
      ctx.fillStyle = isActive ? pal.accent : pal.muted;
      ctx.globalAlpha = alpha * (isActive ? 0.94 : 0.56);
      ctx.fillText(tiny ? `${st.count} repos` : metaStr, x, labelY + 19);
      ctx.restore();

      hitStations.push({
        station: st,
        idx: i,
        x: x - 88,
        y: y - 16,
        w: 176,
        h: 72,
      });
    }
  }

  // Pointer drag interactions
  canvas.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    isDragging = true;
    velocity = 0;
    dragDist = 0;
    dragStartX = e.clientX;
    lastDragX = e.clientX;
    dragStartPos = orbitPos;
    lastDragTs = performance.now();
    canvas.classList.add("is-dragging");
    canvas.setPointerCapture(e.pointerId);
  });

  canvas.addEventListener("pointermove", (e) => {
    if (isDragging) {
      const dx = e.clientX - dragStartX;
      dragDist = Math.max(dragDist, Math.abs(dx));
      const now = performance.now();
      const dt = Math.max(8, now - lastDragTs);
      const stepDx = e.clientX - lastDragX;
      const pxPerStation = Math.max(165, Math.min(270, window.innerWidth * 0.19));
      orbitPos = dragStartPos - dx / pxPerStation;
      targetPos = Math.round(orbitPos);
      velocity = (-stepDx / pxPerStation) * (16 / dt) * 0.65;
      lastDragX = e.clientX;
      lastDragTs = now;
      syncFocusDom();
      draw();
      return;
    }

    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const over = hitStations.some(
      (h) => mx >= h.x && mx <= h.x + h.w && my >= h.y && my <= h.y + h.h
    );
    canvas.classList.toggle("is-hovering", over);
  });

  function finishDrag(e: PointerEvent): void {
    if (!isDragging) return;
    isDragging = false;
    canvas.classList.remove("is-dragging");
    if (canvas.hasPointerCapture(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId);
    }

    if (dragDist < 6) {
      velocity = 0;
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const hit = hitStations.find(
        (h) => mx >= h.x && mx <= h.x + h.w && my >= h.y && my <= h.y + h.h
      );
      if (hit) {
        const d = wrappedDelta(hit.idx, orbitPos, stations.length);
        targetPos = orbitPos + d;
        if (reducedMotion) {
          orbitPos = Math.round(targetPos);
          syncFocusDom();
          draw();
        } else {
          scheduleAnim();
        }
      }
      return;
    }

    targetPos = Math.round(orbitPos + velocity * 3.5);
    scheduleAnim();
  }

  canvas.addEventListener("pointerup", finishDrag);
  canvas.addEventListener("pointercancel", finishDrag);
  canvas.addEventListener("wheel", (e) => {
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.shiftKey) {
      e.preventDefault();
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      velocity = 0;
      orbitPos += delta * 0.0028;
      targetPos = Math.round(orbitPos);
      syncFocusDom();
      scheduleAnim();
    }
  }, { passive: false });

  prevBtn.addEventListener("click", () => goStep(-1));
  nextBtn.addEventListener("click", () => goStep(1));

  if (typeof window !== "undefined" && "ResizeObserver" in window) {
    const ro = new ResizeObserver(() => draw());
    ro.observe(stageSection);
  }

  return {
    panel,
    render(state) {
      currentState = state;
      rebuildStations(state);
      syncFocusDom(true);
      requestAnimationFrame(draw);
    },
    redraw: draw,
    selectStationById(id) {
      const idx = stations.findIndex((s) => s.id === id);
      if (idx >= 0) {
        const d = wrappedDelta(idx, orbitPos, stations.length);
        targetPos = orbitPos + d;
        if (reducedMotion) {
          orbitPos = targetPos;
          syncFocusDom(true);
          draw();
        } else {
          scheduleAnim();
        }
      }
    },
  };
}
