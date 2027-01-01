import { I18N, daysSince, formatCompact, formatDelta, formatNumber } from "../data/i18n";
import { LAYER_MAP } from "../data/layers";
import {
  filterByRecency,
  filterRepos,
  sortPulseRepos,
  type AtlasIndex,
} from "../lib/atlas-index";
import { clearChildren, el } from "../lib/dom";
import { getCanvasPalette } from "../lib/theme";
import type { LayerId, Locale, PulseSort, RecencyFilter, RepoRecord } from "../types/atlas";

interface SpikeGeom {
  repo: RepoRecord;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface PulseViewState {
  locale: Locale;
  layer: LayerId | "all";
  org: string | "all";
  recency: RecencyFilter;
  sort: PulseSort;
  risingWindow: "7d" | "30d";
  pushTab: "pushes" | "discovered";
}

export interface PulseViewCallbacks {
  onSelectRecency: (r: RecencyFilter) => void;
  onChangeSort: (s: PulseSort) => void;
  onSelectRisingWindow: (w: "7d" | "30d") => void;
  onSelectPushTab: (tab: "pushes" | "discovered") => void;
  onOpenRepo: (fullName: string) => void;
  onShowTooltip: (x: number, y: number, content: Node[]) => void;
  onHideTooltip: () => void;
}

export interface PulseViewRefs {
  panel: HTMLElement;
  render: (state: PulseViewState) => void;
  redraw: () => void;
}

export function createPulseView(index: AtlasIndex, callbacks: PulseViewCallbacks): PulseViewRefs {
  const recencyFiltersWrap = el("div", {
    id: "recency-filters",
    class: "flex items-center gap-1.5 overflow-x-auto no-scrollbar whitespace-nowrap",
  });
  const syncBadge = el("div", { class: "flex items-center gap-2 shrink-0 text-xs font-mono" });

  const canvas = el("canvas", {
    id: "pulse-canvas",
    class: "block w-full h-full cursor-pointer",
    role: "img",
    "aria-label":
      "Astronomical momentum dial ordering tracked Google agent repositories clockwise by most recent push date.",
  }) as HTMLCanvasElement;

  const canvasWrap = el(
    "div",
    { id: "pulse-canvas-wrap", class: "relative w-full h-[290px] sm:h-[380px]" },
    [canvas]
  );

  const highlightsGrid = el("div", { class: "grid grid-cols-1 lg:grid-cols-3 gap-3" });

  const ledgerHeading = el("h2", {
    class: "text-[11px] font-mono uppercase tracking-wider text-[var(--muted)] m-0",
  });
  const sortLabel = el("label", { for: "pulse-sort", class: "text-[var(--muted)]" });
  const sortSelect = el("select", {
    id: "pulse-sort",
    class:
      "px-2.5 py-1 text-xs rounded-lg border border-[var(--border)] bg-[var(--subtle)] text-[var(--ink)] cursor-pointer",
  }) as HTMLSelectElement;
  sortSelect.addEventListener("change", () =>
    callbacks.onChangeSort(sortSelect.value as PulseSort)
  );

  const thRepo = el("th", { class: "py-2.5 px-4" });
  const thLayer = el("th", { class: "py-2.5 px-3 hidden sm:table-cell" });
  const thLang = el("th", { class: "py-2.5 px-3 hidden md:table-cell" });
  const thStars = el("th", { class: "py-2.5 px-3 text-right" });
  const thDelta7 = el("th", { class: "py-2.5 px-3 text-right hidden lg:table-cell" });
  const thForks = el("th", { class: "py-2.5 px-3 text-right hidden sm:table-cell" });
  const thRelease = el("th", { class: "py-2.5 px-3 hidden md:table-cell" });
  const thPush = el("th", { class: "py-2.5 px-4 text-right" });
  const tbody = el("tbody", { class: "divide-y divide-[var(--border-subtle)]" });

  const panel = el(
    "section",
    {
      id: "panel-pulse",
      role: "tabpanel",
      "aria-labelledby": "tab-pulse",
      hidden: "until-found",
    },
    [
      el("div", { class: "space-y-4" }, [
        el("div", { class: "matte-card overflow-hidden" }, [
          el(
            "div",
            {
              class:
                "flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-[var(--border-subtle)] text-xs",
            },
            [recencyFiltersWrap, syncBadge]
          ),
          canvasWrap,
        ]),
        highlightsGrid,
        el("div", { class: "matte-card overflow-hidden" }, [
          el(
            "div",
            {
              class:
                "flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-[var(--border-subtle)]",
            },
            [ledgerHeading, el("div", { class: "flex items-center gap-1.5 text-xs" }, [sortLabel, sortSelect])]
          ),
          el("div", { class: "overflow-x-auto" }, [
            el("table", { class: "w-full text-left border-collapse text-xs" }, [
              el("thead", {}, [
                el(
                  "tr",
                  { class: "border-b border-[var(--border-subtle)] text-[var(--muted)] font-medium" },
                  [thRepo, thLayer, thLang, thStars, thDelta7, thForks, thRelease, thPush]
                ),
              ]),
              tbody,
            ]),
          ]),
        ]),
      ]),
    ]
  );

  let currentState: PulseViewState | null = null;
  let hoverRepoId: string | null = null;
  let spikes: SpikeGeom[] = [];

  function draw(): void {
    if (!currentState) return;
    const rect = canvasWrap.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const W = rect.width;
    const H = rect.height;
    const cx = W / 2;
    const cy = H / 2;
    const innerR = Math.min(W, H) * 0.25;
    const maxSpike = Math.min(W, H) * 0.19;
    const pal = getCanvasPalette();

    ctx.clearRect(0, 0, W, H);

    // Subtle warm solar corona behind the astronomical horology dial
    const aura = ctx.createRadialGradient(cx, cy, innerR * 0.15, cx, cy, innerR + maxSpike * 1.15);
    aura.addColorStop(0, pal.dark ? "rgba(255, 186, 135, 0.12)" : "rgba(166, 74, 23, 0.08)");
    aura.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, cy, innerR + maxSpike * 1.15, 0, Math.PI * 2);
    ctx.fill();

    [innerR, innerR + maxSpike * 0.5, innerR + maxSpike].forEach((r, i) => {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = pal.line;
      ctx.lineWidth = i === 0 ? 1 : 0.7;
      ctx.setLineDash(i === 1 ? [2, 5] : []);
      ctx.stroke();
    });
    ctx.setLineDash([]);

    const ordered = [...index.dataset.repos].sort(
      (a, b) => b.pushed_at.localeCompare(a.pushed_at) || b.stars - a.stars
    );
    const activeRepos = filterByRecency(
      filterRepos(index.dataset.repos, currentState.layer, currentState.org),
      currentState.recency,
      index.dataset.snapshot_date
    );
    const activeIds = new Set(activeRepos.map((r) => r.full_name));

    spikes = [];
    ordered.forEach((repo, i) => {
      const angle = -Math.PI / 2 + (i / ordered.length) * Math.PI * 2;
      const d = daysSince(repo.pushed_at, index.dataset.snapshot_date);
      const recencyWeight = Math.max(0.16, 1 - Math.min(d, 200) / 230);
      const starWeight = Math.log10(Math.max(repo.stars, 50)) / 5.1;
      const len = Math.max(12, maxSpike * (0.45 * recencyWeight + 0.55 * starWeight));

      const x1 = cx + Math.cos(angle) * innerR;
      const y1 = cy + Math.sin(angle) * innerR;
      const x2 = cx + Math.cos(angle) * (innerR + len);
      const y2 = cy + Math.sin(angle) * (innerR + len);
      const isActive = activeIds.has(repo.full_name);
      const isHover = hoverRepoId === repo.full_name;

      // Astronomical palette: warm solar-amber for <=7d, silver for <=30d, muted slate older
      const spikeColor =
        d <= 7 ? pal.accent : d <= 30 ? pal.mid : pal.dark ? "#4b556b" : "#9c98a3";

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.strokeStyle = isHover ? pal.ink : spikeColor;
      ctx.lineWidth = isHover ? 4 : Math.max(2, Math.min(3.5, W / 300));
      ctx.lineCap = "round";
      ctx.globalAlpha = isHover ? 1 : isActive ? 0.9 : 0.2;
      ctx.stroke();
      ctx.restore();

      spikes.push({ repo, x1, y1, x2, y2 });
    });

    const d7Count = activeRepos.filter(
      (r) => daysSince(r.pushed_at, index.dataset.snapshot_date) <= 7
    ).length;

    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const hovered = hoverRepoId ? index.repoMap.get(hoverRepoId) : null;
    if (hovered) {
      ctx.font = "500 12px -apple-system, BlinkMacSystemFont, sans-serif";
      ctx.fillStyle = pal.ink;
      ctx.fillText(hovered.name.slice(0, 18), cx, cy - 8);
      ctx.font = "400 11px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.fillStyle = pal.accent;
      ctx.fillText(hovered.pushed_at, cx, cy + 10);
    } else {
      ctx.font = "500 28px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.fillStyle = pal.ink;
      ctx.fillText(String(activeRepos.length), cx, cy - 9);
      ctx.font = "400 11.5px -apple-system, BlinkMacSystemFont, sans-serif";
      ctx.fillStyle = pal.muted;
      ctx.fillText(
        currentState.locale === "tr" ? `${d7Count} repo son 7g` : `${d7Count} active ≤7d`,
        cx,
        cy + 16
      );
    }
    ctx.restore();
  }

