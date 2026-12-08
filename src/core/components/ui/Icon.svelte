<script module lang="ts">
  export type IconName =
    | "eye"
    | "shield"
    | "settings"
    | "search"
    | "history"
    | "plus"
    | "close"
    | "back"
    | "forward"
    | "refresh"
    | "globe"
    | "lock"
    | "unlock"
    | "warning"
    | "sun"
    | "moon"
    | "palette"
    | "bolt"
    | "database"
    | "trash"
    | "download"
    | "check"
    | "chevron"
    | "home"
    | "star"
    | "fingerprint"
    | "cookie"
    | "dns"
    | "server"
    | "layers"
    | "sparkle";

  type El =
    | { t: "path"; d: string }
    | { t: "circle"; cx: number; cy: number; r: number }
    | { t: "line"; x1: number; y1: number; x2: number; y2: number }
    | { t: "rect"; x: number; y: number; w: number; h: number; rx: number };

  export const ICONS: Record<IconName, El[]> = {
    eye: [
      { t: "path", d: "M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" },
      { t: "circle", cx: 12, cy: 12, r: 3.2 }
    ],
    shield: [
      { t: "path", d: "M12 3 4.5 6v6c0 4.6 3.2 8 7.5 9 4.3-1 7.5-4.4 7.5-9V6L12 3Z" },
      { t: "path", d: "M9 12.2l2.1 2.1L15.2 10" }
    ],
    settings: [
      { t: "circle", cx: 12, cy: 12, r: 3 },
      { t: "path", d: "M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5 5l1.6 1.6M17.4 17.4 19 19M19 5l-1.6 1.6M6.6 17.4 5 19" }
    ],
    search: [
      { t: "circle", cx: 11, cy: 11, r: 6.5 },
      { t: "path", d: "M16 16l4.5 4.5" }
    ],
    history: [
      { t: "path", d: "M3.5 12a8.5 8.5 0 1 0 2.6-6.1" },
      { t: "path", d: "M3 4v4.2h4.2" },
      { t: "path", d: "M12 8v4.6l3 1.8" }
    ],
    plus: [{ t: "path", d: "M12 5v14M5 12h14" }],
    close: [{ t: "path", d: "M6 6l12 12M18 6 6 18" }],
    back: [{ t: "path", d: "M15 5l-7 7 7 7" }],
    forward: [{ t: "path", d: "M9 5l7 7-7 7" }],
    refresh: [
      { t: "path", d: "M20 12a8 8 0 1 1-2.4-5.7" },
      { t: "path", d: "M20 4v4.4h-4.4" }
    ],
    globe: [
      { t: "circle", cx: 12, cy: 12, r: 9 },
      { t: "path", d: "M3 12h18" },
      { t: "path", d: "M12 3c2.5 2.4 3.8 5.5 3.8 9S14.5 18.6 12 21c-2.5-2.4-3.8-5.5-3.8-9S9.5 5.4 12 3Z" }
    ],
    lock: [
      { t: "rect", x: 5, y: 10.5, w: 14, h: 9.5, rx: 2.5 },
      { t: "path", d: "M8 10.5V7.6a4 4 0 0 1 8 0v2.9" },
      { t: "circle", cx: 12, cy: 15.2, r: 1.4 }
    ],
    unlock: [
      { t: "rect", x: 5, y: 10.5, w: 14, h: 9.5, rx: 2.5 },
      { t: "path", d: "M8 10.5V7.6a4 4 0 0 1 7.4-2" }
    ],
    warning: [
      { t: "path", d: "M12 3.5 21 19.5H3L12 3.5Z" },
      { t: "path", d: "M12 9.5v4.4" },
      { t: "circle", cx: 12, cy: 16.6, r: 0.9 }
    ],
    sun: [
      { t: "circle", cx: 12, cy: 12, r: 4.2 },
      { t: "path", d: "M12 2.5v2.4M12 19.1v2.4M2.5 12h2.4M19.1 12h2.4M5.2 5.2l1.7 1.7M17.1 17.1l1.7 1.7M18.8 5.2l-1.7 1.7M6.9 17.1l-1.7 1.7" }
    ],
    moon: [{ t: "path", d: "M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" }],
    palette: [
      { t: "path", d: "M12 3a9 9 0 1 0 0 18c1.4 0 2.2-.9 2.2-2 0-1.6-1.6-1.7-1.6-3 0-1 .9-1.8 2.1-1.8H17a4 4 0 0 0 4-4C21 6 17 3 12 3Z" },
      { t: "circle", cx: 7.8, cy: 11.5, r: 1.1 },
      { t: "circle", cx: 10.2, cy: 7.6, r: 1.1 },
      { t: "circle", cx: 14.6, cy: 7.4, r: 1.1 }
    ],
    bolt: [{ t: "path", d: "M13.5 2.5 5 13.5h5.5L10 21.5 19 10h-5.7l.2-7.5Z" }],
    database: [
      { t: "path", d: "M4 6.5c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3Z" },
      { t: "path", d: "M4 6.5v11c0 1.7 3.6 3 8 3s8-1.3 8-3v-11" },
      { t: "path", d: "M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" }
    ],
    trash: [
      { t: "path", d: "M4.5 7h15" },
      { t: "path", d: "M9.5 7V5.2c0-.9.7-1.7 1.6-1.7h1.8c.9 0 1.6.8 1.6 1.7V7" },
      { t: "path", d: "M6.5 7l.9 12.2c.1 1 1 1.8 2 1.8h5.2c1 0 1.9-.8 2-1.8L17.5 7" },
      { t: "path", d: "M10 11v6M14 11v6" }
    ],
    download: [
      { t: "path", d: "M12 3.5v11" },
      { t: "path", d: "M8 11l4 4 4-4" },
      { t: "path", d: "M4.5 19.5h15" }
    ],
    check: [{ t: "path", d: "M5 12.5l4.5 4.5L19 7.5" }],
    chevron: [{ t: "path", d: "M9 5l7 7-7 7" }],
    home: [
      { t: "path", d: "M4 11.2 12 4l8 7.2" },
      { t: "path", d: "M6.2 10v9.5h11.6V10" }
    ],
    star: [{ t: "path", d: "M12 3.5l2.6 5.5 6 .8-4.4 4.2 1.1 6-5.3-3-5.3 3 1.1-6L3.4 9.8l6-.8L12 3.5Z" }],
    fingerprint: [
      { t: "path", d: "M6 8.5a7.5 7.5 0 0 1 12 6" },
      { t: "path", d: "M8.5 12a4.5 4.5 0 0 1 8 2.8" },
      { t: "path", d: "M11 15.5a2 2 0 0 1 3.2 1.6" },
      { t: "path", d: "M5.5 14.5v2M19 16v1.5" }
    ],
    cookie: [
      { t: "path", d: "M20.5 12.8A8.5 8.5 0 1 1 11.2 3.5a3.4 3.4 0 0 0 4 4 3.4 3.4 0 0 0 5.3 5.3Z" },
      { t: "circle", cx: 9, cy: 10, r: 1 },
      { t: "circle", cx: 12.5, cy: 15, r: 1 },
      { t: "circle", cx: 8, cy: 15.5, r: 0.9 }
    ],
    dns: [
      { t: "circle", cx: 12, cy: 12, r: 9 },
      { t: "path", d: "M3.2 9.2h17.6M3.2 14.8h17.6" },
      { t: "circle", cx: 12, cy: 12, r: 2.6 }
    ],
    server: [
      { t: "rect", x: 3.5, y: 4, w: 17, h: 6, rx: 2 },
      { t: "rect", x: 3.5, y: 14, w: 17, h: 6, rx: 2 },
      { t: "circle", cx: 7, cy: 7, r: 0.9 },
      { t: "circle", cx: 7, cy: 17, r: 0.9 }
    ],
    layers: [
      { t: "path", d: "M12 3.5 21 8l-9 4.5L3 8l9-4.5Z" },
      { t: "path", d: "M3.5 12.2 12 16.5l8.5-4.3" },
      { t: "path", d: "M3.5 16.4 12 20.7l8.5-4.3" }
    ],
    sparkle: [
      { t: "path", d: "M12 3.5l1.9 4.9 4.9 1.9-4.9 1.9L12 17.1l-1.9-4.9-4.9-1.9 4.9-1.9L12 3.5Z" },
      { t: "path", d: "M18.5 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8.8-2Z" }
    ]
  };
