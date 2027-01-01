import { getCuratorNote } from "../data/field-notes";
import { I18N, daysSince, formatCompact, formatDelta, formatNumber } from "../data/i18n";
import { LAYERS } from "../data/layers";
import { filterRepos, sortStackRepos, type AtlasIndex } from "../lib/atlas-index";
import { clearChildren, el } from "../lib/dom";
import type { LayerId, Locale, StackSort } from "../types/atlas";

export interface StackViewState {
  locale: Locale;
  layer: LayerId | "all";
  org: string | "all";
  lang: string;
  onlyNotes: boolean;
  onlyExplored: boolean;
  sort: StackSort;
  explored: Set<string>;
}

export interface StackViewCallbacks {
  onSelectLang: (lang: string) => void;
  onToggleNotesOnly: () => void;
  onToggleExploredOnly: () => void;
  onChangeSort: (sort: StackSort) => void;
  onResetFilters: () => void;
  onOpenRepo: (fullName: string) => void;
  onAnnounce: (msg: string) => void;
}

export interface StackViewRefs {
  panel: HTMLElement;
  render: (state: StackViewState) => void;
}

export function createStackView(index: AtlasIndex, callbacks: StackViewCallbacks): StackViewRefs {
  const headingEl = el(
    "h1",
    {
      class:
        "font-display text-[clamp(1.65rem,1.2rem+1.6vw,2.5rem)] text-[var(--ink)] m-0",
    },
    [I18N.en.stackHeading]
  );
  const subtitleEl = el(
    "p",
    { class: "text-xs sm:text-sm text-[var(--muted)] m-0 max-w-xl" },
    [I18N.en.stackSubtitle]
  );
  const telemetryEl = el("div", {
    class: "text-xs font-mono tabular-nums text-[var(--muted)] shrink-0",
  });

  const langFiltersWrap = el("div", {
    id: "lang-filters",
    class: "flex items-center gap-1.5 overflow-x-auto no-scrollbar scroll-fade-x whitespace-nowrap py-1 px-0.5 min-w-0",
  });

  const sortLabel = el("label", { for: "stack-sort", class: "text-[var(--muted)]" });
  const sortSelect = el("select", {
    id: "stack-sort",
    class:
      "px-2.5 py-1 min-h-[1.875rem] text-xs rounded-lg border border-[var(--border)] bg-[var(--subtle)] text-[var(--ink)] cursor-pointer",
  }) as HTMLSelectElement;
  sortSelect.addEventListener("change", () =>
    callbacks.onChangeSort(sortSelect.value as StackSort)
  );

  const layersWrap = el("div", { id: "stack-layers", class: "space-y-8 pt-1" });

  const panel = el(
    "section",
    {
      id: "panel-stack",
      role: "tabpanel",
      "aria-labelledby": "tab-stack",
      hidden: "until-found",
    },
    [
      el("div", { class: "space-y-4" }, [
        el(
          "div",
          {
            class:
              "flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]",
          },
          [
            el("div", { class: "space-y-1 min-w-0" }, [headingEl, subtitleEl]),
            telemetryEl,
          ]
        ),
        el(
          "div",
          {
            class:
              "matte-card flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 text-xs",
          },
          [
            langFiltersWrap,
            el("div", { class: "flex items-center gap-1.5 shrink-0" }, [sortLabel, sortSelect]),
          ]
        ),
        layersWrap,
      ]),
    ]
  );

  function copyClone(cmd: string, btn: HTMLButtonElement, locale: Locale): void {
    const t = I18N[locale];
    const original = btn.dataset.defaultLabel ?? t.cloneBtn;
    const restore = () => {
      btn.textContent = original;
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

  return {
    panel,
    render(state) {
      const t = I18N[state.locale];
      headingEl.textContent = t.stackHeading;
      subtitleEl.textContent = t.stackSubtitle;

      const scopedRepos = filterRepos(index.dataset.repos, state.layer, state.org);
      const dynamicNotesCount = scopedRepos.filter((r) => Boolean(getCuratorNote(r.full_name))).length;
      const validExploredCount = scopedRepos.filter((r) => state.explored.has(r.full_name)).length;
      const activeLayerCount = new Set(scopedRepos.map((r) => r.layer)).size;

      telemetryEl.textContent = `${t.repoCount(scopedRepos.length)} · ${t.notesCountLabel(dynamicNotesCount)} · ${activeLayerCount} ${t.layersUnit}`;

      sortLabel.textContent = t.sortLabel;
      sortSelect.replaceChildren(
        el("option", { value: "stars" }, [t.sortStars]),
        el("option", { value: "pushed" }, [t.sortPushed]),
        el("option", { value: "name" }, [t.sortName])
      );
      sortSelect.value = state.sort;

      clearChildren(langFiltersWrap);
      const notesBtn = el(
        "button",
        {
          type: "button",
          "aria-pressed": String(state.onlyNotes),
          class: [
            "px-2.5 py-1 min-h-[1.875rem] rounded-lg text-xs font-medium border cursor-pointer shrink-0 transition-colors",
            state.onlyNotes
              ? "bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent-border)]"
              : "bg-transparent text-[var(--mid)] border-[var(--border)] hover:text-[var(--ink)] hover:border-[var(--accent-border)]",
          ].join(" "),
        },
        [`${t.notesFilter} (${dynamicNotesCount})`]
      );
      notesBtn.addEventListener("click", callbacks.onToggleNotesOnly);
      langFiltersWrap.appendChild(notesBtn);

      if (state.explored.size > 0 || state.onlyExplored) {
        const expBtn = el(
          "button",
          {
            type: "button",
            "aria-pressed": String(state.onlyExplored),
            class: [
              "px-2.5 py-1 min-h-[1.875rem] rounded-lg text-xs font-medium border cursor-pointer shrink-0 transition-colors",
              state.onlyExplored
                ? "bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent-border)]"
                : "bg-transparent text-[var(--mid)] border-[var(--border)] hover:text-[var(--ink)] hover:border-[var(--accent-border)]",
            ].join(" "),
          },
          [`${t.exploredFilter} (${validExploredCount})`]
        );
        expBtn.addEventListener("click", callbacks.onToggleExploredOnly);
        langFiltersWrap.appendChild(expBtn);
      }

      // Render ALL languages (including Rust / googleworkspace/cli)
      const langs = ["all", ...index.allLangs];
      for (const lang of langs) {
        const active = state.lang === lang;
        const btn = el(
          "button",
          {
            type: "button",
            "aria-pressed": String(active),
            class: [
              "px-2.5 py-1 min-h-[1.875rem] rounded-lg text-xs border cursor-pointer shrink-0 transition-colors",
              active
                ? "bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent-border)] font-medium"
                : "bg-transparent text-[var(--muted)] border-transparent hover:text-[var(--ink)] hover:bg-[var(--subtle)]",
            ].join(" "),
          },
          [lang === "all" ? t.allLangs : lang]
        );
        btn.addEventListener("click", () => callbacks.onSelectLang(lang));
        langFiltersWrap.appendChild(btn);
      }

      clearChildren(layersWrap);
      const filteredBase = scopedRepos.filter((r) => {
        if (state.lang !== "all" && r.lang !== state.lang) return false;
        if (state.onlyNotes && !getCuratorNote(r.full_name)) return false;
        if (state.onlyExplored && !state.explored.has(r.full_name)) return false;
        return true;
      });

      if (filteredBase.length === 0) {
        const resetBtn = el(
          "button",
          {
            type: "button",
            class:
              "px-3.5 py-1.5 min-h-[2rem] text-xs font-medium rounded-lg border border-[var(--accent-border)] text-[var(--accent)] bg-[var(--accent-soft)] cursor-pointer",
          },
          [t.emptyFilterReset]
        );
        resetBtn.addEventListener("click", callbacks.onResetFilters);
        layersWrap.appendChild(
          el("div", { role: "status", class: "matte-card p-10 text-center space-y-3" }, [
            el("p", { class: "text-sm text-[var(--muted)] m-0" }, [t.emptyFilterTitle]),
            resetBtn,
          ])
        );
        return;
      }

      LAYERS.forEach((layer, idx) => {
        const repos = sortStackRepos(
          filteredBase.filter((r) => r.layer === layer.id),
          state.sort
        );
        if (repos.length === 0) return;

        const layerStars = repos.reduce((sum, r) => sum + r.stars, 0);
        const header = el(
          "div",
          {
            class:
              "flex flex-wrap items-baseline justify-between gap-2 pb-2.5 border-b border-[var(--border-subtle)]",
          },
          [
            el("div", { class: "flex flex-wrap items-baseline gap-x-3 gap-y-0.5 min-w-0" }, [
              el("span", { class: "font-mono text-xs text-[var(--accent)] tabular-nums" }, [
                `0${idx + 1}`,
              ]),
              el("h2", { class: "text-base font-medium tracking-[-0.02em] text-[var(--ink)] m-0" }, [
                state.locale === "tr" ? layer.label_tr : layer.label_en,
              ]),
              el("p", { class: "hidden md:block text-xs text-[var(--muted)] truncate m-0" }, [
                state.locale === "tr" ? layer.desc_tr : layer.desc_en,
              ]),
            ]),
            el("div", { class: "font-mono text-xs tabular-nums text-[var(--muted)] shrink-0" }, [
              `${t.repoCount(repos.length)} · ★ ${formatNumber(layerStars, state.locale)}`,
            ]),
          ]
        );

        const grid = el(
          "div",
          { class: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5" },
          repos.map((r) => {
            const d = daysSince(r.pushed_at, index.dataset.snapshot_date);
            const desc = state.locale === "tr" ? r.desc_tr : r.desc_en;
            const note = getCuratorNote(r.full_name);
            const isDone = state.explored.has(r.full_name);
            const cloneCmd = `gh repo clone ${r.full_name}`;
            const linkCount = index.archAdj.get(r.full_name)?.size ?? 0;

            const openBtn = el(
              "button",
              {
                type: "button",
                "data-repo": r.full_name,
                class:
                  "text-left flex-1 flex flex-col gap-2 bg-transparent border-0 p-0 cursor-pointer min-w-0",
              },
              [
                el("div", { class: "flex items-center justify-between gap-2 w-full" }, [
                  el("span", { class: "text-[11px] font-mono text-[var(--muted)] truncate" }, [
                    r.org,
                  ]),
                  el(
                    "span",
                    {
                      class:
                        "inline-flex items-center gap-1.5 text-xs font-mono tabular-nums text-[var(--mid)] shrink-0",
                    },
                    [
                      isDone
                        ? el("span", { class: "text-[var(--accent)]" }, [
                            el("span", { "aria-hidden": "true" }, ["✓"]),
                            el("span", { class: "sr-only" }, [`${t.exploredDone}: `]),
                          ])
                        : null,
                      formatCompact(r.stars, state.locale),
                      typeof r.delta_stars_7d === "number" && r.delta_stars_7d > 0
                        ? el("span", { class: "text-[11px] text-[var(--accent)]" }, [
                            formatDelta(r.delta_stars_7d, state.locale),
                          ])
                        : null,
                    ]
                  ),
                ]),
                el("div", { class: "flex items-center gap-2 min-w-0 w-full" }, [
                  el("h3", { class: "text-[15px] font-medium tracking-[-0.015em] text-[var(--ink)] truncate m-0" }, [
                    r.name,
                  ]),
                  r.archived
                    ? el(
                        "span",
                        {
                          class:
                            "px-1.5 py-0.5 rounded border border-[var(--border)] bg-[var(--subtle)] text-[10px] font-mono text-[var(--muted)] shrink-0",
                        },
                        [t.archivedBadge]
                      )
                    : null,
                ]),
                el("p", { class: "text-xs text-[var(--muted)] leading-relaxed line-clamp-2 m-0" }, [
                  desc,
                ]),
                note
                  ? el(
                      "div",
                      {
                        class:
                          "mt-auto pt-1 w-full border-l-2 border-[var(--accent)] pl-3 py-0.5 space-y-0.5",
                      },
                      [
                        el(
                          "div",
                          { class: "flex items-center justify-between gap-2 text-[10.5px] font-mono" },
                          [
                            el("span", { class: "text-[var(--accent)]" }, ["@hasanyahsitr"]),
                            el("span", { class: "text-[var(--muted)] truncate" }, [
                              state.locale === "tr" ? note.tag_tr : note.tag_en,
                            ]),
                          ]
                        ),
                        el("p", { class: "text-xs leading-snug text-[var(--mid)] line-clamp-3 m-0" }, [
                          state.locale === "tr" ? note.note_tr : note.note_en,
                        ]),
                      ]
                    )
                  : r.latest_release?.tag || linkCount > 0
                    ? el(
                        "div",
                        {
                          class:
                            "mt-auto pt-1.5 flex flex-wrap items-center gap-2 text-[11px] font-mono text-[var(--muted)]",
                        },
                        [
                          r.latest_release?.tag
                            ? el(
                                "span",
                                {
                                  class:
                                    "px-1.5 py-0.5 rounded border border-[var(--border-subtle)] bg-[var(--subtle)] text-[var(--mid)] max-w-[140px] truncate",
                                },
                                [r.latest_release.tag]
                              )
                            : null,
                          linkCount > 0
                            ? el("span", { class: "tabular-nums" }, [t.connectionsCount(linkCount)])
                            : null,
                        ]
                      )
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
                  "px-2.5 py-1 min-h-[1.75rem] text-[11px] font-mono rounded-md border border-[var(--border-subtle)] bg-transparent text-[var(--muted)] hover:text-[var(--ink)] hover:border-[var(--border)] cursor-pointer transition-colors shrink-0",
              },
              [t.cloneBtn]
            );
            copyBtn.addEventListener("click", (e) => {
              e.stopPropagation();
              copyClone(cloneCmd, copyBtn, state.locale);
            });

            return el(
              "article",
              {
                class:
                  "spec-card p-4 flex flex-col justify-between gap-3 min-w-0",
              },
              [
                openBtn,
                el(
                  "div",
                  {
                    class:
                      "flex items-center justify-between gap-2 pt-2.5 border-t border-[var(--border-subtle)] text-[11px] font-mono text-[var(--muted)]",
                  },
                  [el("span", { class: "truncate" }, [`${r.lang} · ${t.daysAgo(d)}`]), copyBtn]
                ),
              ]
            );
          })
        );

        layersWrap.appendChild(el("section", { class: "space-y-3.5 pt-1" }, [header, grid]));
      });
    },
  };
}
