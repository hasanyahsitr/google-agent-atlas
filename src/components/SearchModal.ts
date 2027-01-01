import { I18N, formatCompact } from "../data/i18n";
import { foldSearch, searchAtlas, type AtlasIndex, type SearchResultItem } from "../lib/atlas-index";
import { loadSearchIndex, searchCatalogTuples } from "../lib/catalog-loader";
import { attachDialogLightDismiss, closeTopLayer } from "../lib/dialog";
import { clearChildren, el } from "../lib/dom";
import type { CatalogManifest, LayerId, Locale, SearchTuple } from "../types/atlas";

export interface SearchModalCallbacks {
  onSelectRepo: (fullName: string) => void;
  onSelectOrg: (org: string) => void;
  onSelectLayer: (layer: LayerId) => void;
  onSelectBuilder: (login: string) => void;
  onSelectDiscipline: (disciplineId: string) => void;
  onSelectSkill: (disciplineId: string, skillId: string) => void;
}

export interface SearchModalRefs {
  dialog: HTMLDialogElement;
  open: (locale: Locale, initialQuery?: string) => void;
  close: () => void;
  isOpen: () => boolean;
}

type UnifiedResult =
  | SearchResultItem
  | { type: "discipline"; id: string; title: string; count: number; skillsCount: number }
  | { type: "skill"; disciplineId: string; skillId: string; title: string; count: number }
  | { type: "resource"; tuple: SearchTuple };

