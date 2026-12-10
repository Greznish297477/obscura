<script lang="ts">
  import { onMount } from "svelte";
  import ObscuraLogo from "./core/components/ObscuraLogo.svelte";
  import Icon from "./core/components/ui/Icon.svelte";
  import { getPlatform } from "./core/platform";
  import { settings, persistSettings, SEARCH_ENGINES } from "./core/settings.svelte";
  import { recordVisit, history, clearHistory, recordSearch, readSearches, removeSearch, type QuickSearch } from "./core/history.svelte";
  import { applyAppearance, watchSystemTheme, resolvedTheme } from "./core/appearance";
  import { checkForUpdates, installUpdate, type UpdateOffer } from "./core/updater";
  import Onboarding from "./features/onboarding/Onboarding.svelte";
  import Settings from "./features/settings/Settings.svelte";
  import History from "./features/history/History.svelte";
  import ZenStart from "./features/browser/ZenStart.svelte";
  import WebView from "./features/browser/WebView.svelte";
  import SearchResults from "./features/browser/SearchResults.svelte";
  import { animate, stagger } from "./core/animations";
  import { type BlockCategory } from "./core/blocklist";
  import { classifyUrl } from "./core/privacy";
  import { saveSession, loadSession, clearSession } from "./core/session";

  const APP_VERSION = "0.1.0";
  const plat = getPlatform();

  interface Tab {
    id: number;
    title: string;
    url: string;
    state: "idle" | "loading" | "secure" | "warning";
    blocked: number;
    searchQuery?: string;
  }

  let tabs = $state<Tab[]>([{ id: 1, title: "Новая вкладка", url: "", state: "idle", blocked: 0 }]);
  let activeId = $state(1);
  let addressText = $state("");
  let showPrivacy = $state(false);
  let showSettings = $state(false);
  let showHistory = $state(false);
  let phase = $state<"splash" | "onboarding" | "app">("splash");
  let splashGone = $state(false);
  let shellEl: HTMLElement | undefined = $state();
  let tabEls: Record<number, HTMLButtonElement> = {};
  let sessionReady = $state(false); // не пишем сессию, пока не прошло восстановление

  let activeTab = $derived(tabs.find((t) => t.id === activeId) ?? tabs[0]);
  let totalBlocked = $derived(tabs.reduce((a, t) => a + t.blocked, 0));
  let compact = plat.isMobile;

  // недавние поисковые запросы для Zen-старта
  let recentSearches = $state<QuickSearch[]>([]);
  function refreshRecent() {
    recentSearches = readSearches().slice(0, 8);
  }
  function dropRecent(q: string) {
    removeSearch(q);
    refreshRecent();
  }

  // ---------- запуск: заставка -> онбординг/приложение ----------
  onMount(() => {
    applyAppearance(plat.platform);
    refreshRecent();
    const unwatch = watchSystemTheme(() => applyAppearance(plat.platform));
    window.addEventListener("keydown", handleHotkeys);

    const reduce = plat.prefersReducedMotion || !settings.appearance.animations;
    const delay = reduce ? 60 : 1450;

    const t = setTimeout(() => {
      splashGone = true;
      const t2 = setTimeout(() => {
        phase = settings.onboardingComplete ? "app" : "onboarding";
        if (phase === "app") {
          restoreSessionIfEnabled();
          enterApp();
        }
      }, reduce ? 0 : 320);
      timers.push(t2);
    }, delay);
    const timers = [t];

    return () => {
      unwatch();
      window.removeEventListener("keydown", handleHotkeys);
      timers.forEach(clearTimeout);
    };
  });

  /** Восстановление вкладок из прошлой сессии, если включено в настройках. */
  function restoreSessionIfEnabled() {
    if (!settings.tabs.restoreSession) {
      sessionReady = true;
      return;
    }
    const s = loadSession();
    if (!s || s.tabs.length === 0) {
      sessionReady = true;
      return;
    }
    const restored = s.tabs
      .filter((t) => t.url)
      .map((t, i) => ({
        id: i + 1,
        title: t.title || t.url,
        url: t.url,
        state: (t.url.startsWith("https:") ? "secure" : "warning") as "secure" | "warning",
        blocked: 0
      }));
    if (restored.length === 0) {
      sessionReady = true;
      return;
    }
    tabs = restored;
    activeId = restored[Math.min(s.activeIndex, restored.length - 1)]?.id ?? restored[0].id;
    addressText = tabs.find((t) => t.id === activeId)?.url ?? "";
    sessionReady = true;
  }

  // Сохраняем сессию при изменениях вкладок (debounced)
  let saveTimer: ReturnType<typeof setTimeout> | undefined;
  $effect(() => {
    const snapshot = tabs.map((t) => ({ url: t.url, title: t.title }));
    const idx = tabs.findIndex((t) => t.id === activeId);
    void snapshot;
    void idx;
    // не перезаписываем сохранённую сессию до восстановления
    if (!sessionReady) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      if (!settings.tabs.restoreSession) {
        clearSession();
        return;
      }
      const withUrl = tabs.filter((t) => t.url);
      if (withUrl.length === 0) return; // пустую сессию не сохраняем
      saveSession(
        withUrl.map((t) => ({ url: t.url, title: t.title })),
        idx < 0 ? 0 : idx
      );
    }, 400);
  });

  async function enterApp() {
    await new Promise((r) => requestAnimationFrame(r));
    if (!shellEl) return;
    const els = [shellEl.querySelector(".topbar"), shellEl.querySelector(".tabstrip"), shellEl.querySelector(".viewport")]
      .filter(Boolean) as HTMLElement[];
    stagger(els, [{ opacity: 0, transform: "translateY(-8px)" }, { opacity: 1, transform: "translateY(0)" }], {
      duration: 380,
      easing: "cubic-bezier(0.05, 0.7, 0.1, 1)",
      step: 70
    });
  }

  function finishOnboarding() {
    phase = "app";
    sessionReady = true;
    persistSettings(settings);
    requestAnimationFrame(enterApp);
  }

  // ---------- применение настроек ----------
  $effect(() => {
    // читаем все настройки, чтобы эффект срабатывал на любое изменение
    void settings.appearance.theme;
    void settings.appearance.platformOverride;
    void settings.appearance.accent;
    void settings.appearance.radiusScale;
    void settings.appearance.animations;
    void settings.appearance.speed;
    void settings.appearance.density;
    void settings.appearance.gradientBackground;
    applyAppearance(plat.platform);
    persistSettings(settings);
  });

  // ---------- вкладки ----------
  const isLikelyUrl = (s: string) => /^[a-z]+:\/\//i.test(s) || /^[\w-]+(\.[\w-]+)+/.test(s);

  function searchUrl(q: string): string {
    const tpl = SEARCH_ENGINES[settings.search.engine].url;
    return tpl.replace("%s", encodeURIComponent(q));
  }

  function navigate(raw: string, record = true) {
    const q = raw.trim();
    if (!q) return;
    const isSearch = !isLikelyUrl(q);
    const url = isSearch ? searchUrl(q) : q.includes("://") ? q : `https://${q}`;

    const tab = tabs.find((t) => t.id === activeId);
    if (!tab) return;

    // поиск рисуем внутри UI (API с CORS), а не через заблокированный iframe
    if (isSearch) {
      tab.searchQuery = q;
      tab.url = "";
      tab.title = q;
      tab.state = "idle";
      addressText = q;
      if (settings.history.recordSearch) {
        recordSearch(q);
        refreshRecent();
      }
      return;
    }

    tab.url = url;
    tab.searchQuery = undefined;
    tab.title = new URL(url).hostname.replace(/^www\./, "");
    tab.state = "loading";
    addressText = url;

    // настоящая классификация: Rust в Tauri, локальный список в dev
    void classifyUrl(url).then((verdict) => {
      const hits = verdict.blocked ? verdict.categories.length : 0;
      if (hits > 0) {
        const t = tabs.find((x) => x.id === tab.id);
        if (t) t.blocked += hits;
        bumpCategory(verdict.categories);
      }
      if (record) {
        recordVisit({ url, title: tab.title, blocked: hits });
      }
    });

    setTimeout(() => {
      const t = tabs.find((x) => x.id === activeId);
      if (t) t.state = url.startsWith("https:") ? "secure" : "warning";
    }, 700);
  }

  function newTab() {
    const id = Math.max(0, ...tabs.map((t) => t.id)) + 1;
    tabs = [...tabs, { id, title: "Новая вкладка", url: "", state: "idle", blocked: 0 }];
    activeId = id;
    addressText = "";
    requestAnimationFrame(() => {
      const el = tabEls[id];
      if (el) animate(el, [{ opacity: 0, transform: "translateX(-14px) scale(0.94)" }, { opacity: 1, transform: "translateX(0) scale(1)" }], { duration: 260, easing: "cubic-bezier(0.34, 1.56, 0.64, 1)" });
    });
  }

  async function closeTab(id: number, e: Event) {
    e.stopPropagation();
    if (tabs.length === 1) return;
    const el = tabEls[id];
    if (el) await animate(el, [{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: "scale(0.85)" }], { duration: 160 });
    tabs = tabs.filter((t) => t.id !== id);
    if (activeId === id) activeId = tabs[tabs.length - 1].id;
  }

  function selectTab(id: number) {
    activeId = id;
    addressText = tabs.find((t) => t.id === id)?.url ?? "";
  }

  function openFromHistory(url: string) {
    showHistory = false;
    newTab();
    navigate(url, false);
  }

  // ---------- горячие клавиши ----------
  function cycleTab(dir: 1 | -1) {
    if (tabs.length < 2) return;
    const i = tabs.findIndex((t) => t.id === activeId);
    const next = (i + dir + tabs.length) % tabs.length;
    selectTab(tabs[next].id);
  }

  function focusAddress() {
    const input = shellEl?.querySelector<HTMLInputElement>(".addressbar input, .bar input");
    input?.focus();
    input?.select();
  }

  function handleHotkeys(e: KeyboardEvent) {
    const ctrl = e.ctrlKey || e.metaKey;
    if (!ctrl) return;
    const key = e.key.toLowerCase();

    switch (key) {
      case "t":
        e.preventDefault();
        newTab();
        break;
      case "w":
        e.preventDefault();
        if (tabs.length > 1) closeTab(activeId, e);
        break;
      case "l":
        e.preventDefault();
        focusAddress();
        break;
      case "r":
        e.preventDefault();
        // перезагрузка активной страницы через WebView-панель
        shellEl?.querySelector<HTMLButtonElement>('.wv-toolbar .wv-btn[title="Обновить"]')?.click();
        break;
      case "tab":
        e.preventDefault();
        cycleTab(e.shiftKey ? -1 : 1);
        break;
      case "h":
        e.preventDefault();
        showHistory = !showHistory;
        break;
      case ",":
        e.preventDefault();
        showSettings = !showSettings;
        break;
      case "p":
        if (e.shiftKey) {
          e.preventDefault();
          showPrivacy = !showPrivacy;
        }
        break;
    }
  }

  // ---------- статистика блокировок по категориям ----------
  interface CategoryStat { ads: number; trackers: number; fingerprint: number; malware: number }
  let catStats = $state<CategoryStat>({ ads: 0, trackers: 0, fingerprint: 0, malware: 0 });
  let checksTotal = $state(0);

  function bumpCategory(cats: BlockCategory[]) {
    for (const c of cats) {
      if (c === "ads") catStats.ads++;
      else if (c === "trackers") catStats.trackers++;
      else if (c === "fingerprint") catStats.fingerprint++;
      else if (c === "malware") catStats.malware++;
    }
    checksTotal++;
  }

  let catTotal = $derived(catStats.ads + catStats.trackers + catStats.fingerprint + catStats.malware);

  // ---------- обновления ----------
  let updateOffer = $state<UpdateOffer | null>(null);
  let updateProgress = $state(0);

  async function checkUpdates() {
    const offer = await checkForUpdates();
    updateOffer = offer;
    return offer ? { version: offer.version } : null;
  }

  async function doInstall(offer: { version: string }, onProgress: (p: number) => void) {
    if (!updateOffer) return;
    await installUpdate(updateOffer, onProgress);
  }
