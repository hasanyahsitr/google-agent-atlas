import { I18N, formatCompact } from "../data/i18n";
import { searchAtlas, type AtlasIndex, type SearchResultItem } from "../lib/atlas-index";
import { attachDialogLightDismiss, closeTopLayer } from "../lib/dialog";
import { clearChildren, el } from "../lib/dom";
import type { LayerId, Locale } from "../types/atlas";

export interface SearchModalCallbacks {
  onSelectRepo: (fullName: string) => void;
  onSelectOrg: (org: string) => void;
  onSelectLayer: (layer: LayerId) => void;
  onSelectBuilder: (login: string) => void;
}

export interface SearchModalRefs {
  dialog: HTMLDialogElement;
  open: (locale: Locale) => void;
  close: () => void;
  isOpen: () => boolean;
}

export function createSearchModal(
  index: AtlasIndex,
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

  const hintsEl = el("div", {
    id: "find-hints",
    class:
      "px-4 py-2 border-t border-[var(--border-subtle)] bg-[var(--subtle)] text-[11px] font-mono text-[var(--muted)] flex items-center justify-between gap-2",
  }, [I18N.en.searchHints]);

  const dialog = el(
    "dialog",
    {
      id: "find-dialog",
      closedby: "any",
      "aria-labelledby": "find-title",
      class: "p-0 w-[calc(100%-24px)] max-w-lg max-h-[82vh] overflow-hidden",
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
  let items: SearchResultItem[] = [];
  let activeIdx = 0;

  async function activate(item: SearchResultItem): Promise<void> {
    await closeTopLayer(dialog);
    if (item.type === "repo") callbacks.onSelectRepo(item.repo.full_name);
    else if (item.type === "org") callbacks.onSelectOrg(item.org);
    else if (item.type === "layer") callbacks.onSelectLayer(item.layerId);
    else callbacks.onSelectBuilder(item.builder.login);
  }

  function renderResults(scrollActive = false): void {
    const t = I18N[locale];
    items = searchAtlas(index, input.value, locale);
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
      if (entry.type === "repo") {
        inner = [
          el("div", { class: "min-w-0" }, [
            el("div", { class: "text-xs font-medium text-[var(--ink)] truncate" }, [
              entry.repo.full_name,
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
            el("div", { class: "text-xs font-mono font-medium text-[var(--ink)] truncate" }, [
              entry.org,
            ]),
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
            el("div", { class: "text-xs font-mono font-medium text-[var(--ink)] truncate" }, [
              `@${entry.builder.login}`,
            ]),
            el("div", { class: "text-[11px] text-[var(--muted)]" }, [
              t.repoCount(entry.builder.repos.length),
            ]),
          ]),
          el("span", { class: "text-[11px] font-mono text-[var(--accent)] shrink-0" }, [
            t.builderTag,
          ]),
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
    open(nextLocale) {
      locale = nextLocale;
      const t = I18N[locale];
      titleEl.textContent = t.findTitle;
      closeBtn.setAttribute("aria-label", t.closeLabel);
      input.placeholder = t.findPlaceholder;
      input.setAttribute("aria-label", t.findTitle);
      resultsWrap.setAttribute("aria-label", t.findTitle);
      hintsEl.textContent = t.searchHints;
      dialog.removeAttribute("data-closing");
      activeIdx = 0;
      renderResults(false);
      if (!dialog.open) dialog.showModal();
      input.focus();
      input.select();
    },
    close() {
      void closeTopLayer(dialog);
    },
    isOpen() {
      return dialog.open;
    },
  };
}
