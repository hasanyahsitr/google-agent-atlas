import { getCuratorNote } from "../data/field-notes";
import { I18N, daysSince, formatCompact, formatNumber } from "../data/i18n";
import { LAYERS } from "../data/layers";
import { getRepoMeta } from "../data/repo-meta";
import { filterRepos, foldSearch, sortStackRepos, type AtlasIndex } from "../lib/atlas-index";
import { clearChildren, el } from "../lib/dom";
import type { EcosystemId, LayerId, Locale, RepoRecord, StackSort } from "../types/atlas";

export type StackViewMode = "matrix" | "grid";

export interface StackViewState {
  locale: Locale;
  layer: LayerId | "all";
  org: string | "all";
  ecosystem: EcosystemId | "all";
  lang: string;
  onlyNotes: boolean;
  onlyExplored: boolean;
  sort: StackSort;
  explored: Set<string>;
}

export interface StackViewCallbacks {
  onSelectLayer: (layer: LayerId | "all") => void;
  onSelectEcosystem: (eco: EcosystemId | "all") => void;
  onSelectLang: (lang: string) => void;
  onToggleNotesOnly: () => void;
  onToggleExploredOnly: () => void;
  onChangeSort: (sort: StackSort) => void;
  onResetFilters: () => void;
  onOpenRepo: (fullName: string) => void;
  onOpenStation: (station: { id: string; title: string; subtitle: string; desc: string; count: number; stars: number; shortTitle: string }) => void;
  onOpenCompare?: () => void;
  onModeChange?: (mode: StackViewMode) => void;
  onShowTooltip?: (x: number, y: number, content: Node[]) => void;
  onHideTooltip?: () => void;
  onAnnounce: (msg: string) => void;
}

export interface StackViewRefs {
  panel: HTMLElement;
  render: (state: StackViewState) => void;
  getMode: () => StackViewMode;
  setMode: (mode: StackViewMode) => void;
  setDrawerState: (open: boolean, activeRepo: string | null) => void;
}

const ECO_DOT: Record<EcosystemId, string> = {
  google: "var(--accent)",
  claude: "var(--brass)",
  openai: "var(--kind-docs)",
  open: "var(--mid)",
};

