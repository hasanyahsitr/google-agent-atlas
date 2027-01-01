import { I18N, formatNumber } from "../data/i18n";
import type { KpiSummary } from "../lib/atlas-index";
import { el, svgIcon } from "../lib/dom";
import type { Locale, ViewId } from "../types/atlas";

export interface FooterRefs {
  root: HTMLElement;
  atlasHud: HTMLElement;
  update: (state: {
    locale: Locale;
    view: ViewId;
    snapshotDate: string;
    orgCount: number;
    kpis: KpiSummary;
  }) => void;
}

export function createFooter(): FooterRefs {
  // === Compact Floating Corner Glass HUD (Atlas View) ===
  const blName = el("span", { class: "font-medium text-[var(--ink)]" }, ["@hasanyahsitr"]);
  const blData = el("a", {
    href: "/data/latest.json",
    target: "_blank",
    rel: "noopener noreferrer",
    class: "hover:text-[var(--primary)] transition-colors",
  });
  const blDisclaimer = el("span", { class: "hidden md:inline text-[var(--muted)]" });
  const hudBl = el(
    "div",
    {
      class:
        "pointer-events-auto glass-hud rounded-2xl px-3.5 py-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--muted)]",
    },
    [
      el(
        "a",
        {
          href: "https://github.com/hasanyahsitr",
          target: "_blank",
          rel: "noopener noreferrer",
          class: "hover:underline",
        },
        [blName]
      ),
      el("span", { class: "opacity-40" }, ["·"]),
      el(
        "a",
        {
          href: "https://hasanyahsi.com",
          target: "_blank",
          rel: "noopener noreferrer",
          class: "hover:text-[var(--primary)] transition-colors",
        },
        ["hasanyahsi.com"]
      ),
      el("span", { class: "opacity-40" }, ["·"]),
      blData,
      el("span", { class: "hidden md:inline opacity-40" }, ["·"]),
      blDisclaimer,
    ]
  );

  function hudStat() {
    const val = el("span", { class: "font-mono text-sm font-semibold tabular-nums text-[var(--ink)]" });
    const lbl = el("span", { class: "text-[11px] text-[var(--muted)]" });
    return { node: el("div", { class: "flex items-baseline gap-1.5 whitespace-nowrap" }, [val, lbl]), val, lbl };
  }
  const hRepos = hudStat();
  const hOrgs = hudStat();
  const hStars = hudStat();
  const hActive = hudStat();

  const hudBr = el(
    "div",
    {
      class:
        "pointer-events-auto glass-hud rounded-2xl px-3.5 py-2 flex items-center gap-3 overflow-x-auto no-scrollbar",
    },
    [
      hRepos.node,
      el("span", { class: "w-px h-3.5 bg-[var(--border)]" }),
      hOrgs.node,
      el("span", { class: "w-px h-3.5 bg-[var(--border)]" }),
      hStars.node,
      el("span", { class: "hidden sm:inline w-px h-3.5 bg-[var(--border)]" }),
      el("div", { class: "hidden sm:block" }, [hActive.node]),
    ]
  );

  const atlasHud = el(
    "div",
    {
      class:
        "sm:fixed sm:bottom-4 sm:inset-x-5 z-20 pointer-events-none flex flex-col sm:flex-row sm:items-end justify-between gap-2 px-3 sm:px-0 pb-4 sm:pb-0",
    },
    [hudBl, hudBr]
  );

  // === Full Editorial Glass Footer (Stack & Pulse Views) ===
  const captionEl = el("p", {
    id: "footer-caption",
    class: "text-xs leading-relaxed text-[var(--muted)] m-0",
  });
  const metaEl = el("p", {
    id: "footer-meta",
    class: "text-xs font-mono text-[var(--muted)] m-0",
  });

  function kpiBlock(id: string) {
    const val = el("div", {
      id: `kpi-${id}`,
      class: "font-mono text-base sm:text-lg font-semibold tabular-nums text-[var(--ink)]",
    });
    const lbl = el("div", { id: `kpi-${id}-lbl`, class: "text-xs text-[var(--muted)]" });
    return { node: el("div", {}, [val, lbl]), val, lbl };
  }

  const kRepos = kpiBlock("repos");
  const kLayers = kpiBlock("layers");
  const kStars = kpiBlock("stars");
  const kForks = kpiBlock("forks");
  const kActive = kpiBlock("active");

  const maintainerText = el("span", { class: "text-xs font-medium text-[var(--ink)]" });
  const websiteLink = el("a", {
    href: "https://hasanyahsi.com",
    target: "_blank",
    rel: "noopener noreferrer",
    class: "text-xs text-[var(--muted)] hover:text-[var(--primary)] transition-colors",
  });
  const repoLink = el("a", {
    href: "https://github.com/hasanyahsitr/google-agent-atlas",
    target: "_blank",
    rel: "noopener noreferrer",
    class: "text-xs text-[var(--muted)] hover:text-[var(--primary)] transition-colors",
  });
  const dataLink = el("a", {
    href: "/data/latest.json",
    target: "_blank",
    rel: "noopener noreferrer",
    class: "text-xs text-[var(--muted)] hover:text-[var(--primary)] transition-colors",
  });
  const sponsorText = el("span", {});
  const sponsorBtn = el(
    "a",
    {
      href: "https://github.com/sponsors/hasanyahsitr",
      target: "_blank",
      rel: "noopener noreferrer",
      class:
        "inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl border border-[var(--sponsor-border)] bg-[var(--sponsor-bg)] text-[var(--sponsor)] hover:opacity-90 transition-opacity whitespace-nowrap",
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

  const disclaimerEl = el("p", {
    class: "text-xs leading-relaxed text-[var(--muted)] m-0",
  });

  const root = el(
    "footer",
    { class: "glass-card rounded-2xl p-4 sm:p-5 space-y-4 mt-4" },
    [
      el(
        "div",
        { class: "flex flex-col lg:flex-row lg:items-end justify-between gap-4" },
        [
          el("div", { class: "max-w-xl space-y-1" }, [captionEl, metaEl]),
          el("div", { class: "grid grid-cols-3 sm:grid-cols-5 gap-x-6 gap-y-2 shrink-0" }, [
            kRepos.node,
            kLayers.node,
            kStars.node,
            kForks.node,
            kActive.node,
          ]),
        ]
      ),
      el(
        "div",
        {
          class:
            "pt-3 border-t border-[var(--border-subtle)] flex flex-col md:flex-row md:items-center justify-between gap-3",
        },
        [
          el("div", { class: "flex flex-wrap items-center gap-x-4 gap-y-1.5" }, [
            el(
              "a",
              {
                href: "https://github.com/hasanyahsitr",
                target: "_blank",
                rel: "noopener noreferrer",
                class: "hover:underline",
              },
              [maintainerText]
            ),
            websiteLink,
            repoLink,
            dataLink,
          ]),
          sponsorBtn,
        ]
      ),
      disclaimerEl,
    ]
  );

  return {
    root,
    atlasHud,
    update({ locale, view, snapshotDate, orgCount, kpis }) {
      const t = I18N[locale];
      const isAtlas = view === "atlas";
      atlasHud.hidden = !isAtlas;
      root.hidden = isAtlas;

      // Floating Atlas HUD
      blData.textContent = t.footerData;
      blDisclaimer.textContent = locale === "tr" ? "Bağımsız · Google ile bağlantısız" : "Independent · Not Google LLC";
      hRepos.val.textContent = formatNumber(kpis.repos, locale);
      hRepos.lbl.textContent = t.kpiRepos.toLowerCase();
      hOrgs.val.textContent = String(orgCount);
      hOrgs.lbl.textContent = locale === "tr" ? "org" : "orgs";
      hStars.val.textContent = formatNumber(kpis.stars, locale);
      hStars.lbl.textContent = t.kpiStars.toLowerCase();
      hActive.val.textContent = `${kpis.active30Pct}%`;
      hActive.lbl.textContent = locale === "tr" ? "aktif" : "active 30d";

      // Full Footer for Stack & Pulse
      captionEl.textContent = view === "stack" ? t.captionStack : t.captionPulse;
      metaEl.textContent = `${t.footerMetaPrefix} · ${snapshotDate} · MIT / Apache-2.0`;

      kRepos.val.textContent = formatNumber(kpis.repos, locale);
      kRepos.lbl.textContent = t.kpiRepos;
      kLayers.val.textContent = String(kpis.layers);
      kLayers.lbl.textContent = t.kpiLayers;
      kStars.val.textContent = formatNumber(kpis.stars, locale);
      kStars.lbl.textContent = t.kpiStars;
      kForks.val.textContent = formatNumber(kpis.forks, locale);
      kForks.lbl.textContent = t.kpiForks;
      kActive.val.textContent = `${kpis.active30Pct}%`;
      kActive.lbl.textContent = t.kpiActive;

      maintainerText.textContent = t.footerMaintainer;
      websiteLink.textContent = t.footerWebsite;
      repoLink.textContent = t.footerRepo;
      dataLink.textContent = t.footerData;
      sponsorText.textContent = t.footerSponsorCta;
      disclaimerEl.textContent = t.footerDisclaimer;
    },
  };
}
