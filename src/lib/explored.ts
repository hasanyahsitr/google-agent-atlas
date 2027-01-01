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
