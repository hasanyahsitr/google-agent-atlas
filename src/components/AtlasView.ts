import { I18N, daysSince, formatCompact, formatNumber } from "../data/i18n";
import { LAYERS, LAYER_MAP } from "../data/layers";
import {
  ZENITH_ANGLE,
  computeArchLayout,
  edgeFadeAlpha,
  getApexLayer,
  rotationForLayer,
  shortestAngleDelta,
} from "../lib/arch-math";
import { filterRepos, type AtlasIndex } from "../lib/atlas-index";
import { clearChildren, el, initials, svgIcon } from "../lib/dom";
import { getCanvasPalette, parseRgb, withAlpha } from "../lib/theme";
import type { BuilderSummary, ChordMode, LayerId, Locale, RepoRecord } from "../types/atlas";

interface HitRepo {
  repo: RepoRecord;
  x: number;
  y: number;
  r: number;
}

interface HitBuilder {
  builder: BuilderSummary;
  x: number;
  y: number;
  r: number;
}

export interface AtlasViewState {
  locale: Locale;
  layer: LayerId | "all";
  org: string | "all";
  chordMode: ChordMode;
  pinnedBuilder: string | null;
}

export interface AtlasViewCallbacks {
  onSelectLayer: (layer: LayerId | "all") => void;
  onOpenRepo: (fullName: string) => void;
  onPinBuilder: (login: string | null) => void;
  onCycleChordMode: () => void;
  onShowTooltip: (x: number, y: number, content: Node[]) => void;
  onHideTooltip: () => void;
}

export interface AtlasViewRefs {
  panel: HTMLElement;
  render: (state: AtlasViewState) => void;
  redraw: () => void;
}

const SPARKLE_PATH =
  "M12 1.5C12.7 7.6 16.4 11.3 22.5 12C16.4 12.7 12.7 16.4 12 22.5C11.3 16.4 7.6 12.7 1.5 12C7.6 11.3 11.3 7.6 12 1.5Z";

