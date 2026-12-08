import { prefersReducedMotion } from "./platform";

export interface AnimOptions {
  duration?: number;
  easing?: string;
  delay?: number;
  fill?: "none" | "forwards" | "backwards" | "both";
}

/** Только transform/opacity → композит на GPU, без reflow. */
export function animate(
  el: HTMLElement,
  keyframes: Keyframe[],
  opts: AnimOptions = {}
): Promise<void> {
  if (prefersReducedMotion() || !el.animate) {
    const last = keyframes[keyframes.length - 1];
    if (last) Object.assign(el.style, last as Record<string, string>);
    return Promise.resolve();
  }

  const anim = el.animate(keyframes, {
    duration: opts.duration ?? 200,
    easing: opts.easing ?? "cubic-bezier(0.2, 0, 0.38, 0.9)",
    delay: opts.delay ?? 0,
    fill: opts.fill ?? "forwards"
  });

  el.style.willChange = "transform, opacity";
  return anim.finished
    .catch(() => {})
    .then(() => {
      el.style.willChange = "auto";
    });
}

/** FLIP для layout-анимаций (табы, панели) — без магии, честный замер. */
export async function flip(
  el: HTMLElement,
  mutate: () => void,
  opts: AnimOptions = {}
): Promise<void> {
  const first = el.getBoundingClientRect();
  mutate();
  const last = el.getBoundingClientRect();

  const dx = first.left - last.left;
  const dy = first.top - last.top;
  const sx = last.width ? first.width / last.width : 1;
  const sy = last.height ? first.height / last.height : 1;

  if (!dx && !dy && sx === 1 && sy === 1) return;

  await animate(
    el,
    [
      { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})` },
      { transform: "translate(0, 0) scale(1, 1)" }
    ],
    opts
  );
}

/** Появление списка с задержкой. Ограничиваем 12 элементами — не тратим CPU. */
export function stagger(
  els: HTMLElement[],
  keyframes: Keyframe[],
  opts: AnimOptions & { step?: number } = {}
): Promise<void> {
  const step = opts.step ?? 30;
  const capped = els.slice(0, 12);
  return Promise.all(
    capped.map((el, i) =>
      animate(el, keyframes, { ...opts, delay: (opts.delay ?? 0) + i * step })
    )
  ).then(() => {});
}