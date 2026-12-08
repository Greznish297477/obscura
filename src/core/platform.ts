export type Platform = "material" | "fluent" | "liquid";

export interface PlatformInfo {
  platform: Platform;
  isMobile: boolean;
  prefersReducedMotion: boolean;
  supportsBackdrop: boolean;
}

let info: PlatformInfo | null = null;

export function getPlatform(): PlatformInfo {
  if (info) return info;

  const ua = navigator.userAgent.toLowerCase();
  const isAndroid = /android/.test(ua);
  const isIOS = /iphone|ipad|ipod/.test(ua);

  const platform: Platform = isAndroid ? "material" : isIOS ? "liquid" : "fluent";

  info = {
    platform,
    isMobile: isAndroid || isIOS || /mobile/.test(ua),
    prefersReducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    supportsBackdrop:
      CSS.supports("backdrop-filter", "blur(1px)") ||
      CSS.supports("-webkit-backdrop-filter", "blur(1px)")
  };

  document.documentElement.setAttribute("data-platform", platform);
  return info;
}

export const prefersReducedMotion = () => getPlatform().prefersReducedMotion;
