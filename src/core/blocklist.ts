/**
 * Реальная классификация URL для блокировки.
 * Зеркалит список в Rust (src-tauri/src/privacy.rs) и дополняет категориями.
 * В Tauri-сборке главную проверку делает Rust через `privacy_check_url`;
 * здесь — локальный фолбэк для dev-браузера и мгновенной реакции UI.
 */

export type BlockCategory = "ads" | "trackers" | "fingerprint" | "cookies" | "malware";

export interface BlockVerdict {
  blocked: boolean;
  categories: BlockCategory[];
}

const RULES: { host: string; category: BlockCategory }[] = [
  // ads
  { host: "doubleclick.net", category: "ads" },
  { host: "googlesyndication.com", category: "ads" },
  { host: "adservice.google.com", category: "ads" },
  { host: "adnxs.com", category: "ads" },
  { host: "taboola.com", category: "ads" },
  { host: "outbrain.com", category: "ads" },
  { host: "criteo.com", category: "ads" },
  { host: "moatads.com", category: "ads" },
  { host: "zedo.com", category: "ads" },
  { host: "openx.net", category: "ads" },
  { host: "rubiconproject.com", category: "ads" },
  { host: "pubmatic.com", category: "ads" },
  { host: "casalemedia.com", category: "ads" },
  { host: "adform.net", category: "ads" },
  { host: "amazon-adsystem.com", category: "ads" },
  { host: "smartadserver.com", category: "ads" },
  { host: "yieldmo.com", category: "ads" },
  { host: "bidswitch.net", category: "ads" },
  { host: "sovrn.com", category: "ads" },
  { host: "indexww.com", category: "ads" },
  // trackers / analytics
  { host: "google-analytics.com", category: "trackers" },
  { host: "googletagmanager.com", category: "trackers" },
  { host: "connect.facebook.net", category: "trackers" },
  { host: "facebook.com/tr", category: "trackers" },
  { host: "scorecardresearch.com", category: "trackers" },
  { host: "quantserve.com", category: "trackers" },
  { host: "hotjar.com", category: "trackers" },
  { host: "mixpanel.com", category: "trackers" },
  { host: "segment.io", category: "trackers" },
  { host: "amplitude.com", category: "trackers" },
  { host: "newrelic.com", category: "trackers" },
  { host: "appsflyer.com", category: "trackers" },
  { host: "branch.io", category: "trackers" },
  { host: "matomo.org", category: "trackers" },
  { host: "mouseflow.com", category: "trackers" },
  { host: "fullstory.com", category: "trackers" },
  { host: "clarity.ms", category: "trackers" },
  { host: "clicktale.net", category: "trackers" },
  { host: "yandex.ru/metrika", category: "trackers" },
  { host: "mc.yandex.ru", category: "trackers" },
  { host: "vk.com/rtrg", category: "trackers" },
  { host: "top-fwz1.mail.ru", category: "trackers" },
  { host: "counter.yadro.ru", category: "trackers" },
  // fingerprint
  { host: "fpjs.io", category: "fingerprint" },
  { host: "fingerprintjs.com", category: "fingerprint" },
  // malware / phish (минимум, полный список через Safe Browsing позже)
  { host: "coin-hive.com", category: "malware" },
  { host: "coinhive.com", category: "malware" },
];

/** Нормализует host + path без схемы. */
function normalize(url: string): string {
  try {
    const u = new URL(url.includes("://") ? url : `https://${url}`);
    return (u.hostname + u.pathname).toLowerCase();
  } catch {
    return url.toLowerCase();
  }
}

export function classify(url: string): BlockVerdict {
  const target = normalize(url);
  const categories = new Set<BlockCategory>();
  for (const rule of RULES) {
    if (target === rule.host || target.endsWith(`.${rule.host}`) || target.startsWith(rule.host)) {
      categories.add(rule.category);
    }
  }
  return { blocked: categories.size > 0, categories: [...categories] };
}

export function isBlocked(url: string): boolean {
  return classify(url).blocked;
}

export const CATEGORY_LABEL: Record<BlockCategory, string> = {
  ads: "Реклама",
  trackers: "Трекеры",
  fingerprint: "Фингерпринт",
  cookies: "Cookies",
  malware: "Угроза"
};
