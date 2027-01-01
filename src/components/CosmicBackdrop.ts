import { el } from "../lib/dom";
import { getEffectiveScheme } from "../lib/theme";

interface Star {
  x: number;
  y: number;
  size: number;
  alpha: number;
  depth: number;
  tint: string;
  rgb: [number, number, number];
  bokeh: boolean;
  bright: boolean;
}

export interface CosmicBackdropRefs {
  canvas: HTMLCanvasElement;
  redraw: () => void;
  destroy: () => void;
}

const STAR_PALETTES: Array<{ hex: string; rgb: [number, number, number] }> = [
  { hex: "#ffffff", rgb: [255, 255, 255] },
  { hex: "#eef0ff", rgb: [238, 240, 255] },
  { hex: "#dcd4ff", rgb: [220, 212, 255] },
  { hex: "#ffd9df", rgb: [255, 217, 223] },
  { hex: "#f5c2cd", rgb: [245, 194, 205] },
];

function createStars(count: number): Star[] {
  let seed = 91823;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  return Array.from({ length: count }, (_, i) => {
    const depth = 0.2 + rand() * 0.9;
    const r = rand();
    // ~5% soft larger bokeh radial-glow stars, ~14% mid points, ~81% deep cosmic dust
    const bokeh = r > 0.95;
    const bright = !bokeh && r > 0.89;
    const size = bokeh
      ? 1.55 + rand() * 0.75
      : bright
        ? 1.1 + rand() * 0.35
        : r > 0.7
          ? 0.75 + rand() * 0.32
          : 0.38 + rand() * 0.38;
    const alpha = bokeh
      ? 0.62 + rand() * 0.26
      : bright
        ? 0.56 + rand() * 0.28
        : r > 0.7
          ? 0.24 + rand() * 0.24
          : 0.09 + rand() * 0.22;
    const pick = STAR_PALETTES[i % STAR_PALETTES.length];
    return {
      x: rand(),
      y: rand(),
      size,
      alpha,
      depth,
      tint: pick.hex,
      rgb: pick.rgb,
      bokeh,
      bright,
    };
  });
}

