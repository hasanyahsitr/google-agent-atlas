const STORAGE_KEY = "atlas-color-scheme";

export type ColorSchemePreference = "light" | "dark";

let probeEl: HTMLSpanElement | null = null;

function getMeta(): HTMLMetaElement | null {
  return document.querySelector('meta[name="color-scheme"]');
}

export function getEffectiveScheme(): "light" | "dark" {
  try {
    const val = localStorage.getItem(STORAGE_KEY);
    if (val === "light") return "light";
    if (val === "dark") return "dark";
  } catch {
    // Ignore storage access errors
  }
  const metaContent = getMeta()?.content;
  if (metaContent === "light") return "light";
  return "dark";
}

export function applyMetaScheme(pref: ColorSchemePreference): void {
  const meta = getMeta();
  if (!meta) return;
  meta.content = pref;
  const themeMeta = document.querySelector('meta[name="theme-color"]') as HTMLMetaElement | null;
  if (themeMeta) {
    themeMeta.content = pref === "dark" ? "#0b0914" : "#f6f4ef";
  }
}

/**
 * Cosmic dark is the default aesthetic for Google Agent Atlas.
 * Toggling to "light" persists "light"; toggling back to "dark" clears the override
 * (returning to the cosmic dark default cleanly).
 */
export function toggleColorScheme(): "light" | "dark" {
  const current = getEffectiveScheme();
  const target: "light" | "dark" = current === "dark" ? "light" : "dark";

  try {
    if (target === "dark") {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, "light");
    }
  } catch {
    // Still apply visually even if persistence fails
  }

  applyMetaScheme(target);
  return target;
}

/**
 * Resolve any CSS custom property (including light-dark() values) to a concrete
 * computed rgb(...) string suitable for Canvas 2D strokeStyle/fillStyle.
 */
export function resolveCssColor(varName: string, fallback: string): string {
  if (!document.body) return fallback;
  if (!probeEl) {
    probeEl = document.createElement("span");
    probeEl.setAttribute("aria-hidden", "true");
    probeEl.style.cssText =
      "position:absolute;width:0;height:0;overflow:hidden;pointer-events:none;visibility:hidden;";
    document.body.appendChild(probeEl);
  }
  probeEl.style.color = `var(${varName}, ${fallback})`;
  const resolved = getComputedStyle(probeEl).color;
  return resolved || fallback;
}

export function parseRgb(color: string): [number, number, number] {
  const m = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
  if (m) return [+m[1], +m[2], +m[3]];
  const clean = color.replace("#", "").trim();
  if (clean.length === 6) {
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ];
  }
  return [124, 179, 255];
}

export function withAlpha(color: string, alpha: number): string {
  const [r, g, b] = parseRgb(color);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export interface CanvasPalette {
  dark: boolean;
  bg: string;
  card: string;
  ink: string;
  mid: string;
  muted: string;
  border: string;
  primary: string;
  subtle: string;
  ring: string;
  dimText: string;
  dimChord: string;
  layerColors: Record<string, string>;
}

export function getCanvasPalette(): CanvasPalette {
  const dark = getEffectiveScheme() === "dark";
  return {
    dark,
    bg: resolveCssColor("--bg", dark ? "#0b0914" : "#f6f4ef"),
    card: resolveCssColor("--card-solid", dark ? "#111828" : "#ffffff"),
    ink: resolveCssColor("--ink", dark ? "#f7f8ff" : "#161a22"),
    mid: resolveCssColor("--mid", dark ? "#c5ccda" : "#384152"),
    muted: resolveCssColor("--muted", dark ? "#94a3b8" : "#525c6b"),
    border: resolveCssColor("--border", dark ? "#2f384a" : "#d8d3c8"),
    primary: resolveCssColor("--primary", dark ? "#7cb3ff" : "#0b57d0"),
    subtle: resolveCssColor("--subtle-solid", dark ? "#182034" : "#ede9e0"),
    ring: dark ? "rgba(201, 220, 249, 0.14)" : "rgba(22, 26, 34, 0.12)",
    dimText: dark ? "rgba(197, 204, 218, 0.24)" : "rgba(82, 92, 107, 0.28)",
    dimChord: dark ? "rgba(201, 220, 249, 0.08)" : "rgba(22, 26, 34, 0.06)",
    layerColors: {
      skills: resolveCssColor("--layer-skills", dark ? "#60a5fa" : "#1d4ed8"),
      foundation: resolveCssColor("--layer-foundation", dark ? "#2dd4bf" : "#0f766e"),
      infra: resolveCssColor("--layer-infra", dark ? "#fbbf24" : "#b45309"),
      security: resolveCssColor("--layer-security", dark ? "#fb7185" : "#be123c"),
      kits: resolveCssColor("--layer-kits", dark ? "#38bdf8" : "#0369a1"),
    },
  };
}

/**
 * Sync cross-tab theme changes via storage event.
 */
export function subscribeThemeChanges(onChange: () => void): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      applyMetaScheme(getEffectiveScheme());
      onChange();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => window.removeEventListener("storage", onStorage);
}