export function createSearchModal(
  index: AtlasIndex,
  manifest: CatalogManifest,
  callbacks: SearchModalCallbacks
): SearchModalRefs {
  const titleEl = el("h2", { id: "find-title", class: "text-sm font-medium text-[var(--ink)] m-0" });
  const closeBtn = el(
    "button",
    {
      type: "button",
      id: "find-close-btn",
      class:
        "px-2 py-1 min-h-[28px] text-[11px] font-mono rounded-md border border-[var(--border)] bg-transparent text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer",
    },
    ["Esc"]
  );
  const input = el("input", {
    id: "find-input",
    name: "find-input",
    type: "search",
    role: "combobox",
    "aria-expanded": "true",
    "aria-autocomplete": "list",
    "aria-controls": "find-results",
    autocomplete: "off",
    class:
      "w-full px-3 py-2 text-sm rounded-lg border border-[var(--border)] bg-[var(--subtle)] text-[var(--ink)] placeholder:text-[var(--muted)]",
  }) as HTMLInputElement;
  const resultsWrap = el("div", {
    id: "find-results",
    role: "listbox",
    "aria-label": "Search results",
    class: "overflow-y-auto divide-y divide-[var(--border-subtle)] max-h-[55vh] p-1.5",
  });

  const statusMeta = el("span", { class: "text-[10.5px] font-mono text-[var(--muted)]" });
  const hintsEl = el("div", {
    id: "find-hints",
    class:
      "px-4 py-2 border-t border-[var(--border-subtle)] bg-[var(--subtle)] text-[11px] font-mono text-[var(--muted)] flex items-center justify-between gap-2",
  }, [I18N.en.searchHints, statusMeta]);

  const dialog = el(
    "dialog",
    {
      id: "find-dialog",
      closedby: "any",
      "aria-labelledby": "find-title",
      class: "p-0 w-[calc(100%-24px)] max-w-xl max-h-[84vh] overflow-hidden",
    },
    [
      el(
        "div",
        { class: "flex items-center justify-between gap-2 px-4 py-3 border-b border-[var(--border-subtle)]" },
        [titleEl, closeBtn]
      ),
      el("div", { class: "p-3 border-b border-[var(--border-subtle)]" }, [input]),
      resultsWrap,
      hintsEl,
    ]
  ) as HTMLDialogElement;

  attachDialogLightDismiss(dialog);

  let locale: Locale = "en";
  let items: UnifiedResult[] = [];
  let activeIdx = 0;
  let tuplesCache: SearchTuple[] | null = null;
  let loadingTuples = false;

  function ensureSearchIndex(): void {
    if (tuplesCache || loadingTuples) return;
    loadingTuples = true;
    loadSearchIndex()
      .then((tuples) => {
        tuplesCache = tuples;
        statusMeta.textContent = `${tuples.length.toLocaleString(locale === "tr" ? "tr-TR" : "en-US")} indexed`;
        if (dialog.open && input.value.trim()) renderResults(false);
      })
      .catch(() => {
        // Silent degrade — local manifest + flagship tools remain searchable
      })
      .finally(() => {
        loadingTuples = false;
      });
  }

  async function activate(item: UnifiedResult): Promise<void> {
    await closeTopLayer(dialog);
    if (item.type === "discipline") callbacks.onSelectDiscipline(item.id);
    else if (item.type === "skill") callbacks.onSelectSkill(item.disciplineId, item.skillId);
    else if (item.type === "resource") callbacks.onSelectSkill(item.tuple[4], item.tuple[5]);
    else if (item.type === "repo") callbacks.onSelectRepo(item.repo.full_name);
    else if (item.type === "org") callbacks.onSelectOrg(item.org);
    else if (item.type === "layer") callbacks.onSelectLayer(item.layerId);
    else callbacks.onSelectBuilder(item.builder.login);
  }

  function renderResults(scrollActive = false): void {
    const t = I18N[locale];
    const q = foldSearch(input.value.trim());

    const discHits: UnifiedResult[] = [];
    const skillHits: UnifiedResult[] = [];
    for (const d of manifest.disciplines) {
      const dTitle = locale === "tr" ? d.title_tr : d.title_en;
      const dDesc = locale === "tr" ? d.desc_tr : d.desc_en;
      if (!q || foldSearch(`${d.id} ${dTitle} ${dDesc}`).includes(q)) {
        if (discHits.length < (q ? 4 : 4)) {
          discHits.push({
            type: "discipline",
            id: d.id,
            title: dTitle,
            count: d.resource_count,
            skillsCount: d.skills.length,
          });
        }
      }
      if (q) {
        for (const s of d.skills) {
          const sTitle = locale === "tr" ? s.title_tr : s.title_en;
          const sDesc = locale === "tr" ? s.desc_tr : s.desc_en;
          if (foldSearch(`${s.id} ${sTitle} ${sDesc}`).includes(q) && skillHits.length < 6) {
            skillHits.push({
              type: "skill",
              disciplineId: d.id,
              skillId: s.id,
              title: sTitle,
              count: s.resource_count,
            });
          }
        }
      }
    }

    const coreHits = searchAtlas(index, input.value, locale).slice(0, q ? 8 : 6);
    const catalogHits: UnifiedResult[] =
      q && tuplesCache
        ? searchCatalogTuples(tuplesCache, input.value, 14).map((tuple) => ({ type: "resource", tuple }))
        : [];

    items = q
      ? [...discHits, ...skillHits, ...coreHits, ...catalogHits]
      : [...discHits, ...coreHits];

    activeIdx = Math.min(activeIdx, Math.max(0, items.length - 1));
    clearChildren(resultsWrap);

    if (items.length === 0) {
      input.removeAttribute("aria-activedescendant");
      resultsWrap.appendChild(
        el("div", { role: "status", class: "p-6 text-center text-xs text-[var(--muted)]" }, [
          t.noResults,
        ])
      );
      return;
    }

    input.setAttribute("aria-activedescendant", `find-opt-${activeIdx}`);

    items.forEach((entry, i) => {
      const sel = i === activeIdx;
      let inner: HTMLElement[];
      if (entry.type === "discipline") {
        inner = [
          el("div", { class: "min-w-0" }, [
            el("div", { class: "text-xs font-semibold text-[var(--ink)] truncate" }, [entry.title]),
            el("div", { class: "text-[11px] text-[var(--muted)]" }, [
              `${entry.skillsCount} ${t.skillsUnit} · ${entry.count.toLocaleString(locale === "tr" ? "tr-TR" : "en-US")} ${t.resourcesUnit}`,
            ]),
          ]),
          el("span", { class: "text-[11px] font-mono text-[var(--accent)] shrink-0" }, [t.disciplineTag]),
        ];
      } else if (entry.type === "skill") {
        inner = [
          el("div", { class: "min-w-0" }, [
            el("div", { class: "text-xs font-medium text-[var(--ink)] truncate" }, [entry.title]),
            el("div", { class: "text-[11px] text-[var(--muted)]" }, [
              `${entry.count.toLocaleString(locale === "tr" ? "tr-TR" : "en-US")} ${t.resourcesUnit}`,
            ]),
          ]),
          el("span", { class: "text-[11px] font-mono text-[var(--accent)] shrink-0" }, [t.skillTag]),
        ];
      } else if (entry.type === "resource") {
        const [, title, kind, eco, , , metric, , summary] = entry.tuple;
        inner = [
          el("div", { class: "min-w-0" }, [
            el("div", { class: "flex items-center gap-1.5 min-w-0" }, [
              el("span", { class: "text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent)] shrink-0" }, [kind]),
              el("span", { class: "text-xs font-medium text-[var(--ink)] truncate" }, [title]),
            ]),
            el("div", { class: "text-[11px] text-[var(--muted)] truncate" }, [summary]),
          ]),
          el("span", { class: "font-mono text-[10.5px] text-[var(--muted)] shrink-0" }, [
            kind === "repo" && metric > 0 ? `${eco.toUpperCase()} · ${formatCompact(metric, locale)}` : eco.toUpperCase(),
          ]),
        ];
      } else if (entry.type === "repo") {
        inner = [
          el("div", { class: "min-w-0" }, [
            el("div", { class: "flex items-center gap-1.5 min-w-0" }, [
              el("span", { class: "text-[10px] font-mono uppercase px-1.5 py-0.5 rounded border border-[var(--border)] text-[var(--mid)] shrink-0" }, [entry.repo.ecosystem || "google"]),
              el("span", { class: "text-xs font-medium text-[var(--ink)] truncate" }, [entry.repo.full_name]),
            ]),
            el("div", { class: "text-[11px] text-[var(--muted)] truncate" }, [
              locale === "tr" ? entry.repo.desc_tr : entry.repo.desc_en,
            ]),
          ]),
          el("span", { class: "font-mono text-[11px] tabular-nums text-[var(--muted)] shrink-0" }, [
            formatCompact(entry.repo.stars, locale),
          ]),
        ];
      } else if (entry.type === "org") {
        inner = [
          el("div", { class: "min-w-0" }, [
            el("div", { class: "text-xs font-mono font-medium text-[var(--ink)] truncate" }, [entry.org]),
            el("div", { class: "text-[11px] text-[var(--muted)]" }, [t.repoCount(entry.count)]),
          ]),
          el("span", { class: "text-[11px] font-mono text-[var(--accent)] shrink-0" }, [t.orgTag]),
        ];
      } else if (entry.type === "layer") {
        inner = [
          el("div", { class: "min-w-0" }, [
            el("div", { class: "text-xs font-medium text-[var(--ink)] truncate" }, [entry.label]),
            el("div", { class: "text-[11px] text-[var(--muted)]" }, [t.repoCount(entry.count)]),
          ]),
          el("span", { class: "text-[11px] font-mono text-[var(--accent)] shrink-0" }, [t.layerTag]),
        ];
      } else {
        inner = [
          el("div", { class: "min-w-0" }, [
            el("div", { class: "text-xs font-mono font-medium text-[var(--ink)] truncate" }, [`@${entry.builder.login}`]),
            el("div", { class: "text-[11px] text-[var(--muted)]" }, [t.repoCount(entry.builder.repos.length)]),
          ]),
          el("span", { class: "text-[11px] font-mono text-[var(--accent)] shrink-0" }, [t.builderTag]),
        ];
      }

      const btn = el(
        "button",
        {
          type: "button",
          id: `find-opt-${i}`,
          role: "option",
          "aria-selected": String(sel),
          class: [
            "w-full text-left px-3 py-2 rounded-lg flex items-center justify-between gap-2 cursor-pointer transition-colors",
            sel
              ? "bg-[var(--accent-soft)] border border-[var(--accent-border)]"
              : "bg-transparent border border-transparent hover:bg-[var(--subtle)]",
          ].join(" "),
        },
        inner
      );
      btn.addEventListener("click", () => void activate(entry));
      resultsWrap.appendChild(btn);
      if (sel && scrollActive) {
        btn.scrollIntoView({ block: "nearest" });
      }
    });
  }

  closeBtn.addEventListener("click", () => void closeTopLayer(dialog));
  input.addEventListener("input", () => {
    activeIdx = 0;
    renderResults(false);
  });
  input.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (input.value.trim()) {
        e.preventDefault();
        e.stopPropagation();
        input.value = "";
        activeIdx = 0;
        renderResults(false);
      } else {
        e.preventDefault();
        void closeTopLayer(dialog);
      }
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      activeIdx = Math.min(items.length - 1, activeIdx + 1);
      renderResults(true);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      activeIdx = Math.max(0, activeIdx - 1);
      renderResults(true);
    } else if (e.key === "Enter" && items[activeIdx]) {
      e.preventDefault();
      void activate(items[activeIdx]);
    }
  });

  return {
    dialog,
    open(nextLocale, initialQuery) {
      locale = nextLocale;
      const t = I18N[locale];
      titleEl.textContent = t.findTitle;
      closeBtn.setAttribute("aria-label", t.closeLabel);
      input.placeholder = t.findPlaceholder;
      input.setAttribute("aria-label", t.findTitle);
      resultsWrap.setAttribute("aria-label", t.findTitle);
      hintsEl.replaceChildren(el("span", {}, [t.searchHints]), statusMeta);
      if (typeof initialQuery === "string") {
        input.value = initialQuery;
      }
      dialog.removeAttribute("data-closing");
      activeIdx = 0;
      ensureSearchIndex();
      renderResults(false);
      if (!dialog.open) dialog.showModal();
      input.focus();
      if (!initialQuery) input.select();
    },
    close() {
      void closeTopLayer(dialog);
    },
    isOpen() {
      return dialog.open;
    },
  };
}
