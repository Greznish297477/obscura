<script lang="ts">
  import Icon from "../../core/components/ui/Icon.svelte";
  import Toggle from "../../core/components/ui/Toggle.svelte";
  import {
    history,
    searchHistory,
    groupByDay,
    removeEntry,
    clearHistory,
    historySizeKb
  } from "../../core/history.svelte";
  import { settings, persistSettings } from "../../core/settings.svelte";

  let { onclose = () => {}, onopen = (_url: string) => {} } = $props();

  let query = $state("");

  let filtered = $derived(searchHistory(query));
  let grouped = $derived(groupByDay(filtered));
  let sizeKb = $derived(historySizeKb());

  let confirmClear = $state(false);

  function fmtTime(ts: number): string {
    return new Date(ts).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
  }

  function saveSettings() {
    persistSettings(settings);
  }
</script>

<div class="overlay">
  <div class="sheet">
    <header class="head">
      <div class="title">
        <Icon name="history" size={22} />
        <h2>История</h2>
        <span class="count">{history.items.length}</span>
      </div>
      <button class="icon-btn" title="Закрыть" onclick={() => onclose()}>
        <Icon name="close" size={18} />
      </button>
    </header>

    <div class="toolbar">
      <label class="search">
        <Icon name="search" size={16} animate={false} />
        <input bind:value={query} placeholder="Поиск по истории" autocomplete="off" />
        {#if query}
          <button class="clear-q" onclick={() => (query = "")} title="Очистить">
            <Icon name="close" size={13} animate={false} />
          </button>
        {/if}
      </label>
      <button class="ghost" onclick={() => (settings.history.enabled = !settings.history.enabled, saveSettings())}>
        <Toggle checked={settings.history.enabled} onchange={(v) => { settings.history.enabled = v; saveSettings(); }} label="Записывать историю" />
        <span>Запись</span>
      </button>
    </div>

    <div class="body">
      {#if history.items.length === 0}
        <div class="empty">
          <Icon name="history" size={44} stroke={1.2} />
          <p>История пуста</p>
          <span>Посещённые страницы появятся здесь.</span>
        </div>
      {:else if filtered.length === 0}
        <div class="empty">
          <Icon name="search" size={40} stroke={1.2} />
          <p>Ничего не найдено</p>
          <span>Попробуйте другой запрос.</span>
        </div>
      {:else}
        {#each grouped as group, gi (group.label)}
          <div class="group" style="--d:{gi * 60}ms">
            <div class="group-label">
              <span>{group.label}</span>
              <span class="line"></span>
              <span class="gcount">{group.items.length}</span>
            </div>
            {#each group.items as item, i (item.id)}
              <div class="entry" style="--d:{Math.min(i, 10) * 28}ms">
                <button class="entry-main" onclick={() => onopen(item.url)}>
                  <span class="favicon">
                    <Icon name="globe" size={15} animate={false} />
                  </span>
                  <span class="texts">
                    <span class="t">{item.title || item.url}</span>
                    <span class="u">{item.url}</span>
                  </span>
                  {#if item.blocked > 0}
                    <span class="blocked" title="Заблокировано трекеров">
                      <Icon name="shield" size={12} animate={false} />{item.blocked}
                    </span>
                  {/if}
                  <span class="time">{fmtTime(item.ts)}</span>
                </button>
                <button class="del" title="Удалить" onclick={() => removeEntry(item.id)}>
                  <Icon name="close" size={14} />
                </button>
              </div>
            {/each}
          </div>
        {/each}
      {/if}
    </div>

    <footer class="foot">
      <span class="meta">Записей: {history.items.length} · {sizeKb} КБ</span>
      <div class="foot-actions">
        {#if confirmClear}
          <button class="ghost" onclick={() => (confirmClear = false)}>Отмена</button>
          <button class="danger" onclick={() => { clearHistory(); confirmClear = false; }}>
            <Icon name="trash" size={15} /> Удалить всё
          </button>
        {:else}
          <button class="ghost" onclick={() => (confirmClear = true)} disabled={history.items.length === 0}>
            <Icon name="trash" size={15} /> Очистить
          </button>
        {/if}
      </div>
    </footer>
  </div>
</div>

<style>
  .overlay {
    position: fixed;
    inset: 0;
    z-index: 40;
    display: grid;
    place-items: center;
    padding: var(--space-4);
    background: color-mix(in srgb, #000 42%, transparent);
    backdrop-filter: blur(6px);
    -webkit-backdrop-filter: blur(6px);
    animation: fade 200ms ease both;
  }
  @keyframes fade {
    from {
      opacity: 0;
    }
  }

  .sheet {
    display: flex;
    flex-direction: column;
    width: min(720px, 100%);
    max-height: min(80vh, 100%);
    border-radius: var(--radius-xl);
    background: var(--color-surface-strong);
    backdrop-filter: var(--backdrop-blur);
    -webkit-backdrop-filter: var(--backdrop-blur);
    border: 1px solid var(--color-stroke);
    box-shadow: var(--shadow-elevation-3);
    overflow: hidden;
    animation: pop 280ms var(--motion-ease-emphasized) both;
  }
  @keyframes pop {
    from {
      opacity: 0;
      transform: translateY(16px) scale(0.97);
    }
  }

  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: var(--space-4) var(--space-4) var(--space-3);
    border-bottom: 1px solid var(--color-stroke);
  }
  .title {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .title :global(.icon) {
    color: var(--color-primary);
  }
  h2 {
    margin: 0;
    font-size: 18px;
  }
  .count {
    font-size: 12px;
    padding: 1px 8px;
    border-radius: var(--radius-full);
    background: var(--color-surface-variant);
    color: var(--color-on-surface-muted);
  }
  .icon-btn {
    display: grid;
    place-items: center;
    width: 34px;
    height: 34px;
    border: none;
    border-radius: var(--radius-m);
    background: transparent;
    color: var(--color-on-surface);
    cursor: pointer;
    transition: background-color var(--motion-fast);
  }
  .icon-btn:hover {
    background: var(--color-surface-hover);
  }

  .toolbar {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-3) var(--space-4);
    border-bottom: 1px solid var(--color-stroke);
  }
  .search {
    flex: 1;
    display: flex;
    align-items: center;
    gap: 8px;
    height: 36px;
    padding: 0 12px;
    border-radius: var(--radius-full);
    background: var(--color-surface-variant);
    border: 1px solid var(--color-stroke);
  }
  .search input {
    flex: 1;
    min-width: 0;
    border: none;
    outline: none;
    background: transparent;
    color: var(--color-on-surface);
    font: inherit;
  }
  .clear-q {
    display: grid;
    place-items: center;
    border: none;
    background: transparent;
    color: var(--color-on-surface-muted);
    cursor: pointer;
  }
  .ghost {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    height: 36px;
    padding: 0 12px;
    border-radius: var(--radius-full);
    border: 1px solid var(--color-stroke);
    background: transparent;
    color: var(--color-on-surface);
    font: inherit;
    font-size: 13px;
    cursor: pointer;
    transition: background-color var(--motion-fast);
  }
  .ghost:hover {
    background: var(--color-surface-hover);
  }

  .body {
    flex: 1;
    overflow: auto;
    padding: var(--space-2) var(--space-3) var(--space-3);
  }

  .group {
    margin-top: var(--space-2);
  }
  .group-label {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 6px;
    font-size: 12px;
    font-weight: 600;
    color: var(--color-on-surface-muted);
    text-transform: uppercase;
    letter-spacing: 0.4px;
    animation: entry-in 320ms var(--motion-ease-decelerate) both;
    animation-delay: var(--d);
  }
  .line {
    flex: 1;
    height: 1px;
    background: var(--color-stroke);
  }
  .gcount {
    font-weight: 500;
  }

  .entry {
    display: flex;
    align-items: center;
    border-radius: var(--radius-m);
    animation: entry-in 300ms var(--motion-ease-decelerate) both;
    animation-delay: var(--d);
    transition: background-color var(--motion-fast);
  }
  @keyframes entry-in {
    from {
      opacity: 0;
      transform: translateX(-6px);
    }
  }
  .entry:hover {
    background: var(--color-surface-hover);
  }
  .entry-main {
    flex: 1;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 10px;
    border: none;
    background: transparent;
    color: var(--color-on-surface);
    font: inherit;
    text-align: left;
    cursor: pointer;
    min-width: 0;
  }
  .favicon {
    display: grid;
    place-items: center;
    width: 28px;
    height: 28px;
    border-radius: var(--radius-m);
    background: var(--color-surface-variant);
    color: var(--color-on-surface-muted);
    flex-shrink: 0;
  }
  .texts {
    display: flex;
    flex-direction: column;
    min-width: 0;
    flex: 1;
  }
  .t {
    font-size: 13px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .u {
    font-size: 11px;
    color: var(--color-on-surface-muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .blocked {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    font-size: 11px;
    color: var(--color-primary);
    flex-shrink: 0;
  }
  .time {
    font-size: 11px;
    color: var(--color-on-surface-muted);
    flex-shrink: 0;
    font-variant-numeric: tabular-nums;
  }
  .del {
    display: grid;
    place-items: center;
    width: 30px;
    height: 30px;
    margin-right: 6px;
    border: none;
    border-radius: var(--radius-m);
    background: transparent;
    color: var(--color-on-surface-muted);
    cursor: pointer;
    opacity: 0;
    transition: opacity var(--motion-fast), color var(--motion-fast), background-color var(--motion-fast);
  }
  .entry:hover .del {
    opacity: 1;
  }
  .del:hover {
    background: color-mix(in srgb, var(--color-danger) 14%, transparent);
    color: var(--color-danger);
  }

  .empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: var(--space-6);
    color: var(--color-on-surface-muted);
    text-align: center;
  }
  .empty p {
    margin: 0;
    font-size: 15px;
    color: var(--color-on-surface);
  }
  .empty span {
    font-size: 12px;
  }

  .foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: var(--space-3) var(--space-4);
    border-top: 1px solid var(--color-stroke);
  }
  .meta {
    font-size: 12px;
    color: var(--color-on-surface-muted);
  }
  .foot-actions {
    display: flex;
    gap: 8px;
  }
  .danger {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 36px;
    padding: 0 14px;
    border: none;
    border-radius: var(--radius-full);
    background: var(--color-danger);
    color: #fff;
    font: inherit;
    font-size: 13px;
    cursor: pointer;
    transition: filter var(--motion-fast), transform var(--motion-fast);
  }
  .danger:hover {
    filter: brightness(1.08);
  }
  .danger:active {
    transform: scale(0.97);
  }
</style>