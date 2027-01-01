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

const TINTS_DARK = ["#f7f8ff", "#cfe0ff", "#ffdfc2", "#d8f5ee"];

function createStars(count: number): Star[] {
  // Deterministic pseudo-random seed for calm, reproducible star placement
  let seed = 42197;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  return Array.from({ length: count }, (_, i) => {
    const depth = 0.25 + rand() * 0.95;
    return {
      x: rand(),
      y: rand(),
      size: 0.45 + Math.pow(rand(), 2.2) * 1.65,
      alpha: 0.16 + rand() * 0.68,
      speed: 0.000018 + rand() * 0.000045,
      depth,
      tint: TINTS_DARK[i % TINTS_DARK.length],
    };
  });
}

export function createCosmicBackdrop(): CosmicBackdropRefs {
  const canvas = el("canvas", {
    id: "cosmic-stars",
    "aria-hidden": "true",
    class: "fixed inset-0 z-0 pointer-events-none w-full h-full",
  }) as HTMLCanvasElement;

  const stars = createStars(210);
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
    px += (targetPx - px) * 0.05;
    py += (targetPy - py) * 0.05;

    for (const s of stars) {
      if (drift) {
        s.y -= s.speed * s.depth;
        if (s.y < -0.02) s.y = 1.02;
      }

      const sx = s.x * width + px * s.depth;
      const sy = s.y * height + py * s.depth;

      ctx.globalAlpha = dark ? s.alpha : s.alpha * 0.2;
      ctx.fillStyle = dark ? s.tint : "#64748b";
      ctx.beginPath();
      ctx.arc(sx, sy, dark ? s.size : Math.max(0.6, s.size * 0.8), 0, Math.PI * 2);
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
    targetPx = ((e.clientX / width) - 0.5) * -18;
    targetPy = ((e.clientY / height) - 0.5) * -14;
  };

  resize();
  window.addEventListener("resize", onResize, { passive: true });
  window.addEventListener("pointermove", onMove, { passive: true });

  if (reducedMotion) {
    renderFrame(false);
  } else {
    rafId = requestAnimationFrame(loop);
  }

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