export function createAtlasView(index: AtlasIndex, callbacks: AtlasViewCallbacks): AtlasViewRefs {
  const layout = computeArchLayout(index.dataset.repos, LAYERS, 0.09);
  const reducedMotion =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Center initial view cleanly on the Foundation & Orchestration crest (flagship repos)
  let rotationRad = rotationForLayer("foundation", layout.layerArcs);
  let targetRotationRad = rotationRad;
  let velocity = 0;
  let animRaf = 0;

  // Drag tracking
  let isDragging = false;
  let dragStartX = 0;
  let dragStartRot = 0;
  let lastDragX = 0;
  let lastDragTs = 0;
  let dragDistance = 0;

  let currentState: AtlasViewState | null = null;
  let hoverNode: { type: "repo" | "builder"; id: string } | null = null;
  let hitRepos: HitRepo[] = [];
  let hitBuilders: HitBuilder[] = [];
  let lastLayerPillKey = "";

  // DOM: Top-center floating cosmic hero (.arch-focus)
  const bylineBadge = el(
    "a",
    {
      href: "https://github.com/hasanyahsitr",
      target: "_blank",
      rel: "noopener noreferrer",
      class:
        "pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono text-[var(--mid)] glass-hud hover:border-[var(--primary)] hover:text-[var(--ink)] transition-colors",
    },
    [
      svgIcon(
        "0 0 24 24",
        [{ d: SPARKLE_PATH, fill: "currentColor" }],
        "w-3 h-3 text-[var(--primary)]"
      ),
      el("span", {}, ["GOOGLE AGENT ATLAS · @hasanyahsitr"]),
    ]
  );

  const heroTitle = el(
    "h1",
    {
      id: "arch-hero-title",
      class:
        "font-display text-[clamp(2.25rem,5vw,4.35rem)] text-[var(--ink)] text-center m-0 px-2",
    },
    [I18N.en.heroTitle]
  );

  const heroSubtitle = el(
    "p",
    {
      id: "arch-hero-sub",
      class:
        "text-sm sm:text-base leading-relaxed text-[var(--mid)] text-center max-w-[540px] m-0 text-balance px-2",
    },
    [I18N.en.heroSubtitle]
  );

  const layerPillsWrap = el("div", {
    id: "arch-layer-pills",
    class:
      "pointer-events-auto flex items-center justify-center flex-wrap gap-1.5 max-w-3xl px-2",
  });

  const quickReposWrap = el("div", {
    id: "arch-quick-repos",
    class:
      "pointer-events-auto flex items-center justify-center flex-wrap gap-1.5 max-w-3xl px-2",
  });

  const rotLeftBtn = el(
    "button",
    {
      type: "button",
      id: "arch-rot-left",
      class:
        "inline-flex items-center justify-center w-7 h-7 rounded-full glass-hud text-[var(--mid)] hover:text-[var(--ink)] hover:border-[var(--primary)] cursor-pointer transition-colors",
    },
    [
      svgIcon(
        "0 0 24 24",
        [{ d: "m15 18-6-6 6-6", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" }],
        "w-3.5 h-3.5"
      ),
    ]
  );

  const rotRightBtn = el(
    "button",
    {
      type: "button",
      id: "arch-rot-right",
      class:
        "inline-flex items-center justify-center w-7 h-7 rounded-full glass-hud text-[var(--mid)] hover:text-[var(--ink)] hover:border-[var(--primary)] cursor-pointer transition-colors",
    },
    [
      svgIcon(
        "0 0 24 24",
        [{ d: "m9 18 6-6-6-6", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" }],
        "w-3.5 h-3.5"
      ),
    ]
  );

  const modeBtn = el("button", {
    type: "button",
    id: "toggle-chord-mode",
    class:
      "px-2.5 h-7 text-xs font-medium rounded-full glass-hud text-[var(--ink)] hover:border-[var(--primary)] cursor-pointer transition-colors",
  });

  const clearPinBtn = el("button", {
    type: "button",
    id: "clear-pin-btn",
    hidden: true,
    class:
      "px-2.5 h-7 text-xs font-medium rounded-full border border-[var(--primary)] bg-[var(--official-bg)] text-[var(--primary)] cursor-pointer transition-colors",
  });

  const dragHint = el("span", {
    class: "text-xs font-mono text-[var(--muted)] px-1 hidden sm:inline",
  });

  const controlsBar = el(
    "div",
    { class: "pointer-events-auto flex items-center justify-center flex-wrap gap-1.5" },
    [rotLeftBtn, dragHint, rotRightBtn, modeBtn, clearPinBtn]
  );

  const focusHero = el(
    "div",
    {
      class:
        "arch-focus relative z-10 pointer-events-none flex flex-col items-center gap-3 pt-16 sm:pt-20 pb-2 px-3",
    },
    [bylineBadge, heroTitle, heroSubtitle, layerPillsWrap, quickReposWrap, controlsBar]
  );

  // Full-bleed interactive glowing horizon canvas
  const canvas = el("canvas", {
    id: "arch-stage",
    class: "absolute inset-0 w-full h-full block",
    role: "img",
    "aria-label":
      "Interactive glowing cosmic half-arch mapping 44 official Google AI agent repositories across 5 architectural layers and top human builders. Drag horizontally or use arrow buttons to rotate.",
  }) as HTMLCanvasElement;

  const pinnedBadge = el("div", {
    id: "pinned-badge",
    hidden: true,
    class:
      "hidden sm:block absolute left-1/2 -translate-x-1/2 bottom-16 z-10 text-xs font-mono px-3 py-1 rounded-full glass-hud border-[var(--primary)] text-[var(--ink)] pointer-events-none",
  });

  const stageSection = el(
    "div",
    {
      id: "arch-stage-wrap",
      class: "relative w-full min-h-[720px] sm:min-h-[100dvh] overflow-x-clip flex flex-col",
    },
    [canvas, focusHero, pinnedBadge]
  );

  // Mobile companion frosted directory (<640px)
  const mobileList = el("div", {
    id: "mobile-atlas-list",
    class: "sm:hidden relative z-10 px-3 pb-10 space-y-3 -mt-6",
  });

  const panel = el(
    "section",
    {
      id: "panel-atlas",
      role: "tabpanel",
      "aria-labelledby": "tab-atlas",
      tabindex: "0",
      class: "relative",
    },
    [stageSection, mobileList]
  );

  function scheduleAnim(): void {
    if (animRaf) return;
    const step = () => {
      animRaf = 0;
      let keepGoing = false;

      if (!isDragging) {
        const delta = targetRotationRad - rotationRad;
        if (reducedMotion) {
          rotationRad = targetRotationRad;
          velocity = 0;
        } else if (Math.abs(velocity) > 0.00018) {
          rotationRad += velocity;
          targetRotationRad = rotationRad;
          velocity *= 0.92;
          keepGoing = true;
        } else if (Math.abs(delta) > 0.0006) {
          rotationRad += delta * 0.14;
          keepGoing = true;
        } else {
          rotationRad = targetRotationRad;
          velocity = 0;
        }
      }

      draw();
      if (keepGoing) {
        animRaf = requestAnimationFrame(step);
      }
    };
    animRaf = requestAnimationFrame(step);
  }

  function rotateBy(deltaRad: number): void {
    velocity = 0;
    targetRotationRad += deltaRad;
    if (reducedMotion) {
      rotationRad = targetRotationRad;
      draw();
    } else {
      scheduleAnim();
    }
  }

  function rotateToLayer(layerId: LayerId): void {
    const dest = rotationForLayer(layerId, layout.layerArcs);
    const delta = shortestAngleDelta(rotationRad, dest);
    velocity = 0;
    targetRotationRad = rotationRad + delta;
    if (reducedMotion) {
      rotationRad = targetRotationRad;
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
    const compact = W < 960;

    // Monumental bottom planetary horizon geometry
    const cx = W / 2;
    const R = tiny
      ? Math.max(380, W * 1.15)
      : Math.max(580, Math.min(W * 0.66, H * 1.05));
    const crestY = tiny ? Math.max(538, H * 0.76) : Math.max(465, H * 0.65);
    const cy = crestY + R;

    const { layer: activeLayer, org: activeOrg, chordMode, pinnedBuilder } = currentState;
    const apexLayerArc =
      activeLayer !== "all"
        ? layout.layerArcs.find((a) => a.layer.id === activeLayer) ?? getApexLayer(rotationRad, layout.layerArcs)
        : getApexLayer(rotationRad, layout.layerArcs);
    const auraColor = apexLayerArc
      ? pal.layerColors[apexLayerArc.layer.id] ?? pal.primary
      : pal.primary;
    const [ar, ag, ab] = parseRgb(auraColor);

    // 1) Luminous planetary horizon bloom right behind crest
    ctx.save();
    const outerGlow = ctx.createRadialGradient(cx, crestY, 8, cx, crestY, Math.min(W * 0.65, 580));
    if (pal.dark) {
      outerGlow.addColorStop(0, `rgba(255, 250, 255, 0.36)`);
      outerGlow.addColorStop(0.08, `rgba(${ar}, ${ag}, ${ab}, 0.34)`);
      outerGlow.addColorStop(0.32, `rgba(${ar}, ${ag}, ${ab}, 0.14)`);
      outerGlow.addColorStop(1, `rgba(${ar}, ${ag}, ${ab}, 0)`);
    } else {
      outerGlow.addColorStop(0, `rgba(${ar}, ${ag}, ${ab}, 0.24)`);
      outerGlow.addColorStop(0.35, `rgba(${ar}, ${ag}, ${ab}, 0.08)`);
      outerGlow.addColorStop(1, `rgba(${ar}, ${ag}, ${ab}, 0)`);
    }
    ctx.fillStyle = outerGlow;
    ctx.fillRect(0, Math.max(0, crestY - 400), W, 620);
    ctx.restore();

    // 2) Dark planetary dome fill beneath the luminous horizon crest
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    const domeGrad = ctx.createLinearGradient(cx, crestY, cx, Math.min(H, crestY + 340));
    if (pal.dark) {
      domeGrad.addColorStop(0, `rgba(${Math.round(ar * 0.18 + 10)}, ${Math.round(ag * 0.18 + 10)}, ${Math.round(ab * 0.18 + 20)}, 0.88)`);
      domeGrad.addColorStop(0.38, "rgba(11, 9, 20, 0.96)");
      domeGrad.addColorStop(1, "rgba(8, 7, 15, 0.99)");
    } else {
      domeGrad.addColorStop(0, `rgba(${ar}, ${ag}, ${ab}, 0.09)`);
      domeGrad.addColorStop(0.5, "rgba(246, 244, 239, 0.92)");
      domeGrad.addColorStop(1, "rgba(240, 237, 230, 0.98)");
    }
    ctx.fillStyle = domeGrad;
    ctx.fill();
    ctx.restore();

    // 3) Concentric subtle inner orbital rings inside the dome
    const builderR = tiny ? R - 64 : R - 96;
    ctx.save();
    [R - 52, builderR, R - 165].forEach((rr, idx) => {
      if (rr < 80) return;
      ctx.beginPath();
      ctx.arc(cx, cy, rr, -Math.PI, 0);
      ctx.strokeStyle = pal.ring;
      ctx.lineWidth = idx === 1 ? 1 : 0.75;
      ctx.setLineDash(idx === 1 ? [3, 5] : []);
      ctx.stroke();
    });
    ctx.setLineDash([]);
    ctx.restore();

    // 4) Luminous razor-sharp rim arc & colored layer bracket arcs
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R, -Math.PI * 0.92, -Math.PI * 0.08);
    ctx.strokeStyle = pal.dark ? `rgba(${ar}, ${ag}, ${ab}, 0.35)` : `rgba(${ar}, ${ag}, ${ab}, 0.25)`;
    ctx.lineWidth = pal.dark ? 10 : 6;
    ctx.filter = pal.dark ? "blur(7px)" : "blur(4px)";
    ctx.stroke();
    ctx.filter = "none";

    ctx.beginPath();
    ctx.arc(cx, cy, R, -Math.PI * 0.92, -Math.PI * 0.08);
    ctx.strokeStyle = pal.dark ? "rgba(247, 248, 255, 0.42)" : "rgba(22, 26, 34, 0.14)";
    ctx.lineWidth = 1.25;
    ctx.stroke();
    ctx.restore();

    const inFilter = (repo: RepoRecord) =>
      (activeLayer === "all" || repo.layer === activeLayer) &&
      (activeOrg === "all" || repo.org === activeOrg);

    // Draw individual layer arcs slightly above the rim
    for (const arc of layout.layerArcs) {
      const sA = arc.startAngle + rotationRad;
      const eA = arc.endAngle + rotationRad;
      const midA = arc.midAngle + rotationRad;
      const fade = Math.max(edgeFadeAlpha(sA, Math.PI * 0.42), edgeFadeAlpha(midA, Math.PI * 0.42), edgeFadeAlpha(eA, Math.PI * 0.42));
      if (fade < 0.04) continue;
      const color = pal.layerColors[arc.layer.id] ?? pal.primary;
      const isFocusedLayer = activeLayer === "all" || activeLayer === arc.layer.id;

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, R, sA, eA);
      ctx.strokeStyle = color;
      ctx.lineWidth = isFocusedLayer ? 3.5 : 2;
      ctx.globalAlpha = fade * (isFocusedLayer ? 0.95 : 0.24);
      ctx.lineCap = "round";
      ctx.stroke();
      ctx.restore();
    }

    // Zenith apex sparkle flare
    ctx.save();
    const flare = ctx.createRadialGradient(cx, crestY, 0, cx, crestY, 44);
    flare.addColorStop(0, pal.dark ? "rgba(255, 255, 255, 0.95)" : withAlpha(auraColor, 0.7));
    flare.addColorStop(0.28, withAlpha(auraColor, pal.dark ? 0.55 : 0.28));
    flare.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = flare;
    ctx.beginPath();
    ctx.arc(cx, crestY, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Compute visible screen coordinates for all repos
    const halfSpan = tiny ? Math.PI * 0.26 : compact ? Math.PI * 0.34 : Math.PI * 0.38;
    const screenRepoMap = new Map<string, { node: (typeof layout.nodes)[number]; x: number; y: number; a: number; fade: number; nodeR: number; color: string }>();

    for (const node of layout.nodes) {
      const a = node.baseAngle + rotationRad;
      const dist = Math.abs(shortestAngleDelta(a, ZENITH_ANGLE));
      const fade = edgeFadeAlpha(a, halfSpan);
      const x = cx + Math.cos(a) * R;
      const y = cy + Math.sin(a) * R;
      const baseR = Math.max(4, Math.min(9.5, Math.log10(Math.max(node.repo.stars, 10)) * 1.9));
      const zenithBoost = dist < 0.2 ? 1 + (0.2 - dist) * 1.4 : 1;
      const color = pal.layerColors[node.layerId] ?? pal.primary;
      screenRepoMap.set(node.repo.full_name, {
        node,
        x,
        y,
        a,
        fade,
        nodeR: baseR * zenithBoost,
        color,
      });
    }

    // Place top 18 human builders along the visible inner arc beneath the crest
    const builderHalfSpan = tiny ? Math.PI * 0.14 : Math.PI * 0.16;
    const builderScreenMap = new Map<string, { builder: BuilderSummary; x: number; y: number; a: number; fade: number; r: number }>();
    const bCount = index.topBuilders.length;
    index.topBuilders.forEach((builder, i) => {
      const frac = bCount > 1 ? i / (bCount - 1) - 0.5 : 0;
      const a = ZENITH_ANGLE + frac * builderHalfSpan * 2;
      const x = cx + Math.cos(a) * builderR;
      const y = cy + Math.sin(a) * builderR;
      builderScreenMap.set(builder.login, {
        builder,
        x,
        y,
        a,
        fade: 1 - Math.abs(frac) * 0.45,
        r: tiny ? 8 : 11,
      });
    });

    // Determine active highlight focus
    const focus = hoverNode ?? (pinnedBuilder ? { type: "builder" as const, id: pinnedBuilder } : null);
    const hasFocus = focus !== null;
    const activeRepos = new Set<string>();
    const activeBuilders = new Set<string>();

    if (focus?.type === "repo") {
      activeRepos.add(focus.id);
      index.archAdj.get(focus.id)?.forEach((id) => activeRepos.add(id));
      for (const b of index.topBuilders) {
        if (b.repos.includes(focus.id)) activeBuilders.add(b.login);
      }
    } else if (focus?.type === "builder") {
      activeBuilders.add(focus.id);
      index.builderMap.get(focus.id)?.repos.forEach((id) => activeRepos.add(id));
    }

    // 5) Cross-layer architecture chords sweeping gracefully inside the planetary dome
    if (chordMode === "both" || chordMode === "arch") {
      for (const [aId, bId] of index.dataset.ensemble_links) {
        const a = screenRepoMap.get(aId);
        const b = screenRepoMap.get(bId);
        if (!a || !b) continue;
        const vis = Math.min(a.fade, b.fade);
        if (vis < 0.05) continue;
        const isHl = focus?.type === "repo" && (aId === focus.id || bId === focus.id);
        const bothMatched = inFilter(a.node.repo) && inFilter(b.node.repo);

        // Pull chord downward inside the dark dome
        const midX = (a.x + b.x) / 2;
        const midY = (a.y + b.y) / 2;
        const pull = Math.min(180, Math.hypot(b.x - a.x, b.y - a.y) * 0.34 + 34);
        const ctrlX = midX + (cx - midX) * 0.16;
        const ctrlY = midY + pull;

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.quadraticCurveTo(ctrlX, ctrlY, b.x, b.y);
        if (hasFocus) {
          ctx.strokeStyle = isHl ? a.color : pal.dimChord;
          ctx.globalAlpha = isHl ? Math.min(1, vis * 1.15) : vis * 0.18;
          ctx.lineWidth = isHl ? 2.2 : 0.7;
        } else {
          ctx.strokeStyle = bothMatched ? a.color : pal.dimChord;
          ctx.globalAlpha = bothMatched ? vis * (pal.dark ? 0.34 : 0.25) : vis * 0.1;
          ctx.lineWidth = bothMatched ? 1.15 : 0.65;
        }
        ctx.stroke();
        ctx.restore();
      }
    }

    // 6) Builder -> Repo chords
    if (chordMode === "both" || chordMode === "contrib") {
      for (const bp of builderScreenMap.values()) {
        for (const rId of bp.builder.repos) {
          const rp = screenRepoMap.get(rId);
          if (!rp || rp.fade < 0.06) continue;
          const isHl =
            (focus?.type === "builder" && bp.builder.login === focus.id) ||
            (focus?.type === "repo" && rId === focus.id);
          if (hasFocus && !isHl) continue;

          ctx.save();
          ctx.beginPath();
          ctx.moveTo(bp.x, bp.y);
          ctx.quadraticCurveTo((bp.x + rp.x) / 2, Math.min(bp.y, rp.y) + 26, rp.x, rp.y);
          ctx.strokeStyle = rp.color;
          ctx.globalAlpha = isHl ? 0.9 : rp.fade * (pal.dark ? 0.16 : 0.12);
          ctx.lineWidth = isHl ? 1.9 : 0.8;
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    // 7) Draw luminous repo nodes & crisp radiating outward labels
    hitRepos = [];
    const labelStride = tiny ? 3 : compact ? 2 : 1;
    let visibleIdx = 0;

    for (const rp of screenRepoMap.values()) {
      if (rp.fade < 0.03) continue;
      visibleIdx++;
      const matched = inFilter(rp.node.repo);
      const isPrimary = focus?.type === "repo" && focus.id === rp.node.repo.full_name;
      const isConnected = hasFocus && activeRepos.has(rp.node.repo.full_name);
      const bright = hasFocus ? isConnected : matched;

      // Node glow halo
      if (bright && (pal.dark || isPrimary)) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.nodeR + (isPrimary ? 10 : 5), 0, Math.PI * 2);
        ctx.fillStyle = withAlpha(rp.color, isPrimary ? 0.38 : 0.2);
        ctx.globalAlpha = rp.fade;
        ctx.fill();
        ctx.restore();
      }

      // Node core
      ctx.save();
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, isPrimary ? rp.nodeR + 2 : rp.nodeR, 0, Math.PI * 2);
      ctx.fillStyle = bright ? rp.color : pal.border;
      ctx.globalAlpha = rp.fade * (bright ? 1 : 0.32);
      ctx.fill();
      if (isPrimary || isConnected) {
        ctx.lineWidth = isPrimary ? 2.2 : 1.25;
        ctx.strokeStyle = pal.dark ? "#ffffff" : pal.ink;
        ctx.stroke();
      }
      ctx.restore();

      hitRepos.push({ repo: rp.node.repo, x: rp.x, y: rp.y, r: Math.max(rp.nodeR + 8, 15) });

      // Radiating outward label along the horizon normal
      const showLabel =
        isPrimary ||
        isConnected ||
        (rp.fade > 0.22 && (visibleIdx % labelStride === 0 || rp.node.repo.stars > 18000));
      if (showLabel) {
        const labelOffset = rp.nodeR + 11;
        const lx = cx + Math.cos(rp.a) * (R + labelOffset);
        const ly = cy + Math.sin(rp.a) * (R + labelOffset);

        ctx.save();
        ctx.translate(lx, ly);
        // Flip label angle cleanly so text always reads upright outward
        const rot = rp.a;
        ctx.rotate(rot);
        ctx.font = `${isPrimary || isConnected ? "600 " : "500 "}11.5px ui-sans-serif, -apple-system, BlinkMacSystemFont, sans-serif`;
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillStyle = bright ? pal.ink : pal.dimText;
        ctx.globalAlpha = rp.fade * (isPrimary ? 1 : bright ? 0.92 : 0.35);
        const raw = rp.node.repo.name;
        const name = raw.length > (compact ? 14 : 18) ? `${raw.slice(0, compact ? 13 : 17)}…` : raw;
        ctx.fillText(name, 0, 0);
        ctx.restore();
      }
    }

    // 8) Draw inner human builders ring
    hitBuilders = [];
    if (!tiny && builderR > 120) {
      for (const bp of builderScreenMap.values()) {
        const isPrimary = focus?.type === "builder" && focus.id === bp.builder.login;
        const isConnected = hasFocus && activeBuilders.has(bp.builder.login);
        const bright = hasFocus ? isConnected : bp.builder.repos.some((id) => {
          const r = index.repoMap.get(id);
          return r ? inFilter(r) : false;
        });

        const firstRepo = index.repoMap.get(bp.builder.repos[0]);
        const ringColor = firstRepo ? pal.layerColors[firstRepo.layer] ?? pal.primary : pal.primary;

        ctx.save();
        ctx.beginPath();
        ctx.arc(bp.x, bp.y, isPrimary ? bp.r + 2.5 : bp.r, 0, Math.PI * 2);
        ctx.fillStyle = isPrimary ? ringColor : pal.card;
        ctx.globalAlpha = bp.fade * (bright ? 0.96 : 0.42);
        ctx.fill();
        ctx.lineWidth = isPrimary ? 2.2 : 1.4;
        ctx.strokeStyle = bright ? ringColor : pal.border;
        ctx.stroke();

        ctx.font = "600 9px ui-monospace, SFMono-Regular, Menlo, monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = isPrimary ? (pal.dark ? "#090f1d" : "#ffffff") : pal.ink;
        ctx.fillText(initials(bp.builder.login), bp.x, bp.y + 0.5);
        ctx.restore();

        if (isPrimary || isConnected) {
          ctx.save();
          ctx.font = "600 11px ui-monospace, SFMono-Regular, Menlo, monospace";
          ctx.textAlign = "center";
          ctx.textBaseline = "top";
          ctx.fillStyle = pal.ink;
          ctx.fillText(`@${bp.builder.login}`, bp.x, bp.y + bp.r + 6);
          ctx.restore();
        }

        hitBuilders.push({ builder: bp.builder, x: bp.x, y: bp.y, r: bp.r + 6 });
      }
    }
  }

  function hitTest(clientX: number, clientY: number) {
    const rect = canvas.getBoundingClientRect();
    const mx = clientX - rect.left;
    const my = clientY - rect.top;
    let bestRepo: HitRepo | null = null;
    let bestD = Infinity;
    for (const hr of hitRepos) {
      const d = Math.hypot(mx - hr.x, my - hr.y);
      if (d < hr.r && d < bestD) {
        bestD = d;
        bestRepo = hr;
      }
    }
    if (bestRepo) return { type: "repo" as const, repo: bestRepo.repo };

    let bestB: HitBuilder | null = null;
    bestD = Infinity;
    for (const hb of hitBuilders) {
      const d = Math.hypot(mx - hb.x, my - hb.y);
      if (d < hb.r && d < bestD) {
        bestD = d;
        bestB = hb;
      }
    }
    if (bestB) return { type: "builder" as const, builder: bestB.builder };
    return null;
  }

  // Pointer drag & click interactions
  canvas.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    isDragging = true;
    velocity = 0;
    dragDistance = 0;
    dragStartX = e.clientX;
    lastDragX = e.clientX;
    dragStartRot = rotationRad;
    lastDragTs = performance.now();
    canvas.classList.add("is-dragging");
    canvas.setPointerCapture(e.pointerId);
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!currentState) return;
    if (isDragging) {
      const dx = e.clientX - dragStartX;
      dragDistance = Math.max(dragDistance, Math.abs(dx));
      const now = performance.now();
      const dt = Math.max(8, now - lastDragTs);
      const stepDx = e.clientX - lastDragX;
      const sens = Math.min(0.0022, 1.4 / Math.max(600, window.innerWidth));
      rotationRad = dragStartRot + dx * sens;
      targetRotationRad = rotationRad;
      velocity = stepDx * sens * (16 / dt) * 0.65;
      lastDragX = e.clientX;
      lastDragTs = now;
      callbacks.onHideTooltip();
      draw();
      return;
    }

    const hit = hitTest(e.clientX, e.clientY);
    canvas.classList.toggle("is-hovering", hit !== null);
    const nextId = hit ? (hit.type === "repo" ? hit.repo.full_name : hit.builder.login) : null;
    const changed = (hit?.type ?? null) !== (hoverNode?.type ?? null) || nextId !== (hoverNode?.id ?? null);
    hoverNode = hit && nextId ? { type: hit.type, id: nextId } : null;
    if (changed) draw();

    const t = I18N[currentState.locale];
    if (hit?.type === "repo") {
      const r = hit.repo;
      const lDef = LAYER_MAP.get(r.layer);
      const lLbl = lDef ? (currentState.locale === "tr" ? lDef.label_tr : lDef.label_en) : r.layer;
      callbacks.onShowTooltip(e.clientX, e.clientY, [
        el("div", { class: "font-semibold break-all" }, [r.full_name]),
        el("div", { class: "text-[var(--muted)] mt-0.5" }, [`${lLbl} · ${r.lang}`]),
        el("div", { class: "mt-1 leading-snug text-[var(--mid)]" }, [
          currentState.locale === "tr" ? r.desc_tr : r.desc_en,
        ]),
        el("div", { class: "font-mono tabular-nums mt-1.5 text-[var(--muted)]" }, [
          `★ ${formatNumber(r.stars, currentState.locale)} · ⑂ ${formatNumber(r.forks, currentState.locale)} · ${t.daysAgo(
            daysSince(r.pushed_at, index.dataset.snapshot_date)
          )}`,
        ]),
      ]);
    } else if (hit?.type === "builder") {
      const b = hit.builder;
      callbacks.onShowTooltip(e.clientX, e.clientY, [
        el("div", { class: "font-mono font-semibold" }, [`@${b.login}`]),
        el("div", { class: "text-[var(--muted)] mt-0.5" }, [
          `${b.repos.length} ${t.reposLabel} · ${formatNumber(b.commits, currentState.locale)} ${t.commitsLabel}`,
        ]),
        el("div", { class: "mt-1 font-mono text-[var(--muted)]" }, [
          b.repos.map((x) => x.split("/")[1]).join(", "),
        ]),
      ]);
    } else {
      callbacks.onHideTooltip();
    }
  });

  function finishDrag(e: PointerEvent): void {
    if (!isDragging) return;
    isDragging = false;
    canvas.classList.remove("is-dragging");
    if (canvas.hasPointerCapture(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId);
    }

    if (dragDistance < 6) {
      velocity = 0;
      const hit = hitTest(e.clientX, e.clientY);
      if (hit?.type === "repo") {
        callbacks.onOpenRepo(hit.repo.full_name);
      } else if (hit?.type === "builder") {
        const next = currentState?.pinnedBuilder === hit.builder.login ? null : hit.builder.login;
        callbacks.onPinBuilder(next);
      } else if (currentState?.pinnedBuilder) {
        callbacks.onPinBuilder(null);
      }
      return;
    }

    if (!reducedMotion && Math.abs(velocity) > 0.0002) {
      scheduleAnim();
    }
  }

  canvas.addEventListener("pointerup", finishDrag);
  canvas.addEventListener("pointercancel", finishDrag);
  canvas.addEventListener("pointerleave", () => {
    if (!isDragging) {
      hoverNode = null;
      canvas.classList.remove("is-hovering");
      callbacks.onHideTooltip();
      draw();
    }
  });

  canvas.addEventListener(
    "wheel",
    (e) => {
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.shiftKey) {
        e.preventDefault();
        const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
        rotateBy(-delta * 0.0018);
      }
    },
    { passive: false }
  );

  rotLeftBtn.addEventListener("click", () => rotateBy(0.45));
  rotRightBtn.addEventListener("click", () => rotateBy(-0.45));
  modeBtn.addEventListener("click", callbacks.onCycleChordMode);
  clearPinBtn.addEventListener("click", () => callbacks.onPinBuilder(null));

  function renderPills(state: AtlasViewState): void {
    const t = I18N[state.locale];
    const orgFiltered =
      state.org === "all"
        ? index.dataset.repos
        : index.dataset.repos.filter((r) => r.org === state.org);

    clearChildren(layerPillsWrap);
    const makeLayerPill = (id: LayerId | "all", label: string, count: number, colorVar?: string) => {
      const active = state.layer === id;
      const btn = el(
        "button",
        {
          type: "button",
          "aria-pressed": String(active),
          class: [
            "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer shrink-0",
            active
              ? "bg-[var(--primary)] text-[var(--primary-ink)] border-[var(--primary)] shadow-md"
              : "glass-hud text-[var(--ink)] hover:border-[var(--primary)]",
          ].join(" "),
        },
        [
          colorVar
            ? el("span", {
                class: "w-2 h-2 rounded-full shrink-0",
                style: active ? "background-color: currentColor" : `background-color: var(${colorVar})`,
              })
            : null,
          el("span", {}, [label]),
          el("span", { class: "font-mono opacity-75 tabular-nums" }, [String(count)]),
        ]
      );
      btn.addEventListener("click", () => {
        if (id !== "all") rotateToLayer(id);
        callbacks.onSelectLayer(id);
      });
      return btn;
    };

    layerPillsWrap.appendChild(makeLayerPill("all", t.allLayers, orgFiltered.length));
    for (const layer of LAYERS) {
      const count = orgFiltered.filter((r) => r.layer === layer.id).length;
      const label = state.locale === "tr" ? layer.short_tr : layer.short_en;
      layerPillsWrap.appendChild(makeLayerPill(layer.id, label, count, layer.colorVar));
    }

    // Quick flagship repo pills inside the hero sky (hover highlights on arch, click opens modal)
    const quickKey = `${state.locale}:${state.layer}:${state.org}`;
    if (quickKey !== lastLayerPillKey) {
      lastLayerPillKey = quickKey;
      clearChildren(quickReposWrap);
      const topRepos = filterRepos(index.dataset.repos, state.layer, state.org)
        .sort((a, b) => b.stars - a.stars)
        .slice(0, 6);

      for (const r of topRepos) {
        const lDef = LAYER_MAP.get(r.layer);
        const pill = el(
          "button",
          {
            type: "button",
            class:
              "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs border border-[var(--border-subtle)] bg-[var(--subtle)] text-[var(--mid)] hover:text-[var(--ink)] hover:border-[var(--primary)] transition-colors cursor-pointer backdrop-blur-sm",
          },
          [
            el("span", {
              class: "w-1.5 h-1.5 rounded-full shrink-0",
              style: `background-color: var(${lDef?.colorVar ?? "--primary"})`,
            }),
            el("span", { class: "truncate max-w-[160px]" }, [r.name]),
            el("span", { class: "font-mono text-[11px] opacity-75 tabular-nums" }, [
              formatCompact(r.stars),
            ]),
          ]
        );
        pill.addEventListener("mouseenter", () => {
          hoverNode = { type: "repo", id: r.full_name };
          draw();
        });
        pill.addEventListener("mouseleave", () => {
          hoverNode = null;
          draw();
        });
        pill.addEventListener("click", () => callbacks.onOpenRepo(r.full_name));
        quickReposWrap.appendChild(pill);
      }
    }
  }

  function renderMobileList(state: AtlasViewState): void {
    clearChildren(mobileList);
    const t = I18N[state.locale];

    const builderStrip = el(
      "div",
      { class: "flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1" },
      index.topBuilders.slice(0, 12).map((b) => {
        const pinned = state.pinnedBuilder === b.login;
        const btn = el(
          "button",
          {
            type: "button",
            "aria-pressed": String(pinned),
            class: [
              "px-2.5 py-1 rounded-full text-xs font-mono border shrink-0 cursor-pointer",
              pinned
                ? "bg-[var(--primary)] text-[var(--primary-ink)] border-[var(--primary)]"
                : "glass-hud text-[var(--ink)]",
            ].join(" "),
          },
          [`@${b.login}`]
        );
        btn.addEventListener("click", () => callbacks.onPinBuilder(pinned ? null : b.login));
        return btn;
      })
    );

    const filtered = filterRepos(index.dataset.repos, state.layer, state.org).sort(
      (a, b) => b.stars - a.stars
    );

    const listCard = el(
      "div",
      { class: "glass-card rounded-2xl overflow-hidden divide-y divide-[var(--border-subtle)]" },
      [
        el(
          "div",
          { class: "px-3.5 py-2.5 text-xs font-semibold uppercase tracking-wider text-[var(--muted)]" },
          [t.mobileReposHeading]
        ),
        ...filtered.slice(0, 18).map((r) => {
          const lDef = LAYER_MAP.get(r.layer);
          const btn = el(
            "button",
            {
              type: "button",
              class:
                "w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-2 bg-transparent border-0 hover:bg-[var(--subtle)] cursor-pointer",
            },
            [
              el("div", { class: "min-w-0 flex items-center gap-2" }, [
                el("span", {
                  class: "w-2 h-2 rounded-full shrink-0",
                  style: `background-color: var(${lDef?.colorVar ?? "--primary"})`,
                }),
                el("div", { class: "min-w-0" }, [
                  el("div", { class: "text-xs font-semibold text-[var(--ink)] truncate" }, [r.name]),
                  el("div", { class: "text-[11px] font-mono text-[var(--muted)] truncate" }, [
                    `${r.org} · ${r.lang}`,
                  ]),
                ]),
              ]),
              el("span", { class: "font-mono text-xs tabular-nums text-[var(--muted)] shrink-0" }, [
                `★ ${formatCompact(r.stars)}`,
              ]),
            ]
          );
          btn.addEventListener("click", () => callbacks.onOpenRepo(r.full_name));
          return btn;
        }),
      ]
    );

    mobileList.append(
      el("div", { class: "space-y-1.5" }, [
        el("div", { class: "text-xs font-semibold uppercase tracking-wider text-[var(--muted)] px-1" }, [
          t.mobileBuildersHeading,
        ]),
        builderStrip,
      ]),
      listCard
    );
  }

  if (typeof window !== "undefined" && "ResizeObserver" in window) {
    const ro = new ResizeObserver(() => draw());
    ro.observe(stageSection);
  }

  return {
    panel,
    render(state) {
      currentState = state;
      const t = I18N[state.locale];

      const activeDef = state.layer !== "all" ? LAYER_MAP.get(state.layer) : null;
      heroTitle.textContent = activeDef
        ? state.locale === "tr"
          ? activeDef.label_tr
          : activeDef.label_en
        : t.heroTitle;
      heroSubtitle.textContent = activeDef
        ? state.locale === "tr"
          ? activeDef.desc_tr
          : activeDef.desc_en
        : t.heroSubtitle;

      rotLeftBtn.setAttribute("aria-label", t.rotateLeftLabel);
      rotRightBtn.setAttribute("aria-label", t.rotateRightLabel);
      dragHint.textContent = t.dragHint;
      modeBtn.textContent = t.chordModes[state.chordMode];
      clearPinBtn.textContent = t.clearPin;

      if (state.pinnedBuilder) {
        clearPinBtn.hidden = false;
        pinnedBadge.hidden = false;
        pinnedBadge.textContent = `${t.pinnedContrib} @${state.pinnedBuilder}`;
      } else {
        clearPinBtn.hidden = true;
        pinnedBadge.hidden = true;
      }

      renderPills(state);
      renderMobileList(state);
      requestAnimationFrame(draw);
    },
    redraw: draw,
  };
}
