<script lang="ts">
  import ObscuraLogo from "../../core/components/ObscuraLogo.svelte";
  import Icon from "../../core/components/ui/Icon.svelte";
  import type { IconName } from "../../core/components/ui/Icon.svelte";
  import Segmented from "../../core/components/ui/Segmented.svelte";
  import Toggle from "../../core/components/ui/Toggle.svelte";
  import { settings, PRESETS, persistSettings, SEARCH_ENGINES } from "../../core/settings.svelte";
  import type { PrivacyPreset, SearchEngine } from "../../core/settings.svelte";
  import { importEntries } from "../../core/history.svelte";
  import {
    detectBrowsers,
    importHistory,
    isDefaultBrowser,
    openDefaultAppsSettings,
    type DetectedBrowser
  } from "../../core/browser-import";
  import { onMount } from "svelte";

  let { oncomplete = () => {} }: { oncomplete?: () => void } = $props();

  const STEPS = 6;
  let step = $state(0);

  // шаг 1 — знакомство
  // шаг 2 — пресет приватности
  // шаг 3 — поисковая система
  // шаг 4 — импорт истории
  // шаг 5 — браузер по умолчанию
  // шаг 6 — итог

  let chosen = $state<Exclude<PrivacyPreset, "custom">>("balanced");
  let engine = $state<SearchEngine>(settings.search.engine);

  let browsers = $state<DetectedBrowser[]>([]);
  let selectedSource = $state<string | null>(null);
  let importing = $state(false);
  let importResult = $state<{ count: number; source: string } | null>(null);
  let importError = $state("");

  const DEFAULT_DECLINED_KEY = "obscura.defaultPromptDeclined";
  let askedDefault = $state(false);
  let wasDefault = $state(false);
  let defaultDeclinedNow = $state(false);

  let accepted = $state(false);

  onMount(async () => {
    browsers = await detectBrowsers();
    wasDefault = await isDefaultBrowser();
  });

  const cards = [
    {
      id: "minimal" as const,
      title: "Минимум",
      icon: "globe" as IconName,
      text: "Максимум совместимости. Блокировка выключена, сайты работают как в обычном браузере.",
      tags: ["Без блокировки", "Системный DNS"]
    },
    {
      id: "balanced" as const,
      title: "Баланс",
      icon: "shield" as IconName,
      text: "Рекомендуется. Реклама и трекеры блокируются, HTTPS принудительно, DoH от Cloudflare.",
      tags: ["Реклама", "Трекеры", "HTTPS", "DoH"]
    },
    {
      id: "maximal" as const,
      title: "Максимум",
      icon: "fingerprint" as IconName,
      text: "Жёсткая защита. Фингерпринт, WebRTC, сторонние cookies блокируются. DNS Mullvad.",
      tags: ["Всё из «Баланса»", "WebRTC", "Фингерпринт", "Mullvad DNS"]
    }
  ];

  const notes = [
    "Obscura не собирает телеметрию. Ни при каком выборе.",
    "Списки блокировки проверяются локально, ваши запросы не уходят наружу.",
    "Настройки можно поменять в любой момент — пресет не запирает вас."
  ];

  let availableBrowsers = $derived(browsers.filter((b) => b.available));

  function next() {
    if (step < STEPS - 1) step++;
  }
  function back() {
    if (step > 0) step--;
  }

  async function doImport() {
    if (!selectedSource) return;
    importing = true;
    importError = "";
    try {
      const res = await importHistory(selectedSource, 500);
      const added = importEntries(res.entries);
      importResult = {
        count: added,
        source: browsers.find((b) => b.id === selectedSource)?.name ?? selectedSource
      };
    } catch (e) {
      importError = `Не удалось импортировать: ${e}`;
    } finally {
      importing = false;
    }
  }

  async function setAsDefault() {
    await openDefaultAppsSettings();
    askedDefault = true;
  }

  function declineDefault() {
    try {
      localStorage.setItem(DEFAULT_DECLINED_KEY, "1");
    } catch {
      /* ignore */
    }
    defaultDeclinedNow = true;
    askedDefault = true;
  }

  function finish() {
    settings.privacy = { ...PRESETS[chosen] };
    settings.search.engine = engine;
    settings.onboardingComplete = true;
    persistSettings(settings);
    oncomplete();
  }

  function skip() {
    settings.onboardingComplete = true;
    persistSettings(settings);
    oncomplete();
  }

  const privacySummary = $derived(PRESETS[chosen]);
