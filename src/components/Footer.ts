import { I18N, formatNumber } from "../data/i18n";
import type { KpiSummary } from "../lib/atlas-index";
import { el } from "../lib/dom";
import type { Locale, ViewId } from "../types/atlas";

export interface FooterCallbacks {
  onClearExplored: () => void;
}

export interface FooterRefs {
  root: HTMLElement;
  atlasHud: HTMLElement;
  update: (state: {
    locale: Locale;
    view: ViewId;
    snapshotDate: string;
    orgCount: number;
    exploredCount: number;
    kpis: KpiSummary;
  }) => void;
}

export function createFooter(callbacks: FooterCallbacks): FooterRefs {
  // === Bare bottom-corner editorial micro-typography over the dark planet shadow ===
  const blBrand = el("span", { class: "sm:hidden text-[var(--ink)] font-medium" }, [
    "Google Agent Atlas",
  ]);
  const blData = el("a", {
    href: "/data/latest.json",
    target: "_blank",
    rel: "noopener noreferrer",
    class: "hover:text-[var(--ink)] transition-colors whitespace-nowrap",
  });
  const blGitHub = el(
    "a",
    {
      href: "https://github.com/hasanyahsitr/google-agent-atlas",
      target: "_blank",
      rel: "noopener noreferrer",
      class: "sm:hidden hover:text-[var(--ink)] transition-colors whitespace-nowrap",
    },
    ["GitHub"]
  );
  const blSponsor = el(
    "a",
    {
      href: "https://github.com/sponsors/hasanyahsitr",
      target: "_blank",
      rel: "noopener noreferrer",
      class: "md:hidden text-[var(--accent)] hover:underline whitespace-nowrap",
    },
    ["Sponsor"]
  );
  const blDisclaimer = el("span", { class: "whitespace-nowrap" });

  const hudBl = el(
    "div",
    {
      class:
        "pointer-events-auto flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11.5px] sm:text-xs text-[var(--muted)]",
    },
    [
      blBrand,
      el(
        "a",
        {
          href: "https://github.com/hasanyahsitr",
          target: "_blank",
          rel: "noopener noreferrer",
          class: "text-[var(--mid)] hover:text-[var(--ink)] transition-colors whitespace-nowrap",
        },
        ["@hasanyahsitr"]
      ),
      el(
        "a",
        {
          href: "https://hasanyahsi.com",
          target: "_blank",
          rel: "noopener noreferrer",
          class: "hover:text-[var(--ink)] transition-colors whitespace-nowrap",
        },
        ["hasanyahsi.com"]
      ),
      blGitHub,
      blSponsor,
      blData,
      blDisclaimer,
    ]
  );

  function hudStat() {
    const val = el("span", { class: "font-mono text-xs font-medium tabular-nums text-[var(--ink)]" });
    const lbl = el("span", { class: "text-[11px] text-[var(--muted)]" });
    return {
      node: el("div", { class: "flex items-baseline gap-1 whitespace-nowrap" }, [val, lbl]),
      val,
      lbl,
    };
  }
  const hLayers = hudStat();
  const hOrgs = hudStat();
  const hRepos = hudStat();
  const hStars = hudStat();

  const hExplored = hudStat();
  hExplored.val.className = "font-mono text-xs font-medium tabular-nums text-[var(--accent)]";
  const hResetBtn = el(
    "button",
    {
      type: "button",
      class:
        "px-1.5 py-0.5 text-[11px] font-mono rounded border border-[var(--border-subtle)] bg-transparent text-[var(--muted)] hover:text-[var(--ink)] hover:border-[var(--border)] cursor-pointer transition-colors whitespace-nowrap",
    },
    ["×"]
  );
  hResetBtn.addEventListener("click", callbacks.onClearExplored);

  const hExploredWrap = el("div", { hidden: true, class: "flex items-center gap-2 shrink-0" }, [
    el("span", { class: "w-px h-3 bg-[var(--border)]", "aria-hidden": "true" }),
    hExplored.node,
    hResetBtn,
  ]);

  const hudBr = el(
    "div",
    {
      class:
        "pointer-events-auto flex flex-wrap items-center gap-x-2.5 gap-y-1",
    },
    [
      hLayers.node,
      el("span", { class: "w-px h-3 bg-[var(--border)]", "aria-hidden": "true" }),
      hOrgs.node,
      el("span", { class: "w-px h-3 bg-[var(--border)]", "aria-hidden": "true" }),
      hRepos.node,
      el("span", { class: "hidden sm:inline w-px h-3 bg-[var(--border)]", "aria-hidden": "true" }),
      el("div", { class: "hidden sm:block" }, [hStars.node]),
      hExploredWrap,
    ]
  );

  const atlasHud = el(
    "div",
    {
      class:
        "atlas-hud flex flex-col lg:flex-row lg:items-center justify-between gap-1.5",
    },
    [hudBl, hudBr]
  );

  // === Full Matte Footer (Stack & Pulse Views) ===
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
      class: "font-mono text-base font-medium tabular-nums text-[var(--ink)]",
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
    class: "text-xs text-[var(--muted)] hover:text-[var(--ink)] transition-colors",
  });
  const repoLink = el("a", {
    href: "https://github.com/hasanyahsitr/google-agent-atlas",
    target: "_blank",
    rel: "noopener noreferrer",
    class: "text-xs text-[var(--muted)] hover:text-[var(--ink)] transition-colors",
  });
  const dataLink = el("a", {
    href: "/data/latest.json",
    target: "_blank",
    rel: "noopener noreferrer",
    class: "text-xs text-[var(--muted)] hover:text-[var(--ink)] transition-colors",
  });
  const sponsorText = el("span", {});
  const sponsorBtn = el(
    "a",
    {
      href: "https://github.com/sponsors/hasanyahsitr",
      target: "_blank",
      rel: "noopener noreferrer",
      class:
        "inline-flex items-center px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)] hover:opacity-90 transition-opacity whitespace-nowrap",
    },
    [sponsorText]
  );

  const disclaimerEl = el("p", {
    class: "text-xs leading-relaxed text-[var(--muted)] m-0",
  });

  const root = el("footer", { class: "matte-card p-5 space-y-4 mt-4" }, [
    el("div", { class: "flex flex-col lg:flex-row lg:items-end justify-between gap-4" }, [
      el("div", { class: "max-w-xl space-y-1" }, [captionEl, metaEl]),
      el("div", { class: "grid grid-cols-3 sm:grid-cols-5 gap-x-6 gap-y-2 shrink-0" }, [
        kRepos.node,
        kLayers.node,
        kStars.node,
        kForks.node,
        kActive.node,
      ]),
    ]),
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
  ]);

  return {
    root,
    atlasHud,
    update({ locale, view, snapshotDate, orgCount, exploredCount, kpis }) {
      const t = I18N[locale];
      const isAtlas = view === "atlas";
      atlasHud.hidden = !isAtlas;
      root.hidden = isAtlas;

      blData.textContent = t.footerDataShort;
      blSponsor.textContent = t.sponsorShort;
      blDisclaimer.textContent = t.footerDisclaimerShort;

      hLayers.val.textContent = String(kpis.layers);
      hLayers.lbl.textContent = t.layersUnit;
      hOrgs.val.textContent = String(orgCount);
      hOrgs.lbl.textContent = t.orgsUnit;
      hRepos.val.textContent = formatNumber(kpis.repos, locale);
      hRepos.lbl.textContent = t.reposLabel;
      hStars.val.textContent = formatNumber(kpis.stars, locale);
      hStars.lbl.textContent = t.starsUnit;

      if (exploredCount > 0) {
        hExploredWrap.hidden = false;
        hExplored.val.textContent = `${exploredCount}/${kpis.repos}`;
        hExplored.lbl.textContent = t.exploredLabel;
        hResetBtn.textContent = t.resetExplored;
        hResetBtn.setAttribute("aria-label", t.resetExploredAria);
      } else {
        hExploredWrap.hidden = true;
      }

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
