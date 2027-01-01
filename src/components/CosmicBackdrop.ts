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
    // Pinpoint astronomical dust rather than oversized cartoon dots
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
  const reducedMotion =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let rafId = 0;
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
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
  }

  function renderFrame(drift: boolean): void {
    const ctx = canvas.getContext("2d");
    if (!ctx || width < 1 || height < 1) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const dark = getEffectiveScheme() === "dark";
    px += (targetPx - px) * 0.04;
    py += (targetPy - py) * 0.04;

    if (!dark) {
      // Archival paper stays serene and clean with barely perceptible flecks
      for (let i = 0; i < stars.length; i += 3) {
        const s = stars[i];
        ctx.globalAlpha = s.alpha * 0.08;
        ctx.fillStyle = "#5c5868";
        ctx.fillRect(s.x * width, s.y * height, s.size, s.size);
      }
      ctx.globalAlpha = 1;
      return;
    }

    for (const s of stars) {
      if (drift) {
        s.y -= s.speed * s.depth;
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

  function loop(): void {
    if (destroyed) return;
    renderFrame(true);
    rafId = requestAnimationFrame(loop);
  }

  const onResize = () => {
    resize();
    if (reducedMotion) renderFrame(false);
  };

  const onMove = (e: PointerEvent) => {
    if (reducedMotion || width < 1 || height < 1) return;
    targetPx = (e.clientX / width - 0.5) * -12;
    targetPy = (e.clientY / height - 0.5) * -9;
  };

  resize();
  window.addEventListener("resize", onResize, { passive: true });
  window.addEventListener("pointermove", onMove, { passive: true });

  if (reducedMotion) renderFrame(false);
  else rafId = requestAnimationFrame(loop);

  return {
    canvas,
    redraw() {
      resize();
      renderFrame(false);
    },
    destroy() {
      destroyed = true;
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onMove);
    },
  };
}
