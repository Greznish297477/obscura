<script lang="ts">
  import Icon from "../../core/components/ui/Icon.svelte";
  import { search, type SearchResponse, type SearchResult, externalSearchUrl } from "../../core/search";
  import { settings, SEARCH_ENGINES } from "../../core/settings.svelte";

  let {
    query = "",
    onopen = (_url: string) => {},
    onnavigate = (_url: string) => {}
  }: {
    query?: string;
    onopen?: (url: string) => void;
    onnavigate?: (url: string) => void;
  } = $props();

  let result = $state<SearchResponse>({ query: "", results: [], directUrl: null });
  let loading = $state(true);
  let queryShown = $state(query);

  async function run() {
    loading = true;
    const q = query;
    const res = await search(q);
    // не перезатираем результаты, если запрос уже сменился
    if (q !== query) return;
    result = res;
    loading = false;
  }

  $effect(() => {
    queryShown = query;
    void run();
  });

  async function openResult(r: SearchResult) {
    onopen(r.url);
  }

  async function reload() {
    await run();
  }
</script>

<div class="results">
  <div class="rs-header">
    {#if loading}
      <span class="rs-loading"><span class="spinner"></span> Поиск…</span>
    {:else}
      <span class="rs-count">{result.results.length} результатов</span>
    {/if}
    <div class="rs-actions">
      <button class="rs-btn" title="Обновить" onclick={reload}>
        <Icon name="refresh" size={15} spin={loading} />
      </button>
      <a
        class="rs-btn"
        title="Открыть во внешнем браузере"
        href={externalSearchUrl(queryShown, SEARCH_ENGINES[settings.search.engine].url)}
        target="_blank"
        rel="noreferrer noopener"
      >
        <Icon name="globe" size={15} animate={false} />
      </a>
    </div>
  </div>

  {#if loading}
    <div class="rs-skeleton">
      {#each Array(6) as _, i (i)}
        <div class="sk" style="--d:{i * 70}ms">
          <div class="sk-line w60"></div>
          <div class="sk-line w30"></div>
          <div class="sk-line w90"></div>
        </div>
      {/each}
    </div>
  {:else if result.directUrl}
    <div class="rs-direct">
      <div class="rs-direct-icon"><Icon name="forward" size={22} /></div>
      <p>Это адрес сайта</p>
      <span>{result.directUrl}</span>
      <button class="rs-open" onclick={() => onnavigate(result.directUrl!)}>Открыть</button>
    </div>
  {:else if result.abstract}
    <div class="rs-abstract">
      <Icon name="sparkle" size={18} />
      <p>{result.abstract}</p>
    </div>
  {/if}

  {#if !loading && result.results.length === 0 && !result.directUrl}
    <div class="rs-empty">
      <Icon name="search" size={40} stroke={1.2} />
      <p>Ничего не найдено</p>
      <span>Попробуйте другие слова или проверьте подключение.</span>
    </div>
  {/if}

  {#if !loading && !result.directUrl && result.results.length > 0}
    <div class="rs-list">
      {#each result.results as r, i (r.url)}
        <button class="rs-item" style="--d:{Math.min(i, 12) * 40}ms" onclick={() => openResult(r)}>
          <span class="rs-src" class:w={r.source === "wikipedia"}>
            <Icon name={r.source === "wikipedia" ? "globe" : "search"} size={13} animate={false} />
            {r.source === "wikipedia" ? "Википедия" : "DuckDuckGo"}
          </span>
          <span class="rs-title">{r.title || r.url}</span>
          <span class="rs-snippet">{r.snippet}</span>
          <span class="rs-url">{r.url}</span>
          <span class="rs-go"><Icon name="chevron" size={14} animate={false} /></span>
        </button>
      {/each}
    </div>
  {/if}
</div>

<style>
  .results {
    max-width: 720px;
    margin: 0 auto;
    padding: var(--space-4);
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }

  .rs-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding-bottom: var(--space-2);
    border-bottom: 1px solid var(--color-stroke);
    color: var(--color-on-surface-muted);
    font-size: 12px;
  }
  .rs-loading { display: inline-flex; align-items: center; gap: 8px; }
  .spinner {
    width: 13px; height: 13px;
    border: 2px solid var(--color-primary);
    border-right-color: transparent;
    border-radius: 50%;
    animation: spin 0.7s linear infinite;
  }
  @keyframes spin { to { transform: rotate(360deg); } }
  .rs-actions { display: flex; gap: 4px; }
  .rs-btn {
    display: grid; place-items: center;
    width: 28px; height: 28px;
    border: none; border-radius: var(--radius-m);
    background: transparent; color: var(--color-on-surface-muted);
    cursor: pointer; text-decoration: none;
    transition: background-color var(--motion-fast), color var(--motion-fast);
  }
  .rs-btn:hover { background: var(--color-surface-hover); color: var(--color-on-surface); }

  .rs-list { display: flex; flex-direction: column; gap: 4px; }

  .rs-item {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: var(--space-3);
    border: none;
    border-radius: var(--radius-l);
    background: transparent;
    text-align: left;
    cursor: pointer;
    transition: background-color var(--motion-fast), transform var(--motion-fast) var(--motion-ease-primary);
    animation: item-in 340ms var(--motion-ease-emphasized) both;
    animation-delay: var(--d);
  }
  @keyframes item-in {
    from { opacity: 0; transform: translateY(8px); }
  }
  .rs-item:hover {
    background: var(--color-surface-hover);
    transform: translateX(2px);
  }
  .rs-src {
    display: inline-flex; align-items: center; gap: 5px;
    font-size: 10px; text-transform: uppercase; letter-spacing: 0.4px;
    color: var(--color-primary);
  }
  .rs-src.w { color: #7c4dff; }
  .rs-title {
    font-size: 15px; font-weight: 600; color: var(--color-on-surface);
    overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  }
  .rs-snippet {
    font-size: 13px; color: var(--color-on-surface-muted); line-height: 1.45;
    display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
  }
  .rs-url {
    font-family: var(--font-mono); font-size: 11px; color: var(--color-on-surface-muted);
    opacity: 0.7; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  }
  .rs-go {
    position: absolute; right: 12px; top: 50%; transform: translateY(-50%);
    color: var(--color-on-surface-muted); opacity: 0;
    transition: opacity var(--motion-fast);
  }
  .rs-item:hover .rs-go { opacity: 1; }

  .rs-abstract {
    display: flex; gap: 10px;
    padding: var(--space-3);
    border-radius: var(--radius-l);
    background: color-mix(in srgb, var(--color-primary) 8%, transparent);
    border: 1px solid color-mix(in srgb, var(--color-primary) 20%, transparent);
    animation: item-in 340ms var(--motion-ease-emphasized) both;
  }
  .rs-abstract :global(.icon) { color: var(--color-primary); flex-shrink: 0; margin-top: 2px; }
  .rs-abstract p { margin: 0; font-size: 13px; line-height: 1.5; }

  .rs-direct {
    display: flex; flex-direction: column; align-items: center; gap: 8px;
    padding: var(--space-6) var(--space-4); text-align: center;
    animation: item-in 300ms var(--motion-ease-emphasized) both;
  }
  .rs-direct-icon {
    display: grid; place-items: center;
    width: 56px; height: 56px; border-radius: 50%;
    background: var(--color-primary-container); color: var(--color-on-primary-container);
  }
  .rs-direct p { margin: 0; font-size: 16px; font-weight: 600; }
  .rs-direct span {
    font-family: var(--font-mono); font-size: 12px; color: var(--color-on-surface-muted);
    word-break: break-all; max-width: 90%;
  }
  .rs-open {
    margin-top: 6px; padding: 10px 20px;
    border: none; border-radius: var(--radius-full);
    background: var(--color-primary); color: var(--color-on-primary);
    font: inherit; font-weight: 600; cursor: pointer;
    transition: transform var(--motion-fast), filter var(--motion-fast);
  }
  .rs-open:hover { filter: brightness(1.07); transform: translateY(-1px); }

  .rs-empty {
    display: flex; flex-direction: column; align-items: center; gap: 8px;
    padding: var(--space-6); color: var(--color-on-surface-muted); text-align: center;
  }
  .rs-empty p { margin: 0; font-size: 15px; color: var(--color-on-surface); }
  .rs-empty span { font-size: 12px; }

  .rs-skeleton { display: flex; flex-direction: column; gap: 14px; padding: var(--space-3); }
  .sk { display: flex; flex-direction: column; gap: 8px; animation: item-in 300ms both; animation-delay: var(--d); }
  .sk-line {
    height: 12px; border-radius: var(--radius-s);
    background: linear-gradient(90deg, var(--color-surface-variant) 25%, var(--color-surface-hover) 50%, var(--color-surface-variant) 75%);
    background-size: 200% 100%;
    animation: shimmer 1.4s infinite;
  }
  .w60 { width: 60%; } .w30 { width: 30%; } .w90 { width: 90%; }
  @keyframes shimmer { to { background-position: -200% 0; } }
</style>