  function hitTest(clientX: number, clientY: number): RepoRecord | null {
    const rect = canvas.getBoundingClientRect();
    const mx = clientX - rect.left;
    const my = clientY - rect.top;
    let best: RepoRecord | null = null;
    let bestDist = 14;
    for (const s of spikes) {
      const dx = s.x2 - s.x1;
      const dy = s.y2 - s.y1;
      const lenSq = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((mx - s.x1) * dx + (my - s.y1) * dy) / lenSq));
      const d = Math.hypot(mx - (s.x1 + t * dx), my - (s.y1 + t * dy));
      if (d < bestDist) {
        bestDist = d;
        best = s.repo;
      }
    }
    return best;
  }

  canvas.addEventListener("mousemove", (e) => {
    if (!currentState) return;
    const hit = hitTest(e.clientX, e.clientY);
    if ((hit?.full_name ?? null) !== hoverRepoId) {
      hoverRepoId = hit?.full_name ?? null;
      draw();
    }
    if (hit) {
      const t = I18N[currentState.locale];
      callbacks.onShowTooltip(e.clientX, e.clientY, [
        el("div", { class: "font-medium" }, [hit.full_name]),
        el("div", { class: "font-mono text-[var(--muted)] mt-0.5" }, [
          `${hit.pushed_at} (${t.daysAgo(daysSince(hit.pushed_at, index.dataset.snapshot_date))})`,
        ]),
        el("div", { class: "font-mono tabular-nums mt-1 text-[var(--accent)]" }, [
          `${formatNumber(hit.stars, currentState.locale)} stars`,
        ]),
      ]);
    } else {
      callbacks.onHideTooltip();
    }
  });

  canvas.addEventListener("mouseleave", () => {
    hoverRepoId = null;
    callbacks.onHideTooltip();
    draw();
  });

  canvas.addEventListener("click", (e) => {
    const hit = hitTest(e.clientX, e.clientY);
    if (hit) callbacks.onOpenRepo(hit.full_name);
  });

  function togglePill(label: string, active: boolean, onClick: () => void): HTMLButtonElement {
    const btn = el(
      "button",
      {
        type: "button",
        "aria-pressed": String(active),
        class: [
          "px-2 py-0.5 text-[11px] font-mono rounded-md border cursor-pointer transition-colors",
          active
            ? "bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent-border)]"
            : "bg-transparent text-[var(--muted)] border-[var(--border-subtle)] hover:text-[var(--ink)]",
        ].join(" "),
      },
      [label]
    );
    btn.addEventListener("click", onClick);
    return btn;
  }

  function renderHighlights(state: PulseViewState): void {
    clearChildren(highlightsGrid);
    const t = I18N[state.locale];
    const pulse = index.dataset.pulse;
    const filteredRepos = filterRepos(index.dataset.repos, state.layer, state.org);
    const allowedSet = new Set(filteredRepos.map((r) => r.full_name));

    // 1) Rising Momentum
    const is7 = state.risingWindow === "7d";
    const hasHistory = is7 ? Boolean(pulse?.has_7d_history) : Boolean(pulse?.has_30d_history);
    const risingEntries = (is7 ? pulse?.rising_7d : pulse?.rising_30d) ?? [];

    let risingBody: HTMLElement;
    if (hasHistory && risingEntries.length > 0) {
      risingBody = el(
        "ul",
        { class: "divide-y divide-[var(--border-subtle)] m-0 p-0 list-none" },
        risingEntries
          .filter((e) => allowedSet.has(e.full_name))
          .slice(0, 6)
          .map((entry) => {
            const btn = el(
              "button",
              {
                type: "button",
                class:
                  "w-full text-left py-2 flex items-center justify-between gap-2 bg-transparent border-0 hover:bg-[var(--subtle)] px-1 rounded cursor-pointer",
              },
              [
                el("span", { class: "text-xs text-[var(--ink)] truncate" }, [entry.name]),
                el("span", { class: "font-mono text-xs text-[var(--accent)] shrink-0" }, [
                  formatDelta(entry.delta, state.locale),
                ]),
              ]
            );
            btn.addEventListener("click", () => callbacks.onOpenRepo(entry.full_name));
            return el("li", {}, [btn]);
          })
      );
    } else {
      const topActive7 = filteredRepos
        .filter((r) => daysSince(r.pushed_at, index.dataset.snapshot_date) <= 7)
        .sort((a, b) => b.stars - a.stars)
        .slice(0, 5);
      risingBody = el("div", { class: "space-y-2.5" }, [
        el(
          "p",
          {
            class:
              "text-xs leading-relaxed text-[var(--muted)] border-l-2 border-[var(--accent)] pl-2.5 py-0.5 m-0",
          },
          [t.pulseRisingBaseline(index.dataset.snapshot_date)]
        ),
        el("div", { class: "text-[11px] font-mono text-[var(--muted)]" }, [t.pulseTopActiveSub]),
        el(
          "ul",
          { class: "divide-y divide-[var(--border-subtle)] m-0 p-0 list-none" },
          topActive7.map((r) => {
            const btn = el(
              "button",
              {
                type: "button",
                class:
                  "w-full text-left py-1.5 flex items-center justify-between gap-2 bg-transparent border-0 hover:bg-[var(--subtle)] px-1 rounded cursor-pointer",
              },
              [
                el("span", { class: "text-xs text-[var(--ink)] truncate" }, [r.name]),
                el("span", { class: "font-mono text-xs text-[var(--muted)] shrink-0 tabular-nums" }, [
                  formatCompact(r.stars),
                ]),
              ]
            );
            btn.addEventListener("click", () => callbacks.onOpenRepo(r.full_name));
            return el("li", {}, [btn]);
          })
        ),
      ]);
    }

    const risingCard = el("section", { class: "matte-card p-4 space-y-3 min-w-0" }, [
      el("div", { class: "flex items-center justify-between gap-2" }, [
        el("h2", { class: "text-[11px] font-mono uppercase tracking-wider text-[var(--muted)] m-0" }, [
          t.pulseRisingTitle,
        ]),
        el("div", { class: "flex items-center gap-1" }, [
          togglePill("7d", is7, () => callbacks.onSelectRisingWindow("7d")),
          togglePill("30d", !is7, () => callbacks.onSelectRisingWindow("30d")),
        ]),
      ]),
      risingBody,
    ]);

    // 2) Latest Releases
    const releases = (pulse?.latest_releases ?? []).filter((r) => allowedSet.has(r.full_name)).slice(0, 6);
    const releasesCard = el("section", { class: "matte-card p-4 space-y-3 min-w-0" }, [
      el("h2", { class: "text-[11px] font-mono uppercase tracking-wider text-[var(--muted)] m-0" }, [
        t.pulseReleasesTitle,
      ]),
      releases.length === 0
        ? el("p", { class: "text-xs text-[var(--muted)] m-0" }, [t.pulseNoReleases])
        : el(
            "ul",
            { class: "divide-y divide-[var(--border-subtle)] m-0 p-0 list-none" },
            releases.map((rel) =>
              el("li", { class: "py-2 flex items-center justify-between gap-2 min-w-0" }, [
                el("div", { class: "min-w-0" }, [
                  el(
                    "a",
                    {
                      href: rel.url,
                      target: "_blank",
                      rel: "noopener noreferrer",
                      class: "text-xs text-[var(--ink)] hover:text-[var(--accent)] truncate block",
                    },
                    [rel.full_name.split("/")[1]]
                  ),
                  el("div", { class: "text-[11px] font-mono text-[var(--muted)]" }, [
                    rel.published_at,
                  ]),
                ]),
                el(
                  "a",
                  {
                    href: rel.url,
                    target: "_blank",
                    rel: "noopener noreferrer",
                    class:
                      "text-[11px] font-mono text-[var(--accent)] border border-[var(--accent-border)] bg-[var(--accent-soft)] px-1.5 py-0.5 rounded shrink-0 max-w-[115px] truncate",
                  },
                  [rel.tag]
                ),
              ])
            )
          ),
    ]);

    // 3) Pushes & Discovery
    const isPushes = state.pushTab === "pushes";
    let pushBody: HTMLElement;
    if (isPushes) {
      const recent = filteredRepos
        .filter((r) => daysSince(r.pushed_at, index.dataset.snapshot_date) <= 7)
        .sort((a, b) => b.pushed_at.localeCompare(a.pushed_at) || b.stars - a.stars)
        .slice(0, 6);
      pushBody = el(
        "ul",
        { class: "divide-y divide-[var(--border-subtle)] m-0 p-0 list-none" },
        recent.map((r) => {
          const btn = el(
            "button",
            {
              type: "button",
              class:
                "w-full text-left py-2 flex items-center justify-between gap-2 bg-transparent border-0 hover:bg-[var(--subtle)] px-1 rounded cursor-pointer",
            },
            [
              el("div", { class: "min-w-0" }, [
                el("div", { class: "text-xs text-[var(--ink)] truncate" }, [r.name]),
                el("div", { class: "text-[11px] font-mono text-[var(--muted)] truncate" }, [r.org]),
              ]),
              el("span", { class: "font-mono text-[11px] text-[var(--accent)] shrink-0" }, [
                t.daysAgo(daysSince(r.pushed_at, index.dataset.snapshot_date)),
              ]),
            ]
          );
          btn.addEventListener("click", () => callbacks.onOpenRepo(r.full_name));
          return el("li", {}, [btn]);
        })
      );
    } else {
      const discovered = (index.dataset.newly_discovered ?? []).slice(0, 6);
      pushBody =
        discovered.length === 0
          ? el("p", { class: "text-xs text-[var(--muted)] m-0" }, [t.pulseNoDiscovered])
          : el(
              "ul",
              { class: "divide-y divide-[var(--border-subtle)] m-0 p-0 list-none" },
              discovered.map((item) =>
                el("li", { class: "py-2 space-y-0.5 min-w-0" }, [
                  el("div", { class: "flex items-center justify-between gap-2" }, [
                    el(
                      "a",
                      {
                        href: item.url,
                        target: "_blank",
                        rel: "noopener noreferrer",
                        class: "text-xs text-[var(--ink)] hover:text-[var(--accent)] truncate",
                      },
                      [item.full_name]
                    ),
                    el("span", { class: "font-mono text-[11px] text-[var(--muted)] shrink-0" }, [
                      formatCompact(item.stars),
                    ]),
                  ]),
                  el("p", { class: "text-[11px] text-[var(--muted)] truncate m-0" }, [
                    item.description || item.lang,
                  ]),
                ])
              )
            );
    }

    const pushCard = el("section", { class: "matte-card p-4 space-y-3 min-w-0" }, [
      el("div", { class: "flex flex-wrap items-center justify-between gap-2" }, [
        el("h2", { class: "text-[11px] font-mono uppercase tracking-wider text-[var(--muted)] m-0" }, [
          t.pulsePushesTitle,
        ]),
        el("div", { class: "flex items-center gap-1" }, [
          togglePill(t.pulseTabPushes, isPushes, () => callbacks.onSelectPushTab("pushes")),
          togglePill(
            `${t.pulseTabDiscovered} (${index.dataset.newly_discovered?.length ?? 0})`,
            !isPushes,
            () => callbacks.onSelectPushTab("discovered")
          ),
        ]),
      ]),
      pushBody,
    ]);

    highlightsGrid.append(risingCard, releasesCard, pushCard);
  }

  if (typeof window !== "undefined" && "ResizeObserver" in window) {
    const ro = new ResizeObserver(() => draw());
    ro.observe(canvasWrap);
  }

  return {
    panel,
    render(state) {
      currentState = state;
      const t = I18N[state.locale];

      clearChildren(recencyFiltersWrap);
      const base = filterRepos(index.dataset.repos, state.layer, state.org);
      const opts: [RecencyFilter, string, number][] = [
        ["all", t.recencyAll, base.length],
        ["7", t.recency7, base.filter((r) => daysSince(r.pushed_at, index.dataset.snapshot_date) <= 7).length],
        ["30", t.recency30, base.filter((r) => daysSince(r.pushed_at, index.dataset.snapshot_date) <= 30).length],
        ["old", t.recencyOld, base.filter((r) => daysSince(r.pushed_at, index.dataset.snapshot_date) > 30).length],
      ];
      for (const [id, label, cnt] of opts) {
        recencyFiltersWrap.appendChild(
          togglePill(`${label} (${cnt})`, state.recency === id, () => callbacks.onSelectRecency(id))
        );
      }

      clearChildren(syncBadge);
      syncBadge.append(
        el("span", { class: "text-[var(--muted)] tabular-nums" }, [
          `${t.pulseSyncedPrefix}: ${index.dataset.snapshot_date}`,
        ]),
        el(
          "a",
          {
            href: "/data/latest.json",
            target: "_blank",
            rel: "noopener noreferrer",
            class:
              "px-2 py-0.5 rounded-md border border-[var(--border-subtle)] text-[var(--mid)] hover:text-[var(--ink)] hover:border-[var(--border)] transition-colors",
          },
          [t.pulseOpenData]
        )
      );

      renderHighlights(state);

      ledgerHeading.textContent = t.pulseLedgerHeading;
      sortLabel.textContent = t.sortLabel;
      sortSelect.replaceChildren(
        el("option", { value: "pushed" }, [t.sortPushed]),
        el("option", { value: "stars" }, [t.sortStars]),
        el("option", { value: "delta7" }, [t.sortDelta7]),
        el("option", { value: "forks" }, [t.sortForks]),
        el("option", { value: "name" }, [t.sortName])
      );
      sortSelect.value = state.sort;

      thRepo.textContent = t.thRepo;
      thLayer.textContent = t.thLayer;
      thLang.textContent = t.thLang;
      thStars.textContent = t.thStars;
      thDelta7.textContent = t.thDelta7;
      thForks.textContent = t.thForks;
      thRelease.textContent = t.thRelease;
      thPush.textContent = t.thPush;

      const list = sortPulseRepos(
        filterByRecency(base, state.recency, index.dataset.snapshot_date),
        state.sort
      );
      clearChildren(tbody);
      for (const r of list) {
        const d = daysSince(r.pushed_at, index.dataset.snapshot_date);
        const lDef = LAYER_MAP.get(r.layer);
        const lLbl = lDef ? (state.locale === "tr" ? lDef.short_tr : lDef.short_en) : r.layer;
        const tr = el("tr", { class: "ledger-row cursor-pointer", tabindex: "0" }, [
          el("td", { class: "py-2.5 px-4" }, [
            el("div", { class: "min-w-0" }, [
              el("div", { class: "font-medium text-[var(--ink)] truncate" }, [r.name]),
              el("div", { class: "text-[var(--muted)] font-mono truncate" }, [r.org]),
            ]),
          ]),
          el("td", { class: "py-2.5 px-3 hidden sm:table-cell text-[var(--muted)] whitespace-nowrap" }, [
            lLbl,
          ]),
          el("td", { class: "py-2.5 px-3 hidden md:table-cell font-mono text-[var(--muted)] whitespace-nowrap" }, [
            r.lang,
          ]),
          el("td", { class: "py-2.5 px-3 text-right font-mono tabular-nums text-[var(--ink)] whitespace-nowrap" }, [
            formatNumber(r.stars, state.locale),
          ]),
          el("td", { class: "py-2.5 px-3 text-right hidden lg:table-cell font-mono tabular-nums whitespace-nowrap" }, [
            el(
              "span",
              {
                class:
                  typeof r.delta_stars_7d === "number" && r.delta_stars_7d > 0
                    ? "text-[var(--accent)]"
                    : "text-[var(--muted)]",
              },
              [formatDelta(r.delta_stars_7d, state.locale)]
            ),
          ]),
          el("td", { class: "py-2.5 px-3 text-right hidden sm:table-cell font-mono tabular-nums text-[var(--muted)] whitespace-nowrap" }, [
            formatNumber(r.forks, state.locale),
          ]),
          el("td", { class: "py-2.5 px-3 hidden md:table-cell font-mono text-[var(--muted)] whitespace-nowrap" }, [
            r.latest_release?.tag ?? "—",
          ]),
          el("td", { class: "py-2.5 px-4 text-right font-mono tabular-nums whitespace-nowrap" }, [
            el("span", { class: d <= 7 ? "text-[var(--accent)]" : "text-[var(--muted)]" }, [
              r.pushed_at,
            ]),
          ]),
        ]);
        tr.addEventListener("click", () => callbacks.onOpenRepo(r.full_name));
        tr.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            callbacks.onOpenRepo(r.full_name);
          }
        });
        tbody.appendChild(tr);
      }

      requestAnimationFrame(draw);
    },
    redraw: draw,
  };
}
