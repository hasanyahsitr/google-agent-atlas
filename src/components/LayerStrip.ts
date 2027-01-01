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

  function makePill(
    id: LayerId | "all",
    label: string,
    count: number,
    active: boolean,
    colorVar?: string
  ): HTMLButtonElement {
    const dot = colorVar
      ? el("span", {
          class: "w-2 h-2 rounded-full shrink-0",
          style: active ? "background-color: currentColor" : `background-color: var(${colorVar})`,
        })
      : null;

    const btn = el(
      "button",
      {
        type: "button",
        "aria-pressed": String(active),
        class: [
          "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border transition-colors cursor-pointer shrink-0",
          active
            ? "bg-[var(--primary)] text-[var(--primary-ink)] border-[var(--primary)]"
            : "bg-[var(--card)] text-[var(--ink)] border-[var(--border)] hover:border-[var(--primary)]",
        ].join(" "),
      },
      [dot, `${label} (${count})`]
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

      root.appendChild(makePill("all", t.allLayers, orgFilteredRepos.length, activeLayer === "all"));

      for (const layer of LAYERS) {
        const count = orgFilteredRepos.filter((r) => r.layer === layer.id).length;
        const label = locale === "tr" ? layer.label_tr : layer.label_en;
        root.appendChild(makePill(layer.id, label, count, activeLayer === layer.id, layer.colorVar));
      }
    },
  };
}
