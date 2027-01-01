const STORAGE_KEY = "atlas-theme-v2";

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
    themeMeta.content = pref === "dark" ? "#0c0f0e" : "#f4f1ea";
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
  brass: string;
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
    space: resolveCssColor("--bg", dark ? "#0c0f0e" : "#f4f1ea"),
    panel: resolveCssColor("--panel-solid", dark ? "#121716" : "#fbf9f4"),
    ink: resolveCssColor("--ink", dark ? "#f3f0e8" : "#111815"),
    mid: resolveCssColor("--mid", dark ? "#c2c0b6" : "#35403b"),
    muted: resolveCssColor("--muted", dark ? "#919186" : "#57635e"),
    accent: resolveCssColor("--accent", dark ? "#2ecc94" : "#0d6e52"),
    accentHover: resolveCssColor("--accent-hover", dark ? "#53d9aa" : "#09523d"),
    brass: resolveCssColor("--brass", dark ? "#d4a259" : "#9a6924"),
    line: dark ? "rgba(243, 240, 232, 0.14)" : "rgba(17, 24, 21, 0.18)",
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
