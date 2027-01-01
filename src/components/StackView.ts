import { getCuratorNote } from "../data/field-notes";
import { I18N, daysSince, formatCompact, formatDelta, formatNumber } from "../data/i18n";
import { LAYER_MAP, LAYERS } from "../data/layers";
import { buildLayerStations, type ArchStation } from "../lib/arch-math";
import { filterRepos, foldSearch, sortStackRepos, type AtlasIndex } from "../lib/atlas-index";
import { clearChildren, el, svgIcon } from "../lib/dom";
import type { LayerId, Locale, RepoRecord, StackSort } from "../types/atlas";

export type StackViewMode = "ring" | "grid";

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
  onSelectLayer: (layer: LayerId | "all") => void;
  onSelectLang: (lang: string) => void;
  onToggleNotesOnly: () => void;
  onToggleExploredOnly: () => void;
  onChangeSort: (sort: StackSort) => void;
  onResetFilters: () => void;
  onOpenRepo: (fullName: string) => void;
  onOpenStation: (station: ArchStation) => void;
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

function layerEmblem(layer: LayerId, className = "w-5 h-5"): SVGSVGElement {
  switch (layer) {
    case "skills":
      // 4-point spark
      return svgIcon(
        "0 0 24 24",
        [
          {
            d: "M12 3 L14.4 9.6 L21 12 L14.4 14.4 L12 21 L9.6 14.4 L3 12 L9.6 9.6 Z",
            stroke: "currentColor",
            strokeWidth: 1.7,
            strokeLinejoin: "round",
          },
        ],
        className
      );
    case "foundation":
      // Stacked orchestration layers
      return svgIcon(
        "0 0 24 24",
        [
          { d: "m12 3 9 4.8-9 4.8-9-4.8L12 3Z", stroke: "currentColor", strokeWidth: 1.7, strokeLinejoin: "round" },
          { d: "m3 12.2 9 4.8 9-4.8", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round", strokeLinejoin: "round" },
          { d: "m3 16.5 9 4.8 9-4.8", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round", strokeLinejoin: "round" },
        ],
        className
      );
    case "infra":
      // Terminal & SDK brackets
      return svgIcon(
        "0 0 24 24",
        [
          { d: "m7 8-4 4 4 4", stroke: "currentColor", strokeWidth: 1.75, strokeLinecap: "round", strokeLinejoin: "round" },
          { d: "m17 8 4 4-4 4", stroke: "currentColor", strokeWidth: 1.75, strokeLinecap: "round", strokeLinejoin: "round" },
          { d: "m14 5-4 14", stroke: "currentColor", strokeWidth: 1.75, strokeLinecap: "round" },
        ],
        className
      );
    case "security":
      // Shield check
      return svgIcon(
        "0 0 24 24",
        [
          {
            d: "M12 3 5 6v5.5c0 4.6 3 8.2 7 9.5 4-1.3 7-4.9 7-9.5V6l-7-3Z",
            stroke: "currentColor",
            strokeWidth: 1.7,
            strokeLinejoin: "round",
          },
          { d: "m9.2 12.2 2 2 3.8-4", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round", strokeLinejoin: "round" },
        ],
        className
      );
    case "kits":
      // Live bolt
      return svgIcon(
        "0 0 24 24",
        [
          {
            d: "M13 2 5 13h6l-1 9 9-12h-6l0-8Z",
            stroke: "currentColor",
            strokeWidth: 1.7,
            strokeLinejoin: "round",
          },
        ],
        className
      );
  }
}

export function createStackView(index: AtlasIndex, callbacks: StackViewCallbacks): StackViewRefs {
  let mode: StackViewMode = "ring";
  let drawerOpen = false;
  let activeRepoName: string | null = null;
  let ringSearchQuery = "";
  let lastState: StackViewState | null = null;

  // Shared top-level mode toggle helper
  function createModeSwitcher(activeMode: StackViewMode, locale: Locale): HTMLElement {
    const t = I18N[locale];
    const mk = (id: StackViewMode, label: string) => {
      const active = activeMode === id;
      const btn = el(
        "button",
        {
          type: "button",
          "aria-pressed": String(active),
          class: [
            "px-2.5 py-1 min-h-[1.75rem] rounded-[6px] text-[11px] font-medium border-0 cursor-pointer transition-colors",
            active
              ? "bg-[var(--accent)] text-[var(--accent-ink)] font-semibold"
              : "bg-transparent text-[var(--muted)] hover:text-[var(--ink)]",
          ].join(" "),
        },
        [label]
      );
      btn.addEventListener("click", () => {
        if (mode === id) return;
        mode = id;
        callbacks.onHideTooltip?.();
        callbacks.onModeChange?.(mode);
        if (lastState) render(lastState);
      });
      return btn;
    };
    return el(
      "div",
      {
        role: "group",
        "aria-label": "Stack view mode",
        class: "inline-flex items-center p-[3px] rounded-[9px] glass-pill shrink-0",
      },
      [mk("ring", t.stackRingMode), mk("grid", t.stackGridMode)]
    );
  }

  // --- MODE 1: 1:1 aiskilltree.xyz Concentric 3-Ring Stage ---
  const ringHeading = el("h1", {
    class: "font-display text-xl sm:text-2xl text-[var(--ink)] m-0 tracking-[-0.03em]",
  });
  const ringSearchInput = el("input", {
    type: "search",
    id: "ring-search",
    "aria-label": I18N.en.stackSearchPlaceholder,
    placeholder: I18N.en.stackSearchPlaceholder,
    autocomplete: "off",
    class:
      "w-40 sm:w-48 h-8 px-3 rounded-[9px] glass-pill text-xs text-[var(--ink)] placeholder:text-[var(--muted)]",
  }) as HTMLInputElement;
  const ringModeSlot = el("div", { class: "hidden md:inline-flex" });

  const ringTopBar = el(
    "div",
    {
      class:
        "relative z-20 pt-[68px] sm:pt-[76px] px-4 sm:px-6 flex flex-wrap items-center justify-between gap-3 pointer-events-none",
    },
    [
      el("div", { class: "flex items-center gap-3 pointer-events-auto flex-wrap" }, [
        ringHeading,
        ringSearchInput,
      ]),
      el("div", { class: "pointer-events-auto" }, [ringModeSlot]),
    ]
  );

  const ringCanvasWrap = el("div", {
    class: "relative w-full flex-1 flex items-center justify-center min-h-[500px]",
  });
  const ringStage = el("div", {
    class: "relative shrink-0",
    style: "width: 620px; height: 620px;",
  });
  const ringCenterTitle = el("div", {
    class:
      "text-[11px] sm:text-xs font-mono tracking-[0.22em] uppercase text-[var(--ink)] font-semibold",
  });
  const ringCenterSub = el("div", {
    class: "text-[11px] sm:text-xs text-[var(--muted)] mt-1 tabular-nums",
  });
  const ringCenterLabel = el(
    "div",
    {
      class:
        "absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-center pointer-events-none z-10 px-4 max-w-[180px]",
    },
    [ringCenterTitle, ringCenterSub]
  );
  ringCanvasWrap.appendChild(ringStage);

  const ringFilterBar = el("div", {
    id: "ring-filter-bar",
    class:
      "relative z-20 pb-5 px-4 flex justify-center pointer-events-none",
  });
  const ringFilterInner = el("div", {
    class:
      "pointer-events-auto inline-flex items-center gap-1 p-1 rounded-full glass-pill overflow-x-auto no-scrollbar max-w-full",
  });
  ringFilterBar.appendChild(ringFilterInner);

  const ringRoot = el(
    "div",
    {
      id: "stack-ring-stage",
      class:
        "flex flex-col justify-between w-full min-h-[100dvh] overflow-hidden stage-split-shift",
    },
    [ringTopBar, ringCanvasWrap, ringFilterBar]
  );

  // --- MODE 2: Full Blueprint Card Grid (default on mobile <768px or via toggle) ---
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
  const gridModeSlot = el("div", { class: "hidden md:inline-flex" });

  const langFiltersWrap = el("div", {
    id: "lang-filters",
    class:
      "flex items-center gap-1.5 overflow-x-auto no-scrollbar scroll-fade-x whitespace-nowrap py-1 px-0.5 min-w-0",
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

  const gridRoot = el("div", { id: "stack-grid-stage", class: "space-y-4" }, [
    el(
      "div",
      {
        class:
          "flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]",
      },
      [
        el("div", { class: "space-y-1 min-w-0" }, [headingEl, subtitleEl]),
        el("div", { class: "flex items-center gap-3 shrink-0" }, [telemetryEl, gridModeSlot]),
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
  ]);

  const panel = el(
    "section",
    {
      id: "panel-stack",
      role: "tabpanel",
      "aria-labelledby": "tab-stack",
      hidden: "until-found",
    },
    [ringRoot, gridRoot]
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

  function renderRingStage(state: StackViewState): void {
    const t = I18N[state.locale];
    const allSorted = [...index.dataset.repos].sort(
      (a, b) => b.stars - a.stars || a.name.localeCompare(b.name, "en")
    );
    const layerStations = buildLayerStations(index.dataset.repos, LAYERS, state.locale);
    const q = foldSearch(ringSearchQuery.trim());

    ringHeading.textContent = t.stackHeading;
    ringSearchInput.placeholder = t.stackSearchPlaceholder;
    ringSearchInput.setAttribute("aria-label", t.stackSearchPlaceholder);
    ringModeSlot.replaceChildren(createModeSwitcher("ring", state.locale));

    ringRoot.classList.toggle("has-drawer", drawerOpen);

    // Responsive ring scale so 44 badges breathe comfortably both full-screen and split-view
    const availW = Math.max(
      360,
      window.innerWidth - (drawerOpen && window.innerWidth >= 1024 ? 420 : 0) - 48
    );
    const availH = Math.max(380, window.innerHeight - 210);
    const size = Math.max(400, Math.min(620, availW, availH));
    const scale = size / 620;
    const cx = size / 2;
    const cy = size / 2;

    ringStage.style.width = `${size}px`;
    ringStage.style.height = `${size}px`;

    // Build SVG concentric guide circles
    const ns = "http://www.w3.org/2000/svg";
    const guideSvg = document.createElementNS(ns, "svg");
    guideSvg.setAttribute("viewBox", `0 0 ${size} ${size}`);
    guideSvg.setAttribute("aria-hidden", "true");
    guideSvg.setAttribute("class", "absolute inset-0 w-full h-full pointer-events-none");

    const radii = [148 * scale, 212 * scale, 276 * scale];
    for (let i = 0; i < radii.length; i++) {
      const c = document.createElementNS(ns, "circle");
      c.setAttribute("cx", String(cx));
      c.setAttribute("cy", String(cy));
      c.setAttribute("r", String(radii[i]));
      c.setAttribute("fill", "none");
      c.setAttribute("stroke", "currentColor");
      c.setAttribute("stroke-opacity", i === 0 ? "0.14" : i === 1 ? "0.10" : "0.075");
      c.setAttribute("stroke-width", "1");
      if (i === 1) c.setAttribute("stroke-dasharray", "3 6");
      guideSvg.appendChild(c);
    }

    // Center subtle coral corona glow SVG radial gradient
    const defs = document.createElementNS(ns, "defs");
    const rad = document.createElementNS(ns, "radialGradient");
    rad.setAttribute("id", "stack-ring-glow");
    const s1 = document.createElementNS(ns, "stop");
    s1.setAttribute("offset", "0%");
    s1.setAttribute("stop-color", "#34d399");
    s1.setAttribute("stop-opacity", "0.16");
    const s2 = document.createElementNS(ns, "stop");
    s2.setAttribute("offset", "100%");
    s2.setAttribute("stop-color", "#34d399");
    s2.setAttribute("stop-opacity", "0");
    rad.append(s1, s2);
    defs.appendChild(rad);
    guideSvg.appendChild(defs);

    const glowCircle = document.createElementNS(ns, "circle");
    glowCircle.setAttribute("cx", String(cx));
    glowCircle.setAttribute("cy", String(cy));
    glowCircle.setAttribute("r", String(135 * scale));
    glowCircle.setAttribute("fill", "url(#stack-ring-glow)");
    guideSvg.appendChild(glowCircle);

    // Determine ring distribution: 10 inner / 16 middle / 18 outer = 44 exact repos
    const ringCounts = [10, 16, Math.max(0, allSorted.length - 26)];
    const nodes: Element[] = [guideSvg, ringCenterLabel];

    let cursor = 0;
    let matchCount = 0;

    const repoMatches = (r: RepoRecord): boolean => {
      if (state.layer !== "all" && r.layer !== state.layer) return false;
      if (state.org !== "all" && r.org !== state.org) return false;
      if (state.onlyNotes && !getCuratorNote(r.full_name)) return false;
      if (state.onlyExplored && !state.explored.has(r.full_name)) return false;
      if (q) {
        const note = getCuratorNote(r.full_name);
        return (
          foldSearch(r.full_name).includes(q) ||
          foldSearch(r.desc_en).includes(q) ||
          foldSearch(r.desc_tr).includes(q) ||
          foldSearch(r.lang).includes(q) ||
          (note ? foldSearch(note.note_en).includes(q) || foldSearch(note.note_tr).includes(q) : false)
        );
      }
      return true;
    };

    const badgePx = Math.max(36, Math.round(46 * scale));

    ringCounts.forEach((count, ringIdx) => {
      if (count <= 0) return;
      const slice = allSorted.slice(cursor, cursor + count);
      cursor += slice.length;
      const rPx = radii[ringIdx];
      const offsetA = ringIdx === 0 ? -Math.PI / 2 : ringIdx === 1 ? -Math.PI / 2 + 0.19 : -Math.PI / 2 + 0.08;

      slice.forEach((repo, i) => {
        const angle = offsetA + (i / slice.length) * Math.PI * 2;
        const bx = cx + Math.cos(angle) * rPx;
        const by = cy + Math.sin(angle) * rPx;
        const matched = repoMatches(repo);
        if (matched) matchCount++;
        const isActive = activeRepoName === repo.full_name;
        const isDone = state.explored.has(repo.full_name);
        const hasNote = Boolean(getCuratorNote(repo.full_name));

        const badge = el(
          "button",
          {
            type: "button",
            "data-repo": repo.full_name,
            "aria-label": `${repo.full_name} — ${formatCompact(repo.stars, state.locale)} ${t.starsUnit}`,
            class: [
              "ring-badge",
              matched ? "" : "is-dimmed",
              isActive ? "is-active" : "",
              isDone ? "ring-1 ring-[var(--accent)]" : "",
            ]
              .filter(Boolean)
              .join(" "),
            style: `left:${bx.toFixed(1)}px;top:${by.toFixed(1)}px;width:${badgePx}px;height:${badgePx}px;`,
          },
          [
            layerEmblem(repo.layer, scale < 0.8 ? "w-4 h-4" : "w-[19px] h-[19px]"),
            hasNote
              ? el("span", {
                  class:
                    "absolute top-0.5 right-0.5 w-2 h-2 rounded-full bg-[var(--accent)] border border-[var(--bg)]",
                  "aria-hidden": "true",
                })
              : null,
          ]
        );

        const showHover = (x: number, y: number) => {
          const desc = state.locale === "tr" ? repo.desc_tr : repo.desc_en;
          const lDef = LAYER_MAP.get(repo.layer);
          const lName = lDef ? (state.locale === "tr" ? lDef.short_tr : lDef.short_en) : repo.layer;
          callbacks.onShowTooltip?.(x, y, [
            el("div", { class: "flex items-center justify-between gap-2" }, [
              el("span", { class: "font-semibold text-[var(--ink)] truncate" }, [repo.name]),
              el("span", { class: "font-mono text-[11px] text-[var(--accent)] shrink-0 tabular-nums" }, [
                formatCompact(repo.stars, state.locale),
              ]),
            ]),
            el("div", { class: "text-[10.5px] font-mono text-[var(--muted)] mt-0.5" }, [
              `${repo.org} · ${lName}${hasNote ? " · @hasanyahsitr" : ""}`,
            ]),
            el("p", { class: "text-[11px] text-[var(--mid)] leading-snug line-clamp-2 mt-1 mb-0" }, [
              desc,
            ]),
          ]);
        };

        badge.addEventListener("pointermove", (e) => showHover(e.clientX, e.clientY));
        badge.addEventListener("pointerleave", () => callbacks.onHideTooltip?.());
        badge.addEventListener("focus", () => {
          const rect = badge.getBoundingClientRect();
          showHover(rect.left + rect.width / 2, rect.top);
        });
        badge.addEventListener("blur", () => callbacks.onHideTooltip?.());
        badge.addEventListener("click", () => {
          callbacks.onHideTooltip?.();
          callbacks.onOpenRepo(repo.full_name);
        });

        nodes.push(badge);
      });
    });

    ringStage.replaceChildren(...nodes);

    // Update center label
    if (state.layer !== "all") {
      const lDef = LAYER_MAP.get(state.layer);
      ringCenterTitle.textContent = lDef
        ? (state.locale === "tr" ? lDef.short_tr : lDef.short_en).toLocaleUpperCase(
            state.locale === "tr" ? "tr-TR" : "en-US"
          )
        : state.layer.toUpperCase();
      ringCenterSub.textContent = `${matchCount} ${t.reposLabel}`;
    } else if (state.onlyNotes) {
      ringCenterTitle.textContent = t.notesFilter.toLocaleUpperCase(
        state.locale === "tr" ? "tr-TR" : "en-US"
      );
      ringCenterSub.textContent = `${matchCount} ${t.reposLabel}`;
    } else {
      ringCenterTitle.textContent = t.stackCenterTitle;
      ringCenterSub.textContent = `${matchCount} ${t.reposCountWord}`;
    }

    // Bottom floating pill filter bar
    clearChildren(ringFilterInner);
    const pillCls = (active: boolean) =>
      [
        "px-3 py-1.5 min-h-[2rem] rounded-full text-[11.5px] font-medium border-0 cursor-pointer transition-colors whitespace-nowrap shrink-0",
        active
          ? "bg-[var(--accent)] text-[var(--accent-ink)] font-semibold"
          : "bg-transparent text-[var(--mid)] hover:text-[var(--ink)] hover:bg-[var(--subtle)]",
      ].join(" ");

    const allBtn = el(
      "button",
      {
        type: "button",
        "aria-pressed": String(state.layer === "all" && !state.onlyNotes),
        class: pillCls(state.layer === "all" && !state.onlyNotes),
      },
      [t.stackAllBadge(index.dataset.repos.length)]
    );
    allBtn.addEventListener("click", () => {
      if (state.onlyNotes) callbacks.onToggleNotesOnly();
      callbacks.onSelectLayer("all");
    });
    ringFilterInner.appendChild(allBtn);

    for (const layer of LAYERS) {
      const active = state.layer === layer.id && !state.onlyNotes;
      const btn = el(
        "button",
        {
          type: "button",
          "aria-pressed": String(active),
          class: pillCls(active),
        },
        [state.locale === "tr" ? layer.short_tr : layer.short_en]
      );
      btn.addEventListener("click", () => {
        if (state.onlyNotes) callbacks.onToggleNotesOnly();
        callbacks.onSelectLayer(layer.id);
        const st = layerStations.find((s) => s.id === layer.id);
        if (st) callbacks.onOpenStation(st);
      });
      ringFilterInner.appendChild(btn);
    }

    const notesActive = state.onlyNotes;
    const notesPill = el(
      "button",
      {
        type: "button",
        "aria-pressed": String(notesActive),
        class: pillCls(notesActive),
      },
      [t.notesFilter]
    );
    notesPill.addEventListener("click", () => callbacks.onToggleNotesOnly());
    ringFilterInner.appendChild(notesPill);
  }

  function renderGridStage(state: StackViewState): void {
    const t = I18N[state.locale];
    headingEl.textContent = t.stackHeading;
    subtitleEl.textContent = t.stackSubtitle;
    gridModeSlot.replaceChildren(createModeSwitcher("grid", state.locale));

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
                el(
                  "h3",
                  {
                    class:
                      "text-[15px] font-medium tracking-[-0.015em] text-[var(--ink)] truncate m-0",
                  },
                  [r.name]
                ),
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
                        {
                          class:
                            "flex items-center justify-between gap-2 text-[10.5px] font-mono",
                        },
                        [
                          el("span", { class: "text-[var(--accent)]" }, ["@hasanyahsitr"]),
                          el("span", { class: "text-[var(--muted)] truncate" }, [
                            state.locale === "tr" ? note.tag_tr : note.tag_en,
                          ]),
                        ]
                      ),
                      el(
                        "p",
                        { class: "text-xs leading-snug text-[var(--mid)] line-clamp-3 m-0" },
                        [state.locale === "tr" ? note.note_tr : note.note_en]
                      ),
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
            { class: "spec-card p-4 flex flex-col justify-between gap-3 min-w-0" },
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
  }

  ringSearchInput.addEventListener("input", () => {
    ringSearchQuery = ringSearchInput.value;
    if (lastState && mode === "ring") renderRingStage(lastState);
  });

  if (typeof window !== "undefined") {
    let lastDesktop = window.innerWidth >= 768;
    window.addEventListener(
      "resize",
      () => {
        if (!lastState || panel.hidden) return;
        const nowDesktop = window.innerWidth >= 768;
        if (nowDesktop !== lastDesktop) {
          lastDesktop = nowDesktop;
          render(lastState);
        } else if (mode === "ring" && nowDesktop) {
          renderRingStage(lastState);
        }
      },
      { passive: true }
    );
  }

  function render(state: StackViewState): void {
    lastState = state;
    const isDesktop = typeof window === "undefined" || window.innerWidth >= 768;
    const showRing = mode === "ring" && isDesktop;

    ringRoot.hidden = !showRing;
    ringRoot.style.display = showRing ? "flex" : "none";
    gridRoot.hidden = showRing;
    gridRoot.style.display = showRing ? "none" : "";

    if (showRing) {
      renderRingStage(state);
    } else {
      renderGridStage(state);
    }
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
      drawerOpen = open;
      activeRepoName = activeRepo;
      if (lastState && mode === "ring" && !panel.hidden) {
        renderRingStage(lastState);
      }
    },
  };
}
