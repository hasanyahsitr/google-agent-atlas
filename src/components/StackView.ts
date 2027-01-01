import { FIELD_NOTE_COUNT, getCuratorNote } from "../data/field-notes";
import { I18N, daysSince, formatCompact, formatDelta, formatNumber } from "../data/i18n";
import { LAYERS } from "../data/layers";
import { filterRepos, sortStackRepos, type AtlasIndex } from "../lib/atlas-index";
import { clearChildren, el, svgIcon } from "../lib/dom";
import type { LayerId, Locale, StackSort } from "../types/atlas";

export interface StackViewState {
  locale: Locale;
  layer: LayerId | "all";
  org: string | "all";
  lang: string;
  onlyNotes: boolean;
  sort: StackSort;
}

export interface StackViewCallbacks {
  onSelectLang: (lang: string) => void;
  onToggleNotesOnly: () => void;
  onChangeSort: (sort: StackSort) => void;
  onResetFilters: () => void;
  onOpenRepo: (fullName: string) => void;
}

export interface StackViewRefs {
  panel: HTMLElement;
  render: (state: StackViewState) => void;
}

export function createStackView(index: AtlasIndex, callbacks: StackViewCallbacks): StackViewRefs {
  const langFiltersWrap = el("div", {
    id: "lang-filters",
    class: "flex items-center gap-1.5 overflow-x-auto no-scrollbar whitespace-nowrap",
  });

  const sortLabel = el("label", {
    for: "stack-sort",
    class: "text-[var(--muted)]",
  });
  const sortSelect = el("select", {
    id: "stack-sort",
    class:
      "px-2 py-1 text-xs rounded-md border border-[var(--border)] bg-[var(--subtle)] text-[var(--ink)] cursor-pointer",
  }) as HTMLSelectElement;
  sortSelect.addEventListener("change", () =>
    callbacks.onChangeSort(sortSelect.value as StackSort)
  );

  const layersWrap = el("div", { id: "stack-layers", class: "space-y-4" });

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
              "flex flex-wrap items-center justify-between gap-2 bg-[var(--card)] border border-[var(--border)] rounded-xl px-3 sm:px-4 py-2.5 text-xs",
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
    const original = btn.dataset.defaultLabel ?? "gh";
    navigator.clipboard
      ?.writeText(cmd)
      .then(() => {
        btn.textContent = t.rdCopied;
        setTimeout(() => {
          btn.textContent = original;
        }, 1400);
      })
      .catch(() => {
        btn.textContent = t.rdCopied;
        setTimeout(() => {
          btn.textContent = original;
        }, 1400);
      });
  }

  return {
    panel,
    render(state) {
      const t = I18N[state.locale];
      sortLabel.textContent = t.sortLabel;
      sortSelect.replaceChildren(
        el("option", { value: "stars" }, [t.sortStars]),
        el("option", { value: "pushed" }, [t.sortPushed]),
        el("option", { value: "name" }, [t.sortName])
      );
      sortSelect.value = state.sort;

      // Render language filter pills + Curator's Notes toggle pill
      clearChildren(langFiltersWrap);
      const notesBtn = el(
        "button",
        {
          type: "button",
          "aria-pressed": String(state.onlyNotes),
          class: [
            "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border cursor-pointer shrink-0 transition-colors",
            state.onlyNotes
              ? "bg-[var(--primary)] text-[var(--primary-ink)] border-[var(--primary)]"
              : "bg-[var(--note-bg)] text-[var(--primary)] border-[var(--note-border)] hover:border-[var(--primary)]",
          ].join(" "),
        },
        [
          svgIcon(
            "0 0 24 24",
            [
              {
                d: "M12 20h9M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z",
                stroke: "currentColor",
                strokeWidth: 2,
                strokeLinecap: "round",
                strokeLinejoin: "round",
              },
            ],
            "w-3 h-3"
          ),
          `${t.notesFilter} (${FIELD_NOTE_COUNT})`,
        ]
      );
      notesBtn.addEventListener("click", callbacks.onToggleNotesOnly);
      langFiltersWrap.appendChild(notesBtn);

      const langs = ["all", ...index.allLangs.slice(0, 8)];
      for (const lang of langs) {
        const active = state.lang === lang;
        const btn = el(
          "button",
          {
            type: "button",
            "aria-pressed": String(active),
            class: [
              "px-2.5 py-1 rounded-full text-xs border cursor-pointer shrink-0 transition-colors",
              active
                ? "bg-[var(--primary)] text-[var(--primary-ink)] border-[var(--primary)] font-medium"
                : "bg-[var(--subtle)] text-[var(--ink)] border-[var(--border)] hover:border-[var(--primary)]",
            ].join(" "),
          },
          [lang === "all" ? t.allLangs : lang]
        );
        btn.addEventListener("click", () => callbacks.onSelectLang(lang));
        langFiltersWrap.appendChild(btn);
      }

      // Render 5-layer blueprint
      clearChildren(layersWrap);
      const filteredBase = filterRepos(index.dataset.repos, state.layer, state.org).filter((r) => {
        if (state.lang !== "all" && r.lang !== state.lang) return false;
        if (state.onlyNotes && !getCuratorNote(r.full_name)) return false;
        return true;
      });

      if (filteredBase.length === 0) {
        const resetBtn = el(
          "button",
          {
            type: "button",
            class:
              "px-3.5 py-1.5 text-xs font-medium rounded-md border border-[var(--primary)] text-[var(--primary)] bg-transparent hover:bg-[var(--official-bg)] cursor-pointer",
          },
          [t.emptyFilterReset]
        );
        resetBtn.addEventListener("click", callbacks.onResetFilters);
        layersWrap.appendChild(
          el(
            "div",
            {
              role: "status",
              class:
                "bg-[var(--card)] border border-[var(--border)] rounded-xl p-10 text-center space-y-3",
            },
            [el("p", { class: "text-sm text-[var(--muted)] m-0" }, [t.emptyFilterTitle]), resetBtn]
          )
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
            el("div", { class: "flex items-baseline gap-2.5 min-w-0" }, [
              el(
                "span",
                {
                  class: "font-editorial text-sm font-semibold tabular-nums",
                  style: `color: var(${layer.colorVar})`,
                },
                [`0${idx + 1}`]
              ),
              el("h2", { class: "text-sm font-semibold text-[var(--ink)] m-0" }, [
                state.locale === "tr" ? layer.label_tr : layer.label_en,
              ]),
              el(
                "p",
                { class: "hidden md:block text-xs text-[var(--muted)] truncate m-0" },
                [state.locale === "tr" ? layer.desc_tr : layer.desc_en]
              ),
            ]),
            el("div", { class: "font-mono text-xs tabular-nums text-[var(--muted)] shrink-0" }, [
              `${repos.length} ${t.reposLabel} · ★ ${formatNumber(layerStars, state.locale)}`,
            ]),
          ]
        );

        const grid = el(
          "div",
          { class: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3" },
          repos.map((r) => {
            const d = daysSince(r.pushed_at, index.dataset.snapshot_date);
            const desc = state.locale === "tr" ? r.desc_tr : r.desc_en;
            const note = getCuratorNote(r.full_name);
            const cloneCmd = `gh repo clone ${r.full_name}`;

            const openBtn = el(
              "button",
              {
                type: "button",
                class:
                  "text-left flex-1 flex flex-col gap-1.5 bg-transparent border-0 p-0 cursor-pointer min-w-0",
              },
              [
                el("div", { class: "flex items-center justify-between gap-2 w-full" }, [
                  el("span", { class: "text-xs font-mono text-[var(--muted)] truncate" }, [r.org]),
                  el("span", { class: "inline-flex items-center gap-1.5 text-xs font-mono tabular-nums text-[var(--ink)] shrink-0" }, [
                    el("span", {
                      class: "w-1.5 h-1.5 rounded-full",
                      style: d <= 7 ? "background-color: var(--success)" : `background-color: var(${layer.colorVar})`,
                    }),
                    `★ ${formatCompact(r.stars)}`,
                    typeof r.delta_stars_7d === "number" && r.delta_stars_7d > 0
                      ? el(
                          "span",
                          {
                            class:
                              "px-1 py-0.5 rounded text-[11px] bg-[var(--success-bg)] text-[var(--success)]",
                          },
                          [formatDelta(r.delta_stars_7d, state.locale)]
                        )
                      : null,
                  ]),
                ]),
                el("h3", { class: "text-sm font-semibold text-[var(--ink)] truncate m-0 w-full" }, [
                  r.name,
                ]),
                el(
                  "p",
                  { class: "text-xs text-[var(--muted)] leading-relaxed line-clamp-2 m-0" },
                  [desc]
                ),
                note
                  ? el(
                      "div",
                      {
                        class:
                          "mt-1.5 p-2 rounded-md border border-[var(--note-border)] bg-[var(--note-bg)] space-y-1 w-full",
                      },
                      [
                        el("div", { class: "flex items-center justify-between gap-1 text-[11px]" }, [
                          el("span", { class: "font-mono font-semibold text-[var(--primary)]" }, [
                            `@hasanyahsitr`,
                          ]),
                          el("span", { class: "text-[var(--muted)]" }, [
                            state.locale === "tr" ? note.tag_tr : note.tag_en,
                          ]),
                        ]),
                        el(
                          "p",
                          { class: "text-xs leading-snug text-[var(--ink)] m-0" },
                          [state.locale === "tr" ? note.note_tr : note.note_en]
                        ),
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
                "data-default-label": t.rdCopy,
                class:
                  "px-2 py-0.5 text-[11px] font-mono rounded border border-[var(--border)] bg-[var(--card)] text-[var(--muted)] hover:text-[var(--ink)] hover:border-[var(--primary)] cursor-pointer transition-colors shrink-0",
              },
              [t.rdCopy]
            );
            copyBtn.addEventListener("click", (e) => {
              e.stopPropagation();
              copyClone(cloneCmd, copyBtn, state.locale);
            });

            return el(
              "article",
              {
                class:
                  "p-3.5 rounded-lg bg-[var(--subtle)] border border-[var(--border-subtle)] hover:border-[var(--primary)] transition-colors flex flex-col justify-between gap-2.5 min-w-0",
              },
              [
                openBtn,
                el(
                  "div",
                  {
                    class:
                      "flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)] text-xs font-mono text-[var(--muted)]",
                  },
                  [
                    el("span", { class: "truncate" }, [`${r.lang} · ${t.daysAgo(d)}`]),
                    copyBtn,
                  ]
                ),
              ]
            );
          })
        );

        layersWrap.appendChild(
          el(
            "section",
            {
              class:
                "bg-[var(--card)] border border-[var(--border)] rounded-xl p-4 space-y-3",
            },
            [header, grid]
          )
        );
      });
    },
  };
}
