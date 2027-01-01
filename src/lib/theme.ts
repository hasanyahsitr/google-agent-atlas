const STORAGE_KEY = "atlas-color-scheme";

export type ColorSchemePreference = "light" | "dark";

let probeEl: HTMLSpanElement | null = null;
let cachedPalette: CanvasPalette | null = null;
let cachedScheme: ColorSchemePreference | null = null;

function getMeta(): HTMLMetaElement | null {
  return document.querySelector('meta[name="color-scheme"]');
}

export function getEffectiveScheme(): ColorSchemePreference {
  const meta = getMeta();
  if (meta?.content === "light") return "light";
  if (meta?.content === "dark") return "dark";
  try {
    const val = localStorage.getItem(STORAGE_KEY);
    if (val === "light" || val === "dark") return val;
  } catch {
    // Ignore storage access errors
  }
  return "dark";
}

export function invalidateCanvasPalette(): void {
  cachedPalette = null;
  cachedScheme = null;
}

export function applyMetaScheme(pref: ColorSchemePreference): void {
  const meta = getMeta();
  if (meta) meta.content = pref;
  const themeMeta = document.querySelector('meta[name="theme-color"]') as HTMLMetaElement | null;
  if (themeMeta) {
    themeMeta.content = pref === "dark" ? "#060609" : "#f7f5f0";
  }
  invalidateCanvasPalette();
}

export function toggleColorScheme(): ColorSchemePreference {
  const target: ColorSchemePreference = getEffectiveScheme() === "dark" ? "light" : "dark";
  try {
    if (target === "dark") localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, "light");
  } catch {
    // Still apply visually even if persistence fails
  }
  applyMetaScheme(target);
  return target;
}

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
  return getComputedStyle(probeEl).color || fallback;
}

export interface CanvasPalette {
  dark: boolean;
  space: string;
  panel: string;
  ink: string;
  mid: string;
  muted: string;
  accent: string;
  accentHover: string;
  line: string;
}

export function getCanvasPalette(): CanvasPalette {
  const scheme = getEffectiveScheme();
  if (cachedPalette && cachedScheme === scheme) {
    return cachedPalette;
  }
  const dark = scheme === "dark";
  cachedScheme = scheme;
  cachedPalette = {
    dark,
    space: resolveCssColor("--bg", dark ? "#060609" : "#f7f5f0"),
    panel: resolveCssColor("--panel-solid", dark ? "#0b0b0f" : "#fdfcf9"),
    ink: resolveCssColor("--ink", dark ? "#f4f4f6" : "#0e0e11"),
    mid: resolveCssColor("--mid", dark ? "#b8bac4" : "#2d2d34"),
    muted: resolveCssColor("--muted", dark ? "#888b98" : "#57565e"),
    accent: resolveCssColor("--accent", dark ? "#f5b47e" : "#a13b0d"),
    accentHover: resolveCssColor("--accent-hover", dark ? "#ffd0a6" : "#7f2d08"),
    line: dark ? "rgba(255, 255, 255, 0.11)" : "rgba(14, 14, 17, 0.20)",
  };
  return cachedPalette;
}

export function subscribeThemeChanges(onChange: () => void): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      const next: ColorSchemePreference = e.newValue === "light" ? "light" : "dark";
      applyMetaScheme(next);
      onChange();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => window.removeEventListener("storage", onStorage);
}
