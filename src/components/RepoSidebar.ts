import { getCuratorNote } from "../data/field-notes";
import { I18N, formatCompact, formatDelta, formatNumber } from "../data/i18n";
import { LAYER_MAP, LAYERS } from "../data/layers";
import { getRepoMeta } from "../data/repo-meta";
import { buildLayerStations, buildOrgStations, type ArchStation } from "../lib/arch-math";
import { foldSearch, safeExternalUrl, safeGithubUrl, type AtlasIndex } from "../lib/atlas-index";
import { loadDisciplineShard } from "../lib/catalog-loader";
import { clearChildren, el, svgIcon } from "../lib/dom";
import type { ArchScope } from "./AtlasView";
import type {
  CatalogManifest,
  CatalogResource,
  DisciplineManifest,
  EcosystemId,
  Locale,
  ResourceKind,
  SkillLevel,
} from "../types/atlas";

export interface RepoSidebarCallbacks {
  onToggleExplored: (key: string) => Set<string>;
  onToggleExploreBatch: (keys: string[]) => Set<string>;
  onNavigateRepo: (fullName: string) => void;
  onNavigateSkill?: (disciplineId: string, skillId: string) => void;
  onSelectStation?: (stationId: string, scope: ArchScope) => void;
  onSearchTopic?: (topic: string) => void;
  onCompareRepo?: (fullName: string) => void;
  onOpenStateChange?: (open: boolean, activeKey: string | null) => void;
  onClose: () => void;
  onAnnounce: (msg: string) => void;
}

export interface RepoSidebarRefs {
  scrim: HTMLElement;
  drawer: HTMLElement;
  open: (fullName: string, locale: Locale, explored: Set<string>, pushHistory?: boolean) => void;
  openStation: (
    station: ArchStation,
    scope: ArchScope,
    locale: Locale,
    explored: Set<string>
  ) => void;
  openDiscipline: (disciplineId: string, locale: Locale, explored: Set<string>) => void;
  openSkill: (
    disciplineId: string,
    skillId: string,
    locale: Locale,
    explored: Set<string>,
    pushHistory?: boolean
  ) => void;
  refresh: (locale: Locale, explored: Set<string>) => void;
  close: () => void;
  isOpen: () => boolean;
  currentRepo: () => string | null;
}

type DrawerEntry =
  | { kind: "repo"; fullName: string }
  | { kind: "station"; station: ArchStation; scope: ArchScope }
  | { kind: "discipline"; disciplineId: string }
  | { kind: "skill"; disciplineId: string; skillId: string };

const PAGE_SIZE = 40;

function getFocusable(container: HTMLElement): HTMLElement[] {
  return Array.from(
    container.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]):not([hidden]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )
  ).filter((node) => !node.hasAttribute("hidden") && node.offsetParent !== null);
}

function isDesktopViewport(): boolean {
  return typeof window !== "undefined" && window.innerWidth >= 1024;
}

