import { el } from "../lib/dom";
import { getEffectiveScheme } from "../lib/theme";

interface Star {
  x: number;
  y: number;
  size: number;
  alpha: number;
  speed: number;
  depth: number;
  tint: string;
}

export interface CosmicBackdropRefs {
  canvas: HTMLCanvasElement;
  redraw: () => void;
  destroy: () => void;
}

const STAR_TINTS = ["#ffffff", "#f5f7ff", "#dbe5ff", "#ffe9d2"];

function createStars(count: number): Star[] {
  let seed = 88173;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  return Array.from({ length: count }, (_, i) => {
    const depth = 0.25 + rand() * 0.9;
    const r = rand();
    const size = r > 0.96 ? 1.25 : r > 0.78 ? 0.85 : 0.45 + rand() * 0.25;
    return {
      x: rand(),
      y: rand(),
      size,
      alpha: r > 0.94 ? 0.78 : 0.14 + rand() * 0.42,
      speed: 0.00001 + rand() * 0.000024,
      depth,
      tint: STAR_TINTS[i % STAR_TINTS.length],
    };
  });
}

export function createCosmicBackdrop(): CosmicBackdropRefs {
  const canvas = el("canvas", {
    id: "cosmic-stars",
    "aria-hidden": "true",
    class: "fixed inset-0 z-0 pointer-events-none w-full h-full",
  }) as HTMLCanvasElement;

  const stars = createStars(280);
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

  function renderFrame(dtFactor: number): void {
    const ctx = canvas.getContext("2d");
    if (!ctx || width < 1 || height < 1) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    if (!isDark) {
      // Archival paper stays serene and static with barely perceptible flecks
      for (let i = 0; i < stars.length; i += 3) {
        const s = stars[i];
        ctx.globalAlpha = s.alpha * 0.08;
        ctx.fillStyle = "#5c5868";
        ctx.fillRect(s.x * width, s.y * height, s.size, s.size);
      }
      ctx.globalAlpha = 1;
      return;
    }

    const lerp = Math.min(1, 0.04 * dtFactor);
    px += (targetPx - px) * lerp;
    py += (targetPy - py) * lerp;

    for (const s of stars) {
      if (dtFactor > 0) {
        s.y -= s.speed * s.depth * dtFactor;
        if (s.y < -0.02) s.y = 1.02;
      }
      const sx = s.x * width + px * s.depth;
      const sy = s.y * height + py * s.depth;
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

  function shouldAnimate(): boolean {
    return !destroyed && isDark && !reducedMotion && !document.hidden;
  }

  function loop(now: number): void {
    if (!shouldAnimate()) {
      rafId = 0;
      lastTs = 0;
      return;
    }
    const dtFactor = lastTs ? Math.min(50, Math.max(4, now - lastTs)) / 16.667 : 1;
    lastTs = now;
    renderFrame(dtFactor);
    rafId = requestAnimationFrame(loop);
  }

  function syncPlayback(): void {
    if (shouldAnimate()) {
      if (!rafId) rafId = requestAnimationFrame(loop);
    } else {
      stopLoop();
      renderFrame(0);
    }
  }

  const onResize = () => {
    resize();
    if (!rafId) renderFrame(0);
  };

  const onMove = (e: PointerEvent) => {
    if (reducedMotion || !isDark || width < 1 || height < 1) return;
    targetPx = (e.clientX / width - 0.5) * -12;
    targetPy = (e.clientY / height - 0.5) * -9;
  };

  const onVisibility = () => syncPlayback();
  const onMotionChange = (e: MediaQueryListEvent) => {
    reducedMotion = e.matches;
    syncPlayback();
  };

  resize();
  window.addEventListener("resize", onResize, { passive: true });
  window.addEventListener("pointermove", onMove, { passive: true });
  document.addEventListener("visibilitychange", onVisibility);
  motionQuery?.addEventListener("change", onMotionChange);

  syncPlayback();

  return {
    canvas,
    redraw() {
      isDark = getEffectiveScheme() === "dark";
      resize();
      syncPlayback();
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
