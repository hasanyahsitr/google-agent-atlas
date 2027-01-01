import { getCuratorNote } from "../data/field-notes";
import { I18N, formatNumber } from "../data/i18n";
import { LAYER_MAP } from "../data/layers";
import { getRepoMeta } from "../data/repo-meta";
import { safeGithubUrl, type AtlasIndex } from "../lib/atlas-index";
import { attachDialogLightDismiss, closeTopLayer } from "../lib/dialog";
import { clearChildren, el } from "../lib/dom";
import type { Locale, RepoRecord } from "../types/atlas";

export interface CompareModalRefs {
  dialog: HTMLDialogElement;
  open: (locale: Locale, leftName?: string, rightName?: string) => void;
  close: () => void;
  isOpen: () => boolean;
}

const COMPARE_PRESETS: Array<{ label: string; a: string; b: string }> = [
  { label: "Gemini CLI vs Claude Code", a: "google-gemini/gemini-cli", b: "anthropics/claude-code" },
  { label: "Claude Code vs OpenAI Codex", a: "anthropics/claude-code", b: "openai/codex" },
  { label: "ADK Python vs OpenAI Agents", a: "google/adk-python", b: "openai/openai-agents-python" },
  { label: "ADK Python vs Genkit", a: "google/adk-python", b: "genkit-ai/genkit" },
  { label: "MCP Toolbox vs MCP Servers", a: "googleapis/mcp-toolbox", b: "modelcontextprotocol/servers" },
];