export function createRepoSidebar(
  index: AtlasIndex,
  manifest: CatalogManifest,
  callbacks: RepoSidebarCallbacks
): RepoSidebarRefs {
  const discMap = new Map<string, DisciplineManifest>(
    manifest.disciplines.map((d) => [d.id, d])
  );

  const backIcon = () =>
    svgIcon(
      "0 0 24 24",
      [{ d: "m15 18-6-6 6-6", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" }],
      "w-3.5 h-3.5"
    );

  const backLabelEl = el("span", { class: "truncate max-w-[190px]" }, [I18N.en.backLabel]);
  const backBtn = el(
    "button",
    {
      type: "button",
      id: "sb-back",
      class:
        "inline-flex items-center gap-1 px-2 py-1 min-h-[2rem] rounded-lg border border-transparent hover:border-[var(--border)] bg-transparent text-xs font-medium text-[var(--mid)] hover:text-[var(--ink)] cursor-pointer min-w-0 transition-colors",
    },
    [backIcon(), backLabelEl]
  );

  const closeBtn = el(
    "button",
    {
      type: "button",
      id: "sb-close",
      "aria-label": I18N.en.closeLabel,
      class:
        "inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[var(--border)] bg-transparent text-[var(--mid)] hover:text-[var(--ink)] hover:border-[var(--accent-border)] cursor-pointer shrink-0 transition-colors",
    },
    [
      svgIcon(
        "0 0 24 24",
        [{ d: "M18 6 6 18M6 6l12 12", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" }],
        "w-4 h-4"
      ),
    ]
  );

  const searchInput = el("input", {
    type: "search",
    id: "sb-search",
    name: "sb-search",
    "aria-label": I18N.en.sidebarSearchAria,
    class:
      "sb-search w-full h-9 px-3 text-xs rounded-lg border border-[var(--border)] bg-[var(--subtle)] text-[var(--ink)] placeholder:text-[var(--muted)]",
    placeholder: I18N.en.sidebarSearchPlaceholder,
    autocomplete: "off",
  }) as HTMLInputElement;

  const header = el(
    "div",
    { class: "px-4 pt-3.5 pb-3 border-b border-[var(--border-subtle)] space-y-2.5 shrink-0" },
    [
      el("div", { class: "flex items-center justify-between gap-2" }, [backBtn, closeBtn]),
      searchInput,
    ]
  );

  const body = el("div", { class: "flex-1 overflow-y-auto px-5 py-5 space-y-5 min-h-0" });

  const footerWrap = el("div", {
    class:
      "shrink-0 border-t border-[var(--border-subtle)] bg-[var(--panel-solid)] sidebar-footer-fade px-5 py-3.5 space-y-2.5",
  });

  const scrim = el("div", { class: "sidebar-scrim", "aria-hidden": "true" });
  const drawer = el(
    "aside",
    {
      id: "repo-sidebar",
      class: "sidebar-drawer",
      role: "dialog",
      "aria-modal": "false",
      "aria-label": "Details drawer",
    },
    [header, body, footerWrap]
  );

  let locale: Locale = "en";
  let explored = new Set<string>();
  let history: DrawerEntry[] = [];
  let activeEntry: DrawerEntry | null = null;
  let lastTrigger: HTMLElement | null = null;
  let lastTriggerRepo: string | null = null;
  let openState = false;

  // Skill Library filter & pagination state
  let skillKindFilter: ResourceKind | "all" = "all";
  let skillEcoFilter: EcosystemId | "all" = "all";
  let skillLevelFilter: SkillLevel | "all" = "all";
  let skillShownCount = PAGE_SIZE;
  let skillRenderToken = 0;

  function syncDockMode(): void {
    const docked = isDesktopViewport();
    drawer.classList.toggle("is-docked", docked);
    scrim.classList.toggle("is-docked", docked);
    drawer.setAttribute("aria-modal", docked ? "false" : "true");
    const app = document.getElementById("app");
    if (app) app.inert = openState && !docked;
  }

  function applyCheckBtnState(btn: HTMLButtonElement, isDone: boolean, doneText: string, idleText: string): void {
    btn.setAttribute("aria-pressed", String(isDone));
    btn.className = [
      "inline-flex items-center gap-1.5 px-2.5 py-1 min-h-[2rem] rounded-lg text-xs font-medium border cursor-pointer transition-colors shrink-0",
      isDone
        ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
        : "border-[var(--border)] bg-transparent text-[var(--mid)] hover:text-[var(--ink)] hover:border-[var(--accent-border)]",
    ].join(" ");
    btn.replaceChildren(
      el("span", { "aria-hidden": "true" }, [isDone ? "✓" : "○"]),
      el("span", {}, [isDone ? doneText : idleText])
    );
  }

  function copyWithFeedback(cmd: string, btn: HTMLButtonElement): void {
    const t = I18N[locale];
    const restore = () => {
      btn.textContent = t.rdCopy;
    };
    const fail = () => {
      btn.textContent = t.copyFailed;
      callbacks.onAnnounce(t.copyFailed);
      setTimeout(restore, 1600);
    };
    if (!navigator.clipboard?.writeText) {
      fail();
      return;
    }
    navigator.clipboard
      .writeText(cmd)
      .then(() => {
        btn.textContent = t.rdCopied;
        callbacks.onAnnounce(t.rdCopied);
        setTimeout(restore, 1400);
      })
      .catch(fail);
  }

  function notifyOpenState(): void {
    let key: string | null = null;
    if (activeEntry?.kind === "repo") key = activeEntry.fullName;
    else if (activeEntry?.kind === "skill") key = `skill:${activeEntry.skillId}`;
    callbacks.onOpenStateChange?.(openState, key);
  }

  function getStationForRepo(fullName: string): { station: ArchStation; scope: ArchScope } | null {
    const repo = index.toolMap.get(fullName);
    if (!repo) return null;
    const layerSt = buildLayerStations(index.allTools, LAYERS, locale).find(
      (s) => s.id === repo.layer
    );
    return layerSt ? { station: layerSt, scope: "layers" } : null;
  }

  function renderProgressBar(done: number, total: number, labelText: string): HTMLElement {
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    return el("div", { class: "space-y-1.5" }, [
      el("div", { class: "flex items-center justify-between text-[11px] font-mono text-[var(--accent)] tabular-nums" }, [
        el("span", {}, [labelText]),
        el("span", {}, [`${pct}%`]),
      ]),
      el("div", { class: "h-1.5 w-full rounded-full bg-[var(--border)] overflow-hidden", "aria-hidden": "true" }, [
        el("div", { class: "h-full bg-[var(--accent)] transition-all duration-300", style: `width: ${pct}%` }),
      ]),
    ]);
  }

  function renderRepoFooter(fullName: string, safeUrl: string, docsUrl?: string): void {
    const t = I18N[locale];
    const cloneCmd = `gh repo clone ${fullName}`;
    const copyBtn = el(
      "button",
      {
        type: "button",
        "aria-label": t.copyCloneAria(fullName),
        class:
          "shrink-0 px-2.5 py-1 min-h-[2rem] text-xs font-mono rounded-md border border-[var(--border)] bg-transparent text-[var(--mid)] hover:text-[var(--ink)] hover:border-[var(--accent-border)] cursor-pointer",
      },
      [t.rdCopy]
    );
    copyBtn.addEventListener("click", () => copyWithFeedback(cloneCmd, copyBtn));

    const actions: HTMLElement[] = [
      el(
        "a",
        {
          href: safeUrl,
          target: "_blank",
          rel: "noopener noreferrer",
          class:
            "flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-[10px] text-sm font-semibold bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] transition-colors",
        },
        [t.rdOpenGh]
      ),
    ];
    if (docsUrl) {
      actions.push(
        el(
          "a",
          {
            href: safeExternalUrl(docsUrl),
            target: "_blank",
            rel: "noopener noreferrer",
            class:
              "inline-flex items-center justify-center px-3.5 py-2.5 rounded-[10px] text-xs font-medium border border-[var(--border)] bg-[var(--subtle)] text-[var(--ink)] hover:border-[var(--accent-border)] transition-colors shrink-0",
          },
          [`${t.rdDocsLink} ↗`]
        )
      );
    }

    footerWrap.replaceChildren(
      el(
        "div",
        {
          class:
            "flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-[var(--subtle)] border border-[var(--border-subtle)]",
        },
        [el("code", { class: "text-xs font-mono text-[var(--ink)] truncate" }, [cloneCmd]), copyBtn]
      ),
      el("div", { class: "flex items-center gap-2" }, actions)
    );
    footerWrap.hidden = false;
  }

  function renderDiscipline(disciplineId: string, focusHeading = false): void {
    const disc = discMap.get(disciplineId);
    if (!disc) return;
    const t = I18N[locale];
    activeEntry = { kind: "discipline", disciplineId };

    const title = locale === "tr" ? disc.title_tr : disc.title_en;
    const desc = locale === "tr" ? disc.desc_tr : disc.desc_en;
    backLabelEl.textContent = t.backToFullMap;
    searchInput.placeholder = t.stackDirectoryFilter;
    drawer.setAttribute("aria-label", title);
    clearChildren(body);
    body.scrollTop = 0;

    const skillKeys = disc.skills.map((s) => `skill:${s.id}`);
    const doneCount = skillKeys.filter((k) => explored.has(k)).length;
    const h2 = el(
      "h2",
      {
        tabindex: "-1",
        class: "text-2xl font-semibold tracking-[-0.03em] text-[var(--ink)] m-0 focus:outline-none",
      },
      [title]
    );

    body.appendChild(
      el("div", { class: "space-y-3" }, [
        el("div", { class: "text-[11px] font-mono uppercase tracking-[0.08em] text-[var(--accent)]" }, [
          t.disciplineStatsLine(disc.skills.length, formatNumber(disc.resource_count, locale)),
        ]),
        h2,
        el("p", { class: "text-[13px] leading-relaxed text-[var(--mid)] m-0" }, [desc]),
        renderProgressBar(doneCount, disc.skills.length, `${doneCount} / ${disc.skills.length} ${t.masteredLabel}`),
      ])
    );

    // Filter matching inside drawer
    const q = foldSearch(searchInput.value.trim());
    const skills = disc.skills.filter((s) => {
      if (!q) return true;
      return foldSearch(`${s.title_en} ${s.title_tr} ${s.desc_en} ${s.desc_tr}`).includes(q);
    });

    const checklist = el(
      "div",
      { class: "divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]" },
      skills.map((sk) => {
        const key = `skill:${sk.id}`;
        const isDone = explored.has(key);
        const circleBtn = el(
          "button",
          {
            type: "button",
            "aria-pressed": String(isDone),
            "aria-label": `${sk.title_en}: ${isDone ? t.masteredDone : t.markMastered}`,
            class: [
              "w-5 h-5 rounded-full border flex items-center justify-center shrink-0 cursor-pointer transition-colors text-[10px] font-bold p-0",
              isDone
                ? "bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-ink)]"
                : "bg-transparent border-[var(--border)] text-transparent hover:border-[var(--accent)]",
            ].join(" "),
          },
          ["✓"]
        );
        circleBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          explored = callbacks.onToggleExplored(key);
          renderDiscipline(disciplineId, false);
        });

        const kindSummary = (["course", "skill", "docs", "repo", "paper"] as ResourceKind[])
          .filter((k) => (sk.kinds[k] || 0) > 0)
          .slice(0, 3)
          .map((k) => `${sk.kinds[k]} ${k}`)
          .join(" · ");

        const rowBtn = el(
          "button",
          {
            type: "button",
            class:
              "flex-1 min-w-0 text-left flex items-center justify-between gap-2 bg-transparent border-0 p-0 cursor-pointer group",
          },
          [
            el("div", { class: "min-w-0 space-y-0.5" }, [
              el("div", { class: "text-[13px] font-medium text-[var(--ink)] group-hover:text-[var(--accent)] truncate transition-colors" }, [
                locale === "tr" ? sk.title_tr : sk.title_en,
              ]),
              el("div", { class: "text-[11px] font-mono text-[var(--muted)] truncate" }, [
                kindSummary || (locale === "tr" ? sk.desc_tr : sk.desc_en),
              ]),
            ]),
            el("span", { class: "font-mono text-[11px] text-[var(--accent)] tabular-nums shrink-0" }, [
              `${formatNumber(sk.resource_count, locale)} →`,
            ]),
          ]
        );
        rowBtn.addEventListener("click", () => {
          searchInput.value = "";
          skillKindFilter = "all";
          skillEcoFilter = "all";
          skillLevelFilter = "all";
          skillShownCount = PAGE_SIZE;
          history.push({ kind: "discipline", disciplineId });
          renderSkill(disciplineId, sk.id, true);
        });

        return el("div", { class: "py-2.5 flex items-center gap-3" }, [circleBtn, rowBtn]);
      })
    );
    body.appendChild(checklist);

    // Connected disciplines
    const connected = disc.links.map((id) => discMap.get(id)).filter((d): d is DisciplineManifest => Boolean(d));
    if (connected.length > 0) {
      body.appendChild(
        el("div", { class: "space-y-2" }, [
          el("h3", { class: "text-[11px] font-mono uppercase tracking-[0.09em] text-[var(--muted)] m-0" }, [
            t.connectedDisciplines,
          ]),
          el(
            "div",
            { class: "flex flex-wrap gap-1.5" },
            connected.map((cd) => {
              const chip = el(
                "button",
                {
                  type: "button",
                  class:
                    "px-2.5 py-1 min-h-[1.875rem] rounded-full border border-[var(--border)] bg-[var(--subtle)] text-xs text-[var(--mid)] hover:text-[var(--ink)] hover:border-[var(--accent-border)] cursor-pointer transition-colors",
                },
                [locale === "tr" ? cd.short_tr : cd.short_en]
              );
              chip.addEventListener("click", () => {
                history.push({ kind: "discipline", disciplineId });
                callbacks.onSelectStation?.(cd.id, "disciplines");
                renderDiscipline(cd.id, true);
              });
              return chip;
            })
          ),
        ])
      );
    }

    // Batch master button in footer
    const allDone = skillKeys.length > 0 && skillKeys.every((k) => explored.has(k));
    const batchBtn = el(
      "button",
      {
        type: "button",
        class: [
          "w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-[10px] text-sm font-semibold border-0 cursor-pointer transition-colors",
          allDone
            ? "bg-[var(--subtle)] text-[var(--ink)] border border-[var(--border)]"
            : "bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]",
        ].join(" "),
      },
      [allDone ? t.unmarkAllSkillsMastered(skillKeys.length) : t.markAllSkillsMastered(skillKeys.length)]
    );
    batchBtn.addEventListener("click", () => {
      explored = callbacks.onToggleExploreBatch(skillKeys);
      renderDiscipline(disciplineId, false);
    });
    footerWrap.replaceChildren(batchBtn);
    footerWrap.hidden = false;

    notifyOpenState();
    if (focusHeading) h2.focus();
  }

  function renderResourceCard(res: CatalogResource, idx: number): HTMLElement {
    const t = I18N[locale];
    const rKey = `res:${res.id}`;
    const done = explored.has(rKey);

    const checkBtn = el(
      "button",
      {
        type: "button",
        "aria-pressed": String(done),
        "aria-label": `${res.title}: ${done ? t.exploredDone : t.markExplored}`,
        class: [
          "w-5 h-5 mt-0.5 rounded-full border flex items-center justify-center shrink-0 cursor-pointer transition-colors text-[10px] font-bold p-0",
          done
            ? "bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-ink)]"
            : "bg-transparent border-[var(--border)] text-transparent hover:border-[var(--accent)]",
        ].join(" "),
      },
      ["✓"]
    );
    checkBtn.addEventListener("click", () => {
      explored = callbacks.onToggleExplored(rKey);
      const nowDone = explored.has(rKey);
      checkBtn.setAttribute("aria-pressed", String(nowDone));
      checkBtn.className = [
        "w-5 h-5 mt-0.5 rounded-full border flex items-center justify-center shrink-0 cursor-pointer transition-colors text-[10px] font-bold p-0",
        nowDone
          ? "bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-ink)]"
          : "bg-transparent border-[var(--border)] text-transparent hover:border-[var(--accent)]",
      ].join(" ");
    });

    const installRow =
      res.install
        ? (() => {
            const copyBtn = el(
              "button",
              {
                type: "button",
                class:
                  "shrink-0 px-2 py-0.5 text-[10px] font-mono rounded border border-[var(--border)] bg-transparent text-[var(--mid)] hover:text-[var(--ink)] cursor-pointer",
              },
              [t.rdCopy]
            );
            copyBtn.addEventListener("click", () => copyWithFeedback(res.install!, copyBtn));
            return el(
              "div",
              { class: "flex items-center justify-between gap-2 px-2 py-1 mt-1.5 rounded bg-[var(--bg)] border border-[var(--border-subtle)]" },
              [el("code", { class: "text-[10.5px] font-mono text-[var(--ink)] truncate" }, [res.install]), copyBtn]
            );
          })()
        : null;

    const metric =
      typeof res.stars === "number" && res.stars > 0
        ? `★ ${formatCompact(res.stars, locale)}`
        : res.year
          ? String(res.year)
          : res.provider;

    // Apply content-visibility: auto ONLY on cards below the fold (index >= 8)
    const deferCls = idx >= 8 ? " deferred-resource-card" : "";

    return el(
      "article",
      {
        class: `p-3 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--subtle)] space-y-1.5${deferCls}`,
      },
      [
        el("div", { class: "flex items-start gap-2.5" }, [
          checkBtn,
          el("div", { class: "min-w-0 flex-1 space-y-1" }, [
            el("div", { class: "flex flex-wrap items-center gap-1.5 text-[10px] font-mono uppercase" }, [
              el("span", { class: "px-1.5 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent)]" }, [res.kind]),
              el("span", { class: "px-1.5 py-0.5 rounded border border-[var(--border)] text-[var(--mid)]" }, [res.ecosystem]),
              el("span", { class: "text-[var(--muted)] lowercase" }, [res.level]),
              el("span", { class: "ml-auto text-[var(--muted)] tabular-nums normal-case truncate max-w-[120px]" }, [metric]),
            ]),
            el(
              "a",
              {
                href: safeExternalUrl(res.url),
                target: "_blank",
                rel: "noopener noreferrer",
                class: "block text-[13px] font-semibold text-[var(--ink)] hover:text-[var(--accent)] leading-snug transition-colors break-words",
              },
              [`${res.title} ↗`]
            ),
            el("p", { class: "text-[11.5px] leading-relaxed text-[var(--mid)] m-0 line-clamp-2" }, [
              res.summary,
            ]),
            installRow,
          ]),
        ]),
      ]
    );
  }

  function renderSkill(disciplineId: string, skillId: string, focusHeading = false): void {
    const disc = discMap.get(disciplineId);
    const skill = disc?.skills.find((s) => s.id === skillId);
    if (!disc || !skill) return;

    const token = ++skillRenderToken;
    const t = I18N[locale];
    activeEntry = { kind: "skill", disciplineId, skillId };
    callbacks.onNavigateSkill?.(disciplineId, skillId);

    const skillKey = `skill:${skillId}`;
    const discTitle = locale === "tr" ? disc.title_tr : disc.title_en;
    const skillTitle = locale === "tr" ? skill.title_tr : skill.title_en;
    const skillDesc = locale === "tr" ? skill.desc_tr : skill.desc_en;

    backLabelEl.textContent = t.backToStation(locale === "tr" ? disc.short_tr : disc.short_en);
    searchInput.placeholder = t.sidebarSearchPlaceholder;
    drawer.setAttribute("aria-label", skillTitle);
    clearChildren(body);
    body.scrollTop = 0;

    const checkBtn = el("button", { type: "button" });
    applyCheckBtnState(checkBtn, explored.has(skillKey), t.masteredDone, t.markMastered);
    checkBtn.addEventListener("click", () => {
      explored = callbacks.onToggleExplored(skillKey);
      applyCheckBtnState(checkBtn, explored.has(skillKey), t.masteredDone, t.markMastered);
      callbacks.onAnnounce(`${skillTitle}: ${explored.has(skillKey) ? t.masteredDone : t.markMastered}`);
    });

    const h2 = el(
      "h2",
      {
        tabindex: "-1",
        class: "text-xl font-semibold tracking-[-0.03em] text-[var(--ink)] m-0 focus:outline-none",
      },
      [skillTitle]
    );

    const filterArea = el("div", { class: "space-y-2" });
    const listArea = el("div", { class: "space-y-2.5" }, [
      el("div", { class: "py-10 text-center text-xs font-mono text-[var(--muted)]" }, [
        t.loadingResources,
      ]),
    ]);

    body.append(
      el("div", { class: "space-y-2.5" }, [
        el("div", { class: "flex flex-wrap items-center justify-between gap-2" }, [
          el("span", { class: "text-[11px] font-mono uppercase tracking-[0.06em] text-[var(--accent)]" }, [
            `${discTitle} · ${formatNumber(skill.resource_count, locale)}`,
          ]),
          checkBtn,
        ]),
        h2,
        el("p", { class: "text-xs leading-relaxed text-[var(--mid)] m-0" }, [skillDesc]),
      ]),
      filterArea,
      listArea
    );

    footerWrap.hidden = true;
    notifyOpenState();
    if (focusHeading) h2.focus();

    const drawResources = (resources: CatalogResource[]) => {
      if (token !== skillRenderToken) return;
      const q = foldSearch(searchInput.value.trim());
      const filtered = resources.filter((r) => {
        if (skillKindFilter !== "all" && r.kind !== skillKindFilter) return false;
        if (skillEcoFilter !== "all" && r.ecosystem !== skillEcoFilter) return false;
        if (skillLevelFilter !== "all" && r.level !== skillLevelFilter) return false;
        if (q && !foldSearch(`${r.title} ${r.summary} ${r.provider} ${r.ecosystem} ${r.kind}`).includes(q)) return false;
        return true;
      });

      // Render filter chip rows
      const mkChip = <T extends string>(current: T, val: T, label: string, onPick: (v: T) => void) => {
        const active = current === val;
        const btn = el(
          "button",
          {
            type: "button",
            "aria-pressed": String(active),
            class: [
              "px-2 py-1 min-h-[1.75rem] rounded-md text-[11px] font-medium border cursor-pointer whitespace-nowrap transition-colors",
              active
                ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                : "border-[var(--border-subtle)] bg-transparent text-[var(--mid)] hover:text-[var(--ink)]",
            ].join(" "),
          },
          [label]
        );
        btn.addEventListener("click", () => {
          onPick(val);
          skillShownCount = PAGE_SIZE;
          drawResources(resources);
        });
        return btn;
      };

      clearChildren(filterArea);
      filterArea.append(
        el("div", { class: "flex flex-wrap gap-1" }, [
          mkChip(skillKindFilter, "all", t.kindAll, (v) => (skillKindFilter = v)),
          mkChip(skillKindFilter, "course", t.kindCourse, (v) => (skillKindFilter = v)),
          mkChip(skillKindFilter, "skill", t.kindSkill, (v) => (skillKindFilter = v)),
          mkChip(skillKindFilter, "docs", t.kindDocs, (v) => (skillKindFilter = v)),
          mkChip(skillKindFilter, "repo", t.kindRepo, (v) => (skillKindFilter = v)),
          mkChip(skillKindFilter, "paper", t.kindPaper, (v) => (skillKindFilter = v)),
        ]),
        el("div", { class: "flex flex-wrap items-center gap-1" }, [
          mkChip(skillEcoFilter, "all", t.allEcosystems, (v) => (skillEcoFilter = v)),
          mkChip(skillEcoFilter, "google", t.ecoGoogle, (v) => (skillEcoFilter = v)),
          mkChip(skillEcoFilter, "claude", t.ecoClaude, (v) => (skillEcoFilter = v)),
          mkChip(skillEcoFilter, "openai", t.ecoOpenai, (v) => (skillEcoFilter = v)),
          mkChip(skillEcoFilter, "open", t.ecoOpen, (v) => (skillEcoFilter = v)),
        ]),
        el("div", { class: "flex flex-wrap items-center justify-between gap-2" }, [
          el("div", { class: "flex flex-wrap gap-1" }, [
            mkChip(skillLevelFilter, "all", t.levelAll, (v) => (skillLevelFilter = v)),
            mkChip(skillLevelFilter, "beginner", t.levelBeginner, (v) => (skillLevelFilter = v)),
            mkChip(skillLevelFilter, "intermediate", t.levelIntermediate, (v) => (skillLevelFilter = v)),
            mkChip(skillLevelFilter, "advanced", t.levelAdvanced, (v) => (skillLevelFilter = v)),
          ]),
          el("span", { class: "text-[10.5px] font-mono text-[var(--muted)] tabular-nums" }, [
            t.showingOf(Math.min(skillShownCount, filtered.length), filtered.length),
          ]),
        ])
      );

      clearChildren(listArea);
      if (filtered.length === 0) {
        listArea.appendChild(
          el("p", { class: "py-8 text-center text-xs text-[var(--muted)] m-0" }, [t.emptyFilterTitle])
        );
        return;
      }

      const slice = filtered.slice(0, skillShownCount);
      slice.forEach((res, idx) => listArea.appendChild(renderResourceCard(res, idx)));

      const remaining = filtered.length - slice.length;
      if (remaining > 0) {
        const moreBtn = el(
          "button",
          {
            type: "button",
            class:
              "w-full py-2.5 rounded-[10px] border border-[var(--accent-border)] bg-[var(--accent-soft)] text-xs font-semibold text-[var(--accent)] cursor-pointer hover:opacity-90",
          },
          [t.loadMoreBtn(remaining)]
        );
        moreBtn.addEventListener("click", () => {
          skillShownCount += PAGE_SIZE;
          drawResources(resources);
        });
        listArea.appendChild(moreBtn);
      }
    };

    loadDisciplineShard(disciplineId)
      .then((shard) => {
        if (token !== skillRenderToken) return;
        const skillRes = shard.resources.filter((r) => r.skill_id === skillId);
        drawResources(skillRes);
      })
      .catch(() => {
        if (token !== skillRenderToken) return;
        const retryBtn = el(
          "button",
          {
            type: "button",
            class:
              "px-3 py-1.5 rounded-lg border border-[var(--accent)] text-xs font-medium text-[var(--accent)] bg-transparent cursor-pointer",
          },
          [t.retryBtn]
        );
        retryBtn.addEventListener("click", () => renderSkill(disciplineId, skillId, false));
        listArea.replaceChildren(
          el("div", { class: "py-8 text-center space-y-2.5 text-xs text-[var(--muted)]" }, [
            el("div", {}, [t.loadResourcesError]),
            retryBtn,
          ])
        );
      });
  }

  function renderStation(station: ArchStation, scope: ArchScope, focusHeading = false): void {
    if (scope === "disciplines") {
      renderDiscipline(station.id, focusHeading);
      return;
    }

    const t = I18N[locale];
    activeEntry = { kind: "station", station, scope };

    backLabelEl.textContent = t.backToFullMap;
    searchInput.placeholder = t.stackDirectoryFilter;
    drawer.setAttribute("aria-label", station.title);
    clearChildren(body);
    body.scrollTop = 0;

    const doneCount = station.repos.filter((r) => explored.has(r.full_name)).length;
    const h2 = el(
      "h2",
      {
        tabindex: "-1",
        class: "text-2xl font-semibold tracking-[-0.03em] text-[var(--ink)] m-0 focus:outline-none",
      },
      [station.title]
    );

    body.appendChild(
      el("div", { class: "space-y-2.5" }, [
        el("div", { class: "text-[11px] font-mono uppercase tracking-[0.08em] text-[var(--accent)]" }, [
          `${doneCount} / ${station.count} ${t.exploredLabel}`,
        ]),
        h2,
        el("p", { class: "text-[13px] leading-relaxed text-[var(--mid)] m-0" }, [station.subtitle]),
        el("div", { class: "text-[11px] font-mono text-[var(--muted)] tabular-nums" }, [
          t.stationStatsLine(station.count, formatNumber(station.stars, locale)),
        ]),
        renderProgressBar(doneCount, station.repos.length, `${doneCount} / ${station.repos.length} ${t.exploredLabel}`),
      ])
    );

    const checklist = el(
      "div",
      { class: "divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]" },
      station.repos.map((repo) => {
        const isDone = explored.has(repo.full_name);
        const note = getCuratorNote(repo.full_name, repo);

        const circleBtn = el(
          "button",
          {
            type: "button",
            "aria-pressed": String(isDone),
            "aria-label": `${repo.name}: ${isDone ? t.exploredDone : t.markExplored}`,
            class: [
              "w-5 h-5 rounded-full border flex items-center justify-center shrink-0 cursor-pointer transition-colors text-[10px] font-bold p-0",
              isDone
                ? "bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-ink)]"
                : "bg-transparent border-[var(--border)] text-transparent hover:border-[var(--accent)]",
            ].join(" "),
          },
          ["✓"]
        );
        circleBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          explored = callbacks.onToggleExplored(repo.full_name);
          renderStation(station, scope, false);
        });

        const rowBtn = el(
          "button",
          {
            type: "button",
            "data-repo": repo.full_name,
            class:
              "flex-1 min-w-0 text-left flex items-center justify-between gap-2 bg-transparent border-0 p-0 cursor-pointer group",
          },
          [
            el("div", { class: "min-w-0" }, [
              el("div", { class: "flex items-center gap-1.5 min-w-0" }, [
                el("span", { class: "text-[13px] font-medium text-[var(--ink)] group-hover:text-[var(--accent)] truncate transition-colors" }, [
                  repo.name,
                ]),
                note
                  ? el("span", { class: "w-1.5 h-1.5 rounded-full bg-[var(--accent)] shrink-0", title: t.curatorDotLegend, "aria-hidden": "true" })
                  : null,
              ]),
              el("div", { class: "text-[11px] font-mono text-[var(--muted)] truncate" }, [
                `${repo.org} · ${repo.lang}`,
              ]),
            ]),
            el("span", { class: "font-mono text-[11px] text-[var(--accent)] tabular-nums shrink-0" }, [
              `${formatCompact(repo.stars, locale)} →`,
            ]),
          ]
        );
        rowBtn.addEventListener("click", () => renderRepo(repo.full_name, true, true, true));

        return el("div", { class: "py-2.5 flex items-center gap-3" }, [circleBtn, rowBtn]);
      })
    );
    body.appendChild(checklist);

    const names = station.repos.map((r) => r.full_name);
    const allDone = names.length > 0 && names.every((n) => explored.has(n));
    const batchBtn = el(
      "button",
      {
        type: "button",
        id: "sb-mark-all",
        class: [
          "w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-[10px] text-sm font-semibold border-0 cursor-pointer transition-colors",
          allDone
            ? "bg-[var(--subtle)] text-[var(--ink)] border border-[var(--border)]"
            : "bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]",
        ].join(" "),
      },
      [allDone ? t.unmarkAllExplored(names.length) : t.markAllExplored(names.length)]
    );
    batchBtn.addEventListener("click", () => {
      explored = callbacks.onToggleExploreBatch(names);
      renderStation(station, scope, false);
    });
    footerWrap.replaceChildren(batchBtn);
    footerWrap.hidden = false;

    notifyOpenState();
    if (focusHeading) h2.focus();
  }

  function renderRepo(
    fullName: string,
    pushHistory = false,
    notifyNav = false,
    focusHeading = false
  ): void {
    const repo = index.toolMap.get(fullName);
    if (!repo) return;

    if (pushHistory && activeEntry) history.push(activeEntry);
    activeEntry = { kind: "repo", fullName };
    if (notifyNav) callbacks.onNavigateRepo(fullName);

    const t = I18N[locale];
    const lDef = LAYER_MAP.get(repo.layer);
    const meta = getRepoMeta(repo.full_name);
    const isDone = explored.has(repo.full_name);

    const prevEntry = history[history.length - 1];
    backLabelEl.textContent = prevEntry
      ? prevEntry.kind === "station"
        ? t.backToStation(prevEntry.station.shortTitle)
        : prevEntry.kind === "discipline"
          ? t.backLabel
          : t.backLabel
      : t.backToStation(lDef ? (locale === "tr" ? lDef.short_tr : lDef.short_en) : repo.layer);

    searchInput.placeholder = t.sidebarSearchPlaceholder;
    drawer.setAttribute("aria-label", repo.full_name);
    clearChildren(body);
    body.scrollTop = 0;

    const checkBtn = el("button", { type: "button" });
    applyCheckBtnState(checkBtn, isDone, t.exploredDone, t.markExplored);
    checkBtn.addEventListener("click", () => {
      explored = callbacks.onToggleExplored(repo.full_name);
      applyCheckBtnState(checkBtn, explored.has(repo.full_name), t.exploredDone, t.markExplored);
      callbacks.onAnnounce(`${repo.name}: ${explored.has(repo.full_name) ? t.exploredDone : t.markExplored}`);
    });

    const compareBtn = callbacks.onCompareRepo
      ? (() => {
          const btn = el(
            "button",
            {
              type: "button",
              class:
                "inline-flex items-center px-2.5 py-1 min-h-[2rem] rounded-lg border border-[var(--border)] bg-transparent text-xs font-medium text-[var(--mid)] hover:text-[var(--ink)] hover:border-[var(--accent-border)] cursor-pointer",
            },
            [t.rdCompareBtn]
          );
          btn.addEventListener("click", () => callbacks.onCompareRepo?.(repo.full_name));
          return btn;
        })()
      : null;

    const headingEl = el(
      "h2",
      {
        tabindex: "-1",
        class: "text-xl font-semibold tracking-[-0.03em] text-[var(--ink)] break-all m-0 focus:outline-none",
      },
      [repo.full_name]
    );

    body.appendChild(
      el("div", { class: "space-y-2.5" }, [
        el("div", { class: "flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[var(--muted)]" }, [
          el("div", { class: "flex flex-wrap items-center gap-1.5 min-w-0" }, [
            el("span", { class: "px-1.5 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent)] uppercase text-[10px]" }, [
              repo.ecosystem || meta.ecosystem,
            ]),
            el("span", {}, [
              `${lDef ? (locale === "tr" ? lDef.short_tr : lDef.short_en) : repo.layer} · ${repo.lang} · ${repo.license}`,
            ]),
            repo.archived
              ? el("span", { class: "px-1.5 py-0.5 rounded border border-[var(--border)] bg-[var(--subtle)] text-[10px] text-[var(--mid)]" }, [t.archivedBadge])
              : null,
          ]),
          el("div", { class: "flex items-center gap-1.5" }, [compareBtn, checkBtn]),
        ]),
        headingEl,
        el("p", { class: "text-sm leading-relaxed text-[var(--mid)] m-0" }, [
          locale === "tr" ? repo.desc_tr : repo.desc_en,
        ]),
      ])
    );

    const stat = (label: string, val: string, sub?: string) =>
      el("div", { class: "space-y-0.5" }, [
        el("div", { class: "font-mono text-sm font-medium tabular-nums text-[var(--ink)]" }, [val]),
        el("div", { class: "text-[11px] text-[var(--muted)]" }, [label]),
        sub ? el("div", { class: "text-[11px] font-mono text-[var(--accent)]" }, [sub]) : null,
      ]);

    const deltaSub =
      typeof repo.delta_stars_7d === "number" && repo.delta_stars_7d !== 0
        ? `${formatDelta(repo.delta_stars_7d, locale)} ${t.win7d}`
        : undefined;

    body.appendChild(
      el("div", { class: "grid grid-cols-2 sm:grid-cols-4 gap-3 py-3.5 border-y border-[var(--border-subtle)]" }, [
        stat(t.rdStars, formatNumber(repo.stars, locale), deltaSub),
        stat(t.rdForks, formatNumber(repo.forks, locale)),
        stat(t.rdIssues, formatNumber(repo.issues, locale)),
        stat(t.rdPush, repo.pushed_at),
      ])
    );

    // Quickstart / install box (when different from plain gh repo clone)
    const installCmd = repo.install || meta.install;
    if (installCmd && !installCmd.startsWith("gh repo clone")) {
      const qCopy = el(
        "button",
        {
          type: "button",
          class:
            "shrink-0 px-2.5 py-1 min-h-[1.85rem] text-xs font-mono rounded-md border border-[var(--border)] bg-transparent text-[var(--mid)] hover:text-[var(--ink)] cursor-pointer",
        },
        [t.rdCopy]
      );
      qCopy.addEventListener("click", () => copyWithFeedback(installCmd, qCopy));
      body.appendChild(
        el("div", { class: "space-y-1.5" }, [
          el("h3", { class: "text-[11px] font-mono uppercase tracking-wider text-[var(--muted)] m-0" }, [
            t.rdQuickstartLabel,
          ]),
          el(
            "div",
            { class: "flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[var(--subtle)] border border-[var(--border-subtle)]" },
            [el("code", { class: "text-xs font-mono text-[var(--accent)] break-all" }, [installCmd]), qCopy]
          ),
        ])
      );
    }

    if (repo.latest_release) {
      body.appendChild(
        el("div", { class: "flex items-center justify-between gap-2 text-xs" }, [
          el("div", { class: "min-w-0 truncate" }, [
            el("span", { class: "text-[var(--muted)]" }, [`${t.rdLatestRelease}: `]),
            el("span", { class: "font-mono text-[var(--ink)]" }, [repo.latest_release.tag]),
            el("span", { class: "font-mono text-[var(--muted)] ml-2" }, [repo.latest_release.published_at]),
          ]),
          el(
            "a",
            {
              href: safeGithubUrl(repo.latest_release.url),
              target: "_blank",
              rel: "noopener noreferrer",
              class: "text-[var(--accent)] hover:underline shrink-0 py-1",
            },
            [t.rdOpenRelease]
          ),
        ])
      );
    }

    const note = getCuratorNote(repo.full_name, repo);
    if (note) {
      body.appendChild(
        el("div", { class: "border-l-2 border-[var(--accent)] bg-[var(--subtle)] pl-3.5 pr-3 py-3 rounded-r-lg space-y-1" }, [
          el("div", { class: "flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[11px] font-mono" }, [
            el("span", { class: "text-[var(--accent)]" }, [t.rdNoteHeading]),
            el("span", { class: "text-[var(--muted)] shrink-0" }, [locale === "tr" ? note.tag_tr : note.tag_en]),
          ]),
          el("p", { class: "text-[13px] leading-relaxed text-[var(--ink)] m-0" }, [
            locale === "tr" ? note.note_tr : note.note_en,
          ]),
        ])
      );
    }

    if (repo.topics && repo.topics.length > 0 && callbacks.onSearchTopic) {
      body.appendChild(
        el("div", { class: "space-y-1.5" }, [
          el("h3", { class: "text-[11px] font-mono uppercase tracking-wider text-[var(--muted)] m-0" }, [
            t.rdTopicsLabel,
          ]),
          el(
            "div",
            { class: "flex flex-wrap gap-1.5" },
            repo.topics.slice(0, 8).map((topic) => {
              const chip = el(
                "button",
                {
                  type: "button",
                  class:
                    "px-2 py-0.5 rounded-full border border-[var(--border-subtle)] bg-[var(--subtle)] text-[11px] font-mono text-[var(--mid)] hover:text-[var(--accent)] hover:border-[var(--accent-border)] cursor-pointer",
                },
                [`#${topic}`]
              );
              chip.addEventListener("click", () => callbacks.onSearchTopic?.(topic));
              return chip;
            })
          ),
        ])
      );
    }

    const peers = Array.from(index.archAdj.get(repo.full_name) ?? []);
    if (peers.length > 0) {
      body.appendChild(
        el("div", { class: "space-y-1.5" }, [
          el("h3", { class: "text-[11px] font-mono uppercase tracking-wider text-[var(--muted)] m-0" }, [t.rdLinks]),
          el(
            "div",
            { class: "divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]" },
            peers.map((pid) => {
              const pr = index.toolMap.get(pid);
              if (!pr) return null;
              const row = el(
                "button",
                {
                  type: "button",
                  class:
                    "w-full text-left py-2 px-1 flex items-center justify-between gap-2 bg-transparent border-0 hover:bg-[var(--subtle)] cursor-pointer text-xs",
                },
                [
                  el("span", { class: "text-[var(--ink)] truncate" }, [pr.full_name]),
                  el("span", { class: "font-mono text-[var(--accent)] shrink-0" }, [`${formatCompact(pr.stars, locale)} →`]),
                ]
              );
              row.addEventListener("click", () => renderRepo(pid, true, true, true));
              return row;
            })
          ),
        ])
      );
    }

    if (repo.contributors.length > 0) {
      body.appendChild(
        el("div", { class: "space-y-2" }, [
          el("h3", { class: "text-[11px] font-mono uppercase tracking-wider text-[var(--muted)] m-0" }, [t.rdContribs]),
          el(
            "div",
            { class: "flex flex-wrap gap-1.5 text-[11px] font-mono" },
            repo.contributors.map((c) =>
              el(
                "a",
                {
                  href: safeGithubUrl(`https://github.com/${c.login}`),
                  target: "_blank",
                  rel: "noopener noreferrer",
                  class:
                    "inline-flex items-center gap-1 px-2 py-1 min-h-[1.75rem] rounded-md border border-[var(--border-subtle)] bg-[var(--subtle)] text-[var(--mid)] hover:text-[var(--ink)] hover:border-[var(--accent-border)] transition-colors",
                },
                [`@${c.login} · ${formatNumber(c.commits, locale)}`]
              )
            )
          ),
        ])
      );
    }

    renderRepoFooter(repo.full_name, safeGithubUrl(repo.url), repo.docsUrl || meta.docsUrl);
    notifyOpenState();
    if (focusHeading) headingEl.focus();
  }

  function renderSearchList(query: string): void {
    if (activeEntry?.kind === "skill") {
      renderSkill(activeEntry.disciplineId, activeEntry.skillId, false);
      return;
    }
    if (activeEntry?.kind === "discipline") {
      renderDiscipline(activeEntry.disciplineId, false);
      return;
    }
    const q = foldSearch(query.trim());
    const pool = activeEntry?.kind === "station" ? activeEntry.station.repos : index.allTools;
    const matches = pool
      .filter(
        (r) =>
          foldSearch(r.full_name).includes(q) ||
          foldSearch(r.desc_en).includes(q) ||
          foldSearch(r.desc_tr).includes(q) ||
          foldSearch(r.layer).includes(q)
      )
      .sort((a, b) => b.stars - a.stars);

    clearChildren(body);
    if (matches.length === 0) {
      body.appendChild(
        el("p", { class: "text-xs text-[var(--muted)] m-0 py-8 text-center" }, [I18N[locale].noResults])
      );
      return;
    }

    body.appendChild(
      el(
        "div",
        { class: "divide-y divide-[var(--border-subtle)]" },
        matches.map((r) => {
          const row = el(
            "button",
            {
              type: "button",
              class:
                "w-full text-left py-2.5 px-2 flex items-center justify-between gap-2 bg-transparent border-0 hover:bg-[var(--subtle)] rounded-md cursor-pointer",
            },
            [
              el("div", { class: "min-w-0" }, [
                el("div", { class: "text-xs font-medium text-[var(--ink)] truncate" }, [r.full_name]),
                el("div", { class: "text-[11px] text-[var(--muted)] truncate" }, [locale === "tr" ? r.desc_tr : r.desc_en]),
              ]),
              el("span", { class: "text-[11px] font-mono text-[var(--accent)] tabular-nums shrink-0" }, [formatCompact(r.stars, locale)]),
            ]
          );
          row.addEventListener("click", () => {
            searchInput.value = "";
            renderRepo(r.full_name, true, true, true);
          });
          return row;
        })
      )
    );
  }

  function close(): void {
    if (!openState) return;
    openState = false;
    skillRenderToken++;
    scrim.classList.remove("is-open");
    drawer.classList.remove("is-open");
    syncDockMode();
    searchInput.value = "";
    history = [];
    activeEntry = null;
    notifyOpenState();
    callbacks.onClose();

    if (lastTrigger && document.body.contains(lastTrigger)) {
      lastTrigger.focus();
    } else if (lastTriggerRepo) {
      const replacement = document.querySelector<HTMLElement>(`[data-repo="${CSS.escape(lastTriggerRepo)}"]`);
      if (replacement) replacement.focus();
    }
    lastTrigger = null;
    lastTriggerRepo = null;
  }

  function ensureOpen(): void {
    if (!openState) {
      lastTrigger = document.activeElement as HTMLElement | null;
      openState = true;
      scrim.classList.add("is-open");
      drawer.classList.add("is-open");
      syncDockMode();
    }
  }

  backBtn.addEventListener("click", () => {
    const prev = history.pop();
    if (prev) {
      if (prev.kind === "repo") renderRepo(prev.fullName, false, true, true);
      else if (prev.kind === "discipline") renderDiscipline(prev.disciplineId, true);
      else if (prev.kind === "skill") renderSkill(prev.disciplineId, prev.skillId, true);
      else renderStation(prev.station, prev.scope, true);
      return;
    }
    if (activeEntry?.kind === "skill") {
      renderDiscipline(activeEntry.disciplineId, true);
      return;
    }
    if (activeEntry?.kind === "repo") {
      const st = getStationForRepo(activeEntry.fullName);
      if (st) {
        renderStation(st.station, st.scope, true);
        return;
      }
    }
    close();
  });
  closeBtn.addEventListener("click", close);
  scrim.addEventListener("click", close);
  searchInput.addEventListener("input", () => {
    if (searchInput.value.trim() || activeEntry?.kind === "skill" || activeEntry?.kind === "discipline") {
      renderSearchList(searchInput.value);
    } else if (activeEntry?.kind === "repo") {
      renderRepo(activeEntry.fullName, false, false, false);
    } else if (activeEntry?.kind === "station") {
      renderStation(activeEntry.station, activeEntry.scope, false);
    }
  });

  if (typeof window !== "undefined") {
    window.addEventListener("resize", () => syncDockMode(), { passive: true });
  }

  document.addEventListener("keydown", (e) => {
    if (!openState) return;
    if (e.key === "Escape") {
      if (document.activeElement === searchInput && searchInput.value.trim()) {
        e.preventDefault();
        searchInput.value = "";
        renderSearchList("");
        return;
      }
      e.preventDefault();
      close();
      return;
    }
    if (e.key === "Tab" && !isDesktopViewport()) {
      const focusables = getFocusable(drawer);
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey) {
        if (document.activeElement === first || !drawer.contains(document.activeElement)) {
          e.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last || !drawer.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      }
    }
  });

  function syncLabels(): void {
    const t = I18N[locale];
    searchInput.placeholder =
      activeEntry?.kind === "station" || activeEntry?.kind === "discipline"
        ? t.stackDirectoryFilter
        : t.sidebarSearchPlaceholder;
    searchInput.setAttribute("aria-label", t.sidebarSearchAria);
    closeBtn.setAttribute("aria-label", t.closeLabel);
  }

  return {
    scrim,
    drawer,
    open(fullName, nextLocale, nextExplored, pushHistory = false) {
      locale = nextLocale;
      explored = nextExplored;
      syncLabels();
      if (!openState) {
        lastTriggerRepo = fullName;
        history = [];
        searchInput.value = "";
      } else if (!pushHistory) {
        searchInput.value = "";
      }
      ensureOpen();
      renderRepo(fullName, pushHistory, false, false);
      if (!isDesktopViewport()) closeBtn.focus();
    },
    openStation(station, scope, nextLocale, nextExplored) {
      locale = nextLocale;
      explored = nextExplored;
      syncLabels();
      history = [];
      searchInput.value = "";
      ensureOpen();
      renderStation(station, scope, false);
    },
    openDiscipline(disciplineId, nextLocale, nextExplored) {
      locale = nextLocale;
      explored = nextExplored;
      syncLabels();
      history = [];
      searchInput.value = "";
      ensureOpen();
      renderDiscipline(disciplineId, false);
    },
    openSkill(disciplineId, skillId, nextLocale, nextExplored, pushHistory = false) {
      locale = nextLocale;
      explored = nextExplored;
      syncLabels();
      if (pushHistory && activeEntry) history.push(activeEntry);
      else if (!openState) history = [];
      searchInput.value = "";
      skillKindFilter = "all";
      skillEcoFilter = "all";
      skillLevelFilter = "all";
      skillShownCount = PAGE_SIZE;
      ensureOpen();
      renderSkill(disciplineId, skillId, false);
      if (!isDesktopViewport()) closeBtn.focus();
    },
    refresh(nextLocale, nextExplored) {
      locale = nextLocale;
      explored = nextExplored;
      if (!openState || !activeEntry) return;
      syncLabels();
      if (activeEntry.kind === "repo") {
        renderRepo(activeEntry.fullName, false, false, false);
      } else if (activeEntry.kind === "discipline") {
        renderDiscipline(activeEntry.disciplineId, false);
      } else if (activeEntry.kind === "skill") {
        renderSkill(activeEntry.disciplineId, activeEntry.skillId, false);
      } else {
        const pool =
          activeEntry.scope === "layers"
            ? buildLayerStations(index.allTools, LAYERS, nextLocale)
            : buildOrgStations(index.dataset.repos, index.allOrgs, nextLocale);
        const match = pool.find((s) => s.id === (activeEntry as { station: ArchStation }).station.id);
        renderStation(match ?? activeEntry.station, activeEntry.scope, false);
      }
    },
    close,
    isOpen: () => openState,
    currentRepo: () => (activeEntry?.kind === "repo" ? activeEntry.fullName : null),
  };
}
