import { I18N, formatCompact, formatNumber } from "../data/i18n";
import { LAYERS } from "../data/layers";
import {
  buildLayerStations,
  buildOrgStations,
  modIndex,
  type ArchStation,
} from "../lib/arch-math";
import { foldSearch, safeExternalUrl, type AtlasIndex } from "../lib/atlas-index";
import { loadDisciplineShard } from "../lib/catalog-loader";
import { clearChildren, el, svgIcon } from "../lib/dom";
import type {
  CatalogManifest,
  CatalogResource,
  DisciplineManifest,
  EcosystemId,
  LayerId,
  Locale,
  ResourceKind,
  SkillLevel,
  SkillManifest,
} from "../types/atlas";

export type ArchScope = "disciplines" | "allmap" | "layers" | "orgs";

export interface AtlasViewState {
  locale: Locale;
  scope: ArchScope;
  explored: Set<string>;
}

export interface AtlasViewCallbacks {
  onOpenRepo: (fullName: string) => void;
  onOpenStation: (station: ArchStation, scope: "layers" | "orgs") => void;
  onOpenSkill: (disciplineId: string, skillId: string) => void;
  onSelectSkillUrl?: (disciplineId: string, skillId: string) => void;
  onToggleExplored: (key: string) => Set<string>;
  onOpenSearch: () => void;
  onOpenStackLayer: (layer: LayerId) => void;
  onClearExplored: () => void;
  onStationAnnounce: (label: string) => void;
  onShowTooltip?: (x: number, y: number, content: Node[]) => void;
  onHideTooltip?: () => void;
}

export interface AtlasViewRefs {
  panel: HTMLElement;
  render: (state: AtlasViewState) => void;
  redraw: () => void;
  pause: () => void;
  selectRepo: (fullName: string, openDrawer?: boolean) => void;
  selectDiscipline: (disciplineId: string) => void;
  filterLayer: (layer: LayerId | "all") => void;
  filterOrg: (org: string) => void;
  setDrawerState: (open: boolean, activeRepo: string | null) => void;
  goStep: (delta: number) => void;
  goEdge: (edge: "first" | "last") => void;
}

const TRACK_GROUPS: string[][] = [
  ["agent-engineering", "ai-coding-agents", "agent-skills-protocols", "prompt-context"],
  ["rag-knowledge", "llm-foundations", "fine-tuning-rl", "local-edge-ai"],
  ["voice-multimodal", "evals-safety", "cloud-mlops", "ui-design-frontend"],
  ["data-automation", "robotics-physical", "finance-quant", "professions-career"],
];

const KIND_ORDER: ResourceKind[] = ["course", "skill", "docs", "repo", "paper"];
const KIND_VAR: Record<ResourceKind, string> = {
  course: "var(--kind-course)",
  skill: "var(--kind-skill)",
  docs: "var(--kind-docs)",
  repo: "var(--kind-repo)",
  paper: "var(--kind-paper)",
};

const PAGE_SIZE = 40;
const SVG_NS = "http://www.w3.org/2000/svg";

