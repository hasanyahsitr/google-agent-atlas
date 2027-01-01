import { beforeEach, describe, expect, it, vi } from "vitest";
import { clearExplored, getExploredSet, toggleExplored } from "./explored";

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(k: string) {
      return store.get(k) ?? null;
    },
    key(i: number) {
      return Array.from(store.keys())[i] ?? null;
    },
    removeItem(k: string) {
      store.delete(k);
    },
    setItem(k: string, v: string) {
      store.set(k, v);
    },
  };
}

describe("explored storage helper", () => {
  beforeEach(() => {
    vi.stubGlobal("localStorage", createMemoryStorage());
  });

  it("toggles explored repositories and persists cleanly", () => {
    expect(getExploredSet().size).toBe(0);
    const added = toggleExplored("google/adk-python");
    expect(added.has("google/adk-python")).toBe(true);
    expect(getExploredSet().has("google/adk-python")).toBe(true);

    const removed = toggleExplored("google/adk-python");
    expect(removed.has("google/adk-python")).toBe(false);
    expect(getExploredSet().size).toBe(0);
  });

  it("ignores corrupt JSON and clears stored state cleanly", () => {
    localStorage.setItem("atlas-explored", "{bad json");
    expect(getExploredSet().size).toBe(0);

    toggleExplored("google-gemini/gemini-cli");
    expect(getExploredSet().size).toBe(1);
    const cleared = clearExplored();
    expect(cleared.size).toBe(0);
    expect(getExploredSet().size).toBe(0);
  });
});