export function createStackView(index: AtlasIndex, callbacks: StackViewCallbacks): StackViewRefs {
  let mode: StackViewMode = "matrix";
  let activeRepoName: string | null = null;
  let searchQuery = "";
  let tracedRepo: string | null = null;
  let lastState: StackViewState | null = null;

  const headingEl = el("h1", {
    class: "font-editorial text-[clamp(2rem,1.4rem+2.2vw,3.15rem)] text-[var(--ink)] m-0 leading-[1.03]",
  });
  const subtitleEl = el("p", {
    class: "text-sm text-[var(--mid)] m-0 max-w-2xl leading-relaxed",
  });
  const telemetryEl = el("div", {
    class: "text-xs font-mono tabular-nums text-[var(--muted)]",
  });

  const searchInput = el("input", {
    type: "search",
    id: "matrix-search",
    autocomplete: "off",
    class:
      "w-full sm:w-56 h-8 px-2.5 rounded-[7px] border border-[var(--border)] bg-[var(--bg)] text-xs text-[var(--ink)] placeholder:text-[var(--muted)]",
  }) as HTMLInputElement;

  const compareBtn = el(
    "button",
    {
      type: "button",
      id: "matrix-compare-btn",
      class:
        "px-2.5 h-8 rounded-[7px] border border-[var(--brass-border)] bg-[var(--brass-soft)] text-xs font-medium text-[var(--brass)] hover:opacity-90 cursor-pointer whitespace-nowrap shrink-0",
    },
    [I18N.en.rdCompareBtn]
  );
  compareBtn.addEventListener("click", () => callbacks.onOpenCompare?.());

  const modeSlot = el("div", { class: "inline-flex items-center p-[2px] rounded-[7px] border border-[var(--border)] bg-[var(--bg)] shrink-0" });
  const filterBar = el("div", {
    class: "flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]",
  });
  const bodyWrap = el("div", { class: "space-y-4" });

  // Sticky bottom dependency ticker bar (matrix mode only)
  const tickerText = el("div", {
    class: "flex flex-wrap items-center gap-1.5 text-xs font-mono text-[var(--muted)] min-w-0",
  });
  const tickerBar = el(
    "div",
    {
      id: "matrix-ticker",
      class:
        "sticky bottom-3 z-20 px-3.5 py-2 rounded-[8px] hud-bar flex flex-wrap items-center justify-between gap-2",
    },
    [tickerText]
  );

  const panel = el(
    "section",
    {
      id: "panel-stack",
      role: "tabpanel",
      "aria-labelledby": "tab-stack",
      hidden: "until-found",
      class: "stage-split-shift space-y-5",
    },
    [
      el("div", { class: "flex flex-col lg:flex-row lg:items-end justify-between gap-3" }, [
        el("div", { class: "space-y-1.5 min-w-0" }, [headingEl, subtitleEl]),
        el("div", { class: "flex flex-wrap items-center gap-2 shrink-0" }, [
          searchInput,
          callbacks.onOpenCompare ? compareBtn : null,
          modeSlot,
        ]),
      ]),
      filterBar,
      bodyWrap,
      tickerBar,
    ]
  );

  searchInput.addEventListener("input", () => {
    searchQuery = searchInput.value;
    if (lastState) render(lastState);
  });

  function copyClone(cmd: string, btn: HTMLButtonElement, locale: Locale): void {
    const t = I18N[locale];
    const restore = () => {
      btn.textContent = btn.dataset.defaultLabel ?? t.cloneBtn;
    };
    if (!navigator.clipboard?.writeText) {
      callbacks.onAnnounce(t.copyFailed);
      return;
    }
    void navigator.clipboard.writeText(cmd).then(
      () => {
        btn.textContent = t.rdCopied;
        callbacks.onAnnounce(t.rdCopied);
        setTimeout(restore, 1300);
      },
      () => {
        btn.textContent = t.copyFailed;
        callbacks.onAnnounce(t.copyFailed);
        setTimeout(restore, 1300);
      }
    );
  }

  function renderModeSwitcher(locale: Locale): void {
    const t = I18N[locale];
    clearChildren(modeSlot);
    const mk = (id: StackViewMode, label: string) => {
      const active = mode === id;
      const b = el(
        "button",
        {
          type: "button",
          "aria-pressed": String(active),
          class: [
            "px-2.5 h-7 rounded-[5px] text-xs font-medium border-0 cursor-pointer transition-colors whitespace-nowrap",
            active
              ? "bg-[var(--accent)] text-[var(--accent-ink)] font-semibold"
              : "bg-transparent text-[var(--muted)] hover:text-[var(--ink)]",
          ].join(" "),
        },
        [label]
      );
      b.addEventListener("click", () => {
        if (mode === id) return;
        mode = id;
        tracedRepo = null;
        callbacks.onModeChange?.(mode);
        if (lastState) render(lastState);
      });
      return b;
    };
    modeSlot.append(mk("matrix", t.stackRingMode), mk("grid", t.stackGridMode));
  }

  function renderFilterBar(state: StackViewState): void {
    const t = I18N[state.locale];
    clearChildren(filterBar);

    const pill = (lbl: string, active: boolean, onClick: () => void, accent = false) => {
      const b = el(
        "button",
        {
          type: "button",
          "aria-pressed": String(active),
          class: [
            "inline-flex items-center gap-1.5 px-2.5 py-1 min-h-[1.875rem] rounded-[6px] text-xs border cursor-pointer transition-colors whitespace-nowrap shrink-0",
            active
              ? accent
                ? "bg-[var(--brass-soft)] text-[var(--brass)] border-[var(--brass-border)] font-semibold"
                : "bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)] font-semibold"
              : "bg-[var(--card)] text-[var(--mid)] border-[var(--border-subtle)] hover:text-[var(--ink)] hover:border-[var(--border)]",
          ].join(" "),
        },
        [lbl]
      );
      b.addEventListener("click", onClick);
      return b;
    };

    const ecoCounts = new Map<EcosystemId, number>();
    for (const r of index.allTools) {
      const eco = (r.ecosystem || "google") as EcosystemId;
      ecoCounts.set(eco, (ecoCounts.get(eco) ?? 0) + 1);
    }

    const leftGroup = el("div", { class: "flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full py-0.5" }, [
      pill(`${t.allEcosystems} (${index.allTools.length})`, state.ecosystem === "all", () =>
        callbacks.onSelectEcosystem("all")
      ),
      pill(`${t.ecoGoogle} (${ecoCounts.get("google") ?? 0})`, state.ecosystem === "google", () =>
        callbacks.onSelectEcosystem("google")
      ),
      pill(`${t.ecoClaude} (${ecoCounts.get("claude") ?? 0})`, state.ecosystem === "claude", () =>
        callbacks.onSelectEcosystem("claude")
      ),
      pill(`${t.ecoOpenai} (${ecoCounts.get("openai") ?? 0})`, state.ecosystem === "openai", () =>
        callbacks.onSelectEcosystem("openai")
      ),
      pill(`${t.ecoOpen} (${ecoCounts.get("open") ?? 0})`, state.ecosystem === "open", () =>
        callbacks.onSelectEcosystem("open")
      ),
    ]);

    const scopedRepos = filterRepos(index.allTools, state.layer, state.org, state.ecosystem);
    const notesCount = scopedRepos.filter((r) => Boolean(getCuratorNote(r.full_name, r))).length;
    const expCount = scopedRepos.filter((r) => state.explored.has(r.full_name)).length;

    const rightGroup = el("div", { class: "flex flex-wrap items-center gap-1.5 shrink-0" }, [
      pill(`${t.notesFilter} (${notesCount})`, state.onlyNotes, callbacks.onToggleNotesOnly, true),
      state.explored.size > 0 || state.onlyExplored
        ? pill(`${t.exploredFilter} (${expCount})`, state.onlyExplored, callbacks.onToggleExploredOnly)
        : null,
    ]);

    if (mode === "grid") {
      const sortLabel = el("label", { for: "stack-sort", class: "sr-only" }, [t.sortLabel]);
      const sortSelect = el(
        "select",
        {
          id: "stack-sort",
          class:
            "px-2 h-8 text-xs rounded-[6px] border border-[var(--border)] bg-[var(--card)] text-[var(--ink)] cursor-pointer",
        },
        [
          el("option", { value: "stars" }, [t.sortStars]),
          el("option", { value: "pushed" }, [t.sortPushed]),
          el("option", { value: "name" }, [t.sortName]),
        ]
      ) as HTMLSelectElement;
      sortSelect.value = state.sort;
      sortSelect.addEventListener("change", () => callbacks.onChangeSort(sortSelect.value as StackSort));

      const langSelect = el(
        "select",
        {
          id: "stack-lang-select",
          "aria-label": t.allLangs,
          class:
            "px-2 h-8 text-xs rounded-[6px] border border-[var(--border)] bg-[var(--card)] text-[var(--ink)] cursor-pointer",
        },
        [
          el("option", { value: "all" }, [t.allLangs]),
          ...index.allLangs.map((lg) => el("option", { value: lg }, [lg])),
        ]
      ) as HTMLSelectElement;
      langSelect.value = state.lang;
      langSelect.addEventListener("change", () => callbacks.onSelectLang(langSelect.value));

      rightGroup.append(langSelect, sortLabel, sortSelect);
    }

    filterBar.append(leftGroup, rightGroup);
  }

  function updateTicker(locale: Locale, repoName: string | null): void {
    const t = I18N[locale];
    clearChildren(tickerText);
    if (!repoName) {
      tickerText.append(
        el("span", { class: "text-[var(--brass)]" }, ["TRACE"]),
        el("span", {}, [t.matrixHoverHint])
      );
      return;
    }
    const repo = index.toolMap.get(repoName);
    const links = Array.from(index.archAdj.get(repoName) ?? []);
    tickerText.append(
      el("span", { class: "text-[var(--brass)] font-semibold" }, [repo?.name || repoName]),
      el("span", { class: "text-[var(--muted)]" }, [`↔ ${t.matrixConnectedTo}`])
    );
    if (links.length === 0) {
      tickerText.append(el("span", { class: "text-[var(--mid)]" }, ["—"]));
      return;
    }
    links.slice(0, 6).forEach((ln) => {
      const target = index.toolMap.get(ln);
      const b = el(
        "button",
        {
          type: "button",
          class:
            "px-2 py-0.5 rounded border border-[var(--accent-border)] bg-[var(--accent-soft)] text-[11px] font-mono text-[var(--accent)] hover:opacity-90 cursor-pointer",
        },
        [target?.name || ln.split("/")[1] || ln]
      );
      b.addEventListener("click", () => callbacks.onOpenRepo(ln));
      tickerText.appendChild(b);
    });
  }

  function getFilteredTools(state: StackViewState): RepoRecord[] {
    const q = foldSearch(searchQuery.trim());
    return filterRepos(index.allTools, state.layer, state.org, state.ecosystem).filter((r) => {
      if (state.lang !== "all" && mode === "grid" && r.lang !== state.lang) return false;
      if (state.onlyNotes && !getCuratorNote(r.full_name, r)) return false;
      if (state.onlyExplored && !state.explored.has(r.full_name)) return false;
      if (q) {
        const hay = foldSearch(`${r.full_name} ${r.name} ${r.org} ${r.desc_en} ${r.desc_tr} ${r.lang} ${r.monogram ?? ""}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderMatrixMode(state: StackViewState): void {
    const t = I18N[state.locale];
    headingEl.textContent = t.matrixHeading;
    subtitleEl.textContent = t.matrixSubtitle;
    tickerBar.hidden = false;

    const list = getFilteredTools(state);
    clearChildren(bodyWrap);

    if (list.length === 0) {
      const resetBtn = el(
        "button",
        {
          type: "button",
          class:
            "px-3.5 py-1.5 rounded-[7px] border border-[var(--accent-border)] bg-[var(--accent-soft)] text-xs font-medium text-[var(--accent)] cursor-pointer",
        },
        [t.emptyFilterReset]
      );
      resetBtn.addEventListener("click", () => {
        searchQuery = "";
        searchInput.value = "";
        callbacks.onResetFilters();
      });
      bodyWrap.appendChild(
        el("div", { role: "status", class: "matte-card p-10 text-center space-y-3" }, [
          el("p", { class: "text-sm text-[var(--muted)] m-0" }, [t.emptyFilterTitle]),
          resetBtn,
        ])
      );
      updateTicker(state.locale, null);
      return;
    }

    const tileRefs = new Map<string, HTMLElement>();
    const applyTrace = (origin: string | null) => {
      tracedRepo = origin;
      const linked = new Set<string>(origin ? Array.from(index.archAdj.get(origin) ?? []) : []);
      for (const [name, tile] of tileRefs) {
        tile.classList.remove("is-origin", "is-linked", "is-dimmed");
        if (!origin) continue;
        if (name === origin) tile.classList.add("is-origin");
        else if (linked.has(name)) tile.classList.add("is-linked");
        else tile.classList.add("is-dimmed");
      }
      updateTicker(state.locale, origin);
    };

    LAYERS.forEach((layer, idx) => {
      const repos = sortStackRepos(
        list.filter((r) => r.layer === layer.id),
        "stars"
      );
      if (repos.length === 0) return;

      const totalStars = repos.reduce((sum, r) => sum + r.stars, 0);
      const bandHeader = el(
        "div",
        { class: "lg:w-[210px] shrink-0 space-y-1.5 lg:pr-4 lg:border-r lg:border-[var(--border-subtle)]" },
        [
          el("div", { class: "flex items-center justify-between gap-2 text-[11px] font-mono" }, [
            el("span", { class: "text-[var(--brass)]" }, [`0${idx + 1}`]),
            el("span", { class: "text-[var(--muted)] tabular-nums" }, [
              `${repos.length} · ★ ${formatCompact(totalStars, state.locale)}`,
            ]),
          ]),
          el("h2", { class: "text-[15px] font-semibold text-[var(--ink)] m-0 leading-snug" }, [
            state.locale === "tr" ? layer.label_tr : layer.label_en,
          ]),
          el("p", { class: "text-xs text-[var(--muted)] m-0 leading-relaxed" }, [
            state.locale === "tr" ? layer.desc_tr : layer.desc_en,
          ]),
        ]
      );

      const grid = el("div", { class: "tool-matrix-grid" });
      for (const r of repos) {
        const eco = (r.ecosystem || "google") as EcosystemId;
        const mono = r.monogram || getRepoMeta(r.full_name).monogram;
        const hasNote = Boolean(getCuratorNote(r.full_name, r));
        const isActive = activeRepoName === r.full_name;
        const linkCount = index.archAdj.get(r.full_name)?.size ?? 0;

        const tile = el(
          "button",
          {
            type: "button",
            "data-repo": r.full_name,
            class: ["matrix-tile", isActive ? "is-origin" : ""].filter(Boolean).join(" "),
          },
          [
            el("div", { class: "flex items-center justify-between gap-2 w-full" }, [
              el(
                "span",
                {
                  class:
                    "inline-flex items-center justify-center w-9 h-7 rounded-[5px] border border-[var(--border)] bg-[var(--bg)] font-mono text-[11px] font-semibold text-[var(--ink)] tracking-tight shrink-0",
                  style: `box-shadow: inset 2px 0 0 ${ECO_DOT[eco]};`,
                },
                [mono]
              ),
              el("div", { class: "flex items-center gap-1.5 text-[10px] font-mono tabular-nums shrink-0" }, [
                hasNote
                  ? el("span", {
                      class: "w-1.5 h-1.5 rounded-full bg-[var(--brass)]",
                      title: t.notesFilter,
                      "aria-hidden": "true",
                    })
                  : null,
                r.stars > 0
                  ? el("span", { class: "text-[var(--muted)]" }, [`★ ${formatCompact(r.stars, state.locale)}`])
                  : null,
              ]),
            ]),
            el("div", { class: "w-full min-w-0 space-y-0.5" }, [
              el("div", { class: "text-[12.5px] font-semibold text-[var(--ink)] truncate" }, [r.name]),
              el("div", { class: "flex items-center justify-between text-[10px] font-mono text-[var(--muted)]" }, [
                el("span", { class: "uppercase" }, [eco]),
                linkCount > 0 ? el("span", { class: "text-[var(--accent)]" }, [`${linkCount}↔`]) : null,
              ]),
            ]),
          ]
        );

        tile.addEventListener("pointerenter", () => applyTrace(r.full_name));
        tile.addEventListener("pointerleave", () => applyTrace(activeRepoName));
        tile.addEventListener("focus", () => applyTrace(r.full_name));
        tile.addEventListener("blur", () => applyTrace(activeRepoName));
        tile.addEventListener("click", () => callbacks.onOpenRepo(r.full_name));

        tileRefs.set(r.full_name, tile);
        grid.appendChild(tile);
      }

      bodyWrap.appendChild(
        el(
          "section",
          {
            class:
              "drafting-surface p-3.5 sm:p-4 flex flex-col lg:flex-row gap-3.5 lg:gap-5 items-stretch",
          },
          [bandHeader, el("div", { class: "tool-matrix-stage w-full flex-1 min-w-0" }, [grid])]
        )
      );
    });

    applyTrace(tracedRepo || activeRepoName);
  }

  function renderGridMode(state: StackViewState): void {
    const t = I18N[state.locale];
    headingEl.textContent = t.stackHeading;
    subtitleEl.textContent = t.stackSubtitle;
    tickerBar.hidden = true;

    const list = getFilteredTools(state);
    telemetryEl.textContent = `${t.repoCount(list.length)} · ${new Set(list.map((r) => r.layer)).size} ${t.layersUnit}`;
    clearChildren(bodyWrap);

    if (list.length === 0) {
      const resetBtn = el(
        "button",
        {
          type: "button",
          class:
            "px-3.5 py-1.5 rounded-[7px] border border-[var(--accent-border)] bg-[var(--accent-soft)] text-xs font-medium text-[var(--accent)] cursor-pointer",
        },
        [t.emptyFilterReset]
      );
      resetBtn.addEventListener("click", () => {
        searchQuery = "";
        searchInput.value = "";
        callbacks.onResetFilters();
      });
      bodyWrap.appendChild(
        el("div", { role: "status", class: "matte-card p-10 text-center space-y-3" }, [
          el("p", { class: "text-sm text-[var(--muted)] m-0" }, [t.emptyFilterTitle]),
          resetBtn,
        ])
      );
      return;
    }

    bodyWrap.appendChild(telemetryEl);

    LAYERS.forEach((layer, idx) => {
      const repos = sortStackRepos(
        list.filter((r) => r.layer === layer.id),
        state.sort
      );
      if (repos.length === 0) return;

      const layerStars = repos.reduce((sum, r) => sum + r.stars, 0);
      const header = el(
        "div",
        { class: "flex flex-wrap items-baseline justify-between gap-2 pb-2 border-b border-[var(--border-subtle)]" },
        [
          el("div", { class: "flex flex-wrap items-baseline gap-x-2.5 min-w-0" }, [
            el("span", { class: "font-mono text-xs text-[var(--brass)]" }, [`0${idx + 1}`]),
            el("h2", { class: "text-base font-semibold text-[var(--ink)] m-0" }, [
              state.locale === "tr" ? layer.label_tr : layer.label_en,
            ]),
          ]),
          el("div", { class: "font-mono text-xs tabular-nums text-[var(--muted)]" }, [
            `${t.repoCount(repos.length)} · ★ ${formatNumber(layerStars, state.locale)}`,
          ]),
        ]
      );

      const grid = el(
        "div",
        { class: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3" },
        repos.map((r) => {
          const eco = (r.ecosystem || "google") as EcosystemId;
          const d = daysSince(r.pushed_at, index.dataset.snapshot_date);
          const desc = state.locale === "tr" ? r.desc_tr : r.desc_en;
          const note = getCuratorNote(r.full_name, r);
          const mono = r.monogram || getRepoMeta(r.full_name).monogram;
          const cloneCmd = r.install || `gh repo clone ${r.full_name}`;

          const openBtn = el(
            "button",
            {
              type: "button",
              class: "w-full text-left bg-transparent border-0 p-0 cursor-pointer space-y-2",
            },
            [
              el("div", { class: "flex items-start justify-between gap-2" }, [
                el("div", { class: "flex items-center gap-2 min-w-0" }, [
                  el(
                    "span",
                    {
                      class:
                        "inline-flex items-center justify-center w-8 h-6 rounded-[4px] border border-[var(--border)] bg-[var(--bg)] font-mono text-[10px] font-semibold text-[var(--ink)] shrink-0",
                      style: `box-shadow: inset 2px 0 0 ${ECO_DOT[eco]};`,
                    },
                    [mono]
                  ),
                  el("div", { class: "min-w-0" }, [
                    el("div", { class: "text-[13.5px] font-semibold text-[var(--ink)] truncate" }, [r.name]),
                    el("div", { class: "text-[10.5px] font-mono text-[var(--muted)] truncate" }, [
                      `${r.org} · ${eco.toUpperCase()}`,
                    ]),
                  ]),
                ]),
                el("span", { class: "text-[11px] font-mono tabular-nums text-[var(--brass)] shrink-0" }, [
                  `★ ${formatCompact(r.stars, state.locale)}`,
                ]),
              ]),
              el("p", { class: "text-xs text-[var(--mid)] m-0 line-clamp-2 leading-relaxed" }, [desc]),
              note
                ? el("p", { class: "text-[11px] text-[var(--muted)] m-0 pl-2 border-l-2 border-[var(--brass)] line-clamp-2" }, [
                    state.locale === "tr" ? note.note_tr : note.note_en,
                  ])
                : null,
            ]
          );
          openBtn.addEventListener("click", () => callbacks.onOpenRepo(r.full_name));

          const copyBtn = el(
            "button",
            {
              type: "button",
              "aria-label": t.copyCloneAria(r.full_name),
              "data-default-label": t.cloneBtn,
              title: cloneCmd,
              class:
                "px-2 py-0.5 rounded border border-[var(--border)] bg-transparent text-[10.5px] font-mono text-[var(--mid)] hover:text-[var(--ink)] hover:border-[var(--accent-border)] cursor-pointer shrink-0",
            },
            [t.cloneBtn]
          );
          copyBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            copyClone(cloneCmd, copyBtn, state.locale);
          });

          return el("article", { class: "spec-card p-3.5 flex flex-col justify-between gap-2.5 min-w-0" }, [
            openBtn,
            el(
              "div",
              { class: "flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)] text-[10.5px] font-mono text-[var(--muted)]" },
              [el("span", { class: "truncate" }, [`${r.lang} · ${t.daysAgo(d)}`]), copyBtn]
            ),
          ]);
        })
      );

      bodyWrap.appendChild(el("section", { class: "space-y-3" }, [header, grid]));
    });
  }

  function render(state: StackViewState): void {
    lastState = state;
    const t = I18N[state.locale];
    searchInput.placeholder = t.stackSearchPlaceholder;
    searchInput.setAttribute("aria-label", t.stackSearchPlaceholder);
    compareBtn.textContent = t.rdCompareBtn;

    renderModeSwitcher(state.locale);
    renderFilterBar(state);

    if (mode === "matrix") renderMatrixMode(state);
    else renderGridMode(state);
  }

  return {
    panel,
    render,
    getMode: () => mode,
    setMode(next) {
      if (mode === next) return;
      mode = next;
      if (lastState) render(lastState);
    },
    setDrawerState(open, activeRepo) {
      activeRepoName = open ? activeRepo : null;
      panel.classList.toggle("has-drawer", open);
      if (lastState && mode === "matrix" && !panel.hidden) {
        renderMatrixMode(lastState);
      }
    },
  };
}
