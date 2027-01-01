import { I18N, daysSince, formatCompact, formatNumber } from "../data/i18n";
import { LAYERS, LAYER_MAP } from "../data/layers";
import { filterRepos, type AtlasIndex } from "../lib/atlas-index";
import { clearChildren, el, initials } from "../lib/dom";
import { getCanvasPalette } from "../lib/theme";
import type { BuilderSummary, ChordMode, LayerId, Locale, RepoRecord } from "../types/atlas";

interface RepoPos {
  repo: RepoRecord;
  x: number;
  y: number;
  rad: number;
  nodeR: number;
  color: string;
}

interface BuilderPos {
  builder: BuilderSummary;
  x: number;
  y: number;
  rad: number;
  nodeR: number;
}

export interface AtlasViewState {
  locale: Locale;
  layer: LayerId | "all";
  org: string | "all";
  chordMode: ChordMode;
  pinnedBuilder: string | null;
}

export interface AtlasViewCallbacks {
  onOpenRepo: (fullName: string) => void;
  onPinBuilder: (login: string | null) => void;
  onCycleChordMode: () => void;
  onShowTooltip: (x: number, y: number, content: Node[]) => void;
  onHideTooltip: () => void;
}

export interface AtlasViewRefs {
  panel: HTMLElement;
  render: (state: AtlasViewState) => void;
  redraw: () => void;
}

