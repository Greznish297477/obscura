export type ThemeChoice = "auto" | "light" | "dark";
export type PlatformChoice = "auto" | "fluent" | "material" | "liquid";
export type Speed = "slow" | "normal" | "fast";
export type Density = "comfortable" | "compact";
export type PrivacyPreset = "minimal" | "balanced" | "maximal" | "custom";
export type Doh = "off" | "cloudflare" | "quad9" | "mullvad" | "nextdns";
export type SearchEngine = "duckduckgo" | "brave" | "startpage" | "google" | "ecosia" | "yandex";
export type UpdateChannel = "stable" | "beta" | "nightly";
export type GradientTheme = "obscura" | "aurora" | "sunset" | "ocean" | "forest" | "mono";

export interface Settings {
  onboardingComplete: boolean;
  appearance: {
    theme: ThemeChoice;
    platformOverride: PlatformChoice;
    accent: string;
    radiusScale: number;
    animations: boolean;
    speed: Speed;
    density: Density;
    gradientBackground: boolean;
    gradientTheme: GradientTheme;
    gradientIntensity: number;
    alwaysShowAddressBar: boolean;
  };
  privacy: {
    preset: PrivacyPreset;
    blockAds: boolean;
    blockTrackers: boolean;
    blockFingerprint: boolean;
    blockThirdPartyCookies: boolean;
    blockWebRTC: boolean;
    httpsOnly: boolean;
    doh: Doh;
    dohCustom: string;
    referrer: "no-referrer" | "same-origin" | "strict-origin";
    prefetch: boolean;
    safeSearch: boolean;
  };
  search: {
    engine: SearchEngine;
    suggestions: boolean;
  };
  history: {
    enabled: boolean;
    retentionDays: number;
    recordSearch: boolean;
  };
  tabs: {
    restoreSession: boolean;
  };
  updates: {
    channel: UpdateChannel;
    autoCheck: boolean;
  };
  advanced: {
    hardwareAcceleration: boolean;
    telemetry: boolean;
    clearOnExit: boolean;
  };
}

export const PRESETS: Record<Exclude<PrivacyPreset, "custom">, Settings["privacy"]> = {
  minimal: {
    preset: "minimal",
    blockAds: false,
    blockTrackers: false,
    blockFingerprint: false,
    blockThirdPartyCookies: false,
    blockWebRTC: false,
    httpsOnly: false,
    doh: "off",
    dohCustom: "",
    referrer: "no-referrer",
    prefetch: true,
    safeSearch: false
  },
  balanced: {
    preset: "balanced",
    blockAds: true,
    blockTrackers: true,
    blockFingerprint: false,
    blockThirdPartyCookies: true,
    blockWebRTC: false,
    httpsOnly: true,
    doh: "cloudflare",
    dohCustom: "",
    referrer: "strict-origin",
    prefetch: false,
    safeSearch: false
  },
  maximal: {
    preset: "maximal",
    blockAds: true,
    blockTrackers: true,
    blockFingerprint: true,
    blockThirdPartyCookies: true,
    blockWebRTC: true,
    httpsOnly: true,
    doh: "mullvad",
    dohCustom: "",
    referrer: "no-referrer",
    prefetch: false,
    safeSearch: true
  }
};

export const SEARCH_ENGINES: Record<SearchEngine, { label: string; url: string }> = {
  duckduckgo: { label: "DuckDuckGo", url: "https://duckduckgo.com/?q=%s" },
  brave: { label: "Brave Search", url: "https://search.brave.com/search?q=%s" },
  startpage: { label: "Startpage", url: "https://www.startpage.com/sp/search?query=%s" },
  google: { label: "Google", url: "https://www.google.com/search?q=%s" },
  ecosia: { label: "Ecosia", url: "https://www.ecosia.org/search?q=%s" },
  yandex: { label: "Яндекс", url: "https://yandex.ru/search/?text=%s" }
};

export const DOH_LABELS: Record<Doh, string> = {
  off: "Выключен (системный DNS)",
  cloudflare: "Cloudflare (1.1.1.1)",
  quad9: "Quad9 (9.9.9.9)",
  mullvad: "Mullvad (нелогируемый)",
  nextdns: "NextDNS (свой ID)"
};

export function defaultSettings(): Settings {
  return {
    onboardingComplete: false,
    appearance: {
      theme: "auto",
      platformOverride: "auto",
      accent: "",
      radiusScale: 1,
      animations: true,
      speed: "normal",
      density: "comfortable",
      gradientBackground: true,
      gradientTheme: "obscura",
      gradientIntensity: 1,
      alwaysShowAddressBar: false
    },
    privacy: { ...PRESETS.balanced },
    search: { engine: "duckduckgo", suggestions: true },
    history: { enabled: true, retentionDays: 30, recordSearch: true },
    tabs: { restoreSession: true },
    updates: { channel: "stable", autoCheck: true },
    advanced: { hardwareAcceleration: true, telemetry: false, clearOnExit: false }
  };
}

const KEY = "obscura.settings.v1";

function deepMerge<T>(base: T, patch: unknown): T {
  if (typeof base !== "object" || base === null) return (patch ?? base) as T;
  if (typeof patch !== "object" || patch === null) return base;
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  for (const [k, v] of Object.entries(patch as Record<string, unknown>)) {
    const b = (base as Record<string, unknown>)[k];
    out[k] = typeof b === "object" && b !== null && !Array.isArray(b) ? deepMerge(b, v) : v;
  }
  return out as T;
}

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultSettings();
    return deepMerge(defaultSettings(), JSON.parse(raw));
  } catch {
    return defaultSettings();
  }
}

export function persistSettings(s: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* приватный режим / нет доступа к storage */
  }
}

export const settings = $state<Settings>(loadSettings());

export function applyPreset(preset: Exclude<PrivacyPreset, "custom">): void {
  settings.privacy = { ...PRESETS[preset] };
}

export function markCustom(): void {
  if (settings.privacy.preset !== "custom") settings.privacy.preset = "custom";
}

export function resetAll(): void {
  Object.assign(settings, defaultSettings(), { onboardingComplete: true });
}