</script>

<div class="ob">
  <div class="ambient a1"></div>
  <div class="ambient a2"></div>
  <div class="ambient a3"></div>
  <div class="grid-fx"></div>

  <div class="glass">
    <div class="progress">
      {#each Array(STEPS) as _, i (i)}
        <span class="pip" class:done={i <= step} style="--d:{i * 45}ms"></span>
      {/each}
    </div>

    {#if step === 0}
      <section class="pane">
        <div class="hero">
          <div class="logo-wrap">
            <div class="halo"></div>
            <ObscuraLogo size={78} state="secure" />
            <div class="ring"></div>
            <div class="ring lag"></div>
          </div>
          <h1 class="shimmer">Obscura</h1>
          <p class="tag">Browse unseen</p>
        </div>
        <p class="lede">
          Приватный браузер. Быстрый, без телеметрии, с блокировкой рекламы
          и трекеров — прямо из коробки.
        </p>
        <div class="notes">
          {#each notes as note, i (note)}
            <div class="note-row" style="--d:{i * 100 + 260}ms">
              <span class="note-check"><Icon name="check" size={15} /></span>
              <span>{note}</span>
            </div>
          {/each}
        </div>
        <button class="cta" onclick={next}>Начать</button>
      </section>
    {:else if step === 1}
      <section class="pane">
        <h2>Выберите защиту</h2>
        <p class="sub">Можно изменить позже в настройках.</p>
        <div class="cards">
          {#each cards as card, i (card.id)}
            <button
              class="card"
              class:selected={chosen === card.id}
              style="--d:{i * 80}ms"
              onclick={() => (chosen = card.id)}
            >
              <div class="card-top">
                <span class="card-icon"><Icon name={card.icon} size={24} /></span>
                {#if chosen === card.id}
                  <span class="check"><Icon name="check" size={15} animate={false} /></span>
                {/if}
              </div>
              <strong>{card.title}</strong>
              <p>{card.text}</p>
              <div class="tags">
                {#each card.tags as tag (tag)}<span class="tag-pill">{tag}</span>{/each}
              </div>
            </button>
          {/each}
        </div>
        <div class="row-btns">
          <button class="ghost" onclick={back}>Назад</button>
          <button class="cta" onclick={next}>Далее</button>
        </div>
      </section>
    {:else if step === 2}
      <section class="pane">
        <h2>Поиск по умолчанию</h2>
        <p class="sub">Выберите поисковую систему. Можно сменить в настройках.</p>
        <div class="engines">
          {#each Object.entries(SEARCH_ENGINES) as [id, e], i (id)}
            <button
              class="engine"
              class:sel={engine === id}
              style="--d:{i * 55}ms"
              onclick={() => (engine = id as SearchEngine)}
            >
              <span class="engine-icon"><Icon name="search" size={16} animate={false} /></span>
              <span class="engine-name">{e.label}</span>
              <span class="radio">{#if engine === id}<span class="radio-dot"></span>{/if}</span>
            </button>
          {/each}
        </div>
        <div class="row-btns">
          <button class="ghost" onclick={back}>Назад</button>
          <button class="cta" onclick={next}>Далее</button>
        </div>
      </section>
    {:else if step === 3}
      <section class="pane">
        <h2>Перенести историю</h2>
        <p class="sub">Можно импортировать историю из браузера, который вы использовали раньше.</p>

        {#if availableBrowsers.length === 0}
          <div class="empty-import">
            <Icon name="database" size={42} stroke={1.3} />
            <p>Другие браузеры не найдены</p>
            <span>Или вы уже в приложении — проверьте позже.</span>
          </div>
        {:else if importResult}
          <div class="import-success">
            <div class="success-badge"><Icon name="check" size={28} /></div>
            <p>Импортировано {importResult.count} записей</p>
            <span>из {importResult.source}</span>
          </div>
        {:else}
          <div class="browsers">
            {#each availableBrowsers as b, i (b.id)}
              <button
                class="browser-row"
                class:sel={selectedSource === b.id}
                style="--d:{i * 60}ms"
                onclick={() => (selectedSource = b.id)}
              >
                <span class="browser-icon"><Icon name="globe" size={18} animate={false} /></span>
                <span class="browser-name">{b.name}</span>
                <span class="radio">{#if selectedSource === b.id}<span class="radio-dot"></span>{/if}</span>
              </button>
            {/each}
          </div>
          {#if importError}<p class="err">{importError}</p>{/if}
        {/if}

        <div class="row-btns">
          <button class="ghost" onclick={back}>Назад</button>
          {#if availableBrowsers.length > 0 && !importResult}
            <button class="secondary" onclick={() => { selectedSource = null; next(); }}>
              Пропустить
            </button>
            <button class="cta" disabled={!selectedSource || importing} onclick={doImport}>
              {#if importing}<span class="mini-spin"></span>Импорт…{:else}Импортировать{/if}
            </button>
          {:else}
            <button class="cta" onclick={next}>Далее</button>
          {/if}
        </div>
      </section>
    {:else if step === 4}
      <section class="pane">
        <h2>Браузер по умолчанию</h2>
        <p class="sub">Сделать Obscura браузером по умолчанию, чтобы ссылки открывались в нём.</p>

        <div class="default-visual">
          <div class="dv-ring"></div>
          <div class="dv-icon"><Icon name="star" size={34} /></div>
        </div>

        {#if defaultDeclinedNow}
          <div class="info-box">
            <Icon name="check" size={18} />
            <span>Больше это предложение не появится. При желании включите в Настройках → Дополнительно.</span>
          </div>
        {:else if wasDefault}
          <div class="info-box success">
            <Icon name="check" size={18} />
            <span>Obscura уже выбран браузером по умолчанию.</span>
          </div>
        {:else}
          <div class="default-choice">
            <button class="ghost wide" onclick={declineDefault}>Нет, спасибо</button>
            <button class="cta" onclick={setAsDefault}>Сделать по умолчанию</button>
          </div>
          <p class="hint">Откроются настройки Windows — выберите Obscura для HTTP и HTTPS.</p>
        {/if}

        <div class="row-btns">
          <button class="ghost" onclick={back}>Назад</button>
          <button class="cta" onclick={next}>Далее</button>
        </div>
      </section>
    {:else}
      <section class="pane">
        <h2>Всё готово</h2>
        <p class="sub">Вот что вы выбрали. Всё можно изменить в настройках.</p>

        <div class="summary-stagger">
          <div class="sum-row" style="--d:0ms">
            <span class="sum-icon"><Icon name="shield" size={17} /></span>
            <span>Профиль защиты</span>
            <strong>{cards.find((c) => c.id === chosen)?.title}</strong>
          </div>
          <div class="sum-row" style="--d:70ms">
            <span class="sum-icon"><Icon name="search" size={17} /></span>
            <span>Поиск</span>
            <strong>{SEARCH_ENGINES[engine].label}</strong>
          </div>
          <div class="sum-row" style="--d:140ms">
            <span class="sum-icon"><Icon name="fingerprint" size={17} /></span>
            <span>Фингерпринтинг</span>
            <strong>{privacySummary.blockFingerprint ? "блокируется" : "разрешён"}</strong>
          </div>
          <div class="sum-row" style="--d:210ms">
            <span class="sum-icon"><Icon name="dns" size={17} /></span>
            <span>DNS-over-HTTPS</span>
            <strong>{privacySummary.doh === "off" ? "системный" : privacySummary.doh}</strong>
          </div>
          <div class="sum-row" style="--d:280ms">
            <span class="sum-icon"><Icon name="database" size={17} /></span>
            <span>История</span>
            <strong>{importResult ? `импортировано ${importResult.count}` : "чистая"}</strong>
          </div>
        </div>

        <label class="accept">
          <Toggle checked={accepted} onchange={(v) => (accepted = v)} label="Подтвердить" />
          <span>Я понимаю, что могу изменить любую настройку позже.</span>
        </label>

        <div class="row-btns">
          <button class="ghost" onclick={back}>Назад</button>
          <button class="cta" disabled={!accepted} onclick={finish}>Открыть браузер</button>
        </div>
      </section>
    {/if}
  </div>

  <button class="skip" onclick={skip}>Пропустить настройку</button>
</div>

<style>
  .ob {
    position: fixed;
    inset: 0;
    display: grid;
    place-items: center;
    padding: var(--space-4);
    overflow: auto;
    background: var(--color-surface);
  }
  :global([data-platform="liquid"]) .ob {
    background: radial-gradient(120% 90% at 10% 0%, #1c2b4a 0%, transparent 60%),
      radial-gradient(120% 90% at 100% 100%, #4a1c3d 0%, transparent 55%), #0b1020;
  }

  /* ------- декоративный фон ------- */
  .ambient {
    position: fixed;
    border-radius: 50%;
    filter: blur(90px);
    opacity: 0.45;
    pointer-events: none;
    animation: drift 22s ease-in-out infinite alternate;
  }
  .a1 {
    width: 480px; height: 480px; top: -160px; left: -140px;
    background: radial-gradient(circle, #00d4aa55, transparent 70%);
  }
  .a2 {
    width: 520px; height: 520px; bottom: -200px; right: -160px;
    background: radial-gradient(circle, #6c00ff44, transparent 70%);
    animation-delay: -7s;
  }
  .a3 {
    width: 340px; height: 340px; top: 40%; left: 60%;
    background: radial-gradient(circle, #0088ff33, transparent 70%);
    animation-delay: -13s;
  }
  @keyframes drift {
    to { transform: translate(50px, 36px) scale(1.14); }
  }
  .grid-fx {
    position: fixed;
    inset: 0;
    background-image: radial-gradient(circle at 1px 1px, rgba(255, 255, 255, 0.045) 1px, transparent 0);
    background-size: 26px 26px;
    mask-image: radial-gradient(ellipse 70% 60% at 50% 45%, #000 30%, transparent 75%);
    pointer-events: none;
    animation: grid-pan 40s linear infinite;
  }
  @keyframes grid-pan { to { background-position: 26px 26px; } }
  :global(.no-motion) .ambient,
  :global(.no-motion) .grid-fx { animation: none; }

  .glass {
    position: relative;
    width: min(600px, 100%);
    padding: var(--space-6);
    border-radius: var(--radius-xl);
    background: var(--color-surface-strong);
    backdrop-filter: var(--backdrop-blur);
    -webkit-backdrop-filter: var(--backdrop-blur);
    border: 1px solid var(--color-stroke);
    box-shadow: var(--shadow-elevation-3);
    animation: rise 460ms var(--motion-ease-emphasized) both;
  }
  @keyframes rise {
    from { transform: translateY(22px) scale(0.98); opacity: 0; }
  }

  .progress { display: flex; gap: 6px; margin-bottom: var(--space-5); }
  .pip {
    flex: 1; height: 3px; border-radius: var(--radius-full);
    background: var(--color-surface-variant); position: relative; overflow: hidden;
  }
  .pip.done::after {
    content: ""; position: absolute; inset: 0;
    background: var(--color-primary);
    transform-origin: left;
    animation: fill 400ms var(--motion-ease-standard) both;
    animation-delay: var(--d);
  }
  @keyframes fill { from { transform: scaleX(0); } }

  .pane { display: flex; flex-direction: column; gap: var(--space-3); animation: pane-in 320ms var(--motion-ease-decelerate) both; }
  @keyframes pane-in { from { opacity: 0; transform: translateY(12px); } }

  /* ------- hero ------- */
  .hero { display: flex; flex-direction: column; align-items: center; text-align: center; gap: 6px; }
  .logo-wrap { position: relative; display: grid; place-items: center; }
  .halo {
    position: absolute; inset: -34px; border-radius: 50%;
    background: radial-gradient(circle, #00d4aa33, transparent 70%);
    filter: blur(14px);
    animation: halo 3s ease-in-out infinite;
  }
  @keyframes halo { 50% { transform: scale(1.18); opacity: 0.6; } }
  .ring {
    position: absolute; inset: -12px; border-radius: 50%;
    border: 1px solid var(--color-primary); opacity: 0.3;
    animation: breathe 2.6s ease-in-out infinite;
  }
  .ring.lag { inset: -22px; opacity: 0.15; animation-delay: -1.3s; }
  @keyframes breathe { 50% { transform: scale(1.16); opacity: 0.08; } }
  :global(.no-motion) .ring,
  :global(.no-motion) .halo { animation: none; }

  h1 {
    margin: 12px 0 0; font-size: 32px; letter-spacing: -0.8px;
    background: linear-gradient(100deg, var(--color-on-surface) 20%, var(--color-primary) 45%, var(--color-on-surface) 70%);
    background-size: 220% auto;
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent;
    animation: shimmer 4.5s linear infinite;
  }
  @keyframes shimmer { to { background-position: -220% center; } }
  .tag { margin: 0; color: var(--color-on-surface-muted); letter-spacing: 2px; text-transform: uppercase; font-size: 11px; }
  h2 { margin: 0; font-size: 20px; }
  .sub { margin: 0; color: var(--color-on-surface-muted); font-size: 13px; }
  .lede { margin: var(--space-2) 0 var(--space-3); text-align: center; color: var(--color-on-surface-muted); line-height: 1.55; }
  .hint { margin: 6px 0 0; font-size: 11px; color: var(--color-on-surface-muted); text-align: center; }

  .notes { display: grid; gap: 9px; margin-bottom: var(--space-3); }
  .note-row {
    display: flex; align-items: center; gap: 10px; font-size: 13px;
    animation: note-in 400ms var(--motion-ease-decelerate) both;
    animation-delay: var(--d);
  }
  .note-check {
    display: grid; place-items: center; width: 22px; height: 22px;
    border-radius: 50%; background: var(--color-primary-container);
    color: var(--color-on-primary-container); flex-shrink: 0;
  }
  @keyframes note-in { from { opacity: 0; transform: translateX(-10px); } }

  /* ------- карточки пресетов ------- */
  .cards { display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--space-2); }
  @media (max-width: 640px) { .cards { grid-template-columns: 1fr; } }
  .card {
    display: flex; flex-direction: column; gap: 6px; padding: var(--space-3);
    text-align: left; border-radius: var(--radius-l);
    border: 1.5px solid var(--color-stroke); background: var(--color-surface);
    color: var(--color-on-surface); font: inherit; cursor: pointer;
    transition: transform var(--motion-medium) var(--motion-ease-spring), border-color var(--motion-fast), box-shadow var(--motion-fast);
    animation: card-in 400ms var(--motion-ease-emphasized) both;
    animation-delay: var(--d);
  }
  @keyframes card-in { from { opacity: 0; transform: translateY(14px) scale(0.97); } }
  .card:hover { transform: translateY(-4px); box-shadow: var(--shadow-elevation-2); }
  .card.selected { border-color: var(--color-primary); box-shadow: 0 0 0 2px color-mix(in srgb, var(--color-primary) 30%, transparent); }
  .card strong { font-size: 15px; }
  .card p { margin: 0; font-size: 12px; color: var(--color-on-surface-muted); line-height: 1.45; }
  .card-top { display: flex; align-items: center; justify-content: space-between; }
  .card-icon {
    display: grid; place-items: center; width: 42px; height: 42px;
    border-radius: var(--radius-m); background: var(--color-primary-container);
    color: var(--color-on-primary-container);
  }
  .check {
    display: grid; place-items: center; width: 22px; height: 22px;
    border-radius: 50%; background: var(--color-primary); color: var(--color-on-primary);
    animation: pop 320ms var(--motion-ease-spring);
  }
  @keyframes pop { 0% { transform: scale(0); } 60% { transform: scale(1.25); } 100% { transform: scale(1); } }
  .tags { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 4px; }
  .tag-pill { font-size: 10px; padding: 2px 7px; border-radius: var(--radius-full); background: var(--color-surface-variant); color: var(--color-on-surface-muted); }

  /* ------- поисковики ------- */
  .engines, .browsers { display: grid; gap: 6px; }
  .engine, .browser-row {
    display: flex; align-items: center; gap: 12px;
    padding: 11px 14px; border-radius: var(--radius-m);
    border: 1px solid var(--color-stroke); background: transparent;
    color: var(--color-on-surface); font: inherit; cursor: pointer;
    transition: background-color var(--motion-fast), border-color var(--motion-fast), transform var(--motion-fast);
    animation: row-in 340ms var(--motion-ease-decelerate) both;
    animation-delay: var(--d);
  }
  @keyframes row-in { from { opacity: 0; transform: translateX(-8px); } }
  .engine:hover, .browser-row:hover { background: var(--color-surface-hover); }
  .engine.sel, .browser-row.sel { border-color: var(--color-primary); background: color-mix(in srgb, var(--color-primary) 10%, transparent); }
  .engine-icon, .browser-icon { display: grid; place-items: center; color: var(--color-on-surface-muted); }
  .engine.sel .engine-icon, .browser-row.sel .browser-icon { color: var(--color-primary); }
  .engine-name, .browser-name { flex: 1; font-size: 14px; text-align: left; }
  .radio {
    display: grid; place-items: center; width: 18px; height: 18px;
    border-radius: 50%; border: 2px solid var(--color-stroke); flex-shrink: 0;
  }
  .sel .radio { border-color: var(--color-primary); }
  .radio-dot { width: 9px; height: 9px; border-radius: 50%; background: var(--color-primary); animation: pop 260ms var(--motion-ease-spring); }

  /* ------- импорт ------- */
  .empty-import {
    display: flex; flex-direction: column; align-items: center; gap: 6px;
    padding: var(--space-5) var(--space-3); color: var(--color-on-surface-muted); text-align: center;
  }
  .empty-import p { margin: 0; font-size: 15px; color: var(--color-on-surface); }
  .empty-import span { font-size: 12px; }
  .import-success {
    display: flex; flex-direction: column; align-items: center; gap: 6px;
    padding: var(--space-4); text-align: center;
    border-radius: var(--radius-m); background: var(--color-surface-variant);
    animation: pane-in 320ms var(--motion-ease-emphasized) both;
  }
  .success-badge {
    display: grid; place-items: center; width: 58px; height: 58px; border-radius: 50%;
    background: var(--color-primary); color: var(--color-on-primary);
    animation: pop 420ms var(--motion-ease-spring);
  }
  .import-success p { margin: 6px 0 0; font-size: 16px; font-weight: 600; }
  .import-success span { font-size: 12px; color: var(--color-on-surface-muted); }
  .err { color: var(--color-danger); font-size: 12px; margin: 8px 0 0; }

  /* ------- по умолчанию ------- */
  .default-visual { position: relative; display: grid; place-items: center; height: 120px; }
  .dv-ring {
    position: absolute; width: 108px; height: 108px; border-radius: 50%;
    border: 1.5px dashed var(--color-primary); opacity: 0.4;
    animation: spin-slow 14s linear infinite;
  }
  @keyframes spin-slow { to { transform: rotate(360deg); } }
  .dv-icon {
    display: grid; place-items: center; width: 72px; height: 72px; border-radius: 50%;
    background: var(--color-primary-container); color: var(--color-on-primary-container);
    animation: float-y 4s ease-in-out infinite;
  }
  @keyframes float-y { 50% { transform: translateY(-6px); } }
  :global(.no-motion) .dv-ring,
  :global(.no-motion) .dv-icon { animation: none; }
  .default-choice { display: flex; gap: var(--space-2); }
  .ghost.wide { flex: 1; height: 44px; }
  .default-choice .cta { flex: 1.4; }
  .info-box {
    display: flex; align-items: flex-start; gap: 10px;
    padding: var(--space-3); border-radius: var(--radius-m);
    background: var(--color-surface-variant); font-size: 13px; line-height: 1.45;
    animation: pane-in 320ms var(--motion-ease-decelerate) both;
  }
  .info-box :global(.icon) { color: var(--color-primary); margin-top: 1px; flex-shrink: 0; }
  .info-box.success { border: 1px solid var(--color-primary); }

  /* ------- итог ------- */
  .summary-stagger { display: grid; gap: 8px; padding: var(--space-3); border-radius: var(--radius-m); background: var(--color-surface-variant); }
  .sum-row {
    display: flex; align-items: center; gap: 10px; font-size: 13px;
    animation: note-in 360ms var(--motion-ease-decelerate) both;
    animation-delay: var(--d);
  }
  .sum-row > span:nth-child(2) { flex: 1; color: var(--color-on-surface-muted); }
  .sum-row strong { font-weight: 600; }
  .sum-icon { display: grid; place-items: center; color: var(--color-primary); }

  .accept { display: flex; align-items: center; gap: 10px; font-size: 13px; color: var(--color-on-surface-muted); margin-top: var(--space-2); }

  /* ------- кнопки ------- */
  .row-btns { display: flex; gap: var(--space-2); margin-top: var(--space-3); }
  .cta {
    display: inline-flex; align-items: center; justify-content: center; gap: 8px;
    flex: 1; height: 44px; border: none; border-radius: var(--radius-m);
    background: var(--color-primary); color: var(--color-on-primary);
    font: inherit; font-weight: 600; cursor: pointer;
    transition: transform var(--motion-fast) var(--motion-ease-primary), filter var(--motion-fast), box-shadow var(--motion-fast);
  }
  .cta:hover:not(:disabled) { filter: brightness(1.07); transform: translateY(-1px); box-shadow: var(--shadow-elevation-2); }
  .cta:active:not(:disabled) { transform: translateY(0) scale(0.99); }
  .cta:disabled { opacity: 0.45; cursor: default; }
  .ghost {
    height: 44px; padding: 0 18px; border-radius: var(--radius-m);
    border: 1px solid var(--color-stroke); background: transparent;
    color: var(--color-on-surface); font: inherit; cursor: pointer;
    transition: background-color var(--motion-fast);
  }
  .ghost:hover { background: var(--color-surface-hover); }
  .secondary {
    height: 44px; padding: 0 16px; border-radius: var(--radius-m);
    border: 1px solid var(--color-primary); background: transparent;
    color: var(--color-primary); font: inherit; cursor: pointer;
    transition: background-color var(--motion-fast);
  }
  .secondary:hover { background: color-mix(in srgb, var(--color-primary) 10%, transparent); }

  .mini-spin {
    width: 14px; height: 14px; border: 2px solid currentColor;
    border-right-color: transparent; border-radius: 50%;
    animation: spin 0.7s linear infinite;
  }
  @keyframes spin { to { transform: rotate(360deg); } }

  .skip {
    position: fixed; bottom: 18px; left: 50%; transform: translateX(-50%);
    background: transparent; border: none; color: var(--color-on-surface-muted);
    font: inherit; font-size: 12px; cursor: pointer; padding: 8px 14px;
    border-radius: var(--radius-full);
    transition: background-color var(--motion-fast), color var(--motion-fast);
  }
  .skip:hover { background: var(--color-surface-hover); color: var(--color-on-surface); }
</style>