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
  setDrawerOpen: (open: boolean) => void;
  update: (state: {
    locale: Locale;
    view: ViewId;
    scope: ArchScope;
    transparent?: boolean;
  }) => void;
}

function createBrandMark(): SVGSVGElement {
  return svgIcon(
    "0 0 24 24",
    [
      {
        d: "M5 12h4.5c2.2 0 2.6-6 5.2-6H19",
        stroke: "var(--accent)",
        strokeWidth: 2,
        strokeLinecap: "round",
      },
      {
        d: "M5 12h14",
        stroke: "var(--accent)",
        strokeWidth: 2,
        strokeLinecap: "round",
      },
      {
        d: "M5 12h4.5c2.2 0 2.6 6 5.2 6H19",
        stroke: "var(--brass)",
        strokeWidth: 2,
        strokeLinecap: "round",
      },
      { cx: 5, cy: 12, r: 2.2, fill: "var(--brass)" },
      { cx: 19, cy: 6, r: 2, fill: "var(--accent)" },
      { cx: 19, cy: 12, r: 2, fill: "var(--panel-solid)", stroke: "var(--accent)", strokeWidth: 1.8 },
      { cx: 19, cy: 18, r: 2, fill: "var(--brass)" },
    ],
    "w-5 h-5 shrink-0"
  );
}

export function createHeader(callbacks: HeaderCallbacks): HeaderRefs {
  const brandTitle = el(
    "span",
    { class: "hidden sm:inline font-editorial text-[23px] leading-none tracking-[-0.015em] text-[var(--ink)] whitespace-nowrap" },
    ["AI Skill Atlas"]
  );
  const brandBtn = el(
    "button",
    {
      type: "button",
      id: "brand-home-btn",
      "aria-label": "AI Skill Atlas",
      class:
        "inline-flex items-center gap-2 bg-transparent border-0 p-1 min-h-[2.25rem] cursor-pointer text-[var(--ink)] hover:opacity-85 transition-opacity shrink-0",
    },
    [createBrandMark(), brandTitle]
  );
  brandBtn.addEventListener("click", callbacks.onResetHome);

  const authorLink = el(
    "a",
    {
      href: "https://github.com/hasanyahsitr",
      target: "_blank",
      rel: "noopener noreferrer",
      class:
        "hidden xl:inline text-[11px] font-mono text-[var(--muted)] hover:text-[var(--ink)] border-l border-[var(--border-subtle)] pl-2.5 transition-colors whitespace-nowrap shrink-0",
    },
    ["@hasanyahsitr"]
  );

  const tabDefs: ViewId[] = ["atlas", "stack", "builder", "pulse"];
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
          "px-1.5 min-[380px]:px-2.5 sm:px-3.5 h-[54px] text-[10.5px] min-[380px]:text-[11.5px] sm:text-[13px] font-medium cursor-pointer shrink-0 whitespace-nowrap",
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
      class: "whitespace-nowrap shrink-0 h-[54px]",
    },
    tabs
  );

  const searchBarText = el(
    "span",
    { class: "hidden md:inline text-xs text-[var(--muted)] truncate" },
    ["Search 4,138 resources..."]
  );
  const findSrOnly = el("span", { class: "md:hidden sr-only" }, ["Find"]);
  const kbdChip = el(
    "kbd",
    {
      class:
        "hidden lg:inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono text-[var(--muted)] border border-[var(--border-subtle)] bg-[var(--bg)]",
    },
    ["⌘K"]
  );
  const findBtn = el(
    "button",
    {
      type: "button",
      id: "find-btn",
      title: `${I18N.en.findTitle} (⌘K / F)`,
      class:
        "inline-flex items-center justify-center md:justify-between gap-2 px-2 md:px-2.5 w-8 md:w-auto md:min-w-[188px] lg:min-w-[216px] h-8 rounded-[7px] border border-[var(--border)] bg-[var(--bg)] text-xs text-[var(--ink)] hover:border-[var(--accent-border)] cursor-pointer transition-colors shrink-0",
    },
    [
      el("span", { class: "inline-flex items-center gap-1.5 min-w-0" }, [
        svgIcon(
          "0 0 24 24",
          [
            { cx: 11, cy: 11, r: 7, stroke: "var(--muted)", strokeWidth: 1.9 },
            { d: "m20 20-3.5-3.5", stroke: "var(--muted)", strokeWidth: 1.9, strokeLinecap: "round" },
          ],
          "w-3.5 h-3.5 shrink-0"
        ),
        searchBarText,
        findSrOnly,
      ]),
      kbdChip,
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
        "px-1.5 sm:px-2 h-8 rounded-[7px] border border-[var(--border)] bg-transparent text-[10.5px] sm:text-[11px] font-mono font-medium text-[var(--mid)] hover:text-[var(--ink)] hover:border-[var(--accent-border)] cursor-pointer transition-colors shrink-0",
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
        "inline-flex items-center justify-center w-8 h-8 rounded-[7px] border border-[var(--border)] bg-transparent text-[var(--mid)] hover:text-[var(--ink)] hover:border-[var(--accent-border)] cursor-pointer transition-colors shrink-0",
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
        "hidden lg:inline-flex items-center justify-center w-8 h-8 rounded-[7px] border border-[var(--border)] bg-transparent text-[var(--mid)] hover:text-[var(--ink)] hover:border-[var(--accent-border)] transition-colors shrink-0",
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
        "hidden xl:inline-flex items-center px-2.5 h-8 rounded-[7px] border border-[var(--accent-border)] bg-[var(--accent-soft)] text-xs font-medium text-[var(--accent)] hover:opacity-90 transition-opacity whitespace-nowrap shrink-0",
    },
    [sponsorText]
  );

  const inner = el(
    "div",
    {
      class:
        "max-w-[1440px] w-full mx-auto px-2 sm:px-6 h-[54px] flex items-center justify-between gap-1 sm:gap-4",
    },
    [
      el("div", { class: "flex items-center gap-2.5 min-w-0 shrink-0" }, [brandBtn, authorLink]),
      el("nav", { "aria-label": "Primary navigation", class: "flex items-center min-w-0 shrink-0" }, [tablist]),
      el("div", { class: "flex items-center gap-1 sm:gap-1.5 min-w-0 shrink-0" }, [
        findBtn,
        langBtn,
        themeBtn,
        ghLink,
        sponsorLink,
      ]),
    ]
  );

  const root = el(
    "header",
    {
      class:
        "sticky top-0 z-30 w-full border-b border-[var(--border)] bg-[var(--panel)] backdrop-blur-md stage-split-shift",
    },
    [inner]
  );

  return {
    root,
    tabs,
    setDrawerOpen(open) {
      root.classList.toggle("has-drawer", open);
    },
    update({ locale, view }) {
      const t = I18N[locale];
      tablist.setAttribute("aria-label", t.tabLabel);
      tabs.forEach((tab) => {
        const id = tab.dataset.view as ViewId;
        tab.textContent = t.tabs[id];
        tab.setAttribute("aria-selected", String(id === view));
        tab.tabIndex = id === view ? 0 : -1;
      });

      searchBarText.textContent =
        locale === "tr" ? "4.138 kaynakta ara..." : "Search 4,138 resources...";
      findSrOnly.textContent = t.findBtn;
      findBtn.title = `${t.findTitle} (⌘K / F)`;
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
