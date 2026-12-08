<script lang="ts">
  import Icon from "../../core/components/ui/Icon.svelte";
  import ObscuraLogo from "../../core/components/ObscuraLogo.svelte";
  import type { QuickSearch } from "../../core/history.svelte";

  let {
    recent = [] as QuickSearch[],
    onsubmit = (_q: string) => {},
    onremove = (_q: string) => {},
    engineLabel = "DuckDuckGo",
    logoState = "idle" as "idle" | "secure" | "loading" | "warning"
  }: {
    recent?: QuickSearch[];
    onsubmit?: (q: string) => void;
    onremove?: (q: string) => void;
    engineLabel?: string;
    logoState?: "idle" | "secure" | "loading" | "warning";
  } = $props();

  let query = $state("");
  let focused = $state(false);
  let input: HTMLInputElement | undefined = $state();
  let rootEl: HTMLElement | undefined = $state();

  const shown = $derived(recent.slice(0, 8));

  // Zen-стиль: всё, что не похоже на URL, сразу уходит в поиск
  const looksLikeUrl = (s: string) =>
    /^[a-z]+:\/\//i.test(s) || (/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(s) && !s.includes(" "));

  function submit() {
    const q = query.trim();
    if (!q) return;
    onsubmit(q);
    query = "";
  }

  function pick(q: string) {
    query = q;
    onsubmit(q);
    query = "";
  }

  export function focusInput() {
    input?.focus();
  }
</script>

