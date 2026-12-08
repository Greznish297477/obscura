export type Platform = "material" | "fluent" | "liquid";

export interface PlatformInfo {
  platform: Platform;
  isMobile: boolean;
  prefersReducedMotion: boolean;
  supportsBackdrop: boolean;
  forced: boolean;
}

let info: PlatformInfo | null = null;

/**
 * Dev-переопределение через URL:
 *   ?platform=material|liquid|fluent
 *   ?mobile=1
 * В продакшене без параметров работает автоопределение по User-Agent.
 */
function overrides(): { platform?: Platform; mobile?: boolean } {
  if (typeof window === "undefined") return {};
  const params = new URLSearchParams(window.location.search);
  const p = params.get("platform");
  const m = params.get("mobile");
  return {
    platform: p === "material" || p === "liquid" || p === "fluent" ? p : undefined,
    mobile: m === "1" ? true : m === "0" ? false : undefined
  };
}

export function getPlatform(): PlatformInfo {
  if (info) return info;

  const ua = typeof navigator !== "undefined" ? navigator.userAgent.toLowerCase() : "";
  const isAndroid = /android/.test(ua);
  const isIOS = /iphone|ipad|ipod/.test(ua);
  const ov = overrides();

  const detected: Platform = isAndroid ? "material" : isIOS ? "liquid" : "fluent";
  const platform = ov.platform ?? detected;
  const isMobile = ov.mobile ?? (isAndroid || isIOS || /mobile/.test(ua));

  info = {
    platform,
    isMobile,
    prefersReducedMotion:
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    supportsBackdrop:
      typeof CSS !== "undefined" &&
      (CSS.supports("backdrop-filter", "blur(1px)") ||
        CSS.supports("-webkit-backdrop-filter", "blur(1px)")),
    forced: Boolean(ov.platform || ov.mobile !== undefined)
  };

  document.documentElement.setAttribute("data-platform", platform);
  document.documentElement.setAttribute("data-mobile", String(isMobile));
  return info;
}

export const prefersReducedMotion = () => getPlatform().prefersReducedMotion;
