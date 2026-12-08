<script lang="ts" generics="T extends string | number">
  let {
    options = [] as { value: T; label: string }[],
    value = $bindable() as T,
    onchange = (_: T) => {}
  }: {
    options?: { value: T; label: string }[];
    value?: T;
    onchange?: (v: T) => void;
  } = $props();
</script>

<div class="segmented" role="radiogroup">
  {#each options as opt (opt.value)}
    <button
      type="button"
      role="radio"
      aria-checked={value === opt.value}
      class="seg"
      class:active={value === opt.value}
      onclick={() => {
        value = opt.value;
        onchange(opt.value);
      }}
    >
      {opt.label}
    </button>
  {/each}
</div>

<style>
  .segmented {
    display: inline-flex;
    padding: 3px;
    gap: 2px;
    border-radius: var(--radius-m);
    background: var(--color-surface-variant);
    border: 1px solid var(--color-stroke);
    flex-wrap: wrap;
  }
  .seg {
    padding: 6px 12px;
    border: none;
    border-radius: calc(var(--radius-m) - 3px);
    background: transparent;
    color: var(--color-on-surface-muted);
    font: inherit;
    font-size: 12px;
    font-weight: 500;
    cursor: pointer;
    transition: color var(--motion-fast) var(--motion-ease-standard),
      background-color var(--motion-fast) var(--motion-ease-standard),
      transform var(--motion-fast) var(--motion-ease-primary);
  }
  .seg:hover {
    color: var(--color-on-surface);
  }
  .seg:active {
    transform: scale(0.97);
  }
  .seg.active {
    color: var(--color-on-primary);
    background: var(--color-primary);
    box-shadow: var(--shadow-elevation-1);
  }
  .seg:focus-visible {
    outline: none;
    box-shadow: var(--focus-ring);
  }
</style>