<div class="zen" bind:this={rootEl}>
  <!-- лёгкое свечение позади, рассеивается при вводе -->
  <div class="aura" class:dim={focused && query.length > 0}></div>

  <div class="stage">
    <div class="mark" class:small={focused}>
      <ObscuraLogo size={focused ? 46 : 64} state={logoState} />
    </div>

    <form
      class="bar"
      class:active={focused}
      onsubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <span class="lead"><Icon name="search" size={18} animate={false} /></span>
      <input
        bind:this={input}
        bind:value={query}
        placeholder="Поиск или адрес"
        autocomplete="off"
        spellcheck="false"
        enterkeyhint="go"
        onfocus={() => (focused = true)}
        onblur={() => setTimeout(() => (focused = false), 140)}
      />
      {#if query}
        <button class="go" type="submit" title="Искать">
          <Icon name="forward" size={16} animate={false} />
        </button>
      {/if}
    </form>

    {#if shown.length > 0}
      <div class="recent" class:hide={focused && query.length > 0}>
        {#each shown as item, i (item.query)}
          <div class="chip-wrap" style="--d:{i * 45}ms">
            <button class="chip" onclick={() => pick(item.query)} title={item.query}>
              <Icon name="history" size={13} animate={false} />
              <span class="chip-text">{item.query}</span>
            </button>
            <button
              class="chip-x"
              title="Убрать"
              onclick={(e) => {
                e.stopPropagation();
                onremove(item.query);
              }}
            >
              <Icon name="close" size={11} animate={false} />
            </button>
          </div>
        {/each}
      </div>
    {/if}
  </div>

  <p class="hintline">
    Поиск через <strong>{engineLabel}</strong> · история не покидает устройство
  </p>
</div>

<style>
  .zen {
    position: relative;
    height: 100%;
    display: grid;
    place-items: center;
    padding: var(--space-5);
    overflow: hidden;
  }

  .aura {
    position: absolute;
    width: 620px;
    height: 380px;
    border-radius: 50%;
    background: radial-gradient(circle, color-mix(in srgb, var(--color-primary) 16%, transparent), transparent 68%);
    filter: blur(60px);
    opacity: 0.7;
    transition: opacity var(--motion-slow) var(--motion-ease-standard),
      transform var(--motion-slow) var(--motion-ease-standard);
    animation: aura-breathe 7s ease-in-out infinite;
    pointer-events: none;
  }
  .aura.dim {
    opacity: 0.28;
    transform: scale(0.9);
  }
  @keyframes aura-breathe {
    50% { transform: scale(1.08); }
  }
  :global(.no-motion) .aura { animation: none; }

  .stage {
    position: relative;
    width: min(560px, 100%);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-4);
  }

  .mark {
    animation: mark-in 520ms var(--motion-ease-emphasized) both;
    transition: transform var(--motion-medium) var(--motion-ease-spring);
  }
  .mark.small { transform: translateY(-2px) scale(0.92); }
  @keyframes mark-in {
    from { opacity: 0; transform: translateY(10px) scale(0.9); }
  }

  /* ---------- плавающая строка поиска ---------- */
  .bar {
    position: relative;
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    height: 54px;
    padding: 0 8px 0 18px;
    border-radius: var(--radius-full);
    background: var(--color-surface-strong);
    backdrop-filter: var(--backdrop-blur);
    -webkit-backdrop-filter: var(--backdrop-blur);
    border: 1px solid var(--color-stroke);
    box-shadow: var(--shadow-elevation-2);
    transition: box-shadow var(--motion-medium) var(--motion-ease-standard),
      border-color var(--motion-fast), transform var(--motion-medium) var(--motion-ease-emphasized);
    animation: bar-in 460ms var(--motion-ease-emphasized) both;
    animation-delay: 80ms;
  }
  @keyframes bar-in {
    from { opacity: 0; transform: translateY(14px) scale(0.98); }
  }
  .bar:hover {
    box-shadow: var(--shadow-elevation-3);
  }
  .bar.active {
    border-color: var(--color-primary);
    box-shadow: var(--shadow-elevation-3), 0 0 0 3px color-mix(in srgb, var(--color-primary) 22%, transparent);
  }

  .lead {
    display: grid;
    place-items: center;
    color: var(--color-on-surface-muted);
    transition: color var(--motion-fast);
  }
  .bar.active .lead { color: var(--color-primary); }

  .bar input {
    flex: 1;
    min-width: 0;
    border: none;
    outline: none;
    background: transparent;
    color: var(--color-on-surface);
    font: inherit;
    font-size: 16px;
    letter-spacing: 0.1px;
  }
  .bar input::placeholder { color: var(--color-on-surface-muted); }

  .go {
    display: grid;
    place-items: center;
    width: 38px;
    height: 38px;
    border: none;
    border-radius: 50%;
    background: var(--color-primary);
    color: var(--color-on-primary);
    cursor: pointer;
    animation: pop 260ms var(--motion-ease-spring);
    transition: transform var(--motion-fast) var(--motion-ease-primary);
  }
  .go:hover { transform: scale(1.08); }
  .go:active { transform: scale(0.94); }
  @keyframes pop { from { transform: scale(0); } 60% { transform: scale(1.15); } }

  /* ---------- недавние запросы ---------- */
  .recent {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 8px;
    max-width: 100%;
    transition: opacity var(--motion-medium) var(--motion-ease-standard);
  }
  .recent.hide {
    opacity: 0;
    pointer-events: none;
  }

  .chip-wrap {
    position: relative;
    animation: chip-in 360ms var(--motion-ease-emphasized) both;
    animation-delay: var(--d);
  }
  @keyframes chip-in {
    from { opacity: 0; transform: translateY(8px) scale(0.96); }
  }

  .chip {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    max-width: 240px;
    height: 32px;
    padding: 0 12px;
    border-radius: var(--radius-full);
    border: 1px solid var(--color-stroke);
    background: color-mix(in srgb, var(--color-surface-strong) 70%, transparent);
    backdrop-filter: blur(8px);
    color: var(--color-on-surface);
    font: inherit;
    font-size: 12.5px;
    cursor: pointer;
    transition: transform var(--motion-fast) var(--motion-ease-primary),
      background-color var(--motion-fast), border-color var(--motion-fast);
  }
  .chip :global(.icon) { color: var(--color-on-surface-muted); flex-shrink: 0; }
  .chip:hover {
    transform: translateY(-2px);
    border-color: var(--color-primary);
    background: var(--color-surface-strong);
  }
  .chip-text {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .chip-x {
    position: absolute;
    top: -5px;
    right: -5px;
    display: grid;
    place-items: center;
    width: 17px;
    height: 17px;
    border: none;
    border-radius: 50%;
    background: var(--color-surface-variant);
    color: var(--color-on-surface-muted);
    cursor: pointer;
    opacity: 0;
    transform: scale(0.7);
    transition: opacity var(--motion-fast), transform var(--motion-fast), background-color var(--motion-fast);
  }
  .chip-wrap:hover .chip-x { opacity: 1; transform: scale(1); }
  .chip-x:hover {
    background: var(--color-danger);
    color: #fff;
  }

  /* На тач-устройствах hover нет — кнопка должна быть видна всегда.
     Опираемся на data-mobile, а не только на медиа-запрос: он врёт в iframe/эмуляции. */
  :global([data-mobile="true"]) .chip-x {
    opacity: 1;
    transform: scale(1);
    width: 19px;
    height: 19px;
    top: -6px;
    right: -6px;
  }
  :global([data-mobile="true"]) .chip {
    padding-right: 22px;
  }
  @media (hover: none), (pointer: coarse) {
    .chip-x {
      opacity: 1;
      transform: scale(1);
      width: 19px;
      height: 19px;
      top: -6px;
      right: -6px;
    }
    .chip { padding-right: 22px; }
  }

  .hintline {
    position: absolute;
    bottom: var(--space-4);
    margin: 0;
    font-size: 11px;
    color: var(--color-on-surface-muted);
    opacity: 0.75;
    animation: note-in 600ms 400ms var(--motion-ease-decelerate) both;
  }
  .hintline strong { font-weight: 600; color: var(--color-on-surface); }
  @keyframes note-in { from { opacity: 0; } }

  @media (max-width: 560px) {
    .bar { height: 50px; }
    .bar input { font-size: 15px; }
    .hintline { display: none; }
  }
</style>