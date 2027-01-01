const STORAGE_KEY = "atlas-color-scheme";

export type ColorSchemePreference = "light" | "dark" | "system";

let probeEl: HTMLSpanElement | null = null;

function getMeta(): HTMLMetaElement | null {
  return document.querySelector('meta[name="color-scheme"]');
}

function getSystemScheme(): "light" | "dark" {
  return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

export function getStoredScheme(): ColorSchemePreference {
  try {
    const val = localStorage.getItem(STORAGE_KEY);
    if (val === "light" || val === "dark") return val;
  } catch {
    // Storage may be unavailable in restricted contexts
  }
  return "system";
}

export function getEffectiveScheme(): "light" | "dark" {
  const stored = getStoredScheme();
  return stored === "system" ? getSystemScheme() : stored;
}

export function applyMetaScheme(pref: ColorSchemePreference): void {
  const meta = getMeta();
  if (!meta) return;
  meta.content = pref === "system" ? "light dark" : pref;
}

/**
 * Two-state toggle following Modern Web Guidance:
 * - Toggles to the opposite of the currently rendered scheme.
 * - If the target matches the current system preference, removes the stored value
 *   so the site returns to tracking the OS automatically.
 * - Otherwise stores the literal override ("light" or "dark").
 */
export function toggleColorScheme(): "light" | "dark" {
  const current = getEffectiveScheme();
  const target: "light" | "dark" = current === "dark" ? "light" : "dark";
  const system = getSystemScheme();

  try {
    if (target === system) {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, target);
    }
  } catch {
    // Still apply visually even if persistence fails
  }

  applyMetaScheme(target === system ? "system" : target);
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
    probeEl.style.cssText = "position:absolute;width:0;height:0;overflow:hidden;pointer-events:none;visibility:hidden;";
    document.body.appendChild(probeEl);
  }
  probeEl.style.color = `var(${varName}, ${fallback})`;
  const resolved = getComputedStyle(probeEl).color;
  return resolved || fallback;
}

export interface CanvasPalette {
  dark: boolean;
  card: string;
  ink: string;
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
    card: resolveCssColor("--card", dark ? "#141923" : "#ffffff"),
    ink: resolveCssColor("--ink", dark ? "#eef2f6" : "#1a1e24"),
    muted: resolveCssColor("--muted", dark ? "#98a6b8" : "#525b68"),
    border: resolveCssColor("--border", dark ? "#283141" : "#ded9ce"),
    primary: resolveCssColor("--primary", dark ? "#60a5fa" : "#0b57d0"),
    subtle: resolveCssColor("--subtle", dark ? "#1b2230" : "#f1ede5"),
    ring: dark ? "rgba(148, 163, 184, 0.16)" : "rgba(26, 30, 36, 0.11)",
    dimText: dark ? "rgba(152, 166, 184, 0.28)" : "rgba(82, 91, 104, 0.3)",
    dimChord: dark ? "rgba(148, 163, 184, 0.08)" : "rgba(26, 30, 36, 0.06)",
    layerColors: {
      skills: resolveCssColor("--layer-skills", dark ? "#60a5fa" : "#1d4ed8"),
      foundation: resolveCssColor("--layer-foundation", dark ? "#2dd4bf" : "#0f766e"),
      infra: resolveCssColor("--layer-infra", dark ? "#fbbf24" : "#b45309"),
      security: resolveCssColor("--layer-security", dark ? "#f87171" : "#b91c1c"),
      kits: resolveCssColor("--layer-kits", dark ? "#38bdf8" : "#0369a1"),
    },
  };
}

/**
 * Subscribe to both OS color-scheme changes and cross-tab localStorage changes.
 * Never clears stored overrides when OS preference shifts to match them.
 */
export function subscribeThemeChanges(onChange: () => void): () => void {
  const mq = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  const onMq = () => onChange();
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      applyMetaScheme(getStoredScheme());
      onChange();
    }
  };
  mq?.addEventListener("change", onMq);
  window.addEventListener("storage", onStorage);
  return () => {
    mq?.removeEventListener("change", onMq);
    window.removeEventListener("storage", onStorage);
  };
}
