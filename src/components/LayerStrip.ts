import { I18N } from "../data/i18n";
import { LAYERS } from "../data/layers";
import { clearChildren, el } from "../lib/dom";
import type { LayerId, Locale, RepoRecord } from "../types/atlas";

export interface LayerStripRefs {
  root: HTMLElement;
  update: (state: {
    locale: Locale;
    activeLayer: LayerId | "all";
    orgFilteredRepos: RepoRecord[];
  }) => void;
}

export function createLayerStrip(onSelect: (layer: LayerId | "all") => void): LayerStripRefs {
  const root = el("nav", {
    id: "layer-strip",
    "aria-label": I18N.en.layerStripAria,
    class: "flex items-center gap-1.5 overflow-x-auto no-scrollbar whitespace-nowrap py-0.5",
  });

  function makeChip(
    id: LayerId | "all",
    label: string,
    count: number,
    active: boolean
  ): HTMLButtonElement {
    const btn = el(
      "button",
      {
        type: "button",
        "aria-pressed": String(active),
        class: [
          "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[9px] text-xs font-medium border transition-colors cursor-pointer shrink-0",
          active
            ? "bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent-border)]"
            : "bg-[var(--card)] text-[var(--mid)] border-[var(--border-subtle)] hover:text-[var(--ink)] hover:border-[var(--border)]",
        ].join(" "),
      },
      [el("span", {}, [label]), el("span", { class: "font-mono text-[11px] opacity-70" }, [String(count)])]
    );
    btn.addEventListener("click", () => onSelect(id));
    return btn;
  }

  return {
    root,
    update({ locale, activeLayer, orgFilteredRepos }) {
      const t = I18N[locale];
      root.setAttribute("aria-label", t.layerStripAria);
      clearChildren(root);

      root.appendChild(makeChip("all", t.allLayers, orgFilteredRepos.length, activeLayer === "all"));

      for (const layer of LAYERS) {
        const count = orgFilteredRepos.filter((r) => r.layer === layer.id).length;
        const label = locale === "tr" ? layer.short_tr : layer.short_en;
        root.appendChild(makeChip(layer.id, label, count, activeLayer === layer.id));
      }
    },
  };
}
