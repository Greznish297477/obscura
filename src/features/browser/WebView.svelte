<script lang="ts">
  import Icon from "../../core/components/ui/Icon.svelte";
  import { classify, CATEGORY_LABEL, type BlockCategory } from "../../core/blocklist";
  import { settings } from "../../core/settings.svelte";
  import { applyProtections } from "../../core/protections";

  let {
    url = "",
    onblocked = (_cats: BlockCategory[]) => {},
    onurlchange = (_u: string) => {}
  }: {
    url?: string;
    onblocked?: (cats: BlockCategory[]) => void;
    onurlchange?: (u: string) => void;
  } = $props();

  let loading = $state(false);
  let iframeEl: HTMLIFrameElement | undefined = $state();
  let internalUrl = $state(url);
  let verdict = $derived(classify(internalUrl));

  // Локальная история iframe для навигации назад/вперёд
  let canBack = $state(false);
  let canForward = $state(false);
  let error = $state("");

  let referrerPolicy = $derived(
    (settings.privacy.referrer === "no-referrer"
      ? "no-referrer"
      : settings.privacy.referrer === "strict-origin"
        ? "strict-origin"
        : "same-origin") as "no-referrer" | "strict-origin" | "same-origin"
  );

  $effect(() => {
    internalUrl = url;
    error = "";
  });

  $effect(() => {
    if (verdict.blocked && verdict.categories.includes("malware")) {
      onblocked(verdict.categories);
    }
  });

  function goBack() {
    try {
      iframeEl?.contentWindow?.history.back();
    } catch {
      /* cross-origin: back недоступен из JS */
    }
  }

  function goForward() {
    try {
      iframeEl?.contentWindow?.history.forward();
    } catch {
      /* cross-origin */
    }
  }

  function reload() {
    if (!iframeEl) return;
    loading = true;
    iframeEl.src = internalUrl;
  }

  function onLoad() {
    loading = false;
    canBack = true;
    // защиты применяются к доступному (same-origin) документу
    try {
      const doc = iframeEl?.contentDocument;
      if (doc) {
        const removed = applyProtections(doc, {
          blockFingerprint: settings.privacy.blockFingerprint,
          blockWebRTC: settings.privacy.blockWebRTC,
          blockTrackers: settings.privacy.blockTrackers
        });
        if (removed > 0) {
          onblocked(
            Array.from({ length: removed }, () => "trackers" as BlockCategory)
          );
        }
      }
    } catch {
      /* cross-origin: защита через нативный WebView-слой */
    }
  }

  const isBlockedPage = $derived(verdict.blocked && verdict.categories.includes("malware"));
</script>

<div class="webview">
  <!-- мини-панель навигации внутри вкладки -->
  <div class="wv-toolbar">
    <button class="wv-btn" title="Назад" onclick={goBack} disabled={!canBack}>
      <Icon name="back" size={16} animate={false} />
    </button>
    <button class="wv-btn" title="Вперёд" onclick={goForward} disabled={!canForward}>
      <Icon name="forward" size={16} animate={false} />
    </button>
    <button class="wv-btn" title="Обновить" onclick={reload}>
      <Icon name="refresh" size={16} spin={loading} />
    </button>
    <a class="wv-btn" title="Открыть во внешнем браузере" href={internalUrl} target="_blank" rel="noreferrer noopener">
      <Icon name="globe" size={15} animate={false} />
    </a>
    <span class="wv-host">{internalUrl ? new URL(internalUrl).hostname : ""}</span>
    {#if loading}
      <span class="wv-progress"><span class="bar"></span></span>
    {/if}
  </div>

  {#if isBlockedPage}
    <div class="wv-blocked">
      <div class="wv-blocked-icon"><Icon name="warning" size={42} /></div>
      <h2>Страница заблокирована</h2>
      <p>Этот адрес содержит известную угрозу и не был загружен.</p>
      <code>{internalUrl}</code>
      <div class="cats">
        {#each verdict.categories as c (c)}<span class="cat">{CATEGORY_LABEL[c]}</span>{/each}
      </div>
    </div>
  {:else if internalUrl}
    <iframe
      bind:this={iframeEl}
      class="wv-frame"
      src={internalUrl}
      onload={onLoad}
      sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads"
      referrerpolicy={referrerPolicy}
    ></iframe>
  {:else}
    <div class="wv-empty">Введите адрес, чтобы открыть страницу</div>
  {/if}
</div>

<style>
  .webview {
    position: relative;
    height: 100%;
    display: flex;
    flex-direction: column;
    background: #fff;
  }
  [data-theme="dark"] .webview {
    background: #16181d;
  }

  .wv-toolbar {
    display: flex;
    align-items: center;
    gap: 2px;
    padding: 4px 8px;
    background: var(--color-surface);
    border-bottom: 1px solid var(--color-stroke);
    min-height: 38px;
  }
  .wv-btn {
    display: grid;
    place-items: center;
    width: 30px;
    height: 30px;
    border: none;
    border-radius: var(--radius-m);
    background: transparent;
    color: var(--color-on-surface);
    cursor: pointer;
    text-decoration: none;
    transition: background-color var(--motion-fast);
  }
  .wv-btn:hover:not(:disabled) { background: var(--color-surface-hover); }
  .wv-btn:disabled { opacity: 0.35; cursor: default; }
  .wv-host {
    margin-left: 8px;
    font-size: 11px;
    color: var(--color-on-surface-muted);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    flex: 1;
  }

  .wv-progress {
    position: absolute;
    left: 0;
    right: 0;
    bottom: -1px;
    height: 2px;
    overflow: hidden;
  }
  .wv-progress .bar {
    display: block;
    height: 100%;
    width: 40%;
    background: var(--color-primary);
    border-radius: var(--radius-full);
    animation: wv-slide 1s ease-in-out infinite;
  }
  @keyframes wv-slide {
    0% { transform: translateX(-100%); }
    100% { transform: translateX(350%); }
  }

  .wv-frame {
    flex: 1;
    width: 100%;
    border: none;
    background: #fff;
  }

  .wv-blocked {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 10px;
    text-align: center;
    padding: var(--space-5);
    color: var(--color-on-surface);
    background: var(--color-surface);
  }
  .wv-blocked-icon {
    display: grid;
    place-items: center;
    width: 76px;
    height: 76px;
    border-radius: 50%;
    background: color-mix(in srgb, var(--color-danger) 12%, transparent);
    color: var(--color-danger);
    animation: wv-pulse 2s ease-in-out infinite;
  }
  @keyframes wv-pulse { 50% { transform: scale(1.08); } }
  .wv-blocked h2 { margin: 0; font-size: 20px; }
  .wv-blocked p { margin: 0; color: var(--color-on-surface-muted); max-width: 40ch; }
  .wv-blocked code {
    font-family: var(--font-mono);
    font-size: 12px;
    padding: 4px 10px;
    border-radius: var(--radius-s);
    background: var(--color-surface-variant);
    word-break: break-all;
    max-width: 90%;
  }
  .cats { display: flex; gap: 6px; flex-wrap: wrap; justify-content: center; }
  .cat {
    font-size: 11px;
    padding: 3px 10px;
    border-radius: var(--radius-full);
    background: color-mix(in srgb, var(--color-danger) 14%, transparent);
    color: var(--color-danger);
  }

  .wv-empty {
    flex: 1;
    display: grid;
    place-items: center;
    color: var(--color-on-surface-muted);
    background: var(--color-surface);
  }
</style>
