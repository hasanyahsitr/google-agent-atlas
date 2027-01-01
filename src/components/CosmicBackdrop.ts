import { el } from "../lib/dom";
import { getEffectiveScheme } from "../lib/theme";

interface Star {
  x: number;
  y: number;
  size: number;
  alpha: number;
  depth: number;
  tint: string;
  bright: boolean;
}

export interface CosmicBackdropRefs {
  canvas: HTMLCanvasElement;
  redraw: () => void;
  destroy: () => void;
}

const STAR_TINTS = ["#ffffff", "#f4f5fa", "#dde4f5", "#ffe8cf"];

function createStars(count: number): Star[] {
  let seed = 88173;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  return Array.from({ length: count }, (_, i) => {
    const depth = 0.22 + rand() * 0.88;
    const r = rand();
    // Power-law magnitude distribution: ~85% dust, ~12% mid stars, ~3% luminous starlight points
    const bright = r > 0.97;
    const size = bright
      ? 1.3 + rand() * 0.3
      : r > 0.85
        ? 0.9 + rand() * 0.3
        : 0.4 + rand() * 0.4;
    const alpha = bright
      ? 0.72 + rand() * 0.22
      : r > 0.85
        ? 0.34 + rand() * 0.28
        : 0.1 + rand() * 0.26;
    return {
      x: rand(),
      y: rand(),
      size,
      alpha,
      depth,
      tint: STAR_TINTS[i % STAR_TINTS.length],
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

  const stars = createStars(360);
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

    for (const s of stars) {
      const sx = s.x * width + px * s.depth;
      const sy = s.y * height + py * s.depth;

      if (s.bright) {
        ctx.globalAlpha = 0.14;
        ctx.fillStyle = s.tint;
        ctx.beginPath();
        ctx.arc(sx, sy, 3.5, 0, Math.PI * 2);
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
    const lerp = Math.min(1, 0.09 * dtFactor);
    px += (targetPx - px) * lerp;
    py += (targetPy - py) * lerp;

    const dist = Math.hypot(targetPx - px, targetPy - py);
    if (dist < 0.05) {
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
