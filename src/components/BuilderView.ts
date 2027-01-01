import { I18N, formatCompact, formatNumber } from "../data/i18n";
import type { AtlasIndex } from "../lib/atlas-index";
import { clearChildren, el } from "../lib/dom";
import {
  BUILDER_PRESETS,
  buildRecommendation,
  parseBuilderConfigFromUrl,
  serializeBuilderConfig,
  type BuilderConfig,
  type BuilderIntegration,
  type BuilderLang,
  type BuilderPattern,
} from "../lib/stack-builder";
import type { CatalogManifest, EcosystemId, Locale } from "../types/atlas";

export interface BuilderViewCallbacks {
  onOpenRepo: (fullName: string) => void;
  onOpenSkill: (disciplineId: string, skillId: string) => void;
  onAnnounce: (msg: string) => void;
}

export interface BuilderViewRefs {
  panel: HTMLElement;
  render: (locale: Locale) => void;
}

export function createBuilderView(
  index: AtlasIndex,
  manifest: CatalogManifest,
  callbacks: BuilderViewCallbacks
): BuilderViewRefs {
  let config: BuilderConfig = parseBuilderConfigFromUrl(
    typeof window !== "undefined" ? window.location.search : ""
  );
  let lastLocale: Locale = "en";

  const headingEl = el("h1", {
    class: "font-editorial text-[clamp(2rem,1.4rem+2.2vw,3.15rem)] text-[var(--ink)] m-0 leading-[1.03]",
  });
  const subtitleEl = el("p", { class: "text-xs sm:text-sm text-[var(--muted)] m-0 max-w-2xl" });
  const copyUrlBtn = el(
    "button",
    {
      type: "button",
      id: "builder-copy-url",
      class:
        "px-3.5 py-2 min-h-[2.25rem] rounded-[9px] border border-[var(--accent-border)] bg-[var(--accent-soft)] text-xs font-semibold text-[var(--accent)] cursor-pointer hover:opacity-90 shrink-0",
    },
    [I18N.en.builderCopyUrl]
  );

  const presetsWrap = el("div", { class: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5" });
  const controlsWrap = el("div", { class: "matte-card p-4 sm:p-5 space-y-4" });
  const outputWrap = el("div", { class: "grid grid-cols-1 lg:grid-cols-12 gap-4" });

  const panel = el(
    "section",
    {
      id: "panel-builder",
      role: "tabpanel",
      "aria-labelledby": "tab-builder",
      hidden: "until-found",
      class: "space-y-5 pt-2",
    },
    [
      el("div", { class: "flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]" }, [
        el("div", { class: "space-y-1 min-w-0" }, [headingEl, subtitleEl]),
        copyUrlBtn,
      ]),
      presetsWrap,
      controlsWrap,
      outputWrap,
    ]
  );

  function pillBtn(label: string, active: boolean, onClick: () => void): HTMLButtonElement {
    const b = el(
      "button",
      {
        type: "button",
        "aria-pressed": String(active),
        class: [
          "px-3 py-1.5 min-h-[2rem] rounded-full text-xs font-medium border cursor-pointer transition-colors whitespace-nowrap",
          active
            ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)] font-semibold"
            : "border-[var(--border)] bg-[var(--subtle)] text-[var(--mid)] hover:text-[var(--ink)] hover:border-[var(--accent-border)]",
        ].join(" "),
      },
      [label]
    );
    b.addEventListener("click", onClick);
    return b;
  }

  copyUrlBtn.addEventListener("click", () => {
    const t = I18N[lastLocale];
    const url = `${window.location.origin}${window.location.pathname}${serializeBuilderConfig(config)}`;
    if (!navigator.clipboard?.writeText) return;
    void navigator.clipboard.writeText(url).then(() => {
      copyUrlBtn.textContent = t.rdCopied;
      callbacks.onAnnounce(t.rdCopied);
      setTimeout(() => {
        copyUrlBtn.textContent = t.builderCopyUrl;
      }, 1500);
    });
  });

  function render(locale: Locale): void {
    lastLocale = locale;
    const t = I18N[locale];
    headingEl.textContent = t.builderHeading;
    subtitleEl.textContent = t.builderSubtitle;
    copyUrlBtn.textContent = t.builderCopyUrl;

    // 1. Starter Blueprints
    clearChildren(presetsWrap);
    for (const p of BUILDER_PRESETS) {
      const isActive = config.preset === p.id;
      const card = el(
        "button",
        {
          type: "button",
          class: [
            "text-left p-3.5 rounded-[12px] border cursor-pointer transition-colors space-y-1",
            isActive
              ? "border-[var(--accent)] bg-[var(--accent-soft)]"
              : "border-[var(--border)] bg-[var(--card)] hover:border-[var(--accent-border)]",
          ].join(" "),
        },
        [
          el("div", { class: "text-xs font-semibold text-[var(--ink)]" }, [
            locale === "tr" ? p.label_tr : p.label_en,
          ]),
          el("div", { class: "text-[11px] leading-snug text-[var(--muted)]" }, [
            locale === "tr" ? p.desc_tr : p.desc_en,
          ]),
        ]
      );
      card.addEventListener("click", () => {
        config = { ...p.config, preset: p.id, integrations: [...p.config.integrations] };
        render(locale);
      });
      presetsWrap.appendChild(card);
    }

    // 2. Pill Controls
    const ecoOpts: Array<[EcosystemId | "all", string]> = [
      ["all", t.allEcosystems],
      ["google", t.ecoGoogle],
      ["claude", t.ecoClaude],
      ["openai", t.ecoOpenai],
      ["open", t.ecoOpen],
    ];
    const langOpts: Array<[BuilderLang, string]> = [
      ["python", "Python"],
      ["typescript", "TypeScript"],
      ["go", "Go"],
    ];
    const patOpts: Array<[BuilderPattern, string]> =
      locale === "tr"
        ? [
            ["single", "Tekil Ajan"],
            ["multi", "Çoklu Ajan"],
            ["coding", "Kodlama Ajanı"],
            ["voice", "Canlı Ses"],
            ["local", "Yerel / Gizli"],
          ]
        : [
            ["single", "Single Agent"],
            ["multi", "Multi-Agent"],
            ["coding", "Coding Agent"],
            ["voice", "Voice Live"],
            ["local", "Local / Private"],
          ];
    const intOpts: Array<[BuilderIntegration, string]> = [
      ["mcp", "MCP"],
      ["workspace", "Workspace"],
      ["firebase", "Firebase"],
      ["cloud-run", "Cloud Run"],
      ["rag", "RAG"],
      ["evals", "Evals"],
    ];

    const row = (label: string, buttons: HTMLElement[]) =>
      el("div", { class: "flex flex-col sm:flex-row sm:items-center gap-2" }, [
        el("span", { class: "w-28 text-[11px] font-mono uppercase tracking-wider text-[var(--muted)] shrink-0" }, [
          label,
        ]),
        el("div", { class: "flex flex-wrap gap-1.5" }, buttons),
      ]);

    clearChildren(controlsWrap);
    controlsWrap.append(
      row(
        t.builderEcosystem,
        ecoOpts.map(([val, lbl]) =>
          pillBtn(lbl, config.ecosystem === val, () => {
            config = { ...config, preset: undefined, ecosystem: val };
            render(locale);
          })
        )
      ),
      row(
        t.builderLanguage,
        langOpts.map(([val, lbl]) =>
          pillBtn(lbl, config.lang === val, () => {
            config = { ...config, preset: undefined, lang: val };
            render(locale);
          })
        )
      ),
      row(
        t.builderPattern,
        patOpts.map(([val, lbl]) =>
          pillBtn(lbl, config.pattern === val, () => {
            config = { ...config, preset: undefined, pattern: val };
            render(locale);
          })
        )
      ),
      row(
        t.builderIntegrations,
        intOpts.map(([val, lbl]) =>
          pillBtn(lbl, config.integrations.includes(val), () => {
            const set = new Set(config.integrations);
            if (set.has(val)) set.delete(val);
            else set.add(val);
            config = { ...config, preset: undefined, integrations: Array.from(set) };
            render(locale);
          })
        )
      )
    );

    // 3. Output Recommendation
    const rec = buildRecommendation(config, index, manifest, locale);

    const copyCmdsBtn = el(
      "button",
      {
        type: "button",
        class:
          "px-2.5 py-1 text-[11px] font-mono rounded-md border border-[var(--border)] bg-transparent text-[var(--mid)] hover:text-[var(--ink)] cursor-pointer",
      },
      [t.rdCopy]
    );
    copyCmdsBtn.addEventListener("click", () => {
      if (!navigator.clipboard?.writeText) return;
      void navigator.clipboard.writeText(rec.quickstart).then(() => {
        copyCmdsBtn.textContent = t.rdCopied;
        callbacks.onAnnounce(t.rdCopied);
        setTimeout(() => {
          copyCmdsBtn.textContent = t.rdCopy;
        }, 1200);
      });
    });

    const toolsCol = el("div", { class: "lg:col-span-7 space-y-3" }, [
      el("h2", { class: "text-xs font-mono uppercase tracking-wider text-[var(--accent)] m-0" }, [
        t.builderRecommendedTools,
      ]),
      el(
        "div",
        { class: "grid grid-cols-1 sm:grid-cols-2 gap-2.5" },
        rec.tools.map((tool) => {
          const btn = el(
            "button",
            {
              type: "button",
              class:
                "text-left matte-card p-3.5 cursor-pointer hover:border-[var(--accent-border)] transition-colors space-y-1.5",
            },
            [
              el("div", { class: "flex items-center justify-between gap-2" }, [
                el("span", { class: "text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent)]" }, [
                  tool.ecosystem || "open",
                ]),
                el("span", { class: "text-[11px] font-mono text-[var(--muted)] tabular-nums" }, [
                  `★ ${formatCompact(tool.stars, locale)}`,
                ]),
              ]),
              el("div", { class: "text-xs font-semibold text-[var(--ink)] truncate" }, [tool.full_name]),
              el("div", { class: "text-[11px] text-[var(--mid)] line-clamp-2" }, [
                locale === "tr" ? tool.desc_tr : tool.desc_en,
              ]),
            ]
          );
          btn.addEventListener("click", () => callbacks.onOpenRepo(tool.full_name));
          return btn;
        })
      ),
      el("div", { class: "matte-card p-4 space-y-2.5" }, [
        el("div", { class: "flex items-center justify-between gap-2" }, [
          el("h3", { class: "text-xs font-mono uppercase tracking-wider text-[var(--muted)] m-0" }, [
            t.builderQuickstart,
          ]),
          copyCmdsBtn,
        ]),
        el(
          "pre",
          {
            class:
              "m-0 p-3 rounded-lg bg-[var(--bg)] border border-[var(--border-subtle)] text-xs font-mono text-[var(--accent)] overflow-x-auto leading-relaxed",
          },
          [rec.quickstart]
        ),
      ]),
    ]);

    const pathCol = el("div", { class: "lg:col-span-5 space-y-3" }, [
      el("h2", { class: "text-xs font-mono uppercase tracking-wider text-[var(--accent)] m-0" }, [
        t.builderLearningPath,
      ]),
      el(
        "div",
        { class: "space-y-2" },
        rec.skills.map((sk) => {
          const btn = el(
            "button",
            {
              type: "button",
              class:
                "w-full text-left matte-card px-3.5 py-3 cursor-pointer hover:border-[var(--accent-border)] transition-colors flex items-center justify-between gap-2",
            },
            [
              el("div", { class: "min-w-0" }, [
                el("div", { class: "text-xs font-semibold text-[var(--ink)] truncate" }, [
                  locale === "tr" ? sk.title_tr : sk.title_en,
                ]),
                el("div", { class: "text-[11px] text-[var(--muted)] truncate" }, [
                  `${formatNumber(sk.resource_count, locale)} ${t.resourcesUnit}`,
                ]),
              ]),
              el("span", { class: "text-xs font-mono text-[var(--accent)] shrink-0" }, ["→"]),
            ]
          );
          btn.addEventListener("click", () => callbacks.onOpenSkill(sk.discipline_id, sk.id));
          return btn;
        })
      ),
      el("div", { class: "matte-card p-4 space-y-2" }, [
        el("h3", { class: "text-xs font-mono uppercase tracking-wider text-[var(--muted)] m-0" }, [
          t.builderArchFlow,
        ]),
        el(
          "ol",
          { class: "m-0 pl-4 space-y-1.5 text-xs text-[var(--mid)]" },
          rec.flowSteps.map((step) => el("li", {}, [step]))
        ),
      ]),
    ]);

    clearChildren(outputWrap);
    outputWrap.append(toolsCol, pathCol);
  }

  return { panel, render };
}