export function createCosmicBackdrop(): CosmicBackdropRefs {
  const canvas = el("canvas", {
    id: "cosmic-stars",
    "aria-hidden": "true",
    class: "fixed inset-0 z-0 pointer-events-none w-full h-full",
  }) as HTMLCanvasElement;

  const stars = createStars(340);
  const motionQuery =
    typeof window !== "undefined"
      ? window.matchMedia("(prefers-reduced-motion: reduce)")
      : null;

  let reducedMotion = motionQuery?.matches ?? false;
  let isDark = getEffectiveScheme() === "dark";
  let rafId = 0;
  let lastTs = 0;
  let width = 0;
  let height = 0;
  let dpr = 1;
  let px = 0;
  let py = 0;
  let targetPx = 0;
  let targetPy = 0;
  let destroyed = false;

  function resize(): void {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    const nextW = Math.max(1, Math.round(width * dpr));
    const nextH = Math.max(1, Math.round(height * dpr));
    if (canvas.width !== nextW || canvas.height !== nextH) {
      canvas.width = nextW;
      canvas.height = nextH;
    }
  }

  function renderFrame(): void {
    const ctx = canvas.getContext("2d");
    if (!ctx || width < 1 || height < 1) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    if (!isDark) {
      // Archival Swiss paper flecks — serene and static
      for (let i = 0; i < stars.length; i += 3) {
        const s = stars[i];
        ctx.globalAlpha = s.alpha * 0.08;
        ctx.fillStyle = "rgba(20, 18, 22, 1)";
        ctx.fillRect(s.x * width, s.y * height, s.size, s.size);
      }
      ctx.globalAlpha = 1;
      return;
    }

    // Subtle deep violet-obsidian zenith vignette matching aiskilltree.xyz night sky
    const vig = ctx.createRadialGradient(
      width * 0.5,
      height * 0.36,
      Math.min(width, height) * 0.08,
      width * 0.5,
      height * 0.45,
      Math.max(width, height) * 0.82
    );
    vig.addColorStop(0, "rgba(18, 12, 32, 0.34)");
    vig.addColorStop(0.58, "rgba(11, 8, 22, 0.16)");
    vig.addColorStop(1, "rgba(6, 6, 11, 0)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);

    for (const s of stars) {
      const sx = s.x * width + px * s.depth;
      const sy = s.y * height + py * s.depth;

      if (s.bokeh) {
        const haloR = s.size * 5.2;
        const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, haloR);
        g.addColorStop(0, `rgba(${s.rgb[0]},${s.rgb[1]},${s.rgb[2]},${(s.alpha * 0.42).toFixed(3)})`);
        g.addColorStop(0.35, `rgba(${s.rgb[0]},${s.rgb[1]},${s.rgb[2]},${(s.alpha * 0.14).toFixed(3)})`);
        g.addColorStop(1, `rgba(${s.rgb[0]},${s.rgb[1]},${s.rgb[2]},0)`);
        ctx.globalAlpha = 1;
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(sx, sy, haloR, 0, Math.PI * 2);
        ctx.fill();
      } else if (s.bright) {
        ctx.globalAlpha = s.alpha * 0.18;
        ctx.fillStyle = s.tint;
        ctx.beginPath();
        ctx.arc(sx, sy, s.size * 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalAlpha = s.alpha;
      ctx.fillStyle = s.tint;
      ctx.beginPath();
      ctx.arc(sx, sy, s.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function stopLoop(): void {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    lastTs = 0;
  }

  function stepSettle(now: number): void {
    rafId = 0;
    if (destroyed || !isDark || reducedMotion || document.hidden) {
      lastTs = 0;
      return;
    }
    const dtFactor = lastTs ? Math.min(50, Math.max(4, now - lastTs)) / 16.667 : 1;
    lastTs = now;
    const lerp = Math.min(1, 0.085 * dtFactor);
    px += (targetPx - px) * lerp;
    py += (targetPy - py) * lerp;

    if (Math.hypot(targetPx - px, targetPy - py) < 0.05) {
      px = targetPx;
      py = targetPy;
      lastTs = 0;
      renderFrame();
      return;
    }

    renderFrame();
    rafId = requestAnimationFrame(stepSettle);
  }

  function scheduleSettle(): void {
    if (destroyed || !isDark || reducedMotion || document.hidden) return;
    if (!rafId) {
      lastTs = 0;
      rafId = requestAnimationFrame(stepSettle);
    }
  }

  const onResize = () => {
    resize();
    renderFrame();
  };

  const onMove = (e: PointerEvent) => {
    if (reducedMotion || !isDark || width < 1 || height < 1) return;
    targetPx = (e.clientX / width - 0.5) * -10;
    targetPy = (e.clientY / height - 0.5) * -7;
    if (Math.hypot(targetPx - px, targetPy - py) >= 0.05) {
      scheduleSettle();
    }
  };

  const onVisibility = () => {
    if (document.hidden) stopLoop();
  };

  const onMotionChange = (e: MediaQueryListEvent) => {
    reducedMotion = e.matches;
    if (reducedMotion) {
      stopLoop();
      px = 0;
      py = 0;
      targetPx = 0;
      targetPy = 0;
      renderFrame();
    }
  };

  resize();
  window.addEventListener("resize", onResize, { passive: true });
  window.addEventListener("pointermove", onMove, { passive: true });
  document.addEventListener("visibilitychange", onVisibility);
  motionQuery?.addEventListener("change", onMotionChange);

  renderFrame();

  return {
    canvas,
    redraw() {
      isDark = getEffectiveScheme() === "dark";
      stopLoop();
      if (!isDark) {
        px = 0;
        py = 0;
        targetPx = 0;
        targetPy = 0;
      }
      resize();
      renderFrame();
    },
    destroy() {
      destroyed = true;
      stopLoop();
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("visibilitychange", onVisibility);
      motionQuery?.removeEventListener("change", onMotionChange);
    },
  };
}
