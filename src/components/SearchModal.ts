import { I18N, formatCompact, formatNumber } from "../data/i18n";
import { LAYER_MAP } from "../data/layers";
import { searchAtlas, type AtlasIndex, type SearchResultItem } from "../lib/atlas-index";
import { attachDialogLightDismiss, closeTopLayer } from "../lib/dialog";
import { clearChildren, el, initials } from "../lib/dom";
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
  const titleEl = el("h2", { id: "find-title", class: "text-sm font-semibold text-[var(--ink)] m-0" });
  const closeBtn = el(
    "button",
    {
      type: "button",
      id: "find-close-btn",
      class:
        "px-2 py-1 text-xs font-mono rounded border border-[var(--border)] bg-transparent text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer",
    },
    ["Esc"]
  );
  const input = el("input", {
    id: "find-input",
    type: "search",
    autocomplete: "off",
    class:
      "w-full px-3 py-2 text-sm rounded-lg border border-[var(--border)] bg-[var(--subtle)] text-[var(--ink)] placeholder:text-[var(--muted)]",
  }) as HTMLInputElement;
  const resultsWrap = el("div", {
    id: "find-results",
    class: "overflow-y-auto divide-y divide-[var(--border-subtle)] max-h-[55vh] p-1.5",
  });

  const dialog = el(
    "dialog",
    {
      id: "find-dialog",
      closedby: "any",
      "aria-labelledby": "find-title",
      class: "rounded-xl p-0 w-[calc(100%-24px)] max-w-lg max-h-[82vh] shadow-2xl overflow-hidden",
    },
    [
      el(
        "div",
        {
          class:
            "flex items-center justify-between gap-2 px-4 py-3 border-b border-[var(--border-subtle)]",
        },
        [titleEl, closeBtn]
      ),
      el("div", { class: "p-3 border-b border-[var(--border-subtle)]" }, [input]),
      resultsWrap,
    ]
  ) as HTMLDialogElement;

  attachDialogLightDismiss(dialog);

  let locale: Locale = "en";
  let items: SearchResultItem[] = [];
  let activeIdx = 0;

  function activate(item: SearchResultItem): void {
    void closeTopLayer(dialog);
    if (item.type === "repo") callbacks.onSelectRepo(item.repo.full_name);
    else if (item.type === "org") callbacks.onSelectOrg(item.org);
    else if (item.type === "layer") callbacks.onSelectLayer(item.layerId);
    else callbacks.onSelectBuilder(item.builder.login);
  }

  function renderResults(): void {
    const t = I18N[locale];
    items = searchAtlas(index, input.value, locale);
    activeIdx = Math.min(activeIdx, Math.max(0, items.length - 1));
    clearChildren(resultsWrap);

    if (items.length === 0) {
      resultsWrap.appendChild(
        el("div", { class: "p-6 text-center text-xs text-[var(--muted)]" }, [t.noResults])
      );
      return;
    }

    items.forEach((entry, i) => {
      const sel = i === activeIdx;
      let inner: HTMLElement[];
      if (entry.type === "repo") {
        const lDef = LAYER_MAP.get(entry.repo.layer);
        inner = [
          el("div", { class: "flex items-center gap-2 min-w-0" }, [
            el("span", {
              class: "w-2 h-2 rounded-full shrink-0",
              style: `background-color: var(${lDef?.colorVar ?? "--primary"})`,
            }),
            el("div", { class: "min-w-0" }, [
              el("div", { class: "text-xs font-semibold text-[var(--ink)] truncate" }, [
                entry.repo.full_name,
              ]),
              el("div", { class: "text-xs text-[var(--muted)] truncate" }, [
                locale === "tr" ? entry.repo.desc_tr : entry.repo.desc_en,
              ]),
            ]),
          ]),
          el("span", { class: "font-mono text-xs tabular-nums text-[var(--muted)] shrink-0" }, [
            `★ ${formatCompact(entry.repo.stars)}`,
          ]),
        ];
      } else if (entry.type === "org") {
        inner = [
          el("div", { class: "min-w-0" }, [
            el("div", { class: "text-xs font-mono font-semibold text-[var(--ink)] truncate" }, [
              entry.org,
            ]),
            el("div", { class: "text-xs text-[var(--muted)]" }, [
              `${entry.count} ${t.reposLabel}`,
            ]),
          ]),
          el("span", { class: "text-xs text-[var(--primary)] shrink-0" }, [t.orgTag]),
        ];
      } else if (entry.type === "layer") {
        const lDef = LAYER_MAP.get(entry.layerId);
        inner = [
          el("div", { class: "flex items-center gap-2 min-w-0" }, [
            el("span", {
              class: "w-2.5 h-2.5 rounded-sm shrink-0",
              style: `background-color: var(${lDef?.colorVar ?? "--primary"})`,
            }),
            el("div", { class: "min-w-0" }, [
              el("div", { class: "text-xs font-semibold text-[var(--ink)] truncate" }, [
                entry.label,
              ]),
              el("div", { class: "text-xs text-[var(--muted)]" }, [
                `${entry.count} ${t.reposLabel}`,
              ]),
            ]),
          ]),
          el("span", { class: "text-xs text-[var(--primary)] shrink-0" }, [t.layerTag]),
        ];
      } else {
        inner = [
          el("div", { class: "flex items-center gap-2 min-w-0" }, [
            el(
              "span",
              {
                class:
                  "w-5 h-5 rounded-full bg-[var(--subtle)] border border-[var(--border)] flex items-center justify-center text-[10px] font-mono font-semibold shrink-0",
              },
              [initials(entry.builder.login)]
            ),
            el("div", { class: "min-w-0" }, [
              el("div", { class: "text-xs font-mono font-semibold text-[var(--ink)] truncate" }, [
                `@${entry.builder.login}`,
              ]),
              el("div", { class: "text-xs text-[var(--muted)]" }, [
                `${entry.builder.repos.length} ${t.reposLabel} · ${formatNumber(
                  entry.builder.commits,
                  locale
                )} ${t.commitsLabel}`,
              ]),
            ]),
          ]),
          el("span", { class: "text-xs text-[var(--primary)] shrink-0" }, [t.builderTag]),
        ];
      }

      const btn = el(
        "button",
        {
          type: "button",
          class: [
            "w-full text-left px-3 py-2 rounded-lg flex items-center justify-between gap-2 border-0 cursor-pointer transition-colors",
            sel ? "bg-[var(--subtle)]" : "bg-transparent hover:bg-[var(--subtle)]",
          ].join(" "),
        },
        inner
      );
      btn.addEventListener("click", () => activate(entry));
      resultsWrap.appendChild(btn);
    });
  }

  closeBtn.addEventListener("click", () => void closeTopLayer(dialog));
  input.addEventListener("input", () => {
    activeIdx = 0;
    renderResults();
  });
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      activeIdx = Math.min(items.length - 1, activeIdx + 1);
      renderResults();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      activeIdx = Math.max(0, activeIdx - 1);
      renderResults();
    } else if (e.key === "Enter" && items[activeIdx]) {
      e.preventDefault();
      activate(items[activeIdx]);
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
      activeIdx = 0;
      renderResults();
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
