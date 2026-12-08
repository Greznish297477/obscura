<script lang="ts">
  let {
    checked = false,
    onchange = (_: boolean) => {},
    label = ""
  }: { checked?: boolean; onchange?: (v: boolean) => void; label?: string } = $props();
</script>

<button
  type="button"
  role="switch"
  aria-checked={checked}
  aria-label={label}
  class="toggle"
  class:on={checked}
  onclick={() => onchange(!checked)}
>
  <span class="knob"></span>
</button>

<style>
  .toggle {
    position: relative;
    flex-shrink: 0;
    width: 42px;
    height: 24px;
    padding: 0;
    border: 1px solid var(--color-stroke);
    border-radius: var(--radius-full);
    background: var(--color-surface-variant);
    cursor: pointer;
    transition: background-color var(--motion-fast) var(--motion-ease-standard),
      border-color var(--motion-fast) var(--motion-ease-standard);
  }
  .toggle.on {
    background: var(--color-primary);
    border-color: transparent;
  }
  .toggle:focus-visible {
    outline: none;
    box-shadow: var(--focus-ring);
  }
  .knob {
    position: absolute;
    top: 2px;
    left: 2px;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    background: #fff;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.3);
    transform: translateX(0);
    transition: transform var(--motion-medium) var(--motion-ease-spring);
  }
  .toggle.on .knob {
    transform: translateX(18px);
  }
  :global(.no-motion) .knob {
    transition: none;
  }
</style>