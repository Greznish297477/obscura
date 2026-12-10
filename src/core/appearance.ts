import type { Platform } from "./platform";
import { settings, type GradientTheme } from "./settings.svelte";

const SPEEDS = { slow: 1.6, normal: 1, fast: 0.6 } as const;
const BASE = { fast: 120, medium: 200, slow: 350 };

let mediaDark: MediaQueryList | null = null;

export function systemPrefersDark(): boolean {
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export function resolvedTheme(): "light" | "dark" {
  const t = settings.appearance.theme;
  if (t === "auto") return systemPrefersDark() ? "dark" : "light";
  return t;
}

/** Ставит data-* атрибуты и инлайн-переменные. Вызывается при каждом изменении настроек. */
export function applyAppearance(platform: Platform): void {
  const root = document.documentElement;
  root.setAttribute("data-platform", platform);
  root.setAttribute("data-theme", resolvedTheme());
  root.classList.toggle("density-compact", settings.appearance.density === "compact");
  root.classList.toggle("no-motion", !settings.appearance.animations);

  // градиентная тема фона (Zen-стиль)
  const gradientOn = settings.appearance.gradientBackground && resolvedTheme() === "dark";
  document.body.classList.toggle("gradient-anim", gradientOn);
  if (gradientOn) {
    const parts = (GRADIENTS[settings.appearance.gradientTheme] ?? GRADIENTS.obscura).split(",");
    const [g1 = "#0a0a0f", g2 = "#101c20", g3 = "#0d1321"] = parts;
    root.style.setProperty("--g1", g1.trim());
    root.style.setProperty("--g2", g2.trim());
    root.style.setProperty("--g3", g3.trim());
  }

  // ускорение/замедление анимаций
  const k = SPEEDS[settings.appearance.speed];
  root.style.setProperty("--motion-fast", `${Math.round(BASE.fast * k)}ms`);
  root.style.setProperty("--motion-medium", `${Math.round(BASE.medium * k)}ms`);
  root.style.setProperty("--motion-slow", `${Math.round(BASE.slow * k)}ms`);

  // масштаб радиусов
  const scale = settings.appearance.radiusScale;
  const mark = platform === "material" ? 1.6 : platform === "liquid" ? 1.35 : 1;
  const set = (name: string, px: number) =>
    root.style.setProperty(name, `${Math.round(px * scale * mark)}px`);
  set("--radius-s", 8);
  set("--radius-m", 12);
  set("--radius-l", 16);
  set("--radius-xl", 24);

  // акцент
  const accent = settings.appearance.accent.trim();
  if (accent) {
    root.style.setProperty("--color-primary", accent);
    root.style.setProperty("--accent-user", accent);
  } else {
    root.style.removeProperty("--color-primary");
    root.style.removeProperty("--accent-user");
  }
}

/** Следит за системной темой, если выбран режим auto. */
export function watchSystemTheme(onChange: () => void): () => void {
  if (!mediaDark) mediaDark = window.matchMedia("(prefers-color-scheme: dark)");
  const handler = () => {
    if (settings.appearance.theme === "auto") onChange();
  };
  mediaDark.addEventListener("change", handler);
  return () => mediaDark?.removeEventListener("change", handler);
}

export const ACCENTS: { label: string; value: string }[] = [
  { label: "Obscura Teal", value: "" },
  { label: "Blue", value: "#0a84ff" },
  { label: "Violet", value: "#7c4dff" },
  { label: "Emerald", value: "#00b894" },
  { label: "Amber", value: "#e17055" },
  { label: "Rose", value: "#e84393" },
  { label: "Graphite", value: "#5b6470" }
];

/** Градиентные темы в стиле Zen. */
export const GRADIENTS: Record<GradientTheme, string> = {
  obscura: "#0a0a0f,#101c20,#0d1321",
  aurora: "#0f2027,#203a43,#2c5364",
  sunset: "#2c1b3d,#4a2c6a,#7c3aed",
  ocean: "#011627,#093f68,#00b4d8",
  forest: "#0b1f1a,#14432c,#2d6a4f",
  mono: "#16161a,#232329,#0f0f12"
};