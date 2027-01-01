import { getCuratorNote } from "../data/field-notes";
import { I18N, formatCompact, formatDelta, formatNumber } from "../data/i18n";
import { LAYER_MAP } from "../data/layers";
import type { AtlasIndex } from "../lib/atlas-index";
import { clearChildren, el, svgIcon } from "../lib/dom";
import type { Locale } from "../types/atlas";

export interface RepoSidebarCallbacks {
  onToggleExplored: (fullName: string) => Set<string>;
  onClose: () => void;
}

export interface RepoSidebarRefs {
  scrim: HTMLElement;
  drawer: HTMLElement;
  open: (fullName: string, locale: Locale, explored: Set<string>, pushHistory?: boolean) => void;
  close: () => void;
  isOpen: () => boolean;
}

export function createRepoSidebar(
  index: AtlasIndex,
  callbacks: RepoSidebarCallbacks
): RepoSidebarRefs {
  const backBtn = el(
    "button",
    {
      type: "button",
      hidden: true,
      "aria-label": "Back",
      class:
        "inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[var(--border)] bg-transparent text-[var(--mid)] hover:text-[var(--ink)] hover:border-[var(--accent-border)] cursor-pointer shrink-0",
    },
    [
      svgIcon(
        "0 0 24 24",
        [{ d: "m15 18-6-6 6-6", stroke: "currentColor", strokeWidth: 1.9, strokeLinecap: "round", strokeLinejoin: "round" }],
        "w-4 h-4"
      ),
    ]
  );

  const searchInput = el("input", {
    type: "search",
    id: "sb-search",
    name: "sb-search",
    "aria-label": "Filter repositories",
    class:
      "sb-search flex-1 min-w-0 h-8 px-2.5 text-xs rounded-lg border border-[var(--border)] bg-[var(--subtle)] text-[var(--ink)] placeholder:text-[var(--muted)]",
    placeholder: "Filter repos...",
    autocomplete: "off",
  }) as HTMLInputElement;

  const closeBtn = el(
    "button",
    {
      type: "button",
      id: "sb-close",
      "aria-label": "Close drawer",
      class:
        "inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[var(--border)] bg-transparent text-[var(--mid)] hover:text-[var(--ink)] hover:border-[var(--accent-border)] cursor-pointer shrink-0",
    },
    [
      svgIcon(
        "0 0 24 24",
        [{ d: "M18 6 6 18M6 6l12 12", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" }],
        "w-4 h-4"
      ),
    ]
  );

  const header = el(
    "div",
    {
      class:
        "flex items-center gap-2 px-4 py-3 border-b border-[var(--border-subtle)] shrink-0",
    },
    [backBtn, searchInput, closeBtn]
  );

  const body = el("div", { class: "flex-1 overflow-y-auto px-5 py-5 space-y-5" });

  const scrim = el("div", { class: "sidebar-scrim", "aria-hidden": "true" });
  const drawer = el(
    "aside",
    {
      id: "repo-sidebar",
      class: "sidebar-drawer",
      role: "dialog",
      "aria-modal": "true",
      "aria-label": "Repository details",
    },
    [header, body]
  );

  let locale: Locale = "en";
  let explored = new Set<string>();
  let history: string[] = [];
  let currentRepoName: string | null = null;
  let lastTrigger: HTMLElement | null = null;
  let openState = false;

  function renderSearchList(query: string): void {
    const q = query.trim().toLowerCase();
    const matches = index.dataset.repos
      .filter(
        (r) =>
          r.full_name.toLowerCase().includes(q) ||
          r.desc_en.toLowerCase().includes(q) ||
          r.desc_tr.toLowerCase().includes(q) ||
          r.layer.toLowerCase().includes(q)
      )
      .sort((a, b) => b.stars - a.stars);

    clearChildren(body);
    if (matches.length === 0) {
      body.appendChild(
        el("p", { class: "text-xs text-[var(--muted)] m-0 py-8 text-center" }, [
          I18N[locale].noResults,
        ])
      );
      return;
    }

    body.appendChild(
      el(
        "div",
        { class: "divide-y divide-[var(--border-subtle)]" },
        matches.map((r) => {
          const done = explored.has(r.full_name);
          const row = el(
            "button",
            {
              type: "button",
              class:
                "w-full text-left py-2.5 px-2 flex items-center justify-between gap-2 bg-transparent border-0 hover:bg-[var(--subtle)] rounded-md cursor-pointer",
            },
            [
              el("div", { class: "min-w-0 flex items-center gap-2" }, [
                done
                  ? el("span", { class: "text-xs font-mono text-[var(--accent)]" }, ["✓"])
                  : null,
                el("div", { class: "min-w-0" }, [
                  el("div", { class: "text-xs font-medium text-[var(--ink)] truncate" }, [
                    r.full_name,
                  ]),
                  el("div", { class: "text-[11px] text-[var(--muted)] truncate" }, [
                    locale === "tr" ? r.desc_tr : r.desc_en,
                  ]),
                ]),
              ]),
              el(
                "span",
                { class: "text-[11px] font-mono text-[var(--muted)] tabular-nums shrink-0" },
                [formatCompact(r.stars)]
              ),
            ]
          );
          row.addEventListener("click", () => {
            searchInput.value = "";
            renderRepo(r.full_name, true);
          });
          return row;
        })
      )
    );
  }

  function renderRepo(fullName: string, pushHistory = false): void {
    const repo = index.repoMap.get(fullName);
    if (!repo) return;

    if (pushHistory && currentRepoName && currentRepoName !== fullName) {
      history.push(currentRepoName);
    }
    currentRepoName = fullName;
    backBtn.hidden = history.length === 0;

    const t = I18N[locale];
    const lDef = LAYER_MAP.get(repo.layer);
    const isDone = explored.has(repo.full_name);

    drawer.setAttribute("aria-label", repo.full_name);
    clearChildren(body);

    // Top metadata + Explored check toggle
    const checkBtn = el(
      "button",
      {
        type: "button",
        "aria-pressed": String(isDone),
        class: [
          "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border cursor-pointer transition-colors shrink-0",
          isDone
            ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
            : "border-[var(--border)] bg-transparent text-[var(--mid)] hover:text-[var(--ink)] hover:border-[var(--accent-border)]",
        ].join(" "),
      },
      [
        el("span", { "aria-hidden": "true" }, [isDone ? "✓" : "○"]),
        el("span", {}, [
          isDone
            ? locale === "tr"
              ? "İncelendi"
              : "Explored"
            : locale === "tr"
              ? "İşaretle"
              : "Mark explored",
        ]),
      ]
    );
    checkBtn.addEventListener("click", () => {
      explored = callbacks.onToggleExplored(repo.full_name);
      renderRepo(repo.full_name, false);
    });

    body.appendChild(
      el("div", { class: "space-y-2.5" }, [
        el("div", { class: "flex items-center justify-between gap-2 text-[11px] font-mono text-[var(--muted)]" }, [
          el("span", {}, [
            `${lDef ? (locale === "tr" ? lDef.short_tr : lDef.short_en) : repo.layer} · ${repo.lang} · ${repo.license}`,
          ]),
          checkBtn,
        ]),
        el("h2", { class: "text-xl font-medium tracking-[-0.03em] text-[var(--ink)] break-all m-0" }, [
          repo.full_name,
        ]),
        el("p", { class: "text-sm leading-relaxed text-[var(--mid)] m-0" }, [
          locale === "tr" ? repo.desc_tr : repo.desc_en,
        ]),
        el("p", { class: "text-xs leading-relaxed text-[var(--muted)] m-0" }, [
          locale === "tr" ? repo.desc_en : repo.desc_tr,
        ]),
      ])
    );

    // Restrained 4-column hairline stat row
    const stat = (label: string, val: string, sub?: string) =>
      el("div", { class: "space-y-0.5" }, [
        el("div", { class: "font-mono text-sm font-medium tabular-nums text-[var(--ink)]" }, [val]),
        el("div", { class: "text-[11px] text-[var(--muted)]" }, [label]),
        sub
          ? el("div", { class: "text-[11px] font-mono text-[var(--accent)]" }, [sub])
          : null,
      ]);

    const deltaSub =
      typeof repo.delta_stars_7d === "number" && repo.delta_stars_7d !== 0
        ? `${formatDelta(repo.delta_stars_7d, locale)} 7d`
        : undefined;

    body.appendChild(
      el(
        "div",
        {
          class:
            "grid grid-cols-2 sm:grid-cols-4 gap-3 py-3.5 border-y border-[var(--border-subtle)]",
        },
        [
          stat(t.rdStars, formatNumber(repo.stars, locale), deltaSub),
          stat(t.rdForks, formatNumber(repo.forks, locale)),
          stat(t.rdIssues, formatNumber(repo.issues, locale)),
          stat(t.rdPush, repo.pushed_at),
        ]
      )
    );

    // Latest Release
    if (repo.latest_release) {
      body.appendChild(
        el(
          "div",
          { class: "flex items-center justify-between gap-2 text-xs" },
          [
            el("div", { class: "min-w-0 truncate" }, [
              el("span", { class: "text-[var(--muted)]" }, [`${t.rdLatestRelease}: `]),
              el("span", { class: "font-mono text-[var(--ink)]" }, [repo.latest_release.tag]),
              el("span", { class: "font-mono text-[var(--muted)] ml-2" }, [
                repo.latest_release.published_at,
              ]),
            ]),
            el(
              "a",
              {
                href: repo.latest_release.url,
                target: "_blank",
                rel: "noopener noreferrer",
                class: "text-[var(--accent)] hover:underline shrink-0",
              },
              [t.rdOpenRelease]
            ),
          ]
        )
      );
    }

    // Curator's Field Note (editorial left hairline marginalia)
    const note = getCuratorNote(repo.full_name);
    if (note) {
      body.appendChild(
        el(
          "div",
          {
            class:
              "border-l-2 border-[var(--accent)] bg-[var(--subtle)] pl-3.5 pr-3 py-3 rounded-r-lg space-y-1",
          },
          [
            el("div", { class: "flex items-center justify-between gap-2 text-[11px] font-mono" }, [
              el("span", { class: "text-[var(--accent)]" }, [t.rdNoteHeading]),
              el("span", { class: "text-[var(--muted)]" }, [
                locale === "tr" ? note.tag_tr : note.tag_en,
              ]),
            ]),
            el("p", { class: "text-[13px] leading-relaxed text-[var(--ink)] m-0" }, [
              locale === "tr" ? note.note_tr : note.note_en,
            ]),
          ]
        )
      );
    }

    // Ensemble Connections (navigable inside drawer back-stack)
    const peers = Array.from(index.archAdj.get(repo.full_name) ?? []);
    if (peers.length > 0) {
      body.appendChild(
        el("div", { class: "space-y-1.5" }, [
          el(
            "h3",
            { class: "text-[11px] font-mono uppercase tracking-wider text-[var(--muted)] m-0" },
            [t.rdLinks]
          ),
          el(
            "div",
            { class: "divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]" },
            peers.map((pid) => {
              const pr = index.repoMap.get(pid);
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
                  el("span", { class: "font-mono text-[var(--muted)] shrink-0" }, [
                    `${formatCompact(pr.stars)} →`,
                  ]),
                ]
              );
              row.addEventListener("click", () => renderRepo(pid, true));
              return row;
            })
          ),
        ])
      );
    }

    // Contributors
    if (repo.contributors.length > 0) {
      body.appendChild(
        el("div", { class: "space-y-1.5" }, [
          el(
            "h3",
            { class: "text-[11px] font-mono uppercase tracking-wider text-[var(--muted)] m-0" },
            [t.rdContribs]
          ),
          el(
            "div",
            { class: "flex flex-wrap gap-x-3 gap-y-1 text-xs font-mono text-[var(--muted)]" },
            repo.contributors.map((c) =>
              el("span", {}, [`@${c.login} (${formatNumber(c.commits, locale)})`])
            )
          ),
        ])
      );
    }

    // Clone Command
    const cloneCmd = `gh repo clone ${repo.full_name}`;
    const copyBtn = el(
      "button",
      {
        type: "button",
        class:
          "shrink-0 px-2.5 py-1 text-xs font-mono rounded-md border border-[var(--border)] bg-transparent text-[var(--mid)] hover:text-[var(--ink)] hover:border-[var(--accent-border)] cursor-pointer",
      },
      [t.rdCopy]
    );
    copyBtn.addEventListener("click", () => {
      navigator.clipboard
        ?.writeText(cloneCmd)
        .then(() => {
          copyBtn.textContent = t.rdCopied;
          setTimeout(() => {
            copyBtn.textContent = t.rdCopy;
          }, 1400);
        })
        .catch(() => {
          copyBtn.textContent = t.rdCopied;
        });
    });

    body.appendChild(
      el(
        "div",
        {
          class:
            "flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[var(--subtle)] border border-[var(--border-subtle)]",
        },
        [el("code", { class: "text-xs font-mono text-[var(--ink)] truncate" }, [cloneCmd]), copyBtn]
      )
    );

    // Primary warm amber CTA (aiskilltree.xyz high-contrast CTA style)
    body.appendChild(
      el(
        "a",
        {
          href: repo.url,
          target: "_blank",
          rel: "noopener noreferrer",
          class:
            "w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-[10px] text-sm font-medium bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] transition-colors",
        },
        [
          t.rdOpenGh,
          svgIcon(
            "0 0 24 24",
            [
              {
                d: "M7 17 17 7M9 7h8v8",
                stroke: "currentColor",
                strokeWidth: 2,
                strokeLinecap: "round",
                strokeLinejoin: "round",
              },
            ],
            "w-3.5 h-3.5"
          ),
        ]
      )
    );
  }

  function close(): void {
    if (!openState) return;
    openState = false;
    scrim.classList.remove("is-open");
    drawer.classList.remove("is-open");
    searchInput.value = "";
    history = [];
    currentRepoName = null;
    callbacks.onClose();
    if (lastTrigger && typeof lastTrigger.focus === "function") {
      lastTrigger.focus();
      lastTrigger = null;
    }
  }

  backBtn.addEventListener("click", () => {
    const prev = history.pop();
    if (prev) renderRepo(prev, false);
  });
  closeBtn.addEventListener("click", close);
  scrim.addEventListener("click", close);
  searchInput.addEventListener("input", () => {
    if (searchInput.value.trim()) renderSearchList(searchInput.value);
    else if (currentRepoName) renderRepo(currentRepoName, false);
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && openState) {
      e.preventDefault();
      close();
    }
  });

  return {
    scrim,
    drawer,
    open(fullName, nextLocale, nextExplored, pushHistory = false) {
      locale = nextLocale;
      explored = nextExplored;
      searchInput.placeholder =
        locale === "tr" ? "Repolar içinde ara..." : "Search inside drawer...";
      closeBtn.setAttribute("aria-label", I18N[locale].closeLabel);
      backBtn.setAttribute("aria-label", locale === "tr" ? "Geri" : "Back");

      if (!openState) {
        lastTrigger = document.activeElement as HTMLElement | null;
        history = [];
        openState = true;
        scrim.classList.add("is-open");
        drawer.classList.add("is-open");
      }
      renderRepo(fullName, pushHistory);
      closeBtn.focus();
    },
    close,
    isOpen: () => openState,
  };
}
