import { getCuratorNote } from "../data/field-notes";
import { I18N, formatDelta, formatNumber } from "../data/i18n";
import { LAYER_MAP } from "../data/layers";
import type { AtlasIndex } from "../lib/atlas-index";
import { attachDialogLightDismiss, closeTopLayer } from "../lib/dialog";
import { clearChildren, el, svgIcon } from "../lib/dom";
import type { Locale } from "../types/atlas";

export interface RepoModalCallbacks {
  onPinBuilder: (login: string) => void;
  onClose: () => void;
}

export interface RepoModalRefs {
  dialog: HTMLDialogElement;
  open: (fullName: string, locale: Locale) => void;
  close: () => void;
  isOpen: () => boolean;
}

export function createRepoModal(
  index: AtlasIndex,
  callbacks: RepoModalCallbacks
): RepoModalRefs {
  const layerBadge = el("span", {
    class: "inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium border",
  });
  const officialBadge = el("span", {
    class:
      "inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-[var(--official-bg)] text-[var(--official)] border border-[var(--note-border)]",
  });
  const licenseSpan = el("span", { class: "text-xs font-mono text-[var(--muted)]" });
  const langSpan = el("span", { class: "text-xs font-mono text-[var(--muted)]" });
  const titleEl = el("h2", {
    id: "repo-dialog-title",
    class: "text-base font-semibold text-[var(--ink)] break-all m-0",
  });
  const closeBtn = el(
    "button",
    {
      type: "button",
      id: "repo-close-btn",
      class:
        "shrink-0 p-1.5 rounded-md border border-[var(--border)] bg-transparent text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer",
    },
    [
      svgIcon(
        "0 0 24 24",
        [{ d: "M18 6 6 18M6 6l12 12", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" }],
        "w-4 h-4"
      ),
    ]
  );

  const body = el("div", { class: "overflow-y-auto p-5 space-y-4" });

  const dialog = el(
    "dialog",
    {
      id: "repo-dialog",
      closedby: "any",
      "aria-labelledby": "repo-dialog-title",
      class: "rounded-xl p-0 w-[calc(100%-24px)] max-w-xl max-h-[86vh] shadow-2xl overflow-hidden",
    },
    [
      el(
        "div",
        {
          class:
            "flex items-start justify-between gap-3 px-5 py-4 border-b border-[var(--border-subtle)]",
        },
        [
          el("div", { class: "min-w-0 space-y-1.5" }, [
            el("div", { class: "flex flex-wrap items-center gap-1.5" }, [
              layerBadge,
              officialBadge,
              licenseSpan,
              langSpan,
            ]),
            titleEl,
          ]),
          closeBtn,
        ]
      ),
      body,
    ]
  ) as HTMLDialogElement;

  attachDialogLightDismiss(dialog);
  closeBtn.addEventListener("click", () => void closeTopLayer(dialog));
  dialog.addEventListener("close", () => callbacks.onClose());

  function statTile(value: string, label: string, sub?: string): HTMLElement {
    return el(
      "div",
      { class: "p-2.5 rounded-lg bg-[var(--subtle)] border border-[var(--border-subtle)]" },
      [
        el("div", { class: "font-mono text-sm font-semibold tabular-nums text-[var(--ink)]" }, [
          value,
        ]),
        el("div", { class: "text-xs text-[var(--muted)]" }, [label]),
        sub
          ? el("div", { class: "text-[11px] font-mono text-[var(--success)] mt-0.5" }, [sub])
          : null,
      ]
    );
  }

  function open(fullName: string, locale: Locale): void {
    const repo = index.repoMap.get(fullName);
    if (!repo) return;

    const t = I18N[locale];
    const lDef = LAYER_MAP.get(repo.layer);
    const layerColor = `var(${lDef?.colorVar ?? "--primary"})`;

    layerBadge.textContent = lDef ? (locale === "tr" ? lDef.label_tr : lDef.label_en) : repo.layer;
    layerBadge.style.color = layerColor;
    layerBadge.style.borderColor = layerColor;
    officialBadge.textContent = t.rdOfficial;
    licenseSpan.textContent = repo.license;
    langSpan.textContent = repo.lang;
    titleEl.textContent = repo.full_name;
    closeBtn.setAttribute("aria-label", t.closeLabel);

    clearChildren(body);

    const deltaSub =
      typeof repo.delta_stars_7d === "number" && repo.delta_stars_7d !== 0
        ? `${formatDelta(repo.delta_stars_7d, locale)} (7d)`
        : undefined;

    body.appendChild(
      el("div", { class: "grid grid-cols-2 sm:grid-cols-4 gap-2" }, [
        statTile(formatNumber(repo.stars, locale), t.rdStars, deltaSub),
        statTile(formatNumber(repo.forks, locale), t.rdForks),
        statTile(formatNumber(repo.issues, locale), t.rdIssues),
        statTile(repo.pushed_at, t.rdPush),
      ])
    );

    if (repo.latest_release) {
      body.appendChild(
        el(
          "div",
          {
            class:
              "flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[var(--subtle)] border border-[var(--border-subtle)] text-xs",
          },
          [
            el("div", { class: "flex items-center gap-2 min-w-0" }, [
              el("span", { class: "text-[var(--muted)]" }, [t.rdLatestRelease]),
              el("span", { class: "font-mono font-semibold text-[var(--ink)] truncate" }, [
                repo.latest_release.tag,
              ]),
              el("span", { class: "font-mono text-[var(--muted)]" }, [
                repo.latest_release.published_at,
              ]),
            ]),
            el(
              "a",
              {
                href: repo.latest_release.url,
                target: "_blank",
                rel: "noopener noreferrer",
                class: "text-[var(--primary)] font-medium hover:underline shrink-0",
              },
              [t.rdOpenRelease]
            ),
          ]
        )
      );
    }

    body.appendChild(
      el("div", { class: "space-y-1.5" }, [
        el("p", { class: "text-sm leading-relaxed text-[var(--ink)] m-0" }, [
          locale === "tr" ? repo.desc_tr : repo.desc_en,
        ]),
        el("p", { class: "text-xs leading-relaxed text-[var(--muted)] m-0" }, [
          locale === "tr" ? repo.desc_en : repo.desc_tr,
        ]),
      ])
    );

    const note = getCuratorNote(repo.full_name);
    if (note) {
      body.appendChild(
        el(
          "div",
          {
            class:
              "p-3.5 rounded-lg border border-[var(--note-border)] bg-[var(--note-bg)] space-y-1.5",
          },
          [
            el("div", { class: "flex items-center justify-between gap-2 text-xs" }, [
              el("h3", { class: "text-xs font-semibold text-[var(--primary)] m-0" }, [
                t.rdNoteHeading,
              ]),
              el("span", { class: "font-mono text-[11px] text-[var(--muted)]" }, [
                locale === "tr" ? note.tag_tr : note.tag_en,
              ]),
            ]),
            el("p", { class: "text-xs sm:text-sm leading-relaxed text-[var(--ink)] m-0" }, [
              locale === "tr" ? note.note_tr : note.note_en,
            ]),
          ]
        )
      );
    }

    // Contributors
    if (repo.contributors.length > 0) {
      body.appendChild(
        el("div", { class: "space-y-2" }, [
          el(
            "h3",
            { class: "text-xs font-semibold uppercase tracking-wider text-[var(--muted)] m-0" },
            [t.rdContribs]
          ),
          el(
            "div",
            { class: "flex flex-wrap gap-1.5" },
            repo.contributors.map((c) => {
              const isBuilder = index.builderMap.has(c.login);
              if (isBuilder) {
                const btn = el(
                  "button",
                  {
                    type: "button",
                    class:
                      "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono border border-[var(--border)] bg-[var(--subtle)] text-[var(--ink)] hover:border-[var(--primary)] cursor-pointer",
                  },
                  [`@${c.login} · ${formatNumber(c.commits, locale)}`]
                );
                btn.addEventListener("click", () => {
                  void closeTopLayer(dialog);
                  callbacks.onPinBuilder(c.login);
                });
                return btn;
              }
              return el(
                "span",
                {
                  class:
                    "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono border border-[var(--border)] bg-[var(--subtle)] text-[var(--muted)]",
                },
                [`@${c.login} · ${formatNumber(c.commits, locale)}`]
              );
            })
          ),
        ])
      );
    }

    // Ensemble Connections
    const peers = Array.from(index.archAdj.get(repo.full_name) ?? []);
    if (peers.length > 0) {
      body.appendChild(
        el("div", { class: "space-y-2" }, [
          el(
            "h3",
            { class: "text-xs font-semibold uppercase tracking-wider text-[var(--muted)] m-0" },
            [t.rdLinks]
          ),
          el(
            "div",
            { class: "flex flex-wrap gap-1.5" },
            peers.map((pid) => {
              const pr = index.repoMap.get(pid);
              if (!pr) return null;
              const pLayer = LAYER_MAP.get(pr.layer);
              const btn = el(
                "button",
                {
                  type: "button",
                  class:
                    "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs border border-[var(--border)] bg-[var(--subtle)] text-[var(--ink)] hover:border-[var(--primary)] cursor-pointer",
                },
                [
                  el("span", {
                    class: "w-2 h-2 rounded-full shrink-0",
                    style: `background-color: var(${pLayer?.colorVar ?? "--primary"})`,
                  }),
                  pr.name,
                ]
              );
              btn.addEventListener("click", () => open(pid, locale));
              return btn;
            })
          ),
        ])
      );
    }

    // Clone Command
    const cloneCmd = `gh repo clone ${repo.full_name}`;
    const copyBtn = el(
      "button",
      {
        type: "button",
        class:
          "shrink-0 px-2.5 py-1 text-xs font-medium rounded border border-[var(--border)] bg-[var(--card)] text-[var(--ink)] hover:border-[var(--primary)] cursor-pointer",
      },
      [t.rdCopy]
    );
    copyBtn.addEventListener("click", () => {
      navigator.clipboard
        ?.writeText(cloneCmd)
        .then(() => {
          copyBtn.textContent = t.rdCopied;
          setTimeout(() => {
            copyBtn.textContent = t.rdCopy;
          }, 1500);
        })
        .catch(() => {
          copyBtn.textContent = t.rdCopied;
        });
    });
    body.appendChild(
      el(
        "div",
        {
          class:
            "flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[var(--subtle)] border border-[var(--border-subtle)]",
        },
        [el("code", { class: "text-xs font-mono text-[var(--ink)] truncate" }, [cloneCmd]), copyBtn]
      )
    );

    // Primary GitHub Action
    body.appendChild(
      el("div", { class: "flex items-center justify-end gap-2 pt-1" }, [
        el(
          "a",
          {
            href: repo.url,
            target: "_blank",
            rel: "noopener noreferrer",
            class:
              "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[var(--primary)] text-[var(--primary-ink)] hover:opacity-90 transition-opacity",
          },
          [
            t.rdOpenGh,
            svgIcon(
              "0 0 24 24",
              [
                {
                  d: "M7 17 17 7M9 7h8v8",
                  stroke: "currentColor",
                  strokeWidth: 2,
                  strokeLinecap: "round",
                  strokeLinejoin: "round",
                },
              ],
              "w-3.5 h-3.5"
            ),
          ]
        ),
      ])
    );

    if (!dialog.open) dialog.showModal();
  }

  return {
    dialog,
    open,
    close: () => void closeTopLayer(dialog),
    isOpen: () => dialog.open,
  };
}
