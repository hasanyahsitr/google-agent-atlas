const STORAGE_KEY = "atlas-explored";

export function getExploredSet(): Set<string> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    if (Array.isArray(arr)) {
      return new Set(arr.filter((v): v is string => typeof v === "string"));
    }
  } catch {
    // Ignore storage access errors
  }
  return new Set();
}

export function toggleExplored(fullName: string): Set<string> {
  const next = getExploredSet();
  if (next.has(fullName)) next.delete(fullName);
  else next.add(fullName);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(next)));
  } catch {
    // Ignore storage write errors
  }
  return next;
}

export function markExploredBatch(fullNames: string[]): Set<string> {
  const next = getExploredSet();
  const allDone = fullNames.length > 0 && fullNames.every((n) => next.has(n));
  if (allDone) {
    for (const n of fullNames) next.delete(n);
  } else {
    for (const n of fullNames) next.add(n);
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(next)));
  } catch {
    // Ignore storage write errors
  }
  return next;
}

export function clearExplored(): Set<string> {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage write errors
  }
  return new Set();
}

export function subscribeExploredChanges(onChange: (next: Set<string>) => void): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY || e.key === null) {
      onChange(getExploredSet());
    }
  };
  window.addEventListener("storage", onStorage);
  return () => window.removeEventListener("storage", onStorage);
}