</script>

<script lang="ts">
  let {
    name,
    size = 20,
    stroke = 1.8,
    animate = true,
    spin = false,
    pulse = false,
    pop = false,
    class: cls = ""
  }: {
    name: IconName;
    size?: number;
    stroke?: number;
    animate?: boolean;
    spin?: boolean;
    pulse?: boolean;
    pop?: boolean;
    class?: string;
  } = $props();

  const shape = $derived(ICONS[name]);
</script>

<svg
  viewBox="0 0 24 24"
  width={size}
  height={size}
  class="icon {cls}"
  class:draw={animate}
  class:spin
  class:pulse
  class:pop
  fill="none"
  stroke="currentColor"
  stroke-width={stroke}
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
>
  {#each shape as el, i (i)}
    {#if el.t === "path"}
      <path d={el.d} style="--i:{Math.min(i, 6)}" />
    {:else if el.t === "circle"}
      <circle cx={el.cx} cy={el.cy} r={el.r} style="--i:{Math.min(i, 6)}" />
    {:else if el.t === "line"}
      <line x1={el.x1} y1={el.y1} x2={el.x2} y2={el.y2} style="--i:{Math.min(i, 6)}" />
    {:else if el.t === "rect"}
      <rect x={el.x} y={el.y} width={el.w} height={el.h} rx={el.rx} style="--i:{Math.min(i, 6)}" />
    {/if}
  {/each}
</svg>

<style>
  .icon {
    display: block;
    flex-shrink: 0;
    overflow: visible;
    transition: transform var(--motion-medium) var(--motion-ease-primary);
  }

  /* Отрисовка штрихом при появлении */
  .draw path,
  .draw circle,
  .draw line,
  .draw rect {
    stroke-dasharray: 120;
    stroke-dashoffset: 120;
    animation: draw 520ms var(--motion-ease-decelerate) forwards;
    animation-delay: calc(var(--i, 0) * 45ms);
  }
  :global(.no-motion) .draw path,
  :global(.no-motion) .draw circle,
  :global(.no-motion) .draw line,
  :global(.no-motion) .draw rect {
    stroke-dashoffset: 0;
    animation: none;
  }
  :global(.reduced-motion) .draw path {
    stroke-dashoffset: 0;
    animation: none;
  }

  @keyframes draw {
    to {
      stroke-dashoffset: 0;
    }
  }

  .spin {
    animation: spin 900ms linear infinite;
  }
  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }

  .pulse {
    animation: icon-pulse 1.8s var(--motion-ease-standard) infinite;
  }
  @keyframes icon-pulse {
    0%,
    100% {
      transform: scale(1);
      opacity: 1;
    }
    50% {
      transform: scale(1.08);
      opacity: 0.82;
    }
  }

  .pop {
    animation: icon-pop 340ms var(--motion-ease-spring);
  }
  @keyframes icon-pop {
    0% {
      transform: scale(0.7);
    }
    60% {
      transform: scale(1.12);
    }
    100% {
      transform: scale(1);
    }
  }

  /* Микро-анимации при наведении на контейнер-кнопку */
  :global(button:hover) > .icon,
  :global(.icon-host:hover) > .icon {
    transform: scale(1.08);
  }
  :global(button[title="Настройки"]:hover) > .icon {
    transform: rotate(60deg) scale(1.06);
  }
  :global(button[title="Обновить"]:hover) > .icon,
  :global(button[title="История"]:hover) > .icon {
    transform: rotate(-40deg) scale(1.08);
  }
  :global(button[title="Закрыть"]:hover) > .icon {
    transform: rotate(90deg) scale(1.06);
  }
</style>