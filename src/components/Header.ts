import { I18N } from "../data/i18n";
import { el, svgIcon } from "../lib/dom";
import type { Locale, ViewId } from "../types/atlas";

export interface HeaderCallbacks {
  onSelectView: (view: ViewId) => void;
  onToggleTheme: () => void;
  onToggleLang: () => void;
  onOpenSearch: () => void;
  onSelectOrg: (org: string) => void;
}

export interface HeaderRefs {
  root: HTMLElement;
  tabs: HTMLButtonElement[];
  update: (state: {
    locale: Locale;
    view: ViewId;
    org: string;
    orgs: string[];
    repoCountsByOrg: Map<string, number>;
  }) => void;
}

const SPARKLE_PATH =
  "M12 1.5C12.7 7.6 16.4 11.3 22.5 12C16.4 12.7 12.7 16.4 12 22.5C11.3 16.4 7.6 12.7 1.5 12C7.6 11.3 11.3 7.6 12 1.5Z";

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
        "aria-selected": String(id === "atlas"),
        tabindex: id === "atlas" ? "0" : "-1",
        class:
          "px-2.5 py-2 text-xs font-medium text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer bg-transparent border-0 shrink-0",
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
      class: "flex items-center gap-0.5 overflow-x-auto no-scrollbar whitespace-nowrap order-2 lg:order-1",
    },
    tabs
  );

  const bylineLink = el(
    "a",
    {
      href: "https://github.com/hasanyahsitr",
      target: "_blank",
      rel: "noopener noreferrer",
      class:
        "hidden sm:inline text-xs font-mono text-[var(--muted)] hover:text-[var(--primary)] transition-colors whitespace-nowrap",
    },
    [I18N.en.byline]
  );

  const masthead = el(
    "div",
    { class: "flex items-center gap-2 order-1 lg:order-2 min-w-0" },
    [
      svgIcon(
        "0 0 24 24",
        [{ d: SPARKLE_PATH, fill: "currentColor" }],
        "w-4 h-4 shrink-0 text-[var(--primary)]"
      ),
      el(
        "h1",
        {
          class:
            "font-editorial text-sm sm:text-base font-semibold tracking-wider text-[var(--ink)] truncate m-0",
        },
        [I18N.en.siteTitle]
      ),
      bylineLink,
    ]
  );

  // Theme toggle — both icons live in DOM, CSS switches visibility cleanly from meta/prefers-color-scheme
  const moonLabel = el("span", { class: "sr-only" }, [I18N.en.themeSwitchToDark]);
  const sunLabel = el("span", { class: "sr-only" }, [I18N.en.themeSwitchToLight]);
  const themeBtn = el(
    "button",
    {
      type: "button",
      id: "theme-toggle",
      class:
        "inline-flex items-center justify-center w-8 h-8 rounded-md border border-[var(--border)] bg-[var(--card)] text-[var(--ink)] hover:border-[var(--primary)] cursor-pointer transition-colors shrink-0",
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

  const langBtn = el(
    "button",
    {
      type: "button",
      id: "lang-toggle",
      "aria-label": "Toggle language EN / TR",
      class:
        "px-2.5 h-8 text-xs font-mono font-semibold rounded-md border border-[var(--border)] bg-[var(--card)] text-[var(--ink)] hover:border-[var(--primary)] cursor-pointer transition-colors shrink-0",
    },
    ["TR"]
  );
  langBtn.addEventListener("click", callbacks.onToggleLang);

  const findLabel = el("span", { class: "hidden sm:inline" }, [I18N.en.findBtn]);
  const findBtn = el(
    "button",
    {
      type: "button",
      id: "find-btn",
      "aria-label": "Find — Search Atlas",
      class:
        "inline-flex items-center gap-1.5 px-2.5 h-8 text-xs rounded-md border border-[var(--border)] bg-[var(--card)] text-[var(--ink)] hover:border-[var(--primary)] cursor-pointer transition-colors shrink-0",
    },
    [
      svgIcon(
        "0 0 24 24",
        [
          { cx: 11, cy: 11, r: 7, stroke: "currentColor", strokeWidth: 2 },
          { d: "m20 20-3.5-3.5", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" },
        ],
        "w-3.5 h-3.5 text-[var(--muted)]"
      ),
      findLabel,
      el(
        "kbd",
        {
          class:
            "hidden md:inline font-mono text-[11px] px-1 py-0.5 rounded bg-[var(--subtle)] text-[var(--muted)] border border-[var(--border-subtle)]",
        },
        ["⌘K"]
      ),
    ]
  );
  findBtn.addEventListener("click", callbacks.onOpenSearch);

  const orgSelect = el("select", {
    id: "org-select",
    "aria-label": I18N.en.orgFilterAria,
    class:
      "px-2 h-8 text-xs rounded-md border border-[var(--border)] bg-[var(--card)] text-[var(--ink)] hover:border-[var(--primary)] cursor-pointer max-w-[140px] sm:max-w-[175px]",
  }) as HTMLSelectElement;
  orgSelect.addEventListener("change", () => callbacks.onSelectOrg(orgSelect.value));

  const ghLink = el(
    "a",
    {
      href: "https://github.com/hasanyahsitr/google-agent-atlas",
      target: "_blank",
      rel: "noopener noreferrer",
      "aria-label": "Google Agent Atlas on GitHub",
      title: "hasanyahsitr/google-agent-atlas",
      class:
        "hidden sm:inline-flex items-center justify-center w-8 h-8 rounded-md border border-[var(--border)] bg-[var(--card)] text-[var(--ink)] hover:border-[var(--primary)] transition-colors shrink-0",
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

  const sponsorText = el("span", {}, [I18N.en.sponsorShort]);
  const sponsorLink = el(
    "a",
    {
      href: "https://github.com/sponsors/hasanyahsitr",
      target: "_blank",
      rel: "noopener noreferrer",
      "aria-label": I18N.en.sponsorLabel,
      class:
        "hidden md:inline-flex items-center gap-1.5 px-2.5 h-8 text-xs font-medium rounded-md border border-[var(--sponsor-border)] bg-[var(--sponsor-bg)] text-[var(--sponsor)] hover:opacity-90 transition-opacity whitespace-nowrap shrink-0",
    },
    [
      svgIcon(
        "0 0 24 24",
        [
          {
            d: "M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z",
            fill: "currentColor",
          },
        ],
        "w-3.5 h-3.5"
      ),
      sponsorText,
    ]
  );

  const actions = el(
    "div",
    { class: "flex items-center gap-1.5 order-3 ml-auto lg:ml-0 flex-wrap justify-end" },
    [orgSelect, findBtn, langBtn, themeBtn, ghLink, sponsorLink]
  );

  const root = el(
    "header",
    {
      class:
        "flex flex-wrap items-center justify-between gap-x-4 gap-y-2 pb-2.5 border-b border-[var(--border)]",
    },
    [tablist, masthead, actions]
  );

  return {
    root,
    tabs,
    update({ locale, view, org, orgs, repoCountsByOrg }) {
      const t = I18N[locale];
      tablist.setAttribute("aria-label", t.tabLabel);
      tabs.forEach((tab) => {
        const id = tab.dataset.view as ViewId;
        tab.textContent = t.tabs[id];
        tab.setAttribute("aria-selected", String(id === view));
        tab.tabIndex = id === view ? 0 : -1;
      });
      bylineLink.textContent = t.byline;
      moonLabel.textContent = t.themeSwitchToDark;
      sunLabel.textContent = t.themeSwitchToLight;
      langBtn.textContent = t.langToggleLabel;
      langBtn.title = locale === "en" ? "Türkçeye geç" : "Switch to English";
      findLabel.textContent = t.findBtn;
      findBtn.setAttribute("aria-label", `${t.findBtn} — ${t.findTitle}`);
      orgSelect.setAttribute("aria-label", t.orgFilterAria);
      sponsorText.textContent = t.sponsorShort;
      sponsorLink.setAttribute("aria-label", `${t.sponsorShort} — ${t.sponsorLabel}`);

      // Rebuild org options cleanly
      orgSelect.replaceChildren(
        el("option", { value: "all" }, [`${t.allOrgs} (${orgs.length})`]),
        ...orgs.map((o) =>
          el("option", { value: o }, [`${o} (${repoCountsByOrg.get(o) ?? 0})`])
        )
      );
      orgSelect.value = org;
    },
  };
}