export function createAtlasView(index: AtlasIndex, callbacks: AtlasViewCallbacks): AtlasViewRefs {
  const hintSpan = el("span", { class: "text-[var(--muted)] truncate" });
  const modeBtn = el("button", {
    type: "button",
    id: "toggle-chord-mode",
    class:
      "px-2.5 py-1 text-xs font-medium rounded-md border border-[var(--border)] bg-[var(--subtle)] text-[var(--ink)] hover:border-[var(--primary)] cursor-pointer transition-colors",
  });
  const clearPinBtn = el("button", {
    type: "button",
    id: "clear-pin-btn",
    hidden: true,
    class:
      "px-2.5 py-1 text-xs font-medium rounded-md border border-[var(--primary)] text-[var(--primary)] bg-transparent hover:bg-[var(--official-bg)] cursor-pointer transition-colors",
  });

  modeBtn.addEventListener("click", callbacks.onCycleChordMode);
  clearPinBtn.addEventListener("click", () => callbacks.onPinBuilder(null));

  const legendLeft = el("span", {});
  const legendRight = el("span", {});
  const pinnedBadge = el("div", {
    id: "pinned-badge",
    hidden: true,
    class:
      "absolute right-4 bottom-3 text-xs font-mono px-2.5 py-1 rounded-full bg-[var(--card)] border border-[var(--primary)] text-[var(--ink)] pointer-events-none shadow-sm",
  });

  const canvas = el("canvas", {
    id: "ensemble-canvas",
    class: "block w-full h-full cursor-pointer",
    role: "img",
    "aria-label":
      "Radial ensemble map linking top human contributors on the left arc to official Google agent repositories across 5 architectural layers on the right arc.",
  }) as HTMLCanvasElement;

  const canvasWrap = el(
    "div",
    {
      id: "ensemble-canvas-wrap",
      class: "relative w-full h-[300px] sm:h-[560px] lg:h-[720px] atlas-canvas-surface",
    },
    [
      canvas,
      el(
        "div",
        {
          class:
            "hidden sm:flex items-center gap-4 absolute left-4 bottom-3 text-xs text-[var(--muted)] pointer-events-none",
        },
        [
          el("span", { class: "inline-flex items-center gap-1.5" }, [
            el("span", { class: "inline-block w-2.5 h-2.5 rounded-full border border-[var(--ink)]" }),
            legendLeft,
          ]),
          el("span", { class: "inline-flex items-center gap-1.5" }, [
            el("span", { class: "inline-block w-2.5 h-2.5 rounded-full bg-[var(--primary)]" }),
            legendRight,
          ]),
        ]
      ),
      pinnedBadge,
    ]
  );

  const mobileList = el("div", {
    id: "mobile-atlas-list",
    class: "sm:hidden border-t border-[var(--border-subtle)] divide-y divide-[var(--border-subtle)]",
  });

  const card = el(
    "div",
    { class: "bg-[var(--card)] border border-[var(--border)] rounded-xl overflow-hidden" },
    [
      el(
        "div",
        {
          class:
            "flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-2 border-b border-[var(--border-subtle)] text-xs",
        },
        [
          el("div", { class: "flex items-center gap-2 min-w-0" }, [hintSpan]),
          el("div", { class: "flex items-center gap-2 shrink-0" }, [modeBtn, clearPinBtn]),
        ]
      ),
      canvasWrap,
      mobileList,
    ]
  );

  const panel = el(
    "section",
    {
      id: "panel-atlas",
      role: "tabpanel",
      "aria-labelledby": "tab-atlas",
      tabindex: "0",
    },
    [card]
  );

  let currentState: AtlasViewState | null = null;
  let hoverNode: { type: "repo" | "builder"; id: string } | null = null;
  let geomRepos: RepoPos[] = [];
  let geomBuilders: BuilderPos[] = [];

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
    const tiny = W < 520;
    const compact = W < 900;
    const cx = W / 2;
    const cy = H / 2;

    // Reserve horizontal and vertical clearance for full radial repo & @builder labels
    const labelMargin = tiny ? 24 : compact ? 115 : Math.min(215, Math.max(165, W * 0.17));
    const verticalMargin = tiny ? 22 : compact ? 105 : 148;
    const R = Math.max(76, Math.min(W / 2 - labelMargin, H / 2 - verticalMargin));

    const pal = getCanvasPalette();
    ctx.clearRect(0, 0, W, H);

    // Concentric editorial rings
    ctx.save();
    [0.24, 0.48, 0.74, 1.0].forEach((f, i) => {
      ctx.beginPath();
      ctx.arc(cx, cy, R * f, 0, Math.PI * 2);
      ctx.strokeStyle = pal.ring;
      ctx.lineWidth = i === 3 ? 1 : 0.75;
      ctx.setLineDash(i === 1 ? [2, 4] : []);
      ctx.stroke();
    });
    ctx.setLineDash([]);
    ctx.restore();

    const { locale, layer: activeLayer, org: activeOrg, chordMode, pinnedBuilder } = currentState;
    const reposAll = index.dataset.repos;
    const inFilter = (repo: RepoRecord) =>
      (activeLayer === "all" || repo.layer === activeLayer) &&
      (activeOrg === "all" || repo.org === activeOrg);

    // Right arc: repos grouped into 5 layers (-104° to +104°)
    const startDeg = -104;
    const endDeg = 104;
    const gapDeg = 3.6;
    const totalGap = gapDeg * (LAYERS.length - 1);
    const availDeg = endDeg - startDeg - totalGap;
    geomRepos = [];
    const repoPosMap = new Map<string, RepoPos>();

    let cursor = startDeg;
    for (const layer of LAYERS) {
      const group = reposAll
        .filter((r) => r.layer === layer.id)
        .sort((a, b) => b.stars - a.stars);
      if (group.length === 0) continue;
      const span = availDeg * (group.length / reposAll.length);
      const lColor = pal.layerColors[layer.id] ?? pal.primary;
      const arcStart = (cursor * Math.PI) / 180;
      const arcEnd = ((cursor + span) * Math.PI) / 180;
      const anyActive = group.some(inFilter);

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, R + 6, arcStart, arcEnd);
      ctx.strokeStyle = lColor;
      ctx.globalAlpha = anyActive ? 0.9 : 0.2;
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      ctx.stroke();
      ctx.restore();

      group.forEach((repo, i) => {
        const deg =
          group.length === 1
            ? cursor + span / 2
            : cursor + (i + 0.5) * (span / group.length);
        const rad = (deg * Math.PI) / 180;
        const x = cx + Math.cos(rad) * R;
        const y = cy + Math.sin(rad) * R;
        const nodeR = Math.max(3.2, Math.min(8.2, Math.log10(Math.max(repo.stars, 10)) * 1.6));
        const pos: RepoPos = { repo, x, y, rad, nodeR, color: lColor };
        geomRepos.push(pos);
        repoPosMap.set(repo.full_name, pos);
      });

      cursor += span + gapDeg;
    }

    // Left arc: top human builders (124° to 236°)
    const bStart = 124;
    const bEnd = 236;
    geomBuilders = [];
    const bStep = index.topBuilders.length ? (bEnd - bStart) / index.topBuilders.length : 1;
    index.topBuilders.forEach((builder, i) => {
      const deg = bStart + (i + 0.5) * bStep;
      const rad = (deg * Math.PI) / 180;
      const x = cx + Math.cos(rad) * R;
      const y = cy + Math.sin(rad) * R;
      geomBuilders.push({ builder, x, y, rad, nodeR: tiny ? 6.5 : 9.5 });
    });

    const focus =
      hoverNode ?? (pinnedBuilder ? { type: "builder" as const, id: pinnedBuilder } : null);
    const hasFocus = focus !== null;
    const activeRepos = new Set<string>();
    const activeBuilders = new Set<string>();

    if (focus?.type === "repo") {
      activeRepos.add(focus.id);
      index.archAdj.get(focus.id)?.forEach((n) => activeRepos.add(n));
      for (const b of index.topBuilders) {
        if (b.repos.includes(focus.id)) activeBuilders.add(b.login);
      }
    } else if (focus?.type === "builder") {
      activeBuilders.add(focus.id);
      index.builderMap.get(focus.id)?.repos.forEach((id) => activeRepos.add(id));
    }

    // 1) Cross-layer architecture chords
    if (chordMode === "both" || chordMode === "arch") {
      for (const [aId, bId] of index.dataset.ensemble_links) {
        const a = repoPosMap.get(aId);
        const b = repoPosMap.get(bId);
        if (!a || !b) continue;
        const bothFiltered = inFilter(a.repo) && inFilter(b.repo);
        const isHl = focus?.type === "repo" && (aId === focus.id || bId === focus.id);
        const ctrlX = cx + (a.x + b.x - 2 * cx) * 0.1;
        const ctrlY = cy + (a.y + b.y - 2 * cy) * 0.1;

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.quadraticCurveTo(ctrlX, ctrlY, b.x, b.y);
        if (hasFocus) {
          ctx.strokeStyle = isHl ? a.color : pal.dimChord;
          ctx.globalAlpha = isHl ? 0.9 : 0.4;
          ctx.lineWidth = isHl ? 2.1 : 0.65;
        } else if (bothFiltered) {
          ctx.strokeStyle = a.color;
          ctx.globalAlpha = pal.dark ? 0.28 : 0.24;
          ctx.lineWidth = 1.1;
        } else {
          ctx.strokeStyle = pal.dimChord;
          ctx.globalAlpha = 0.35;
          ctx.lineWidth = 0.6;
        }
        ctx.stroke();
        ctx.restore();
      }
    }

    // 2) Builder -> Repo chords
    if (chordMode === "both" || chordMode === "contrib") {
      for (const bp of geomBuilders) {
        for (const rId of bp.builder.repos) {
          const rp = repoPosMap.get(rId);
          if (!rp) continue;
          const isHl =
            (focus?.type === "builder" && bp.builder.login === focus.id) ||
            (focus?.type === "repo" && rId === focus.id);

          ctx.save();
          ctx.beginPath();
          ctx.moveTo(bp.x, bp.y);
          ctx.quadraticCurveTo(cx, cy, rp.x, rp.y);
          if (hasFocus) {
            ctx.strokeStyle = isHl ? rp.color : pal.dimChord;
            ctx.globalAlpha = isHl ? 0.92 : 0.3;
            ctx.lineWidth = isHl ? 2.1 : 0.55;
          } else if (inFilter(rp.repo)) {
            ctx.strokeStyle = rp.color;
            ctx.globalAlpha = pal.dark ? 0.22 : 0.16;
            ctx.lineWidth = 0.95;
          } else {
            ctx.strokeStyle = pal.dimChord;
            ctx.globalAlpha = 0.22;
            ctx.lineWidth = 0.5;
          }
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    // 3) Draw Repo Nodes & radial labels
    const topLabelIds = new Set(
      [...reposAll]
        .sort((a, b) => b.stars - a.stars)
        .slice(0, 12)
        .map((r) => r.full_name)
    );
    const maxLabelLen = compact ? 14 : 18;

    for (const rp of geomRepos) {
      const matched = inFilter(rp.repo);
      const isPrimary = focus?.type === "repo" && focus.id === rp.repo.full_name;
      const isConnected = hasFocus && activeRepos.has(rp.repo.full_name);
      const bright = hasFocus ? isConnected : matched;

      ctx.save();
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, isPrimary ? rp.nodeR + 2.5 : rp.nodeR, 0, Math.PI * 2);
      ctx.fillStyle = bright ? rp.color : pal.border;
      ctx.globalAlpha = bright ? 1 : 0.35;
      ctx.fill();
      if (isPrimary || isConnected) {
        ctx.lineWidth = isPrimary ? 2.4 : 1.2;
        ctx.strokeStyle = pal.ink;
        ctx.stroke();
      }
      ctx.restore();

      const showLabel = tiny
        ? isPrimary
        : compact
          ? isPrimary || isConnected || (!hasFocus && topLabelIds.has(rp.repo.full_name) && matched)
          : true;

      if (showLabel) {
        const lx = cx + Math.cos(rp.rad) * (R + 15);
        const ly = cy + Math.sin(rp.rad) * (R + 15);
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(rp.rad);
        ctx.font = `${isPrimary || isConnected ? "600 " : "400 "}12px ui-sans-serif, system-ui, -apple-system, sans-serif`;
        ctx.textBaseline = "middle";
        ctx.textAlign = "left";
        ctx.fillStyle = bright ? pal.ink : pal.dimText;
        ctx.globalAlpha = isPrimary ? 1 : bright ? (hasFocus ? 0.96 : 0.88) : 0.35;
        const label =
          rp.repo.name.length > maxLabelLen
            ? `${rp.repo.name.slice(0, maxLabelLen - 1)}…`
            : rp.repo.name;
        ctx.fillText(label, 0, 0);
        ctx.restore();
      }
    }

    // 4) Draw Left Arc Human Builders
    for (const bp of geomBuilders) {
      const b = bp.builder;
      const isPrimary = focus?.type === "builder" && focus.id === b.login;
      const isConnected = hasFocus && activeBuilders.has(b.login);
      const matched = b.repos.some((id) => {
        const repo = index.repoMap.get(id);
        return repo ? inFilter(repo) : false;
      });
      const bright = hasFocus ? isConnected : matched;
      const firstRepo = index.repoMap.get(b.repos[0]);
      const ringColor = firstRepo ? pal.layerColors[firstRepo.layer] ?? pal.primary : pal.primary;

      ctx.save();
      ctx.beginPath();
      ctx.arc(bp.x, bp.y, isPrimary ? bp.nodeR + 2 : bp.nodeR, 0, Math.PI * 2);
      ctx.fillStyle = isPrimary ? ringColor : pal.subtle;
      ctx.globalAlpha = bright ? 1 : 0.32;
      ctx.fill();
      ctx.lineWidth = isPrimary ? 2.2 : 1.5;
      ctx.strokeStyle = bright ? ringColor : pal.border;
      ctx.stroke();

      if (!tiny) {
        ctx.font = "600 9.5px ui-monospace, SFMono-Regular, Menlo, monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = isPrimary ? (pal.dark ? "#0b111b" : "#ffffff") : pal.ink;
        ctx.fillText(initials(b.login), bp.x, bp.y + 0.5);
      }
      ctx.restore();

      if (!tiny && (!compact || isPrimary || isConnected)) {
        const lx = cx + Math.cos(bp.rad) * (R + 18);
        const ly = cy + Math.sin(bp.rad) * (R + 18);
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(bp.rad + Math.PI);
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        ctx.font = `${isPrimary || isConnected ? "600 " : "400 "}12px ui-monospace, SFMono-Regular, Menlo, monospace`;
        ctx.fillStyle = bright ? pal.ink : pal.dimText;
        ctx.globalAlpha = isPrimary ? 1 : bright ? 0.88 : 0.32;
        const handle = b.login.length > 16 ? `@${b.login.slice(0, 15)}…` : `@${b.login}`;
        ctx.fillText(handle, 0, 0);
        ctx.restore();
      }
    }

    // 5) Center Hub Sparkle + Live Telemetry
    const t = I18N[locale];
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(42, R * 0.24), 0, Math.PI * 2);
    ctx.fillStyle = pal.card;
    ctx.fill();
    ctx.strokeStyle = pal.border;
    ctx.lineWidth = 1;
    ctx.stroke();

    const sr = tiny ? 9 : 13;
    const sy = cy - (tiny ? 11 : 14);
    ctx.beginPath();
    ctx.moveTo(cx, sy - sr);
    ctx.quadraticCurveTo(cx + sr * 0.14, sy - sr * 0.14, cx + sr, sy);
    ctx.quadraticCurveTo(cx + sr * 0.14, sy + sr * 0.14, cx, sy + sr);
    ctx.quadraticCurveTo(cx - sr * 0.14, sy + sr * 0.14, cx - sr, sy);
    ctx.quadraticCurveTo(cx - sr * 0.14, sy - sr * 0.14, cx, sy - sr);
    ctx.closePath();
    const focusedRepo = focus?.type === "repo" ? index.repoMap.get(focus.id) : null;
    ctx.fillStyle = focusedRepo ? pal.layerColors[focusedRepo.layer] ?? pal.primary : pal.primary;
    ctx.fill();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    if (focusedRepo) {
      ctx.font = "600 12px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.fillStyle = pal.ink;
      ctx.fillText(`★ ${formatCompact(focusedRepo.stars)}`, cx, cy + 12);
      ctx.font = "400 11px ui-sans-serif, system-ui, sans-serif";
      ctx.fillStyle = pal.muted;
      const layerDef = LAYER_MAP.get(focusedRepo.layer);
      ctx.fillText(layerDef ? (locale === "tr" ? layerDef.short_tr : layerDef.short_en) : "", cx, cy + 28);
    } else if (focus?.type === "builder") {
      const b = index.builderMap.get(focus.id);
      if (b) {
        ctx.font = "600 12px ui-monospace, SFMono-Regular, Menlo, monospace";
        ctx.fillStyle = pal.ink;
        ctx.fillText(`${b.repos.length} ${t.reposLabel}`, cx, cy + 12);
        ctx.font = "400 11px ui-sans-serif, system-ui, sans-serif";
        ctx.fillStyle = pal.muted;
        ctx.fillText(`${formatNumber(b.commits, locale)} ${t.commitsLabel}`, cx, cy + 28);
      }
    } else {
      const filtered = filterRepos(reposAll, activeLayer, activeOrg);
      const layerCount = new Set(filtered.map((r) => r.layer)).size;
      ctx.font = "600 12px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.fillStyle = pal.ink;
      ctx.fillText(`${filtered.length} ${t.reposUpper}`, cx, cy + 12);
      ctx.font = "400 11px ui-sans-serif, system-ui, sans-serif";
      ctx.fillStyle = pal.muted;
      ctx.fillText(`${layerCount} ${t.layersLabel}`, cx, cy + 28);
    }
    ctx.restore();
  }

  function hitTest(clientX: number, clientY: number) {
    const rect = canvas.getBoundingClientRect();
    const mx = clientX - rect.left;
    const my = clientY - rect.top;
    let best: { type: "repo"; repo: RepoRecord } | { type: "builder"; builder: BuilderSummary } | null = null;
    let bestD = 18;
    for (const rp of geomRepos) {
      const d = Math.hypot(mx - rp.x, my - rp.y);
      if (d < Math.max(rp.nodeR + 6, 13) && d < bestD) {
        bestD = d;
        best = { type: "repo", repo: rp.repo };
      }
    }
    for (const bp of geomBuilders) {
      const d = Math.hypot(mx - bp.x, my - bp.y);
      if (d < bp.nodeR + 6 && d < bestD) {
        bestD = d;
        best = { type: "builder", builder: bp.builder };
      }
    }
    return best;
  }

  canvas.addEventListener("mousemove", (e) => {
    if (!currentState) return;
    const hit = hitTest(e.clientX, e.clientY);
    const nextId = hit ? (hit.type === "repo" ? hit.repo.full_name : hit.builder.login) : null;
    const changed = (hit?.type ?? null) !== (hoverNode?.type ?? null) || nextId !== (hoverNode?.id ?? null);
    hoverNode = hit && nextId ? { type: hit.type, id: nextId } : null;
    if (changed) draw();

    const t = I18N[currentState.locale];
    if (hit?.type === "repo") {
      const r = hit.repo;
      const lDef = LAYER_MAP.get(r.layer);
      const lLbl = lDef ? (currentState.locale === "tr" ? lDef.label_tr : lDef.label_en) : r.layer;
      const desc = currentState.locale === "tr" ? r.desc_tr : r.desc_en;
      callbacks.onShowTooltip(e.clientX, e.clientY, [
        el("div", { class: "font-semibold break-all" }, [r.full_name]),
        el("div", { class: "text-[var(--muted)] mt-0.5" }, [`${lLbl} · ${r.lang}`]),
        el("div", { class: "mt-1 leading-snug" }, [desc]),
        el("div", { class: "font-mono tabular-nums mt-1.5 text-[var(--muted)]" }, [
          `★ ${formatNumber(r.stars, currentState.locale)} · ⑂ ${formatNumber(r.forks, currentState.locale)} · ${t.daysAgo(
            daysSince(r.pushed_at, index.dataset.snapshot_date)
          )}`,
        ]),
      ]);
    } else if (hit?.type === "builder") {
      const b = hit.builder;
      callbacks.onShowTooltip(e.clientX, e.clientY, [
        el("div", { class: "font-mono font-semibold" }, [`@${b.login}`]),
        el("div", { class: "text-[var(--muted)] mt-0.5" }, [
          `${b.repos.length} ${t.reposLabel} · ${formatNumber(b.commits, currentState.locale)} ${t.commitsLabel}`,
        ]),
        el("div", { class: "mt-1 font-mono text-[var(--muted)]" }, [
          b.repos.map((x) => x.split("/")[1]).join(", "),
        ]),
      ]);
    } else {
      callbacks.onHideTooltip();
    }
  });

  canvas.addEventListener("mouseleave", () => {
    hoverNode = null;
    callbacks.onHideTooltip();
    draw();
  });

  canvas.addEventListener("click", (e) => {
    const hit = hitTest(e.clientX, e.clientY);
    if (hit?.type === "repo") {
      callbacks.onOpenRepo(hit.repo.full_name);
    } else if (hit?.type === "builder") {
      const next = currentState?.pinnedBuilder === hit.builder.login ? null : hit.builder.login;
      callbacks.onPinBuilder(next);
    } else if (currentState?.pinnedBuilder) {
      callbacks.onPinBuilder(null);
    }
  });

  function renderMobileList(state: AtlasViewState): void {
    clearChildren(mobileList);
    const t = I18N[state.locale];

    // Pinnable builders strip on mobile
    const builderHeader = el(
      "div",
      { class: "px-3 py-2 text-xs font-semibold uppercase tracking-wider text-[var(--muted)] bg-[var(--subtle)]" },
      [t.mobileBuildersHeading]
    );
    const builderStrip = el(
      "div",
      { class: "flex items-center gap-1.5 px-3 py-2 overflow-x-auto no-scrollbar" },
      index.topBuilders.slice(0, 12).map((b) => {
        const pinned = state.pinnedBuilder === b.login;
        const btn = el(
          "button",
          {
            type: "button",
            "aria-pressed": String(pinned),
            class: [
              "px-2.5 py-1 rounded-full text-xs font-mono border shrink-0 cursor-pointer",
              pinned
                ? "bg-[var(--primary)] text-[var(--primary-ink)] border-[var(--primary)]"
                : "bg-[var(--card)] text-[var(--ink)] border-[var(--border)]",
            ].join(" "),
          },
          [`@${b.login}`]
        );
        btn.addEventListener("click", () => callbacks.onPinBuilder(pinned ? null : b.login));
        return btn;
      })
    );

    const repoHeader = el(
      "div",
      { class: "px-3 py-2 text-xs font-semibold uppercase tracking-wider text-[var(--muted)] bg-[var(--subtle)]" },
      [t.mobileReposHeading]
    );

    const filtered = filterRepos(index.dataset.repos, state.layer, state.org).sort(
      (a, b) => b.stars - a.stars
    );

    const listBody = el(
      "div",
      { class: "divide-y divide-[var(--border-subtle)] max-h-[320px] overflow-y-auto" },
      filtered.map((r) => {
        const lDef = LAYER_MAP.get(r.layer);
        const btn = el(
          "button",
          {
            type: "button",
            class:
              "w-full text-left px-3 py-2.5 flex items-center justify-between gap-2 bg-transparent border-0 hover:bg-[var(--subtle)] cursor-pointer",
          },
          [
            el("div", { class: "min-w-0 flex items-center gap-2" }, [
              el("span", {
                class: "w-2 h-2 rounded-full shrink-0",
                style: `background-color: var(${lDef?.colorVar ?? "--primary"})`,
              }),
              el("div", { class: "min-w-0" }, [
                el("div", { class: "text-xs font-semibold text-[var(--ink)] truncate" }, [r.name]),
                el("div", { class: "text-xs text-[var(--muted)] truncate" }, [`${r.org} · ${r.lang}`]),
              ]),
            ]),
            el("span", { class: "font-mono text-xs tabular-nums text-[var(--muted)] shrink-0" }, [
              `★ ${formatCompact(r.stars)}`,
            ]),
          ]
        );
        btn.addEventListener("click", () => callbacks.onOpenRepo(r.full_name));
        return btn;
      })
    );

    mobileList.append(builderHeader, builderStrip, repoHeader, listBody);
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
      hintSpan.textContent = t.ensembleHint;
      modeBtn.textContent = t.chordModes[state.chordMode];
      clearPinBtn.textContent = t.clearPin;
      legendLeft.textContent = t.legendLeft;
      legendRight.textContent = t.legendRight;

      if (state.pinnedBuilder) {
        clearPinBtn.hidden = false;
        pinnedBadge.hidden = false;
        pinnedBadge.textContent = `${t.pinnedContrib} @${state.pinnedBuilder}`;
      } else {
        clearPinBtn.hidden = true;
        pinnedBadge.hidden = true;
      }

      renderMobileList(state);
      requestAnimationFrame(draw);
    },
    redraw: draw,
  };
}
