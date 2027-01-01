import { getCuratorNote } from "../data/field-notes";
import { I18N, formatCompact, formatDelta, formatNumber } from "../data/i18n";
import { LAYER_MAP, LAYERS } from "../data/layers";
import { buildLayerStations, buildOrgStations, type ArchStation } from "../lib/arch-math";
import { foldSearch, safeGithubUrl, type AtlasIndex } from "../lib/atlas-index";
import { clearChildren, el, svgIcon } from "../lib/dom";
import type { ArchScope } from "./AtlasView";
import type { Locale } from "../types/atlas";

export interface RepoSidebarCallbacks {
  onToggleExplored: (fullName: string) => Set<string>;
  onToggleExploreBatch: (fullNames: string[]) => Set<string>;
  onNavigateRepo: (fullName: string) => void;
  onSelectStation?: (stationId: string, scope: ArchScope) => void;
  onOpenStateChange?: (open: boolean, activeRepo: string | null) => void;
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
  refresh: (locale: Locale, explored: Set<string>) => void;
  close: () => void;
  isOpen: () => boolean;
  currentRepo: () => string | null;
}

type DrawerEntry =
  | { kind: "repo"; fullName: string }
  | { kind: "station"; station: ArchStation; scope: ArchScope };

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
  callbacks: RepoSidebarCallbacks
): RepoSidebarRefs {
  const backIcon = () =>
    svgIcon(
      "0 0 24 24",
      [{ d: "m15 18-6-6 6-6", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" }],
      "w-3.5 h-3.5"
    );

  const backLabelEl = el("span", { class: "truncate max-w-[170px]" }, [I18N.en.backLabel]);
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
    {
      class: "px-4 pt-3.5 pb-3 border-b border-[var(--border-subtle)] space-y-2.5 shrink-0",
    },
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
      "aria-label": "Repository details",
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
  let activeCheckBtn: HTMLButtonElement | null = null;

  function syncDockMode(): void {
    const docked = isDesktopViewport();
    drawer.classList.toggle("is-docked", docked);
    scrim.classList.toggle("is-docked", docked);
    drawer.setAttribute("aria-modal", docked ? "false" : "true");
    const app = document.getElementById("app");
    if (app) app.inert = openState && !docked;
  }

  function applyCheckBtnState(btn: HTMLButtonElement, isDone: boolean): void {
    const t = I18N[locale];
    btn.setAttribute("aria-pressed", String(isDone));
    btn.className = [
      "inline-flex items-center gap-1.5 px-2.5 py-1 min-h-[2rem] rounded-lg text-xs font-medium border cursor-pointer transition-colors shrink-0",
      isDone
        ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
        : "border-[var(--border)] bg-transparent text-[var(--mid)] hover:text-[var(--ink)] hover:border-[var(--accent-border)]",
    ].join(" ");
    btn.replaceChildren(
      el("span", { "aria-hidden": "true" }, [isDone ? "✓" : "○"]),
      el("span", {}, [isDone ? t.exploredDone : t.markExplored])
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
    const repoName = activeEntry?.kind === "repo" ? activeEntry.fullName : null;
    callbacks.onOpenStateChange?.(openState, repoName);
  }

  function getStationForRepo(fullName: string): { station: ArchStation; scope: ArchScope } | null {
    const repo = index.repoMap.get(fullName);
    if (!repo) return null;
    const layerSt = buildLayerStations(index.dataset.repos, LAYERS, locale).find(
      (s) => s.id === repo.layer
    );
    return layerSt ? { station: layerSt, scope: "layers" } : null;
  }

  function renderRepoFooter(fullName: string, safeUrl: string): void {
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

    footerWrap.replaceChildren(
      el(
        "div",
        {
          class:
            "flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-[var(--subtle)] border border-[var(--border-subtle)]",
        },
        [el("code", { class: "text-xs font-mono text-[var(--ink)] truncate" }, [cloneCmd]), copyBtn]
      ),
      el(
        "a",
        {
          href: safeUrl,
          target: "_blank",
          rel: "noopener noreferrer",
          class:
            "w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-[10px] text-sm font-semibold bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] transition-colors",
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
    footerWrap.hidden = false;
  }

  function renderStationFooter(station: ArchStation): void {
    const t = I18N[locale];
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
            ? "bg-[var(--subtle)] text-[var(--ink)] border border-[var(--border)] hover:border-[var(--accent-border)]"
            : "bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]",
        ].join(" "),
      },
      [allDone ? t.unmarkAllExplored(names.length) : t.markAllExplored(names.length)]
    );
    batchBtn.addEventListener("click", () => {
      explored = callbacks.onToggleExploreBatch(names);
      renderStation(station, activeEntry?.kind === "station" ? activeEntry.scope : "layers", false);
      callbacks.onAnnounce(
        allDone ? t.unmarkAllExplored(names.length) : t.markAllExplored(names.length)
      );
    });

    footerWrap.replaceChildren(batchBtn);
    footerWrap.hidden = false;
  }

  function renderSearchList(query: string): void {
    const q = foldSearch(query.trim());
    const pool =
      activeEntry?.kind === "station" ? activeEntry.station.repos : index.dataset.repos;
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
    activeCheckBtn = null;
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
                  ? el("span", { class: "text-xs font-mono text-[var(--accent)]", "aria-hidden": "true" }, ["✓"])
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
                { class: "text-[11px] font-mono text-[var(--accent)] tabular-nums shrink-0" },
                [formatCompact(r.stars, locale)]
              ),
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

  function renderStation(station: ArchStation, scope: ArchScope, focusHeading = false): void {
    const t = I18N[locale];
    activeEntry = { kind: "station", station, scope };
    activeCheckBtn = null;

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
      el("div", { class: "space-y-2" }, [
        el("div", { class: "text-[11px] font-mono uppercase tracking-[0.08em] text-[var(--accent)]" }, [
          scope === "layers"
            ? `${doneCount} / ${station.count} ${t.exploredLabel}`
            : `${station.count} ${t.reposLabel} · ${doneCount} ${t.exploredLabel}`,
        ]),
        h2,
        el("p", { class: "text-[13px] leading-relaxed text-[var(--mid)] m-0" }, [station.subtitle]),
        el("div", { class: "text-[11px] font-mono text-[var(--muted)] tabular-nums" }, [
          t.stationStatsLine(station.count, formatNumber(station.stars, locale)),
        ]),
      ])
    );

    // Interactive checklist rows (circle toggle + drill-in button)
    const checklist = el(
      "div",
      { class: "divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]" },
      station.repos.map((repo) => {
        const isDone = explored.has(repo.full_name);
        const note = getCuratorNote(repo.full_name);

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
                el(
                  "span",
                  {
                    class:
                      "text-[13px] font-medium text-[var(--ink)] group-hover:text-[var(--accent)] truncate transition-colors",
                  },
                  [repo.name]
                ),
                note
                  ? el("span", {
                      class: "w-1.5 h-1.5 rounded-full bg-[var(--accent)] shrink-0",
                      title: t.curatorDotLegend,
                      "aria-hidden": "true",
                    })
                  : null,
              ]),
              el("div", { class: "text-[11px] font-mono text-[var(--muted)] truncate" }, [
                `${repo.org} · ${repo.lang}`,
              ]),
            ]),
            el(
              "span",
              { class: "font-mono text-[11px] text-[var(--accent)] tabular-nums shrink-0" },
              [`${formatCompact(repo.stars, locale)} →`]
            ),
          ]
        );
        rowBtn.addEventListener("click", () => renderRepo(repo.full_name, true, true, true));

        return el("div", { class: "py-2.5 flex items-center gap-3" }, [circleBtn, rowBtn]);
      })
    );
    body.appendChild(checklist);

    // Connected Layers / Orgs chips computed from ensemble_links
    const allStations =
      scope === "layers"
        ? buildLayerStations(index.dataset.repos, LAYERS, locale)
        : buildOrgStations(index.dataset.repos, index.allOrgs, locale);
    const repoToStation = new Map<string, string>();
    for (const st of allStations) {
      for (const r of st.repos) repoToStation.set(r.full_name, st.id);
    }
    const connectedIds = new Set<string>();
    for (const r of station.repos) {
      const peers = index.archAdj.get(r.full_name);
      if (!peers) continue;
      for (const p of peers) {
        const sid = repoToStation.get(p);
        if (sid && sid !== station.id) connectedIds.add(sid);
      }
    }
    const connected = allStations.filter((st) => connectedIds.has(st.id));
    if (connected.length > 0) {
      body.appendChild(
        el("div", { class: "space-y-2" }, [
          el(
            "h3",
            { class: "text-[11px] font-mono uppercase tracking-[0.09em] text-[var(--muted)] m-0" },
            [scope === "layers" ? t.connectedSectors : t.connectedOrgs]
          ),
          el(
            "div",
            { class: "flex flex-wrap gap-1.5" },
            connected.map((cs) => {
              const chip = el(
                "button",
                {
                  type: "button",
                  class:
                    "px-2.5 py-1 min-h-[1.875rem] rounded-full border border-[var(--border)] bg-[var(--subtle)] text-xs text-[var(--mid)] hover:text-[var(--ink)] hover:border-[var(--accent-border)] cursor-pointer transition-colors",
                },
                [cs.shortTitle]
              );
              chip.addEventListener("click", () => {
                history.push({ kind: "station", station, scope });
                callbacks.onSelectStation?.(cs.id, scope);
                renderStation(cs, scope, true);
              });
              return chip;
            })
          ),
        ])
      );
    }

    renderStationFooter(station);
    notifyOpenState();
    if (focusHeading) h2.focus();
  }

  function renderRepo(
    fullName: string,
    pushHistory = false,
    notifyNav = false,
    focusHeading = false
  ): void {
    const repo = index.repoMap.get(fullName);
    if (!repo) return;

    if (pushHistory && activeEntry) {
      history.push(activeEntry);
    }
    activeEntry = { kind: "repo", fullName };
    if (notifyNav) callbacks.onNavigateRepo(fullName);

    const t = I18N[locale];
    const lDef = LAYER_MAP.get(repo.layer);
    const isDone = explored.has(repo.full_name);

    const prevEntry = history[history.length - 1];
    backLabelEl.textContent = prevEntry
      ? prevEntry.kind === "station"
        ? t.backToStation(prevEntry.station.shortTitle)
        : t.backLabel
      : t.backToStation(lDef ? (locale === "tr" ? lDef.short_tr : lDef.short_en) : repo.layer);

    searchInput.placeholder = t.sidebarSearchPlaceholder;
    drawer.setAttribute("aria-label", repo.full_name);
    clearChildren(body);
    body.scrollTop = 0;

    const checkBtn = el("button", { type: "button" });
    activeCheckBtn = checkBtn;
    applyCheckBtnState(checkBtn, isDone);
    checkBtn.addEventListener("click", () => {
      explored = callbacks.onToggleExplored(repo.full_name);
      const nowDone = explored.has(repo.full_name);
      applyCheckBtnState(checkBtn, nowDone);
      callbacks.onAnnounce(`${repo.name}: ${nowDone ? t.exploredDone : t.markExplored}`);
    });

    const headingEl = el(
      "h2",
      {
        tabindex: "-1",
        class:
          "text-xl font-semibold tracking-[-0.03em] text-[var(--ink)] break-all m-0 focus:outline-none",
      },
      [repo.full_name]
    );

    body.appendChild(
      el("div", { class: "space-y-2.5" }, [
        el(
          "div",
          {
            class:
              "flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[var(--muted)]",
          },
          [
            el("div", { class: "flex flex-wrap items-center gap-1.5 min-w-0" }, [
              el("span", {}, [
                `${lDef ? (locale === "tr" ? lDef.short_tr : lDef.short_en) : repo.layer} · ${repo.lang} · ${repo.license}`,
              ]),
              repo.archived
                ? el(
                    "span",
                    {
                      class:
                        "px-1.5 py-0.5 rounded border border-[var(--border)] bg-[var(--subtle)] text-[10px] text-[var(--mid)]",
                    },
                    [t.archivedBadge]
                  )
                : null,
            ]),
            checkBtn,
          ]
        ),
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
        sub
          ? el("div", { class: "text-[11px] font-mono text-[var(--accent)]" }, [sub])
          : null,
      ]);

    const deltaSub =
      typeof repo.delta_stars_7d === "number" && repo.delta_stars_7d !== 0
        ? `${formatDelta(repo.delta_stars_7d, locale)} ${t.win7d}`
        : undefined;

    body.appendChild(
      el(
        "div",
        {
          class: "grid grid-cols-2 sm:grid-cols-4 gap-3 py-3.5 border-y border-[var(--border-subtle)]",
        },
        [
          stat(t.rdStars, formatNumber(repo.stars, locale), deltaSub),
          stat(t.rdForks, formatNumber(repo.forks, locale)),
          stat(t.rdIssues, formatNumber(repo.issues, locale)),
          stat(t.rdPush, repo.pushed_at),
        ]
      )
    );

    if (repo.latest_release) {
      body.appendChild(
        el("div", { class: "flex items-center justify-between gap-2 text-xs" }, [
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
            el(
              "div",
              { class: "flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[11px] font-mono" },
              [
                el("span", { class: "text-[var(--accent)]" }, [t.rdNoteHeading]),
                el("span", { class: "text-[var(--muted)] shrink-0" }, [
                  locale === "tr" ? note.tag_tr : note.tag_en,
                ]),
              ]
            ),
            el("p", { class: "text-[13px] leading-relaxed text-[var(--ink)] m-0" }, [
              locale === "tr" ? note.note_tr : note.note_en,
            ]),
          ]
        )
      );
    }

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
                  el("span", { class: "font-mono text-[var(--accent)] shrink-0" }, [
                    `${formatCompact(pr.stars, locale)} →`,
                  ]),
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
          el(
            "h3",
            { class: "text-[11px] font-mono uppercase tracking-wider text-[var(--muted)] m-0" },
            [t.rdContribs]
          ),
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

    renderRepoFooter(repo.full_name, safeGithubUrl(repo.url));
    notifyOpenState();
    if (focusHeading) headingEl.focus();
  }

  function close(): void {
    if (!openState) return;
    openState = false;
    scrim.classList.remove("is-open");
    drawer.classList.remove("is-open");
    syncDockMode();
    searchInput.value = "";
    history = [];
    activeEntry = null;
    activeCheckBtn = null;
    notifyOpenState();
    callbacks.onClose();

    if (lastTrigger && document.body.contains(lastTrigger)) {
      lastTrigger.focus();
    } else if (lastTriggerRepo) {
      const replacement = document.querySelector<HTMLElement>(
        `[data-repo="${CSS.escape(lastTriggerRepo)}"]`
      );
      if (replacement) replacement.focus();
    }
    lastTrigger = null;
    lastTriggerRepo = null;
  }

  backBtn.addEventListener("click", () => {
    const prev = history.pop();
    if (prev) {
      if (prev.kind === "repo") renderRepo(prev.fullName, false, true, true);
      else renderStation(prev.station, prev.scope, true);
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
    if (searchInput.value.trim()) {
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
        if (activeEntry?.kind === "repo") renderRepo(activeEntry.fullName, false, false, false);
        else if (activeEntry?.kind === "station") {
          renderStation(activeEntry.station, activeEntry.scope, false);
        }
        return;
      }
      e.preventDefault();
      close();
      return;
    }

    // Strict Tab trap only in modal mode (<1024px); docked split-view lets user navigate stage freely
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
      activeEntry?.kind === "station" ? t.stackDirectoryFilter : t.sidebarSearchPlaceholder;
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
        lastTrigger = document.activeElement as HTMLElement | null;
        lastTriggerRepo = fullName;
        history = [];
        searchInput.value = "";
        openState = true;
        scrim.classList.add("is-open");
        drawer.classList.add("is-open");
        syncDockMode();
      } else if (!pushHistory) {
        searchInput.value = "";
      }
      renderRepo(fullName, pushHistory, false, false);
      if (!isDesktopViewport()) closeBtn.focus();
    },
    openStation(station, scope, nextLocale, nextExplored) {
      locale = nextLocale;
      explored = nextExplored;
      syncLabels();

      if (!openState) {
        lastTrigger = document.activeElement as HTMLElement | null;
        lastTriggerRepo = null;
        history = [];
        openState = true;
        scrim.classList.add("is-open");
        drawer.classList.add("is-open");
        syncDockMode();
      } else {
        history = [];
      }
      searchInput.value = "";
      renderStation(station, scope, false);
    },
    refresh(nextLocale, nextExplored) {
      const prevLocale = locale;
      locale = nextLocale;
      explored = nextExplored;
      if (!openState || !activeEntry) return;
      syncLabels();
      if (activeEntry.kind === "repo") {
        if (prevLocale !== nextLocale) {
          renderRepo(activeEntry.fullName, false, false, false);
        } else if (activeCheckBtn) {
          applyCheckBtnState(activeCheckBtn, explored.has(activeEntry.fullName));
        }
      } else {
        const pool =
          activeEntry.scope === "layers"
            ? buildLayerStations(index.dataset.repos, LAYERS, nextLocale)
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
