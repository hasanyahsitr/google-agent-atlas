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
  return getMeta()?.content === "light" ? "light" : "dark";
}

export function applyMetaScheme(pref: ColorSchemePreference): void {
  const meta = getMeta();
  if (meta) meta.content = pref;
  const themeMeta = document.querySelector('meta[name="theme-color"]') as HTMLMetaElement | null;
  if (themeMeta) {
    themeMeta.content = pref === "dark" ? "#0f0b18" : "#f5f2ec";
  }
}

export function toggleColorScheme(): "light" | "dark" {
  const target: "light" | "dark" = getEffectiveScheme() === "dark" ? "light" : "dark";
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
  const dark = getEffectiveScheme() === "dark";
  return {
    dark,
    space: resolveCssColor("--bg", dark ? "#0f0b18" : "#f5f2ec"),
    panel: resolveCssColor("--panel-solid", dark ? "#0f1422" : "#fffdf9"),
    ink: resolveCssColor("--ink", dark ? "#f7f8ff" : "#16141d"),
    mid: resolveCssColor("--mid", dark ? "#c5ccda" : "#3d3a48"),
    muted: resolveCssColor("--muted", dark ? "#94a1b7" : "#5c5868"),
    accent: resolveCssColor("--accent", dark ? "#ffba87" : "#a64a17"),
    accentHover: resolveCssColor("--accent-hover", dark ? "#ffd5ab" : "#873a0f"),
    line: dark ? "rgba(255, 255, 255, 0.14)" : "rgba(20, 17, 26, 0.14)",
  };
}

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