</script>

{#if phase === "splash"}
  <div class="splash" class:out={splashGone}>
    <div class="splash-bg"></div>
    <div class="splash-core">
      <div class="splash-ring"></div>
      <ObscuraLogo size={96} state="loading" />
    </div>
    <div class="splash-word">Obscura</div>
    <div class="splash-tag">Browse unseen</div>
  </div>
{:else if phase === "onboarding"}
  <Onboarding oncomplete={finishOnboarding} />
{:else}
    <div class="shell" class:compact bind:this={shellEl}>
    {#if activeTab.url || activeTab.searchQuery || settings.appearance.alwaysShowAddressBar}
      <header class="topbar">
        <div class="brand">
          <ObscuraLogo size={compact ? 22 : 26} state={activeTab.state} />
          {#if !compact}<span class="brand-name">Obscura</span>{/if}
        </div>

        <form class="addressbar" onsubmit={(e) => { e.preventDefault(); navigate(addressText); }}>
          <span class="lock" title="Соединение">
            <Icon name={activeTab.state === "secure" ? "lock" : activeTab.state === "warning" ? "warning" : "globe"} size={15} animate={false} />
          </span>
          <input bind:value={addressText} placeholder="Поиск или адрес" autocomplete="off" spellcheck="false" enterkeyhint="go" />
          {#if activeTab.state === "loading"}<span class="spinner"></span>{/if}
        </form>

        <button class="icon-btn" title="Приватность" onclick={() => { showPrivacy = !showPrivacy; showSettings = false; }}>
          <Icon name="shield" size={18} pulse={activeTab.state === "secure"} />
          {#if totalBlocked > 0}<span class="badge">{totalBlocked}</span>{/if}
        </button>
        <button class="icon-btn" title="История" onclick={() => { showHistory = !showHistory; showPrivacy = false; }}>
          <Icon name="history" size={18} />
        </button>
        <button class="icon-btn" title="Настройки" onclick={() => { showSettings = !showSettings; showPrivacy = false; }}>
          <Icon name="settings" size={18} />
        </button>
      </header>
    {:else}
      <!-- Zen: на пустой вкладке нет адресной строки, только плавающий поиск -->
      <header class="zen-topbar">
        <div class="brand">
          <ObscuraLogo size={compact ? 22 : 26} state={activeTab.state} />
          {#if !compact}<span class="brand-name">Obscura</span>{/if}
        </div>
        <div class="zen-actions">
          <button class="icon-btn" title="Приватность" onclick={() => { showPrivacy = !showPrivacy; showSettings = false; }}>
            <Icon name="shield" size={18} />
            {#if totalBlocked > 0}<span class="badge">{totalBlocked}</span>{/if}
          </button>
          <button class="icon-btn" title="История" onclick={() => { showHistory = !showHistory; showPrivacy = false; }}>
            <Icon name="history" size={18} />
          </button>
          <button class="icon-btn" title="Настройки" onclick={() => { showSettings = !showSettings; showPrivacy = false; }}>
            <Icon name="settings" size={18} />
          </button>
        </div>
      </header>
    {/if}

    {#if !compact}
      <nav class="tabstrip">
        {#each tabs as tab (tab.id)}
          <button class="tab" class:active={tab.id === activeId} bind:this={tabEls[tab.id]} onclick={() => selectTab(tab.id)}>
            <span class="dot" class:loading={tab.state === "loading"} class:secure={tab.state === "secure"}></span>
            <span class="tab-title">{tab.title}</span>
            <span
              class="tab-close"
              role="button"
              tabindex="0"
              title="Закрыть"
              onclick={(e) => closeTab(tab.id, e)}
              onkeydown={(e) => e.key === "Enter" && closeTab(tab.id, e as unknown as Event)}
            >
              <Icon name="close" size={12} animate={false} />
            </span>
          </button>
        {/each}
        <button class="tab new" onclick={newTab} title="Новая вкладка">
          <Icon name="plus" size={16} animate={false} />
        </button>
      </nav>
    {/if}

    <main class="viewport">
      {#if activeTab.searchQuery}
        <SearchResults
          query={activeTab.searchQuery}
          onopen={(url) => navigate(url, false)}
          onnavigate={(url) => navigate(url, false)}
        />
      {:else if activeTab.url}
        <WebView
          url={activeTab.url}
          onblocked={(cats: BlockCategory[]) => {
            const tab = tabs.find((t) => t.id === activeId);
            if (tab) tab.blocked += cats.length;
          }}
          onurlchange={(u) => {
            const tab = tabs.find((t) => t.id === activeId);
            if (tab) { tab.url = u; addressText = u; }
          }}
        />
      {:else}
        <ZenStart
          recent={recentSearches}
          engineLabel={SEARCH_ENGINES[settings.search.engine].label}
          logoState={activeTab.state}
          onsubmit={(q) => navigate(q)}
          onremove={dropRecent}
        />
      {/if}
    </main>

    {#if compact}
      <nav class="mobilebar">
        <button class="icon-btn" onclick={() => window.history.back()}><Icon name="back" size={20} animate={false} /></button>
        <button class="icon-btn" onclick={() => window.history.forward()}><Icon name="forward" size={20} animate={false} /></button>
        <button class="icon-btn" onclick={newTab}><Icon name="plus" size={20} animate={false} /></button>
        <button class="icon-btn" onclick={() => (showHistory = true)}><Icon name="history" size={20} animate={false} /></button>
      </nav>
    {/if}

    {#if showPrivacy}
      <aside class="panel">
        <h2>Приватность</h2>
        <div class="stat">
          <span>{catTotal}</span>
          <small>заблокировано</small>
        </div>

        {#if catTotal > 0}
          <div class="cat-breakdown">
            {#if catStats.ads > 0}
              <div class="cat-row"><span class="dot-c ads"></span>Реклама<b>{catStats.ads}</b></div>
            {/if}
            {#if catStats.trackers > 0}
              <div class="cat-row"><span class="dot-c trackers"></span>Трекеры<b>{catStats.trackers}</b></div>
            {/if}
            {#if catStats.fingerprint > 0}
              <div class="cat-row"><span class="dot-c fingerprint"></span>Фингерпринт<b>{catStats.fingerprint}</b></div>
            {/if}
            {#if catStats.malware > 0}
              <div class="cat-row"><span class="dot-c malware"></span>Угрозы<b>{catStats.malware}</b></div>
            {/if}
          </div>
        {:else}
          <p class="no-blocks">Пока ничего не заблокировано — откройте страницу.</p>
        {/if}

        <ul>
          <li><Icon name="check" size={15} /> Профиль: {settings.privacy.preset}</li>
          <li><Icon name="check" size={15} /> DNS-over-HTTPS: {settings.privacy.doh === "off" ? "выкл" : settings.privacy.doh}</li>
          <li><Icon name="check" size={15} /> Реклама: {settings.privacy.blockAds ? "блокируется" : "разрешена"}</li>
          <li><Icon name="check" size={15} /> Трекеры: {settings.privacy.blockTrackers ? "блокируются" : "разрешены"}</li>
          <li><Icon name="check" size={15} /> Фингерпринт: {settings.privacy.blockFingerprint ? "защита" : "нет"}</li>
        </ul>
        <button class="panel-btn" onclick={() => { showPrivacy = false; showSettings = true; }}>
          <Icon name="settings" size={15} animate={false} /> Настройки приватности
        </button>
      </aside>
    {/if}
  </div>

  {#if showSettings}
    <Settings
      appversion={APP_VERSION}
      onclose={() => (showSettings = false)}
      oncheckupdates={checkUpdates}
      oninstallupdate={doInstall}
    />
  {/if}

  {#if showHistory}
    <History onclose={() => (showHistory = false)} onopen={openFromHistory} />
  {/if}
{/if}

<style>
  /* ---------------- Заставка ---------------- */
  .splash {
    position: fixed;
    inset: 0;
    display: grid;
    place-content: center;
    justify-items: center;
    gap: 10px;
    background: #0a0a0f;
    transition: opacity 320ms ease, transform 420ms cubic-bezier(0.05, 0.7, 0.1, 1);
    z-index: 100;
  }
  .splash.out {
    opacity: 0;
    transform: scale(1.04);
  }
  .splash-bg {
    position: absolute;
    width: 70vmin;
    height: 70vmin;
    border-radius: 50%;
    background: radial-gradient(circle, #00d4aa33 0%, #0088ff22 45%, transparent 70%);
    filter: blur(40px);
    animation: pulse-bg 2.2s ease-in-out infinite;
  }
  @keyframes pulse-bg { 50% { transform: scale(1.15); opacity: 0.7; } }

  .splash-core { position: relative; display: grid; place-items: center; animation: core-in 900ms cubic-bezier(0.05, 0.7, 0.1, 1) both; }
  @keyframes core-in { from { transform: scale(0.6); opacity: 0; } }
  .splash-ring {
    position: absolute;
    inset: -18px;
    border-radius: 50%;
    border: 1px solid #00d4aa55;
    animation: ring-spin 3.2s linear infinite;
  }
  .splash-ring::after {
    content: "";
    position: absolute;
    top: -3px; left: 50%;
    width: 6px; height: 6px;
    border-radius: 50%;
    background: #00d4aa;
    box-shadow: 0 0 12px 3px #00d4aa88;
  }
  @keyframes ring-spin { to { transform: rotate(360deg); } }

  .splash-word {
    font-size: 30px;
    font-weight: 600;
    letter-spacing: -0.5px;
    color: #fff;
    animation: word-in 600ms 300ms cubic-bezier(0.05, 0.7, 0.1, 1) both;
  }
  @keyframes word-in { from { opacity: 0; transform: translateY(10px); letter-spacing: 4px; } }
  .splash-tag {
    font-size: 11px;
    letter-spacing: 3px;
    text-transform: uppercase;
    color: #ffffff88;
    animation: word-in 600ms 420ms cubic-bezier(0.05, 0.7, 0.1, 1) both;
  }

  :global(.no-motion) .splash-bg,
  :global(.no-motion) .splash-ring { animation: none; }

  /* ---------------- Каркас ---------------- */
  .shell { height: 100%; display: flex; flex-direction: column; }

  .topbar {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-2) var(--space-3);
    padding-top: calc(var(--space-2) + env(safe-area-inset-top));
    background: var(--color-surface);
    backdrop-filter: var(--backdrop-blur);
    -webkit-backdrop-filter: var(--backdrop-blur);
    border-bottom: 1px solid var(--color-stroke);
  }
  .brand { display: flex; align-items: center; gap: 8px; }
  .brand-name { font-weight: 600; letter-spacing: 0.2px; }

  .addressbar {
    flex: 1;
    display: flex;
    align-items: center;
    gap: 8px;
    height: 36px;
    padding: 0 12px;
    border-radius: var(--radius-full);
    background: var(--color-surface-variant);
    border: 1px solid var(--color-stroke);
    transition: border-color var(--motion-fast), box-shadow var(--motion-fast);
  }
  .addressbar:focus-within { border-color: var(--color-primary); box-shadow: var(--focus-ring); }
  .addressbar input {
    flex: 1; min-width: 0; border: none; outline: none; background: transparent;
    color: var(--color-on-surface); font: inherit; font-size: 14px;
  }
  .lock { display: grid; place-items: center; color: var(--color-on-surface-muted); }
  .lock :global(.icon) { color: var(--color-primary); }

  .spinner {
    width: 14px; height: 14px;
    border: 2px solid var(--color-primary);
    border-right-color: transparent;
    border-radius: 50%;
    animation: spin 0.7s linear infinite;
  }
  @keyframes spin { to { transform: rotate(360deg); } }

  .icon-btn {
    position: relative;
    display: grid; place-items: center;
    width: 36px; height: 36px;
    border: none; border-radius: var(--radius-m);
    background: transparent; cursor: pointer;
    color: var(--color-on-surface);
    transition: background-color var(--motion-fast), color var(--motion-fast);
  }
  .icon-btn:hover { background: var(--color-surface-hover); }
  .icon-btn:active { transform: scale(0.94); }
  .icon-btn:focus-visible { outline: none; box-shadow: var(--focus-ring); }

  .badge {
    position: absolute; top: 1px; right: 1px;
    min-width: 15px; height: 15px; padding: 0 4px;
    display: grid; place-items: center;
    font-size: 9px; font-weight: 700;
    color: var(--color-on-primary);
    background: var(--color-primary);
    border-radius: var(--radius-full);
    animation: badge-in 260ms var(--motion-ease-spring);
  }
  @keyframes badge-in { from { transform: scale(0); } 60% { transform: scale(1.3); } }

  .tabstrip {
    display: flex; gap: 4px;
    padding: 4px 8px;
    background: var(--color-surface-variant);
    overflow-x: auto;
    scrollbar-width: none;
    border-bottom: 1px solid var(--color-stroke);
  }
  .tabstrip::-webkit-scrollbar { display: none; }

  .tab {
    display: flex; align-items: center; gap: 8px;
    min-width: 140px; max-width: 240px;
    height: 34px; padding: 0 10px;
    border: none; border-radius: var(--radius-l);
    background: transparent; cursor: pointer;
    color: var(--color-on-surface-muted);
    font: inherit; font-size: 13px;
    transition: background-color var(--motion-fast), color var(--motion-fast), transform var(--motion-fast);
  }
  .tab:hover { background: var(--color-surface-hover); }
  .tab.active {
    background: var(--color-surface-strong);
    color: var(--color-on-surface);
    box-shadow: var(--shadow-elevation-1);
  }
  .tab-title { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-align: left; }
  .tab-close {
    display: grid; place-items: center;
    width: 18px; height: 18px;
    border-radius: 50%;
    opacity: 0;
    transition: opacity var(--motion-fast), background-color var(--motion-fast);
  }
  .tab:hover .tab-close { opacity: 0.65; }
  .tab-close:hover { opacity: 1; background: var(--color-surface-variant); }
  .tab.new { min-width: 34px; justify-content: center; }

  .dot { width: 7px; height: 7px; border-radius: 50%; background: var(--color-on-surface-muted); opacity: 0.45; flex-shrink: 0; }
  .dot.loading { background: var(--color-primary); animation: dot-pulse 1s ease-in-out infinite; }
  .dot.secure { background: var(--color-primary); opacity: 1; }
  @keyframes dot-pulse { 50% { transform: scale(1.35); opacity: 1; } }

  .viewport { flex: 1; overflow: auto; }

  .start {
    height: 100%;
    display: flex; flex-direction: column;
    align-items: center; justify-content: center;
    gap: var(--space-3); text-align: center;
    padding: var(--space-5);
    animation: start-in 500ms var(--motion-ease-emphasized) both;
  }
  @keyframes start-in { from { opacity: 0; transform: scale(0.98); } }
  .start-logo { animation: logo-float 5s ease-in-out infinite; }
  @keyframes logo-float { 50% { transform: translateY(-5px); } }
  :global(.no-motion) .start-logo { animation: none; }
  .start h1 { margin: 0; font-size: 26px; letter-spacing: -0.5px; }
  .start p { margin: 0; color: var(--color-on-surface-muted); max-width: 44ch; }

  .quick { display: flex; gap: 8px; margin-top: var(--space-2); flex-wrap: wrap; justify-content: center; }
  .quick button {
    display: inline-flex; align-items: center; gap: 6px;
    padding: 8px 16px;
    border-radius: var(--radius-full);
    border: 1px solid var(--color-stroke);
    background: var(--color-surface-strong);
    color: var(--color-on-surface);
    cursor: pointer; font: inherit;
    transition: transform var(--motion-fast) var(--motion-ease-primary), box-shadow var(--motion-fast);
  }
  .quick button:hover { transform: translateY(-1px); box-shadow: var(--shadow-elevation-1); }
  .quick button:active { transform: translateY(0) scale(0.98); }

  .page-mock { padding: var(--space-6); max-width: 720px; margin: 0 auto; animation: page-in 320ms var(--motion-ease-decelerate) both; }
  @keyframes page-in { from { opacity: 0; transform: translateY(10px); } }
  .page-mock h1 { margin: 0 0 4px; }
  .page-mock .url { color: var(--color-primary); font-family: var(--font-mono); font-size: 12px; word-break: break-all; }
  .page-mock .note { color: var(--color-on-surface-muted); margin-top: var(--space-4); }

  .mobilebar {
    display: flex; justify-content: space-around; align-items: center;
    padding: 6px 8px calc(6px + env(safe-area-inset-bottom));
    background: var(--color-surface);
    backdrop-filter: var(--backdrop-blur);
    -webkit-backdrop-filter: var(--backdrop-blur);
    border-top: 1px solid var(--color-stroke);
  }

  .panel {
    position: absolute; top: 56px; right: 12px;
    width: 280px; padding: var(--space-4);
    border-radius: var(--radius-l);
    background: var(--color-surface-strong);
    backdrop-filter: var(--backdrop-blur);
    -webkit-backdrop-filter: var(--backdrop-blur);
    box-shadow: var(--shadow-elevation-3);
    border: 1px solid var(--color-stroke);
    animation: panel-in 240ms var(--motion-ease-spring) both;
    z-index: 20;
  }
  @keyframes panel-in { from { opacity: 0; transform: translateY(-6px) scale(0.96); } }
  .panel h2 { margin: 0 0 var(--space-3); font-size: 16px; }
  .cat-breakdown {
    display: grid;
    gap: 6px;
    margin: var(--space-3) 0;
    padding: var(--space-2) var(--space-3);
    border-radius: var(--radius-m);
    background: var(--color-surface-variant);
  }
  .cat-row {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 12px;
    color: var(--color-on-surface-muted);
  }
  .cat-row b { margin-left: auto; color: var(--color-on-surface); font-weight: 600; }
  .dot-c { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
  .dot-c.ads { background: #e17055; }
  .dot-c.trackers { background: #0a84ff; }
  .dot-c.fingerprint { background: #7c4dff; }
  .dot-c.malware { background: var(--color-danger); }
  .no-blocks { font-size: 12px; color: var(--color-on-surface-muted); margin: var(--space-2) 0; }
  .panel ul { list-style: none; padding: 0; margin: var(--space-3) 0; display: grid; gap: 8px; font-size: 13px; }
  .panel li { display: flex; align-items: center; gap: 8px; }
  .panel li :global(.icon) { color: var(--color-primary); }
  .stat { display: flex; align-items: baseline; gap: 8px; }
  .stat span { font-size: 32px; font-weight: 700; color: var(--color-primary); }
  .stat small { color: var(--color-on-surface-muted); }
  .panel-btn {
    display: flex; align-items: center; justify-content: center; gap: 6px;
    width: 100%; padding: 10px;
    border: none; border-radius: var(--radius-m);
    background: var(--color-primary); color: var(--color-on-primary);
    font: inherit; font-size: 13px; cursor: pointer;
    transition: filter var(--motion-fast), transform var(--motion-fast);
  }
  .panel-btn:hover { filter: brightness(1.07); }
  .panel-btn:active { transform: scale(0.98); }

  .compact .panel { top: auto; bottom: 72px; right: 8px; left: 8px; width: auto; }

  /* Zen-режим: на пустой вкладке адресная строка скрыта */
  .zen-topbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: var(--space-2) var(--space-3);
    padding-top: calc(var(--space-2) + env(safe-area-inset-top));
    background: transparent;
  }
  .zen-actions {
    display: flex;
    gap: 2px;
    margin-left: auto;
  }
</style>