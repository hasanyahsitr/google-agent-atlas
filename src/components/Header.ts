import { I18N } from "../data/i18n";
import { el, svgIcon } from "../lib/dom";
import type { ArchScope } from "./AtlasView";
import type { Locale, ViewId } from "../types/atlas";

export interface HeaderCallbacks {
  onSetScope: (scope: ArchScope) => void;
  onResetHome: () => void;
  onToggleTheme: () => void;
  onToggleLang: () => void;
  onOpenSearch: () => void;
}

export interface HeaderRefs {
  root: HTMLElement;
  tabs: HTMLButtonElement[];
  update: (state: {
    locale: Locale;
    view: ViewId;
    scope: ArchScope;
  }) => void;
}

export function createHeader(callbacks: HeaderCallbacks): HeaderRefs {
  const tabDefs: ViewId[] = ["atlas", "stack", "pulse"];
  const tabs: HTMLButtonElement[] = tabDefs.map((id) =>
    el(
      "button",
      {
        type: "button",
        role: "tab",
        id: `tab-${id}`,
        "data-view": id,
        "aria-controls": `panel-${id}`,
        "aria-selected": String(id === "atlas"),
        tabindex: id === "atlas" ? "0" : "-1",
        class:
          "px-1.5 min-[360px]:px-2 sm:px-3 py-2 text-[11px] min-[360px]:text-[11.5px] sm:text-xs font-medium text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer bg-transparent border-0 shrink-0",
      },
      [id.charAt(0).toUpperCase() + id.slice(1)]
    )
  );

  const tablist = el(
    "div",
    {
      id: "view-tablist",
      role: "tablist",
      "aria-label": I18N.en.tabLabel,
      class: "pointer-events-auto hud-bar px-0.5 sm:px-1 flex items-center whitespace-nowrap",
    },
    tabs
  );

  // Bare subtle top-center creator handle (no box/pill border)
  const centerCredit = el(
    "button",
    {
      type: "button",
      class:
        "hidden lg:inline-flex items-center gap-1.5 pointer-events-auto bg-transparent border-0 text-[13px] font-medium tracking-[-0.01em] text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer transition-colors whitespace-nowrap",
    },
    ["Google Agent Atlas · @hasanyahsitr"]
  );
  centerCredit.addEventListener("click", callbacks.onResetHome);

  // Clear 2-button segmented scope switcher (Layers | Orgs) — visible on Atlas view
  const scopeLayersBtn = el(
    "button",
    {
      type: "button",
      id: "scope-layers-btn",
      "aria-pressed": "true",
      class:
        "px-1.5 sm:px-2 min-h-[1.75rem] py-0.5 text-[11px] font-medium rounded-md border-0 cursor-pointer transition-colors whitespace-nowrap shrink-0",
    },
    ["Layers"]
  );
  const scopeOrgsBtn = el(
    "button",
    {
      type: "button",
      id: "scope-orgs-btn",
      "aria-pressed": "false",
      class:
        "px-1.5 sm:px-2 min-h-[1.75rem] py-0.5 text-[11px] font-medium rounded-md border-0 cursor-pointer transition-colors whitespace-nowrap shrink-0",
    },
    ["Orgs"]
  );
  scopeLayersBtn.addEventListener("click", () => callbacks.onSetScope("layers"));
  scopeOrgsBtn.addEventListener("click", () => callbacks.onSetScope("orgs"));

  const scopeGroup = el(
    "div",
    {
      id: "arch-scope-group",
      role: "group",
      "aria-label": I18N.en.scopeAria,
      class:
        "inline-flex items-center p-0.5 rounded-lg bg-[var(--subtle)] border border-[var(--border-subtle)] min-[360px]:mr-0.5 shrink-0",
    },
    [scopeLayersBtn, scopeOrgsBtn]
  );

  const findLabel = el("span", { class: "hidden sm:inline" }, ["Find"]);
  const findSrOnly = el("span", { class: "sm:hidden sr-only" }, ["Find"]);
  const findBtn = el(
    "button",
    {
      type: "button",
      id: "find-btn",
      title: `${I18N.en.findTitle} (F)`,
      class:
        "inline-flex items-center gap-1.5 px-1 min-[360px]:px-1.5 sm:px-2.5 min-h-[2rem] py-0.5 text-xs text-[var(--mid)] hover:text-[var(--ink)] hover:bg-[var(--subtle)] rounded-lg bg-transparent border-0 cursor-pointer transition-colors shrink-0",
    },
    [
      svgIcon(
        "0 0 24 24",
        [
          { cx: 11, cy: 11, r: 7, stroke: "currentColor", strokeWidth: 1.9 },
          { d: "m20 20-3.5-3.5", stroke: "currentColor", strokeWidth: 1.9, strokeLinecap: "round" },
        ],
        "w-3.5 h-3.5"
      ),
      findLabel,
      findSrOnly,
      el(
        "kbd",
        {
          "aria-hidden": "true",
          class:
            "hidden md:inline font-mono text-[10px] px-1 py-0.5 rounded bg-[var(--subtle)] text-[var(--muted)]",
        },
        ["F"]
      ),
    ]
  );
  findBtn.addEventListener("click", callbacks.onOpenSearch);

  const langBtn = el(
    "button",
    {
      type: "button",
      id: "lang-toggle",
      "aria-label": I18N.en.langToggleAria,
      class:
        "px-1 min-[360px]:px-1.5 sm:px-2 min-h-[2rem] py-0.5 text-[10.5px] min-[360px]:text-[11px] sm:text-xs font-mono font-medium text-[var(--mid)] hover:text-[var(--ink)] hover:bg-[var(--subtle)] rounded-lg bg-transparent border-0 cursor-pointer transition-colors shrink-0",
    },
    ["TR"]
  );
  langBtn.addEventListener("click", callbacks.onToggleLang);

  const moonLabel = el("span", { class: "sr-only" }, [I18N.en.themeSwitchToDark]);
  const sunLabel = el("span", { class: "sr-only" }, [I18N.en.themeSwitchToLight]);
  const themeBtn = el(
    "button",
    {
      type: "button",
      id: "theme-toggle",
      class:
        "inline-flex items-center justify-center w-6 min-[360px]:w-7 sm:w-8 min-h-[2rem] rounded-lg text-[var(--mid)] hover:text-[var(--ink)] hover:bg-[var(--subtle)] bg-transparent border-0 cursor-pointer transition-colors shrink-0",
    },
    [
      el("span", { class: "theme-icon-to-dark items-center justify-center" }, [
        svgIcon(
          "0 0 24 24",
          [
            {
              d: "M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z",
              stroke: "currentColor",
              strokeWidth: 1.8,
              strokeLinecap: "round",
              strokeLinejoin: "round",
            },
          ],
          "w-3.5 h-3.5"
        ),
        moonLabel,
      ]),
      el("span", { class: "theme-icon-to-light items-center justify-center" }, [
        svgIcon(
          "0 0 24 24",
          [
            { cx: 12, cy: 12, r: 4, stroke: "currentColor", strokeWidth: 1.8 },
            {
              d: "M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41",
              stroke: "currentColor",
              strokeWidth: 1.8,
              strokeLinecap: "round",
            },
          ],
          "w-3.5 h-3.5"
        ),
        sunLabel,
      ]),
    ]
  );
  themeBtn.addEventListener("click", callbacks.onToggleTheme);

  const ghLink = el(
    "a",
    {
      href: "https://github.com/hasanyahsitr/google-agent-atlas",
      target: "_blank",
      rel: "noopener noreferrer",
      "aria-label": I18N.en.githubRepoAria,
      title: "hasanyahsitr/google-agent-atlas",
      class:
        "hidden sm:inline-flex items-center justify-center w-8 min-h-[2rem] rounded-lg text-[var(--mid)] hover:text-[var(--ink)] hover:bg-[var(--subtle)] transition-colors shrink-0",
    },
    [
      svgIcon(
        "0 0 24 24",
        [
          {
            d: "M12 2C6.48 2 2 6.58 2 12.26c0 4.53 2.87 8.37 6.84 9.73.5.1.68-.22.68-.49 0-.24-.01-1.04-.01-1.88-2.78.62-3.37-1.2-3.37-1.2-.46-1.18-1.11-1.5-1.11-1.5-.91-.64.07-.62.07-.62 1 .07 1.53 1.05 1.53 1.05.9 1.56 2.35 1.11 2.92.85.09-.66.35-1.11.63-1.36-2.22-.26-4.56-1.14-4.56-5.08 0-1.12.39-2.04 1.03-2.76-.1-.26-.45-1.3.1-2.71 0 0 .84-.27 2.75 1.05A9.3 9.3 0 0 1 12 6.84c.85 0 1.7.12 2.5.35 1.91-1.32 2.75-1.05 2.75-1.05.55 1.41.2 2.45.1 2.71.64.72 1.03 1.64 1.03 2.76 0 3.95-2.34 4.82-4.57 5.07.36.32.68.94.68 1.9 0 1.37-.01 2.47-.01 2.8 0 .27.18.6.69.49A10.22 10.22 0 0 0 22 12.26C22 6.58 17.52 2 12 2Z",
            fill: "currentColor",
          },
        ],
        "w-4 h-4"
      ),
    ]
  );

  const sponsorText = el("span", {}, ["Sponsor"]);
  const sponsorLink = el(
    "a",
    {
      href: "https://github.com/sponsors/hasanyahsitr",
      target: "_blank",
      rel: "noopener noreferrer",
      "aria-label": "Sponsor — Sponsor on GitHub",
      class:
        "hidden md:inline-flex items-center px-2.5 min-h-[2rem] py-0.5 text-xs font-medium rounded-lg text-[var(--accent)] hover:bg-[var(--accent-soft)] transition-colors whitespace-nowrap shrink-0",
    },
    [sponsorText]
  );

  const rightBar = el(
    "div",
    { class: "pointer-events-auto hud-bar px-0.5 sm:px-1 py-0.5 flex items-center gap-0.5 min-w-0" },
    [scopeGroup, findBtn, langBtn, themeBtn, ghLink, sponsorLink]
  );

  const root = el(
    "header",
    {
      class:
        "fixed top-3 inset-x-2 sm:inset-x-6 z-30 pointer-events-none flex items-center justify-between gap-1.5 sm:gap-2 transition-colors duration-200",
    },
    [
      tablist,
      el("div", { class: "hidden lg:flex flex-1 justify-center min-w-0" }, [centerCredit]),
      rightBar,
    ]
  );

  const applyScopeStyles = (active: ArchScope) => {
    const activeCls =
      "px-1 min-[360px]:px-1.5 sm:px-2 min-h-[1.75rem] py-0.5 text-[10.5px] min-[360px]:text-[11px] font-medium rounded-md border-0 cursor-pointer transition-colors whitespace-nowrap shrink-0 bg-[var(--accent-soft)] text-[var(--accent)]";
    const idleCls =
      "px-1 min-[360px]:px-1.5 sm:px-2 min-h-[1.75rem] py-0.5 text-[10.5px] min-[360px]:text-[11px] font-medium rounded-md border-0 cursor-pointer transition-colors whitespace-nowrap shrink-0 bg-transparent text-[var(--muted)] hover:text-[var(--ink)]";
    scopeLayersBtn.className = active === "layers" ? activeCls : idleCls;
    scopeOrgsBtn.className = active === "orgs" ? activeCls : idleCls;
    scopeLayersBtn.setAttribute("aria-pressed", String(active === "layers"));
    scopeOrgsBtn.setAttribute("aria-pressed", String(active === "orgs"));
  };

  return {
    root,
    tabs,
    update({ locale, view, scope }) {
      const t = I18N[locale];
      const isAtlas = view === "atlas";

      root.className = isAtlas
        ? "fixed top-3 inset-x-2 sm:inset-x-6 z-30 pointer-events-none flex items-center justify-between gap-1.5 sm:gap-2"
        : "fixed top-0 inset-x-0 px-2 sm:px-6 py-2 z-30 pointer-events-auto header-docked flex items-center justify-between gap-1.5 sm:gap-2";
      tablist.className = isAtlas
        ? "pointer-events-auto hud-bar px-0.5 sm:px-1 flex items-center whitespace-nowrap"
        : "pointer-events-auto px-0.5 sm:px-1 flex items-center whitespace-nowrap";
      rightBar.className = isAtlas
        ? "pointer-events-auto hud-bar px-0.5 sm:px-1 py-0.5 flex items-center gap-0.5 min-w-0"
        : "pointer-events-auto px-0.5 sm:px-1 py-0.5 flex items-center gap-0.5 min-w-0";

      tablist.setAttribute("aria-label", t.tabLabel);
      tabs.forEach((tab) => {
        const id = tab.dataset.view as ViewId;
        tab.textContent = t.tabs[id];
        tab.setAttribute("aria-selected", String(id === view));
        tab.tabIndex = id === view ? 0 : -1;
      });

      scopeGroup.hidden = !isAtlas;
      scopeGroup.setAttribute("aria-label", t.scopeAria);
      scopeLayersBtn.textContent = t.scopeLayers;
      scopeOrgsBtn.textContent = t.scopeOrgs;
      applyScopeStyles(scope);

      findLabel.textContent = t.findBtn;
      findSrOnly.textContent = t.findBtn;
      findBtn.title = `${t.findTitle} (F)`;
      langBtn.textContent = t.langToggleLabel;
      langBtn.setAttribute("aria-label", t.langToggleAria);
      langBtn.title = locale === "en" ? "Türkçeye geç" : "Switch to English";
      ghLink.setAttribute("aria-label", t.githubRepoAria);
      moonLabel.textContent = t.themeSwitchToDark;
      sunLabel.textContent = t.themeSwitchToLight;
      sponsorText.textContent = t.sponsorShort;
      sponsorLink.setAttribute("aria-label", `${t.sponsorShort} — ${t.sponsorLabel}`);
    },
  };
}