export function createCompareModal(
  index: AtlasIndex,
  onAnnounce: (msg: string) => void
): CompareModalRefs {
  const titleEl = el("h2", { id: "compare-title", class: "text-base font-semibold text-[var(--ink)] m-0" });
  const subEl = el("p", { class: "text-xs text-[var(--muted)] m-0" });
  const closeBtn = el(
    "button",
    {
      type: "button",
      id: "compare-close-btn",
      class:
        "px-2.5 py-1 min-h-[2rem] text-xs font-mono rounded-lg border border-[var(--border)] bg-transparent text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer",
    },
    ["Esc"]
  );

  const presetsWrap = el("div", { class: "flex flex-wrap gap-1.5" });
  const leftSelect = el("select", {
    id: "compare-left",
    class: "w-full h-9 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--subtle)] text-xs text-[var(--ink)]",
  }) as HTMLSelectElement;
  const rightSelect = el("select", {
    id: "compare-right",
    class: "w-full h-9 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--subtle)] text-xs text-[var(--ink)]",
  }) as HTMLSelectElement;
  const leftLabel = el("label", { for: "compare-left", class: "text-[11px] font-mono text-[var(--muted)]" });
  const rightLabel = el("label", { for: "compare-right", class: "text-[11px] font-mono text-[var(--muted)]" });
  const tableWrap = el("div", { class: "overflow-x-auto" });

  const dialog = el(
    "dialog",
    {
      id: "compare-dialog",
      closedby: "any",
      "aria-labelledby": "compare-title",
      class: "p-0 w-[calc(100%-24px)] max-w-3xl max-h-[88vh] overflow-hidden",
    },
    [
      el("div", { class: "flex items-start justify-between gap-3 px-5 py-4 border-b border-[var(--border-subtle)]" }, [
        el("div", { class: "space-y-0.5" }, [titleEl, subEl]),
        closeBtn,
      ]),
      el("div", { class: "p-5 space-y-4 overflow-y-auto max-h-[calc(88vh-76px)]" }, [
        presetsWrap,
        el("div", { class: "grid grid-cols-1 sm:grid-cols-2 gap-3" }, [
          el("div", { class: "space-y-1" }, [leftLabel, leftSelect]),
          el("div", { class: "space-y-1" }, [rightLabel, rightSelect]),
        ]),
        tableWrap,
      ]),
    ]
  ) as HTMLDialogElement;

  attachDialogLightDismiss(dialog);

  let locale: Locale = "en";
  let leftName = "google-gemini/gemini-cli";
  let rightName = "anthropics/claude-code";

  function populateSelects(): void {
    const sorted = [...index.allTools].sort((a, b) => a.full_name.localeCompare(b.full_name, "en"));
    for (const sel of [leftSelect, rightSelect]) {
      clearChildren(sel);
      for (const tool of sorted) {
        sel.appendChild(
          el("option", { value: tool.full_name }, [
            `${tool.full_name} (${(tool.ecosystem || "open").toUpperCase()})`,
          ])
        );
      }
    }
    if (!index.toolMap.has(leftName)) leftName = sorted[0]?.full_name || "";
    if (!index.toolMap.has(rightName)) rightName = sorted[1]?.full_name || sorted[0]?.full_name || "";
    leftSelect.value = leftName;
    rightSelect.value = rightName;
  }

  function renderInstallCell(tool: RepoRecord): HTMLElement {
    const t = I18N[locale];
    const cmd = tool.install || getRepoMeta(tool.full_name).install;
    const btn = el(
      "button",
      {
        type: "button",
        class:
          "shrink-0 px-2 py-0.5 text-[10.5px] font-mono rounded border border-[var(--border)] bg-transparent text-[var(--mid)] hover:text-[var(--ink)] hover:border-[var(--accent-border)] cursor-pointer",
      },
      [t.rdCopy]
    );
    btn.addEventListener("click", () => {
      if (!navigator.clipboard?.writeText) return;
      void navigator.clipboard.writeText(cmd).then(() => {
        btn.textContent = t.rdCopied;
        onAnnounce(t.rdCopied);
        setTimeout(() => {
          btn.textContent = t.rdCopy;
        }, 1200);
      });
    });
    return el("div", { class: "flex items-center justify-between gap-2 min-w-0" }, [
      el("code", { class: "text-[11px] font-mono text-[var(--ink)] break-all" }, [cmd]),
      btn,
    ]);
  }

  function renderTable(): void {
    const t = I18N[locale];
    const a = index.toolMap.get(leftName);
    const b = index.toolMap.get(rightName);
    if (!a || !b) return;

    const noteA = getCuratorNote(a.full_name, a);
    const noteB = getCuratorNote(b.full_name, b);
    const lA = LAYER_MAP.get(a.layer);
    const lB = LAYER_MAP.get(b.layer);

    const row = (label: string, valA: string | Node, valB: string | Node) =>
      el("tr", { class: "border-b border-[var(--border-subtle)] align-top" }, [
        el("th", { scope: "row", class: "py-2.5 pr-3 text-left text-[11px] font-mono text-[var(--muted)] whitespace-nowrap" }, [label]),
        el("td", { class: "py-2.5 px-3 text-xs text-[var(--ink)]" }, [valA]),
        el("td", { class: "py-2.5 pl-3 text-xs text-[var(--ink)]" }, [valB]),
      ]);

    const linkCell = (tool: RepoRecord) =>
      el(
        "a",
        {
          href: safeGithubUrl(tool.url),
          target: "_blank",
          rel: "noopener noreferrer",
          class: "font-semibold text-[var(--accent)] hover:underline break-all",
        },
        [tool.full_name]
      );

    clearChildren(tableWrap);
    tableWrap.appendChild(
      el("table", { class: "w-full border-collapse table-fixed" }, [
        el("thead", {}, [
          el("tr", { class: "border-b border-[var(--border)]" }, [
            el("th", { scope: "col", class: "w-[115px] py-2 pr-3 text-left text-[11px] font-mono text-[var(--muted)]" }, [t.compareMetric]),
            el("th", { scope: "col", class: "py-2 px-3 text-left text-xs" }, [linkCell(a)]),
            el("th", { scope: "col", class: "py-2 pl-3 text-left text-xs" }, [linkCell(b)]),
          ]),
        ]),
        el("tbody", {}, [
          row(t.compareEcosystem, (a.ecosystem || "open").toUpperCase(), (b.ecosystem || "open").toUpperCase()),
          row(t.thLayer, lA ? (locale === "tr" ? lA.short_tr : lA.short_en) : a.layer, lB ? (locale === "tr" ? lB.short_tr : lB.short_en) : b.layer),
          row(t.thStars, formatNumber(a.stars, locale), formatNumber(b.stars, locale)),
          row(t.thForks, formatNumber(a.forks, locale), formatNumber(b.forks, locale)),
          row(t.thLang, a.lang, b.lang),
          row(t.compareLicense, a.license, b.license),
          row(t.thPush, a.pushed_at, b.pushed_at),
          row(t.compareInstall, renderInstallCell(a), renderInstallCell(b)),
          row(
            t.compareNote,
            noteA ? (locale === "tr" ? noteA.note_tr : noteA.note_en) : "—",
            noteB ? (locale === "tr" ? noteB.note_tr : noteB.note_en) : "—"
          ),
        ]),
      ])
    );
  }

  function renderPresets(): void {
    clearChildren(presetsWrap);
    for (const p of COMPARE_PRESETS) {
      if (!index.toolMap.has(p.a) || !index.toolMap.has(p.b)) continue;
      const active = leftName === p.a && rightName === p.b;
      const btn = el(
        "button",
        {
          type: "button",
          class: [
            "px-2.5 py-1 min-h-[1.85rem] rounded-full text-[11px] font-medium border cursor-pointer transition-colors",
            active
              ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
              : "border-[var(--border)] bg-[var(--subtle)] text-[var(--mid)] hover:text-[var(--ink)]",
          ].join(" "),
        },
        [p.label]
      );
      btn.addEventListener("click", () => {
        leftName = p.a;
        rightName = p.b;
        leftSelect.value = p.a;
        rightSelect.value = p.b;
        renderPresets();
        renderTable();
      });
      presetsWrap.appendChild(btn);
    }
  }

  leftSelect.addEventListener("change", () => {
    leftName = leftSelect.value;
    renderPresets();
    renderTable();
  });
  rightSelect.addEventListener("change", () => {
    rightName = rightSelect.value;
    renderPresets();
    renderTable();
  });
  closeBtn.addEventListener("click", () => void closeTopLayer(dialog));

  return {
    dialog,
    open(nextLocale, nextLeft, nextRight) {
      locale = nextLocale;
      const t = I18N[locale];
      if (nextLeft && index.toolMap.has(nextLeft)) {
        leftName = nextLeft;
        if (!nextRight) {
          rightName =
            nextLeft === "google-gemini/gemini-cli"
              ? "anthropics/claude-code"
              : nextLeft === "google/adk-python"
                ? "openai/openai-agents-python"
                : "google-gemini/gemini-cli";
        }
      }
      if (nextRight && index.toolMap.has(nextRight)) rightName = nextRight;

      titleEl.textContent = t.compareTitle;
      subEl.textContent = t.compareSubtitle;
      leftLabel.textContent = t.compareLeftLabel;
      rightLabel.textContent = t.compareRightLabel;
      closeBtn.setAttribute("aria-label", t.closeLabel);

      populateSelects();
      renderPresets();
      renderTable();
      dialog.removeAttribute("data-closing");
      if (!dialog.open) dialog.showModal();
    },
    close() {
      void closeTopLayer(dialog);
    },
    isOpen() {
      return dialog.open;
    },
  };
}
