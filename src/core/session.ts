/**
 * Сохранение/восстановление сессии вкладок.
 * Хранит открытые вкладки и активную — при запуске можно вернуть как было.
 */
export interface SessionTab {
  url: string;
  title: string;
  pinned?: boolean;
}

export interface Session {
  tabs: SessionTab[];
  activeIndex: number;
  savedAt: number;
}

const KEY = "obscura.session.v1";

export function saveSession(tabs: SessionTab[], activeIndex: number): void {
  try {
    const session: Session = { tabs, activeIndex, savedAt: Date.now() };
    localStorage.setItem(KEY, JSON.stringify(session));
  } catch {
    /* приватный режим */
  }
}

export function loadSession(): Session | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as Session;
    if (!Array.isArray(s.tabs)) return null;
    return s;
  } catch {
    return null;
  }
}

export function clearSession(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

/** Есть ли что восстанавливать (хотя бы одна вкладка с URL). */
export function hasRestorableSession(): boolean {
  const s = loadSession();
  return !!s && s.tabs.some((t) => t.url);
}
