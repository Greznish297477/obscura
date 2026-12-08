import type { HistoryEntry } from "./history.svelte";

export interface DetectedBrowser {
  id: string;
  name: string;
  available: boolean;
}

export interface ImportResult {
  entries: HistoryEntry[];
  count: number;
}

/** Tauri-окружение? В обычном браузере (dev) нативных команд нет. */
export function isTauri(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

async function call<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  const { invoke } = await import("@tauri-apps/api/core");
  return invoke<T>(cmd, args);
}

export async function detectBrowsers(): Promise<DetectedBrowser[]> {
  if (!isTauri()) {
    return [
      { id: "chrome", name: "Google Chrome", available: false },
      { id: "edge", name: "Microsoft Edge", available: false },
      { id: "firefox", name: "Mozilla Firefox", available: false },
      { id: "brave", name: "Brave", available: false },
      { id: "vivaldi", name: "Vivaldi", available: false },
      { id: "opera", name: "Opera", available: false },
      { id: "yandex", name: "Яндекс Браузер", available: false }
    ];
  }
  try {
    return await call<DetectedBrowser[]>("import_detect_browsers");
  } catch {
    return [];
  }
}

export async function importHistory(source: string, limit = 500): Promise<ImportResult> {
  if (!isTauri()) {
    throw new Error("Импорт доступен только в приложении Obscura");
  }
  const raw = await call<{ entries: { url: string; title: string; ts: number }[]; count: number }>(
    "import_history_from",
    { source, limit }
  );

  const now = Date.now();
  const entries: HistoryEntry[] = raw.entries.map((e, i) => ({
    id: `imp-${now}-${i}-${Math.random().toString(36).slice(2, 7)}`,
    url: e.url,
    title: e.title || e.url,
    ts: e.ts,
    blocked: 0
  }));

  return { entries, count: raw.count };
}

export async function isDefaultBrowser(): Promise<boolean> {
  if (!isTauri()) return false;
  try {
    return await call<boolean>("default_browser_status");
  } catch {
    return false;
  }
}

export async function openDefaultAppsSettings(): Promise<void> {
  if (!isTauri()) return;
  try {
    await call<void>("open_default_apps");
  } catch {
    /* на Android недоступно */
  }
}
