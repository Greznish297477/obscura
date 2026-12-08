<script lang="ts">
  const COLORS = {
    idle: "#00d4aa",
    loading: "#0088ff",
    secure: "#00d4aa",
    warning: "#ffb800"
  } as const;

  type LogoState = keyof typeof COLORS;

  let { size = 28, state = "idle" }: { size?: number; state?: LogoState } = $props();

  let accent = $derived(COLORS[state]);
  let loading = $derived(state === "loading");
</script>

<svg viewBox="0 0 512 512" width={size} height={size} role="img" aria-label="Obscura">
  <circle cx="256" cy="256" r="240" fill="#0a0a0f" stroke={accent} stroke-width="6" stroke-opacity="0.35" />
  <circle cx="256" cy="256" r="180" fill="none" stroke={accent} stroke-width="10" stroke-opacity="0.85">
    {#if loading}
      <animate attributeName="stroke-dasharray" values="0 1130;565 565;0 1130" dur="1.4s" repeatCount="indefinite" />
    {/if}
  </circle>
  <circle cx="256" cy="256" r="140" fill={accent} opacity="0.08" />
  <circle cx="256" cy="256" r="96" fill="#000" />
  <g stroke={accent} fill="none" stroke-linecap="round" stroke-linejoin="round" opacity="0.85">
    <path d="M256 196 C241 196 231 206 231 221 C231 236 246 251 256 266 C266 251 281 236 281 221 C281 206 271 196 256 196 Z" stroke-width="7" />
    <path d="M256 238 L256 268" stroke-width="5" />
    <circle cx="256" cy="278" r="5" fill={accent} stroke="none" />
  </g>
  <ellipse cx="200" cy="200" rx="26" ry="17" fill="#fff" opacity="0.18" transform="rotate(-30 200 200)" />
</svg>