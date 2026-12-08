import { settings } from "./settings.svelte";

export interface HistoryEntry {
  id: string;
  url: string;
  title: string;
  ts: number;
  blocked: number;
}

const KEY = "obscura.history.v1";
const MAX_ENTRIES = 2000;

function read(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function trim(list: HistoryEntry[]): HistoryEntry[] {
  let out = list;
  const days = settings.history.retentionDays;
  if (days > 0) {
    const cutoff = Date.now() - days * 86_400_000;
    out = out.filter((e) => e.ts >= cutoff);
  }
  return out.slice(0, MAX_ENTRIES);
}

export const history = $state<{ items: HistoryEntry[] }>({ items: trim(read()) });

function persist(): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(history.items.slice(0, MAX_ENTRIES)));
  } catch {
    /* ignore */
  }
}

export function recordVisit(entry: Omit<HistoryEntry, "id" | "ts">): void {
  if (!settings.history.enabled) return;
  // не дублируем подряд одинаковый URL
  const last = history.items[0];
  if (last && last.url === entry.url && Date.now() - last.ts < 4000) return;

  const item: HistoryEntry = {
    ...entry,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    ts: Date.now()
  };
  history.items = trim([item, ...history.items]);
  persist();
}

export function removeEntry(id: string): void {
  history.items = history.items.filter((e) => e.id !== id);
  persist();
}

export function clearHistory(): void {
  history.items = [];
  persist();
}

/** Массовое добавление (импорт из другого браузера). Дедуп по url. */
export function importEntries(entries: HistoryEntry[]): number {
  const seen = new Set(history.items.map((e) => e.url));
  const fresh = entries.filter((e) => e.url && !seen.has(e.url));
  history.items = trim([...fresh, ...history.items].sort((a, b) => b.ts - a.ts));
  persist();
  return fresh.length;
}

export interface QuickSearch {
  query: string;
  ts: number;
}

const KEY_SEARCH = "obscura.searches.v1";
const MAX_SEARCHES = 24;

export function recordSearch(q: string): void {
  if (!q.trim()) return;
  const stored = readSearches();
  const filtered = stored.filter((s) => s.query !== q);
  const next = [{ query: q, ts: Date.now() }, ...filtered].slice(0, MAX_SEARCHES);
  try {
    localStorage.setItem(KEY_SEARCH, JSON.stringify(next));
  } catch {
    /* ignore */
  }
}

export function readSearches(): QuickSearch[] {
  try {
    const raw = localStorage.getItem(KEY_SEARCH);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function removeSearch(q: string): void {
  const next = readSearches().filter((s) => s.query !== q);
  try {
    localStorage.setItem(KEY_SEARCH, JSON.stringify(next));
  } catch {
    /* ignore */
  }
}

export function clearSearches(): void {
  try {
    localStorage.removeItem(KEY_SEARCH);
  } catch {
    /* ignore */
  }
}

export function searchHistory(query: string): HistoryEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) return history.items;
  return history.items.filter(
    (e) => e.url.toLowerCase().includes(q) || e.title.toLowerCase().includes(q)
  );
}

export function groupByDay(items: HistoryEntry[]): { label: string; items: HistoryEntry[] }[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const groups = new Map<string, HistoryEntry[]>();

  for (const item of items) {
    const d = new Date(item.ts);
    d.setHours(0, 0, 0, 0);
    const diff = Math.round((today.getTime() - d.getTime()) / 86_400_000);
    const label =
      diff <= 0 ? "Сегодня" : diff === 1 ? "Вчера" : d.toLocaleDateString("ru-RU", { day: "numeric", month: "long" });
    if (!groups.has(label)) groups.set(label, []);
    groups.get(label)!.push(item);
  }
  return [...groups.entries()].map(([label, items]) => ({ label, items }));
}

export function historySizeKb(): number {
  try {
    return Math.round(new Blob([JSON.stringify(history.items)]).size / 1024);
  } catch {
    return 0;
  }
}