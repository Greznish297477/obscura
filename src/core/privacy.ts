import { classify as localClassify, type BlockVerdict, type BlockCategory } from "./blocklist";

/** Tauri-окружение? */
export function isTauri(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

/**
 * Классификация URL для блокировки.
 * В Tauri — через Rust-движок (privacy_check_url), источник истины — Rust.
 * В обычном браузере (dev) — локальный список, идентичный Rust.
 */
export async function classifyUrl(url: string): Promise<BlockVerdict> {
  if (isTauri()) {
    try {
      const { invoke } = await import("@tauri-apps/api/core");
      const res = await invoke<{ blocked: boolean; categories: string[] }>(
        "privacy_check_url",
        { url }
      );
      return {
        blocked: res.blocked,
        categories: (res.categories ?? []) as BlockCategory[]
      };
    } catch (e) {
      console.warn("Rust classify failed, falling back to local:", e);
    }
  }
  return localClassify(url);
}

/** Статистика блокировок из Rust (в dev — null). */
export async function privacyStats(): Promise<{ blocked: number; checks: number } | null> {
  if (!isTauri()) return null;
  try {
    const { invoke } = await import("@tauri-apps/api/core");
    return await invoke<{ blocked: number; checks: number }>("privacy_stats");
  } catch {
    return null;
  }
}

/** Сброс счётчиков (Rust). */
export async function clearPrivacyStats(): Promise<void> {
  if (!isTauri()) return;
  try {
    const { invoke } = await import("@tauri-apps/api/core");
    await invoke("privacy_clear_stats");
  } catch {
    /* ignore */
  }
}