function getTrackIndex(disciplineId: string): number {
  for (let i = 0; i < TRACK_GROUPS.length; i++) {
    if (TRACK_GROUPS[i].includes(disciplineId)) return i;
  }
  return 0;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function makeKindLabel(kind: ResourceKind, locale: Locale): string {
  const t = I18N[locale];
  return kind === "course"
    ? t.kindCourse
    : kind === "skill"
      ? t.kindSkill
      : kind === "docs"
        ? t.kindDocs
        : kind === "repo"
          ? t.kindRepo
          : t.kindPaper;
}

function makeEcoLabel(eco: EcosystemId, locale: Locale): string {
  const t = I18N[locale];
  return eco === "google"
    ? t.ecoGoogle
    : eco === "claude"
      ? t.ecoClaude
      : eco === "openai"
        ? t.ecoOpenai
        : t.ecoOpen;
}

function makeLevelLabel(level: SkillLevel, locale: Locale): string {
  const t = I18N[locale];
  return level === "beginner"
    ? t.levelBeginner
    : level === "intermediate"
      ? t.levelIntermediate
      : t.levelAdvanced;
}

function buildKindBreakdownBar(skill: SkillManifest, locale: Locale): { bar: HTMLElement; caption: string } {
  const total = Math.max(1, skill.resource_count);
  const segs: HTMLElement[] = [];
  const parts: string[] = [];

  for (const kind of KIND_ORDER) {
    const count = skill.kinds[kind] ?? 0;
    if (count <= 0) continue;
    const pct = (count / total) * 100;
    segs.push(
      el("div", {
        style: `width:${pct.toFixed(2)}%;background:${KIND_VAR[kind]};`,
        class: "h-full first:rounded-l-sm last:rounded-r-sm",
        title: `${makeKindLabel(kind, locale)}: ${count}`,
      })
    );
    if (parts.length < 3) parts.push(`${count} ${makeKindLabel(kind, locale).toLowerCase()}`);
  }

  return {
    bar: el(
      "div",
      {
        class: "flex h-1.5 w-full overflow-hidden rounded-sm bg-[var(--subtle)]",
        "aria-hidden": "true",
      },
      segs
    ),
    caption: parts.join(" · "),
  };
}

export function createAtlasView(
  index: AtlasIndex,
  manifest: CatalogManifest,
  callbacks: AtlasViewCallbacks
): AtlasViewRefs {
  const disciplines = manifest.disciplines;
  const discMap = new Map<string, DisciplineManifest>(disciplines.map((d) => [d.id, d]));
  const discOrderIndex = new Map<string, number>(disciplines.map((d, i) => [d.id, i]));
  const totalSkillsCount = disciplines.reduce((sum, d) => sum + d.skills.length, 0);

  let currentLocale: Locale = "en";
  let currentScope: ArchScope = "disciplines";
  let currentExplored = new Set<string>();
  let activeDisciplineId = disciplines[0]?.id ?? "";
  let activeSkillId = disciplines[0]?.skills[0]?.id ?? "";
  let ecoFilter: EcosystemId | "all" = "all";
  let kindFilter: ResourceKind | "all" = "all";
  let levelFilter: SkillLevel | "all" = "all";
  let skillQuery = "";
  let shownCount = PAGE_SIZE;
  let allMapEco: EcosystemId | "all" = "all";
  let allMapHoverId: string | null = null;
  let shardToken = 0;

  // Refs updated on branch redraw
  let currentDiagramWrap: HTMLElement | null = null;
  let currentSvg: SVGSVGElement | null = null;
  let currentTrunkEl: HTMLElement | null = null;
  let currentSkillEls: Array<{ id: string; el: HTMLElement; mastered: boolean; selected: boolean }> = [];
  let svgRaf = 0;
  let ro: ResizeObserver | null = null;

  // Root slots
  const topBar = el("div", {
    class: "flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]",
  });
  const bodySlot = el("div", { class: "pt-4" });

  const panel = el(
    "section",
    {
      id: "panel-atlas",
      role: "tabpanel",
      "aria-labelledby": "tab-atlas",
      class: "stage-split-shift",
    },
    [topBar, bodySlot]
  );

  // Persistent inline Resource Deck refs so filter changes stay snappy
  const deckHeaderWrap = el("div", { class: "space-y-3" });
  const deckListWrap = el("div", { class: "space-y-2" });
  const inlineSearchInput = el("input", {
    type: "search",
    id: "inline-skill-search",
    autocomplete: "off",
    class:
      "w-full sm:w-64 h-8 px-2.5 rounded-[7px] border border-[var(--border)] bg-[var(--bg)] text-xs text-[var(--ink)] placeholder:text-[var(--muted)]",
  }) as HTMLInputElement;

  inlineSearchInput.addEventListener("input", () => {
    skillQuery = inlineSearchInput.value;
    shownCount = PAGE_SIZE;
    void loadAndRenderResourceDeck(false);
  });

  function countMasteredAll(): number {
    let done = 0;
    for (const d of disciplines) {
      for (const s of d.skills) {
        if (currentExplored.has(`skill:${s.id}`)) done++;
      }
    }
    return done;
  }

  function countMasteredInDiscipline(disc: DisciplineManifest): number {
    return disc.skills.filter((s) => currentExplored.has(`skill:${s.id}`)).length;
  }

  function setActiveDiscipline(discId: string, skillId?: string): void {
    const disc = discMap.get(discId);
    if (!disc) return;
    const changedDisc = activeDisciplineId !== disc.id;
    activeDisciplineId = disc.id;
    if (skillId && disc.skills.some((s) => s.id === skillId)) {
      activeSkillId = skillId;
    } else if (changedDisc || !disc.skills.some((s) => s.id === activeSkillId)) {
      activeSkillId = disc.skills[0]?.id ?? "";
    }
    kindFilter = "all";
    levelFilter = "all";
    skillQuery = "";
    inlineSearchInput.value = "";
    shownCount = PAGE_SIZE;
    currentScope = "disciplines";
    renderAll();
    if (activeSkillId) {
      callbacks.onSelectSkillUrl?.(activeDisciplineId, activeSkillId);
    }
    callbacks.onStationAnnounce(currentLocale === "tr" ? disc.title_tr : disc.title_en);
  }

  function setActiveSkill(skillId: string): void {
    const disc = discMap.get(activeDisciplineId);
    if (!disc || !disc.skills.some((s) => s.id === skillId)) return;
    activeSkillId = skillId;
    kindFilter = "all";
    levelFilter = "all";
    skillQuery = "";
    inlineSearchInput.value = "";
    shownCount = PAGE_SIZE;
    callbacks.onSelectSkillUrl?.(activeDisciplineId, activeSkillId);
    renderSkillTreeSection(disc);
    void loadAndRenderResourceDeck(true);
  }

  function scheduleSvgDraw(): void {
    if (svgRaf) cancelAnimationFrame(svgRaf);
    svgRaf = requestAnimationFrame(() => {
      svgRaf = 0;
      drawBranchSvg();
    });
  }

  function drawBranchSvg(): void {
    if (!currentDiagramWrap || !currentSvg || !currentTrunkEl) return;
    const svg = currentSvg;
    const wrapRect = currentDiagramWrap.getBoundingClientRect();
    if (wrapRect.width < 10 || wrapRect.height < 10) return;
    const computedDisplay = getComputedStyle(svg).display;
    if (computedDisplay === "none") return;

    const w = Math.max(1, Math.round(wrapRect.width));
    const h = Math.max(1, Math.round(wrapRect.height));
    svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
    svg.setAttribute("width", String(w));
    svg.setAttribute("height", String(h));

    while (svg.firstChild) svg.removeChild(svg.firstChild);

    const trunkRect = currentTrunkEl.getBoundingClientRect();
    const x1 = trunkRect.right - wrapRect.left;
    const y1 = trunkRect.top + trunkRect.height / 2 - wrapRect.top;

    // Draw inactive edges first, then mastered, then selected on top for clean overlap
    const sorted = [...currentSkillEls].sort((a, b) => {
      const rank = (item: typeof a) => (item.selected ? 2 : item.mastered ? 1 : 0);
      return rank(a) - rank(b);
    });

    for (const item of sorted) {
      const r = item.el.getBoundingClientRect();
      const x2 = r.left - wrapRect.left;
      const y2 = r.top + r.height / 2 - wrapRect.top;
      const dx = Math.max(24, (x2 - x1) * 0.56);

      const d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${(x1 + dx).toFixed(1)} ${y1.toFixed(1)}, ${(x2 - dx).toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
      const path = document.createElementNS(SVG_NS, "path");
      path.setAttribute("d", d);
      path.setAttribute("fill", "none");
      path.setAttribute("stroke-linecap", "round");

      if (item.selected) {
        // Solid subtle underlay + opt-in animated dashed active highlight
        const under = document.createElementNS(SVG_NS, "path");
        under.setAttribute("d", d);
        under.setAttribute("fill", "none");
        under.setAttribute("stroke", "var(--brass)");
        under.setAttribute("stroke-opacity", "0.28");
        under.setAttribute("stroke-width", "3.2");
        svg.appendChild(under);

        path.setAttribute("stroke", "var(--brass)");
        path.setAttribute("stroke-width", "2.1");
        path.setAttribute("class", "branch-edge-active");
      } else if (item.mastered) {
        path.setAttribute("stroke", "var(--accent)");
        path.setAttribute("stroke-width", "1.9");
        path.setAttribute("stroke-opacity", "0.9");
      } else {
        path.setAttribute("stroke", "var(--border)");
        path.setAttribute("stroke-width", "1.35");
      }
      svg.appendChild(path);

      const dot = document.createElementNS(SVG_NS, "circle");
      dot.setAttribute("cx", x2.toFixed(1));
      dot.setAttribute("cy", y2.toFixed(1));
      dot.setAttribute("r", item.selected ? "3.8" : "3");
      dot.setAttribute(
        "fill",
        item.selected ? "var(--brass)" : item.mastered ? "var(--accent)" : "var(--panel-solid)"
      );
      dot.setAttribute(
        "stroke",
        item.selected ? "var(--brass)" : item.mastered ? "var(--accent)" : "var(--border)"
      );
      dot.setAttribute("stroke-width", "1.5");
      svg.appendChild(dot);
    }

    // Trunk anchor pin
    const trunkPin = document.createElementNS(SVG_NS, "circle");
    trunkPin.setAttribute("cx", x1.toFixed(1));
    trunkPin.setAttribute("cy", y1.toFixed(1));
    trunkPin.setAttribute("r", "4");
    trunkPin.setAttribute("fill", "var(--brass)");
    svg.appendChild(trunkPin);
  }

  function disconnectObserver(): void {
    ro?.disconnect();
    ro = null;
  }

  function renderTopBar(): void {
    const t = I18N[currentLocale];
    const modeItems: Array<[ArchScope, string]> = [
      ["disciplines", t.modeTree],
      ["allmap", t.modeAllMap],
      ["layers", t.modeLayers],
      ["orgs", t.modeOrgs],
    ];

    const modeGroup = el(
      "div",
      {
        id: "atlas-mode-group",
        role: "group",
        "aria-label": t.scopeAria,
        class: "inline-flex items-center gap-1 overflow-x-auto no-scrollbar max-w-full py-0.5",
      },
      modeItems.map(([id, label]) => {
        const active = currentScope === id;
        const btn = el(
          "button",
          {
            type: "button",
            id: `scope-${id}-btn`,
            "aria-pressed": String(active),
            class: [
              "px-2.5 py-1 min-h-[1.875rem] rounded-[6px] text-xs font-medium border cursor-pointer transition-colors whitespace-nowrap shrink-0",
              active
                ? "bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent-border)] font-semibold"
                : "bg-transparent text-[var(--muted)] border-transparent hover:text-[var(--ink)] hover:border-[var(--border-subtle)]",
            ].join(" "),
          },
          [label]
        );
        btn.addEventListener("click", () => {
          if (currentScope === id) return;
          currentScope = id;
          renderAll();
        });
        return btn;
      })
    );

    const mastered = countMasteredAll();
    const pct = totalSkillsCount > 0 ? Math.round((mastered / totalSkillsCount) * 100) : 0;

    const resetBtn =
      mastered > 0
        ? el(
            "button",
            {
              type: "button",
              class:
                "px-2 py-0.5 rounded border border-[var(--border-subtle)] bg-transparent text-[10.5px] font-mono text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer",
              "aria-label": t.resetExploredAria,
            },
            [t.resetExplored]
          )
        : null;
    resetBtn?.addEventListener("click", callbacks.onClearExplored);

    const summary = el(
      "div",
      { class: "flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] font-mono tabular-nums" },
      [
        el("span", { class: "text-[var(--muted)]" }, [
          `${manifest.stats.disciplines} ${t.disciplinesUnit} · ${manifest.stats.skills} ${t.skillsUnit} · ${formatNumber(manifest.stats.resources, currentLocale)} ${t.resourcesUnit}`,
        ]),
        el("div", { class: "inline-flex items-center gap-2" }, [
          el("div", { class: "w-16 h-1.5 rounded-full bg-[var(--subtle)] overflow-hidden", "aria-hidden": "true" }, [
            el("div", {
              class: "h-full bg-[var(--accent)] transition-all",
              style: `width:${pct}%`,
            }),
          ]),
          el("span", { class: mastered > 0 ? "text-[var(--accent)]" : "text-[var(--mid)]" }, [
            `${mastered}/${totalSkillsCount} ${t.masteredLabel}`,
          ]),
          resetBtn,
        ]),
      ]
    );

    clearChildren(topBar);
    topBar.append(modeGroup, summary);
  }

  let skillTreeHost: HTMLElement | null = null;
  let ecoStripHost: HTMLElement | null = null;

  function renderSkillTreeSection(disc: DisciplineManifest): void {
    if (!skillTreeHost) return;
    disconnectObserver();
    const t = I18N[currentLocale];
    const discIdx = (discOrderIndex.get(disc.id) ?? 0) + 1;
    const discNum = pad2(discIdx);
    const done = countMasteredInDiscipline(disc);

    const trunkEl = el(
      "div",
      {
        class:
          "relative z-10 rounded-[8px] border border-[var(--border)] bg-[var(--card)] p-3.5 space-y-3",
      },
      [
        el("div", { class: "space-y-1" }, [
          el("div", { class: "flex items-center justify-between text-[10.5px] font-mono text-[var(--brass)]" }, [
            el("span", {}, [`INDEX ${discNum}`]),
            el("span", { class: "tabular-nums text-[var(--accent)]" }, [`${done}/${disc.skills.length}`]),
          ]),
          el("div", { class: "text-sm font-semibold text-[var(--ink)] leading-snug" }, [
            currentLocale === "tr" ? disc.title_tr : disc.title_en,
          ]),
          el("div", { class: "text-[11px] font-mono text-[var(--muted)] tabular-nums" }, [
            `${formatNumber(disc.resource_count, currentLocale)} ${t.resourcesUnit}`,
          ]),
        ]),
        el("div", { class: "h-1 w-full rounded-full bg-[var(--subtle)] overflow-hidden", "aria-hidden": "true" }, [
          el("div", {
            class: "h-full bg-[var(--accent)] transition-all",
            style: `width:${disc.skills.length ? Math.round((done / disc.skills.length) * 100) : 0}%`,
          }),
        ]),
        // Resource kind legend key (WCAG 1.4.1 text + color swatch)
        el(
          "div",
          { class: "flex flex-wrap gap-x-2.5 gap-y-1 pt-2 border-t border-[var(--border-subtle)] text-[10px] font-mono text-[var(--muted)]" },
          KIND_ORDER.map((k) =>
            el("span", { class: "inline-flex items-center gap-1" }, [
              el("span", {
                class: "w-2 h-2 rounded-[2px] shrink-0",
                style: `background:${KIND_VAR[k]}`,
                "aria-hidden": "true",
              }),
              makeKindLabel(k, currentLocale),
            ])
          )
        ),
        disc.links.length > 0
          ? el("div", { class: "space-y-1.5 pt-2 border-t border-[var(--border-subtle)]" }, [
              el("div", { class: "text-[10px] font-mono uppercase tracking-[0.06em] text-[var(--muted)]" }, [
                t.transferRoutes,
              ]),
              el(
                "div",
                { class: "flex flex-wrap gap-1" },
                disc.links.map((lid) => {
                  const target = discMap.get(lid);
                  if (!target) return null;
                  const b = el(
                    "button",
                    {
                      type: "button",
                      class:
                        "px-2 py-0.5 rounded border border-[var(--border-subtle)] bg-[var(--bg)] text-[10.5px] font-mono text-[var(--mid)] hover:text-[var(--ink)] hover:border-[var(--brass-border)] cursor-pointer transition-colors",
                    },
                    [`→ ${currentLocale === "tr" ? target.short_tr : target.short_en}`]
                  );
                  b.addEventListener("click", () => setActiveDiscipline(target.id));
                  return b;
                })
              ),
            ])
          : null,
      ]
    );

    const skillRefs: Array<{ id: string; el: HTMLElement; mastered: boolean; selected: boolean }> = [];
    const skillsCol = el("div", { class: "relative z-10 flex flex-col gap-2.5 min-w-0" });

    disc.skills.forEach((skill, sIdx) => {
      const code = `${discNum}.${sIdx + 1}`;
      const skillKey = `skill:${skill.id}`;
      const isMastered = currentExplored.has(skillKey);
      const isSelected = skill.id === activeSkillId;
      const skillTitle = currentLocale === "tr" ? skill.title_tr : skill.title_en;
      const skillDesc = currentLocale === "tr" ? skill.desc_tr : skill.desc_en;
      const ecoCount =
        ecoFilter === "all" ? skill.resource_count : (skill.ecosystems[ecoFilter] ?? 0);
      const { bar, caption } = buildKindBreakdownBar(skill, currentLocale);

      const checkBtn = el(
        "button",
        {
          type: "button",
          "aria-pressed": String(isMastered),
          "aria-label": `${skillTitle}: ${isMastered ? t.masteredDone : t.markMastered}`,
          class: [
            "inline-flex items-center justify-center w-7 h-7 rounded-[6px] border text-xs cursor-pointer transition-colors shrink-0",
            isMastered
              ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
              : "border-[var(--border)] bg-transparent text-[var(--muted)] hover:text-[var(--ink)] hover:border-[var(--accent-border)]",
          ].join(" "),
        },
        [isMastered ? "✓" : "○"]
      );
      checkBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        currentExplored = callbacks.onToggleExplored(skillKey);
      });

      const selectBtn = el(
        "button",
        {
          type: "button",
          "aria-pressed": String(isSelected),
          class:
            "flex-1 min-w-0 text-left bg-transparent border-0 p-0 cursor-pointer space-y-1.5",
        },
        [
          el("div", { class: "flex items-center justify-between gap-2 min-w-0" }, [
            el("div", { class: "flex items-center gap-2 min-w-0" }, [
              el("span", { class: "text-[11px] font-mono text-[var(--brass)] shrink-0" }, [code]),
              el("span", { class: "text-[13.5px] font-semibold text-[var(--ink)] truncate" }, [skillTitle]),
            ]),
            el(
              "span",
              {
                class: [
                  "px-1.5 py-0.5 rounded text-[11px] font-mono tabular-nums shrink-0",
                  isSelected
                    ? "bg-[var(--brass-soft)] text-[var(--brass)] border border-[var(--brass-border)]"
                    : "bg-[var(--subtle)] text-[var(--mid)]",
                ].join(" "),
              },
              [String(ecoCount)]
            ),
          ]),
          el("p", { class: "text-xs text-[var(--muted)] m-0 line-clamp-1" }, [skillDesc]),
          bar,
          caption
            ? el("div", { class: "text-[10.5px] font-mono text-[var(--muted)]" }, [caption])
            : null,
        ]
      );
      selectBtn.addEventListener("click", () => setActiveSkill(skill.id));

      const node = el(
        "div",
        {
          "data-skill-node": skill.id,
          class: [
            "skill-branch-node p-3 flex items-start gap-2.5",
            isSelected ? "is-selected" : "",
            isMastered ? "is-mastered" : "",
            ecoFilter !== "all" && ecoCount === 0 ? "opacity-45" : "",
          ]
            .filter(Boolean)
            .join(" "),
        },
        [checkBtn, selectBtn]
      );
      skillsCol.appendChild(node);
      skillRefs.push({ id: skill.id, el: node, mastered: isMastered, selected: isSelected });
    });

    const svgEl = document.createElementNS(SVG_NS, "svg");
    svgEl.setAttribute("class", "tree-svg-layer absolute inset-0 w-full h-full pointer-events-none");
    svgEl.setAttribute("aria-hidden", "true");

    const diagramWrap = el("div", { class: "relative tree-diagram-layout" }, [svgEl, trunkEl, skillsCol]);

    const surface = el("div", { class: "drafting-surface p-3.5 sm:p-5 space-y-2.5" }, [
      el("div", { class: "flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-mono text-[var(--muted)]" }, [
        el("span", {}, [t.selectSkillHint]),
        el("span", { class: "uppercase tracking-[0.06em]" }, [`${disc.skills.length} ${t.skillsUnit}`]),
      ]),
      diagramWrap,
    ]);

    clearChildren(skillTreeHost);
    skillTreeHost.appendChild(surface);

    currentDiagramWrap = diagramWrap;
    currentSvg = svgEl;
    currentTrunkEl = trunkEl;
    currentSkillEls = skillRefs;

    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(() => scheduleSvgDraw());
      ro.observe(diagramWrap);
    }
    scheduleSvgDraw();
  }

  function renderEcoStrip(disc: DisciplineManifest): void {
    if (!ecoStripHost) return;
    const t = I18N[currentLocale];
    const items: Array<[EcosystemId | "all", string, number]> = [
      ["all", t.allEcosystems, disc.resource_count],
      ["google", t.ecoGoogle, disc.ecosystems.google ?? 0],
      ["claude", t.ecoClaude, disc.ecosystems.claude ?? 0],
      ["openai", t.ecoOpenai, disc.ecosystems.openai ?? 0],
      ["open", t.ecoOpen, disc.ecosystems.open ?? 0],
    ];
    clearChildren(ecoStripHost);
    for (const [id, lbl, cnt] of items) {
      const active = ecoFilter === id;
      const b = el(
        "button",
        {
          type: "button",
          "aria-pressed": String(active),
          class: [
            "inline-flex items-center gap-1.5 px-2.5 py-1 min-h-[1.875rem] rounded-[6px] text-xs border cursor-pointer transition-colors whitespace-nowrap shrink-0",
            active
              ? "bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)] font-semibold"
              : "bg-[var(--card)] text-[var(--mid)] border-[var(--border-subtle)] hover:text-[var(--ink)] hover:border-[var(--border)]",
          ].join(" "),
        },
        [lbl, el("span", { class: "font-mono text-[10.5px] opacity-80 tabular-nums" }, [String(cnt)])]
      );
      b.addEventListener("click", () => {
        ecoFilter = id;
        shownCount = PAGE_SIZE;
        renderEcoStrip(disc);
        renderSkillTreeSection(disc);
        void loadAndRenderResourceDeck(false);
      });
      ecoStripHost.appendChild(b);
    }
  }

  function copyInstall(cmd: string, btn: HTMLButtonElement): void {
    const t = I18N[currentLocale];
    if (!navigator.clipboard?.writeText) {
      callbacks.onStationAnnounce(t.copyFailed);
      return;
    }
    void navigator.clipboard.writeText(cmd).then(
      () => {
        btn.textContent = t.rdCopied;
        callbacks.onStationAnnounce(t.rdCopied);
        setTimeout(() => {
          btn.textContent = t.rdCopy;
        }, 1300);
      },
      () => {
        callbacks.onStationAnnounce(t.copyFailed);
      }
    );
  }

  async function loadAndRenderResourceDeck(scrollReset: boolean): Promise<void> {
    const disc = discMap.get(activeDisciplineId);
    const skillIdx = disc?.skills.findIndex((s) => s.id === activeSkillId) ?? -1;
    const skill = skillIdx >= 0 && disc ? disc.skills[skillIdx] : undefined;
    if (!disc || !skill) return;

    const t = I18N[currentLocale];
    const token = ++shardToken;
    const discNum = pad2((discOrderIndex.get(disc.id) ?? 0) + 1);
    const code = `${discNum}.${skillIdx + 1}`;
    const skillTitle = currentLocale === "tr" ? skill.title_tr : skill.title_en;

    inlineSearchInput.placeholder = t.searchResourcesShort;
    inlineSearchInput.setAttribute("aria-label", t.searchResourcesShort);

    const pinBtn = el(
      "button",
      {
        type: "button",
        class:
          "inline-flex items-center gap-1 px-2.5 h-8 rounded-[7px] border border-[var(--border)] bg-transparent text-xs font-medium text-[var(--mid)] hover:text-[var(--ink)] hover:border-[var(--accent-border)] cursor-pointer whitespace-nowrap shrink-0",
      },
      [`${t.openInDrawer} ↗`]
    );
    pinBtn.addEventListener("click", () => callbacks.onOpenSkill(disc.id, skill.id));

    clearChildren(deckListWrap);
    deckListWrap.appendChild(
      el("div", { class: "py-8 text-center text-xs font-mono text-[var(--muted)]", role: "status" }, [
        t.loadingResources,
      ])
    );

    let resources: CatalogResource[] = [];
    try {
      const shard = await loadDisciplineShard(disc.id);
      if (token !== shardToken) return;
      resources = shard.resources.filter((r) => r.skill_id === skill.id);
    } catch {
      if (token !== shardToken) return;
      const retryBtn = el(
        "button",
        {
          type: "button",
          class:
            "px-3 py-1.5 rounded-[7px] border border-[var(--accent-border)] bg-[var(--accent-soft)] text-xs font-medium text-[var(--accent)] cursor-pointer",
        },
        [t.retryBtn]
      );
      retryBtn.addEventListener("click", () => void loadAndRenderResourceDeck(false));
      clearChildren(deckListWrap);
      deckListWrap.appendChild(
        el("div", { class: "py-8 text-center space-y-2.5" }, [
          el("p", { class: "text-xs text-[var(--muted)] m-0" }, [t.loadResourcesError]),
          retryBtn,
        ])
      );
      return;
    }

    const q = foldSearch(skillQuery.trim());
    const filtered = resources.filter((r) => {
      if (kindFilter !== "all" && r.kind !== kindFilter) return false;
      if (ecoFilter !== "all" && r.ecosystem !== ecoFilter) return false;
      if (levelFilter !== "all" && r.level !== levelFilter) return false;
      if (q) {
        const hay = foldSearch(`${r.title} ${r.summary} ${r.provider} ${r.install ?? ""} ${(r.topics ?? []).join(" ")}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const mkPill = (label: string, active: boolean, onClick: () => void) => {
      const b = el(
        "button",
        {
          type: "button",
          "aria-pressed": String(active),
          class: [
            "px-2 py-0.5 min-h-[1.75rem] rounded-[6px] text-[11px] border cursor-pointer transition-colors whitespace-nowrap shrink-0",
            active
              ? "border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold"
              : "border-[var(--border-subtle)] bg-transparent text-[var(--muted)] hover:text-[var(--ink)] hover:border-[var(--border)]",
          ].join(" "),
        },
        [label]
      );
      b.addEventListener("click", onClick);
      return b;
    };

    const kindRow = el("div", { class: "flex flex-wrap items-center gap-1" }, [
      mkPill(t.kindAll, kindFilter === "all", () => {
        kindFilter = "all";
        shownCount = PAGE_SIZE;
        void loadAndRenderResourceDeck(false);
      }),
      ...KIND_ORDER.filter((k) => (skill.kinds[k] ?? 0) > 0).map((k) =>
        mkPill(`${makeKindLabel(k, currentLocale)} (${skill.kinds[k]})`, kindFilter === k, () => {
          kindFilter = k;
          shownCount = PAGE_SIZE;
          void loadAndRenderResourceDeck(false);
        })
      ),
    ]);

    const levelRow = el("div", { class: "flex flex-wrap items-center gap-1" }, [
      mkPill(t.levelAll, levelFilter === "all", () => {
        levelFilter = "all";
        shownCount = PAGE_SIZE;
        void loadAndRenderResourceDeck(false);
      }),
      ...(["beginner", "intermediate", "advanced"] as SkillLevel[]).map((lv) =>
        mkPill(makeLevelLabel(lv, currentLocale), levelFilter === lv, () => {
          levelFilter = lv;
          shownCount = PAGE_SIZE;
          void loadAndRenderResourceDeck(false);
        })
      ),
    ]);

    const shown = filtered.slice(0, shownCount);

    clearChildren(deckHeaderWrap);
    deckHeaderWrap.append(
      el("div", { class: "flex flex-col sm:flex-row sm:items-end justify-between gap-3" }, [
        el("div", { class: "space-y-1 min-w-0" }, [
          el("div", { class: "text-[11px] font-mono text-[var(--brass)]" }, [
            `${code} · ${t.showingOf(shown.length, filtered.length)}`,
          ]),
          el("h2", { class: "font-editorial text-2xl sm:text-3xl text-[var(--ink)] m-0 leading-tight" }, [
            skillTitle,
          ]),
        ]),
        el("div", { class: "flex flex-wrap items-center gap-2 shrink-0" }, [inlineSearchInput, pinBtn]),
      ]),
      el("div", { class: "flex flex-wrap items-center justify-between gap-2" }, [kindRow, levelRow])
    );

    clearChildren(deckListWrap);
    if (shown.length === 0) {
      const reset = el(
        "button",
        {
          type: "button",
          class:
            "px-3 py-1.5 rounded-[7px] border border-[var(--accent-border)] bg-[var(--accent-soft)] text-xs font-medium text-[var(--accent)] cursor-pointer",
        },
        [t.emptyFilterReset]
      );
      reset.addEventListener("click", () => {
        kindFilter = "all";
        ecoFilter = "all";
        levelFilter = "all";
        skillQuery = "";
        inlineSearchInput.value = "";
        shownCount = PAGE_SIZE;
        renderEcoStrip(disc);
        renderSkillTreeSection(disc);
        void loadAndRenderResourceDeck(false);
      });
      deckListWrap.appendChild(
        el("div", { class: "py-10 text-center space-y-2.5 matte-card" }, [
          el("p", { class: "text-xs text-[var(--muted)] m-0" }, [t.emptyFilterTitle]),
          reset,
        ])
      );
      return;
    }

    const listEl = el("ul", {
      role: "list",
      class: "m-0 p-0 list-none rounded-[10px] border border-[var(--border)] bg-[var(--panel-solid)] divide-y divide-[var(--border-subtle)]",
    });

    shown.forEach((res, idx) => {
      const done = currentExplored.has(res.id);
      const toggleBtn = el(
        "button",
        {
          type: "button",
          "aria-pressed": String(done),
          "aria-label": `${res.title}: ${done ? t.exploredDone : t.markExplored}`,
          class: [
            "inline-flex items-center justify-center w-6 h-6 mt-0.5 rounded border text-[11px] cursor-pointer transition-colors shrink-0",
            done
              ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
              : "border-[var(--border)] bg-transparent text-[var(--muted)] hover:text-[var(--ink)]",
          ].join(" "),
        },
        [done ? "✓" : "○"]
      );
      toggleBtn.addEventListener("click", () => {
        currentExplored = callbacks.onToggleExplored(res.id);
      });

      const copyBtn = res.install
        ? el(
            "button",
            {
              type: "button",
              class:
                "px-2 py-0.5 rounded border border-[var(--border)] bg-transparent text-[10.5px] font-mono text-[var(--mid)] hover:text-[var(--ink)] hover:border-[var(--accent-border)] cursor-pointer shrink-0",
            },
            [t.rdCopy]
          )
        : null;
      if (copyBtn && res.install) {
        copyBtn.addEventListener("click", () => copyInstall(res.install!, copyBtn));
      }

      const li = el(
        "li",
        {
          class: [
            "p-3 sm:px-4 flex items-start gap-3 hover:bg-[var(--subtle)] transition-colors",
            idx >= 8 ? "deferred-resource-card" : "",
          ]
            .filter(Boolean)
            .join(" "),
        },
        [
          toggleBtn,
          el("div", { class: "flex-1 min-w-0 space-y-1.5" }, [
            el("div", { class: "flex flex-wrap items-center justify-between gap-2" }, [
              el(
                "a",
                {
                  href: safeExternalUrl(res.url),
                  target: "_blank",
                  rel: "noopener noreferrer",
                  class: "text-[13.5px] font-semibold text-[var(--ink)] hover:text-[var(--accent)] hover:underline leading-snug min-w-0",
                },
                [`${res.title} ↗`]
              ),
              el("div", { class: "flex items-center gap-2 text-[11px] font-mono tabular-nums shrink-0" }, [
                typeof res.stars === "number" && res.stars > 0
                  ? el("span", { class: "text-[var(--brass)]" }, [`★ ${formatCompact(res.stars, currentLocale)}`])
                  : el("span", { class: "text-[var(--muted)]" }, [res.provider]),
              ]),
            ]),
            el("p", { class: "text-xs text-[var(--muted)] m-0 leading-relaxed line-clamp-2" }, [
              res.summary,
            ]),
            el("div", { class: "flex flex-wrap items-center justify-between gap-2 pt-0.5" }, [
              el("div", { class: "flex flex-wrap items-center gap-1.5 text-[10px] font-mono" }, [
                el("span", { class: "inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--subtle)] text-[var(--mid)]" }, [
                  el("span", {
                    class: "w-1.5 h-1.5 rounded-[1px]",
                    style: `background:${KIND_VAR[res.kind]}`,
                    "aria-hidden": "true",
                  }),
                  makeKindLabel(res.kind, currentLocale),
                ]),
                el("span", { class: "px-1.5 py-0.5 rounded border border-[var(--border-subtle)] text-[var(--mid)]" }, [
                  makeEcoLabel(res.ecosystem, currentLocale),
                ]),
                el("span", { class: "text-[var(--muted)]" }, [makeLevelLabel(res.level, currentLocale)]),
              ]),
              res.install
                ? el("div", { class: "flex items-center gap-1.5 max-w-full min-w-0" }, [
                    el("code", { class: "text-[10.5px] font-mono text-[var(--mid)] bg-[var(--bg)] border border-[var(--border-subtle)] px-2 py-0.5 rounded truncate max-w-[230px]" }, [
                      res.install,
                    ]),
                    copyBtn,
                  ])
                : null,
            ]),
          ]),
        ]
      );
      listEl.appendChild(li);
    });

    deckListWrap.appendChild(listEl);

    if (filtered.length > shown.length) {
      const moreBtn = el(
        "button",
        {
          type: "button",
          class:
            "w-full py-2.5 mt-2 rounded-[8px] border border-[var(--border)] bg-[var(--card)] text-xs font-mono font-medium text-[var(--ink)] hover:border-[var(--accent-border)] cursor-pointer transition-colors",
        },
        [t.loadMoreBtn(filtered.length - shown.length)]
      );
      moreBtn.addEventListener("click", () => {
        shownCount += PAGE_SIZE;
        void loadAndRenderResourceDeck(false);
      });
      deckListWrap.appendChild(moreBtn);
    }

    if (scrollReset) {
      scheduleSvgDraw();
    }
  }

  function renderTreeMode(): void {
    const t = I18N[currentLocale];
    const disc = discMap.get(activeDisciplineId) ?? disciplines[0];
    if (!disc) return;
    if (!disc.skills.some((s) => s.id === activeSkillId)) {
      activeSkillId = disc.skills[0]?.id ?? "";
    }

    const discIdx = discOrderIndex.get(disc.id) ?? 0;
    const trackIdx = getTrackIndex(disc.id);

    // Desktop Left Rail grouped by 4 Architectural Tracks
    const railInner = el("div", { class: "space-y-4" });
    TRACK_GROUPS.forEach((group, gIdx) => {
      const groupWrap = el("div", { class: "space-y-1" }, [
        el(
          "div",
          {
            class:
              "px-2.5 text-[10px] font-mono uppercase tracking-[0.09em] text-[var(--brass)]",
          },
          [t.trackLabels[gIdx]]
        ),
      ]);
      for (const did of group) {
        const d = discMap.get(did);
        if (!d) continue;
        const idx = (discOrderIndex.get(did) ?? 0) + 1;
        const active = did === disc.id;
        const done = countMasteredInDiscipline(d);
        const pct = d.skills.length ? Math.round((done / d.skills.length) * 100) : 0;

        const btn = el(
          "button",
          {
            type: "button",
            "aria-current": active ? "true" : "false",
            class: [
              "w-full text-left px-2.5 py-2 rounded-[7px] border cursor-pointer transition-colors space-y-1.5",
              active
                ? "bg-[var(--card-hover)] border-[var(--border)] shadow-[inset_3px_0_0_var(--accent)]"
                : "bg-transparent border-transparent hover:bg-[var(--subtle)]",
            ].join(" "),
          },
          [
            el("div", { class: "flex items-center justify-between gap-2 min-w-0" }, [
              el("div", { class: "flex items-center gap-2 min-w-0" }, [
                el(
                  "span",
                  {
                    class: [
                      "text-[10.5px] font-mono shrink-0",
                      active ? "text-[var(--brass)]" : "text-[var(--muted)]",
                    ].join(" "),
                  },
                  [pad2(idx)]
                ),
                el(
                  "span",
                  {
                    class: [
                      "text-xs truncate",
                      active ? "font-semibold text-[var(--ink)]" : "font-medium text-[var(--mid)]",
                    ].join(" "),
                  },
                  [currentLocale === "tr" ? d.title_tr : d.title_en]
                ),
              ]),
              el("span", { class: "text-[10.5px] font-mono text-[var(--muted)] tabular-nums shrink-0" }, [
                String(d.resource_count),
              ]),
            ]),
            el("div", { class: "h-[3px] w-full rounded-full bg-[var(--subtle)] overflow-hidden", "aria-hidden": "true" }, [
              el("div", {
                class: "h-full bg-[var(--accent)]",
                style: `width:${pct}%`,
              }),
            ]),
          ]
        );
        btn.addEventListener("click", () => setActiveDiscipline(d.id));
        groupWrap.appendChild(btn);
      }
      railInner.appendChild(groupWrap);
    });

    const desktopRail = el(
      "aside",
      {
        "aria-label": t.disciplinesUnit,
        class:
          "hidden lg:block w-[276px] shrink-0 sticky top-[70px] max-h-[calc(100dvh-88px)] overflow-y-auto pr-2 border-r border-[var(--border-subtle)]",
      },
      [railInner]
    );

    // Mobile/Tablet horizontal discipline selector
    const mobileRail = el(
      "nav",
      {
        "aria-label": t.disciplinesUnit,
        class: "lg:hidden w-full flex items-center gap-1.5 overflow-x-auto no-scrollbar scroll-fade-x pb-1",
      },
      disciplines.map((d, idx) => {
        const active = d.id === disc.id;
        const b = el(
          "button",
          {
            type: "button",
            "aria-current": active ? "true" : "false",
            class: [
              "inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[2rem] rounded-[7px] text-xs border cursor-pointer whitespace-nowrap shrink-0",
              active
                ? "bg-[var(--card-hover)] border-[var(--accent-border)] text-[var(--ink)] font-semibold"
                : "bg-[var(--card)] border-[var(--border-subtle)] text-[var(--mid)]",
            ].join(" "),
          },
          [
            el("span", { class: "font-mono text-[10px] text-[var(--brass)]" }, [pad2(idx + 1)]),
            currentLocale === "tr" ? d.short_tr : d.short_en,
          ]
        );
        b.addEventListener("click", () => setActiveDiscipline(d.id));
        return b;
      })
    );

    // Right Stage
    const prevBtn = el(
      "button",
      {
        type: "button",
        "aria-label": t.prevStation,
        class:
          "inline-flex items-center justify-center w-8 h-8 rounded-[7px] border border-[var(--border)] bg-transparent text-[var(--mid)] hover:text-[var(--ink)] hover:border-[var(--accent-border)] cursor-pointer shrink-0",
      },
      [svgIcon("0 0 24 24", [{ d: "m15 18-6-6 6-6", stroke: "currentColor", strokeWidth: 1.9, strokeLinecap: "round", strokeLinejoin: "round" }], "w-4 h-4")]
    );
    const nextBtn = el(
      "button",
      {
        type: "button",
        "aria-label": t.nextStation,
        class:
          "inline-flex items-center justify-center w-8 h-8 rounded-[7px] border border-[var(--border)] bg-transparent text-[var(--mid)] hover:text-[var(--ink)] hover:border-[var(--accent-border)] cursor-pointer shrink-0",
      },
      [svgIcon("0 0 24 24", [{ d: "m9 18 6-6-6-6", stroke: "currentColor", strokeWidth: 1.9, strokeLinecap: "round", strokeLinejoin: "round" }], "w-4 h-4")]
    );
    prevBtn.addEventListener("click", () => {
      const nextIdx = modIndex(discIdx - 1, disciplines.length);
      setActiveDiscipline(disciplines[nextIdx].id);
    });
    nextBtn.addEventListener("click", () => {
      const nextIdx = modIndex(discIdx + 1, disciplines.length);
      setActiveDiscipline(disciplines[nextIdx].id);
    });

    const allSkillKeys = disc.skills.map((s) => `skill:${s.id}`);
    const allDone = allSkillKeys.every((k) => currentExplored.has(k));
    const batchBtn = el(
      "button",
      {
        type: "button",
        class:
          "px-2.5 h-8 rounded-[7px] border border-[var(--border)] bg-transparent text-[11px] font-medium text-[var(--mid)] hover:text-[var(--ink)] hover:border-[var(--accent-border)] cursor-pointer whitespace-nowrap shrink-0",
      },
      [allDone ? t.unmarkAllSkillsMastered(disc.skills.length) : t.markAllSkillsMastered(disc.skills.length)]
    );
    batchBtn.addEventListener("click", () => {
      for (const k of allSkillKeys) {
        const has = currentExplored.has(k);
        if (allDone ? has : !has) {
          currentExplored = callbacks.onToggleExplored(k);
        }
      }
    });

    ecoStripHost = el("div", { class: "flex flex-wrap items-center gap-1.5" });
    skillTreeHost = el("div", {});

    const stage = el("div", { class: "atlas-stage w-full flex-1 min-w-0 space-y-6" }, [
      el("div", { class: "space-y-3" }, [
        el("div", { class: "flex flex-wrap items-start justify-between gap-3" }, [
          el("div", { class: "space-y-1.5 min-w-0" }, [
            el("div", { class: "text-[11px] font-mono uppercase tracking-[0.09em] text-[var(--brass)]" }, [
              `${t.trackLabels[trackIdx]} · ${pad2(discIdx + 1)} / ${disciplines.length}`,
            ]),
            el("h1", { class: "font-editorial text-[clamp(2.1rem,1.4rem+2.2vw,3.15rem)] text-[var(--ink)] m-0 leading-[1.03]" }, [
              currentLocale === "tr" ? disc.title_tr : disc.title_en,
            ]),
          ]),
          el("div", { class: "flex items-center gap-1.5 shrink-0" }, [batchBtn, prevBtn, nextBtn]),
        ]),
        el("p", { class: "text-sm text-[var(--mid)] m-0 max-w-2xl leading-relaxed" }, [
          currentLocale === "tr" ? disc.desc_tr : disc.desc_en,
        ]),
        ecoStripHost,
      ]),
      skillTreeHost,
      el("div", { class: "space-y-3 pt-2" }, [deckHeaderWrap, deckListWrap]),
    ]);

    const shell = el("div", { class: "flex flex-col lg:flex-row gap-5 lg:gap-7 items-stretch lg:items-start" }, [
      mobileRail,
      desktopRail,
      stage,
    ]);

    clearChildren(bodySlot);
    bodySlot.appendChild(shell);

    renderEcoStrip(disc);
    renderSkillTreeSection(disc);
    void loadAndRenderResourceDeck(false);
  }

  function renderAllMapMode(): void {
    disconnectObserver();
    const t = I18N[currentLocale];

    const ecoItems: Array<[EcosystemId | "all", string]> = [
      ["all", t.allEcosystems],
      ["google", t.ecoGoogle],
      ["claude", t.ecoClaude],
      ["openai", t.ecoOpenai],
      ["open", t.ecoOpen],
    ];

    const filterRow = el(
      "div",
      { class: "flex flex-wrap items-center gap-1.5" },
      ecoItems.map(([id, lbl]) => {
        const active = allMapEco === id;
        const b = el(
          "button",
          {
            type: "button",
            "aria-pressed": String(active),
            class: [
              "px-2.5 py-1 min-h-[1.875rem] rounded-[6px] text-xs border cursor-pointer transition-colors",
              active
                ? "bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)] font-semibold"
                : "bg-[var(--card)] text-[var(--mid)] border-[var(--border-subtle)] hover:text-[var(--ink)]",
            ].join(" "),
          },
          [lbl]
        );
        b.addEventListener("click", () => {
          allMapEco = id;
          renderAllMapMode();
        });
        return b;
      })
    );

    const cardEls = new Map<string, HTMLElement>();
    const updateHoverHighlight = (hoverId: string | null) => {
      allMapHoverId = hoverId;
      const linked = new Set<string>(hoverId ? discMap.get(hoverId)?.links ?? [] : []);
      for (const [id, node] of cardEls) {
        if (!hoverId) {
          node.classList.remove("opacity-40");
          node.style.borderColor = "";
        } else if (id === hoverId) {
          node.classList.remove("opacity-40");
          node.style.borderColor = "var(--brass)";
        } else if (linked.has(id)) {
          node.classList.remove("opacity-40");
          node.style.borderColor = "var(--accent)";
        } else {
          node.classList.add("opacity-40");
          node.style.borderColor = "";
        }
      }
    };

    const tracksWrap = el("div", { class: "space-y-6" });
    TRACK_GROUPS.forEach((group, gIdx) => {
      const grid = el("div", { class: "grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3" });
      for (const did of group) {
        const d = discMap.get(did);
        if (!d) continue;
        const idx = (discOrderIndex.get(did) ?? 0) + 1;
        const ecoCount = allMapEco === "all" ? d.resource_count : (d.ecosystems[allMapEco] ?? 0);
        const done = countMasteredInDiscipline(d);

        const titleBtn = el(
          "button",
          {
            type: "button",
            class: "w-full text-left bg-transparent border-0 p-0 cursor-pointer space-y-1",
          },
          [
            el("div", { class: "flex items-center justify-between text-[10.5px] font-mono" }, [
              el("span", { class: "text-[var(--brass)]" }, [pad2(idx)]),
              el("span", { class: "text-[var(--muted)] tabular-nums" }, [
                `${done}/${d.skills.length} · ${ecoCount}`,
              ]),
            ]),
            el("div", { class: "text-sm font-semibold text-[var(--ink)] leading-snug" }, [
              currentLocale === "tr" ? d.title_tr : d.title_en,
            ]),
          ]
        );
        titleBtn.addEventListener("click", () => setActiveDiscipline(d.id));

        const skillChips = el(
          "div",
          { class: "flex flex-wrap gap-1 pt-2 border-t border-[var(--border-subtle)]" },
          d.skills.map((s) => {
            const sCount = allMapEco === "all" ? s.resource_count : (s.ecosystems[allMapEco] ?? 0);
            const isDone = currentExplored.has(`skill:${s.id}`);
            const chip = el(
              "button",
              {
                type: "button",
                class: [
                  "inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] cursor-pointer transition-colors",
                  isDone
                    ? "border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg)] text-[var(--mid)] hover:text-[var(--ink)] hover:border-[var(--brass-border)]",
                  allMapEco !== "all" && sCount === 0 ? "opacity-35" : "",
                ]
                  .filter(Boolean)
                  .join(" "),
              },
              [
                isDone ? el("span", { "aria-hidden": "true" }, ["✓"]) : null,
                currentLocale === "tr" ? s.short_tr : s.short_en,
                el("span", { class: "font-mono text-[9.5px] opacity-75 tabular-nums" }, [String(sCount)]),
              ]
            );
            chip.addEventListener("click", () => setActiveDiscipline(d.id, s.id));
            return chip;
          })
        );

        const card = el(
          "div",
          {
            class: "drafting-surface p-3.5 space-y-2.5 transition-all",
          },
          [titleBtn, skillChips]
        );
        card.addEventListener("pointerenter", () => updateHoverHighlight(d.id));
        card.addEventListener("pointerleave", () => updateHoverHighlight(null));
        if (allMapHoverId === d.id) card.style.borderColor = "var(--brass)";
        cardEls.set(d.id, card);
        grid.appendChild(card);
      }

      tracksWrap.appendChild(
        el("div", { class: "space-y-2.5" }, [
          el("div", { class: "text-[11px] font-mono uppercase tracking-[0.09em] text-[var(--brass)]" }, [
            t.trackLabels[gIdx],
          ]),
          grid,
        ])
      );
    });

    clearChildren(bodySlot);
    bodySlot.append(
      el("div", { class: "space-y-5" }, [
        el("div", { class: "flex flex-col sm:flex-row sm:items-end justify-between gap-3" }, [
          el("div", { class: "space-y-1" }, [
            el("h1", { class: "font-editorial text-[clamp(2rem,1.4rem+2vw,3rem)] text-[var(--ink)] m-0 leading-tight" }, [
              t.allMapHeading,
            ]),
            el("p", { class: "text-sm text-[var(--mid)] m-0 max-w-2xl" }, [t.allMapSubtitle]),
          ]),
          filterRow,
        ]),
        tracksWrap,
      ])
    );
  }

  function renderGoogleStationsMode(scope: "layers" | "orgs"): void {
    disconnectObserver();
    const t = I18N[currentLocale];
    const stations =
      scope === "layers"
        ? buildLayerStations(index.dataset.repos, LAYERS, currentLocale)
        : buildOrgStations(index.dataset.repos, index.dataset.orgs, currentLocale);

    const grid = el("div", { class: "grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5" });
    stations.forEach((st, idx) => {
      const repos = index.dataset.repos
        .filter((r) => (scope === "layers" ? r.layer === st.id : r.org === st.id))
        .sort((a, b) => b.stars - a.stars);

      const openStationBtn = el(
        "button",
        {
          type: "button",
          class:
            "px-2.5 py-1 rounded-[6px] border border-[var(--border)] bg-transparent text-[11px] font-mono text-[var(--accent)] hover:border-[var(--accent)] cursor-pointer shrink-0",
        },
        [`${st.count} ${t.reposLabel} →`]
      );
      openStationBtn.addEventListener("click", () => callbacks.onOpenStation(st, scope));

      grid.appendChild(
        el("div", { class: "matte-card p-4 space-y-3" }, [
          el("div", { class: "flex items-start justify-between gap-2" }, [
            el("div", { class: "space-y-0.5 min-w-0" }, [
              el("div", { class: "text-[10.5px] font-mono text-[var(--brass)]" }, [
                `${pad2(idx + 1)} · ★ ${formatCompact(st.stars, currentLocale)}`,
              ]),
              el("h2", { class: "text-base font-semibold text-[var(--ink)] m-0 truncate" }, [st.title]),
            ]),
            openStationBtn,
          ]),
          el("p", { class: "text-xs text-[var(--muted)] m-0 line-clamp-2" }, [st.subtitle]),
          el(
            "div",
            { class: "flex flex-wrap gap-1 pt-2 border-t border-[var(--border-subtle)]" },
            repos.slice(0, 8).map((r) => {
              const btn = el(
                "button",
                {
                  type: "button",
                  class:
                    "px-2 py-0.5 rounded border border-[var(--border-subtle)] bg-[var(--bg)] text-[11px] font-mono text-[var(--mid)] hover:text-[var(--ink)] hover:border-[var(--accent-border)] cursor-pointer",
                },
                [r.name]
              );
              btn.addEventListener("click", () => callbacks.onOpenRepo(r.full_name));
              return btn;
            })
          ),
        ])
      );
    });

    clearChildren(bodySlot);
    bodySlot.append(
      el("div", { class: "space-y-4" }, [
        el("div", { class: "space-y-1" }, [
          el("h1", { class: "font-editorial text-[clamp(2rem,1.4rem+2vw,3rem)] text-[var(--ink)] m-0 leading-tight" }, [
            scope === "layers" ? t.modeLayers : t.modeOrgs,
          ]),
          el("p", { class: "text-sm text-[var(--mid)] m-0" }, [
            `${index.dataset.repos.length} official Google repositories across ${index.allOrgs.length} organizations.`,
          ]),
        ]),
        grid,
      ])
    );
  }

  function renderAll(): void {
    renderTopBar();
    if (currentScope === "disciplines") renderTreeMode();
    else if (currentScope === "allmap") renderAllMapMode();
    else renderGoogleStationsMode(currentScope);
  }

  return {
    panel,
    render(state) {
      currentLocale = state.locale;
      currentScope = state.scope;
      currentExplored = state.explored;
      renderAll();
    },
    redraw() {
      scheduleSvgDraw();
    },
    pause() {
      if (svgRaf) cancelAnimationFrame(svgRaf);
      svgRaf = 0;
    },
    selectRepo(fullName, openDrawer = false) {
      const repo = index.toolMap.get(fullName);
      if (!repo) return;
      if (openDrawer) callbacks.onOpenRepo(fullName);
    },
    selectDiscipline(disciplineId) {
      setActiveDiscipline(disciplineId);
    },
    filterLayer(layer) {
      if (layer === "all") return;
      currentScope = "layers";
      renderAll();
    },
    filterOrg(org) {
      if (!org || org === "all") return;
      currentScope = "orgs";
      renderAll();
    },
    setDrawerState(open) {
      panel.classList.toggle("has-drawer", open);
      scheduleSvgDraw();
    },
    goStep(delta) {
      if (currentScope !== "disciplines" && currentScope !== "allmap") return;
      const idx = discOrderIndex.get(activeDisciplineId) ?? 0;
      const next = modIndex(idx + delta, disciplines.length);
      setActiveDiscipline(disciplines[next].id);
    },
    goEdge(edge) {
      if (currentScope !== "disciplines" && currentScope !== "allmap") return;
      const target = edge === "first" ? disciplines[0] : disciplines[disciplines.length - 1];
      if (target) setActiveDiscipline(target.id);
    },
  };
}
