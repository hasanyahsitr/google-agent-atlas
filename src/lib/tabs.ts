import type { ViewId } from "../types/atlas";

const VALID_VIEWS = new Set<ViewId>(["atlas", "stack", "builder", "pulse"]);

export function getInitialViewFromUrl(): ViewId {
  const params = new URLSearchParams(window.location.search);
  const raw = params.get("view") as ViewId | null;
  if (raw && VALID_VIEWS.has(raw)) return raw;
  return "atlas";
}

export function getInitialRepoFromUrl(): string | null {
  const params = new URLSearchParams(window.location.search);
  const repo = params.get("repo");
  return repo && repo.includes("/") ? repo : null;
}

export function getInitialSkillFromUrl(): { discipline: string | null; skill: string | null } {
  const params = new URLSearchParams(window.location.search);
  return {
    discipline: params.get("discipline"),
    skill: params.get("skill"),
  };
}

export function syncUrlState(
  view: ViewId,
  repo: string | null,
  mode: "push" | "replace" = "push"
): void {
  const url = new URL(window.location.href);
  if (view === "atlas") url.searchParams.delete("view");
  else url.searchParams.set("view", view);

  if (repo) {
    url.searchParams.set("repo", repo);
    url.searchParams.delete("discipline");
    url.searchParams.delete("skill");
  } else {
    url.searchParams.delete("repo");
  }

  const next = `${url.pathname}${url.search}${url.hash}`;
  const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (next !== current) {
    if (mode === "push") window.history.pushState(null, "", next);
    else window.history.replaceState(null, "", next);
  }
}

export function syncSkillUrlState(
  view: ViewId,
  disciplineId: string,
  skillId: string,
  mode: "push" | "replace" = "push"
): void {
  const url = new URL(window.location.href);
  if (view === "atlas") url.searchParams.delete("view");
  else url.searchParams.set("view", view);
  url.searchParams.delete("repo");
  url.searchParams.set("discipline", disciplineId);
  url.searchParams.set("skill", skillId);

  const next = `${url.pathname}${url.search}${url.hash}`;
  const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (next !== current) {
    if (mode === "push") window.history.pushState(null, "", next);
    else window.history.replaceState(null, "", next);
  }
}

export function bindAccessibleTabs(
  tabs: HTMLButtonElement[],
  panels: Record<ViewId, HTMLElement>,
  onSelect: (view: ViewId) => void
): { updateDom: (view: ViewId, focusTab?: boolean) => void } {
  const updateDom = (activeView: ViewId, focusTab = false) => {
    for (const tab of tabs) {
      const id = tab.dataset.view as ViewId;
      const isActive = id === activeView;
      tab.setAttribute("aria-selected", String(isActive));
      tab.tabIndex = isActive ? 0 : -1;
      if (isActive && focusTab) tab.focus();
    }

    for (const [key, panel] of Object.entries(panels) as [ViewId, HTMLElement][]) {
      if (key === activeView) {
        panel.removeAttribute("hidden");
        panel.tabIndex = 0;
      } else {
        panel.setAttribute("hidden", "until-found");
        panel.removeAttribute("tabindex");
      }
    }
  };

  tabs.forEach((tab, idx) => {
    tab.addEventListener("click", () => {
      onSelect(tab.dataset.view as ViewId);
    });
    tab.addEventListener("keydown", (e) => {
      let next = -1;
      if (e.key === "ArrowRight") next = (idx + 1) % tabs.length;
      else if (e.key === "ArrowLeft") next = (idx - 1 + tabs.length) % tabs.length;
      else if (e.key === "Home") next = 0;
      else if (e.key === "End") next = tabs.length - 1;
      if (next >= 0) {
        e.preventDefault();
        const view = tabs[next].dataset.view as ViewId;
        onSelect(view);
        tabs[next].focus();
      }
    });
  });

  for (const [key, panel] of Object.entries(panels) as [ViewId, HTMLElement][]) {
    panel.addEventListener("beforematch", () => onSelect(key));
  }

  return { updateDom };
}
