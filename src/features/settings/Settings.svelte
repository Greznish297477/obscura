<script lang="ts">
  import Icon from "../../core/components/ui/Icon.svelte";
  import type { IconName } from "../../core/components/ui/Icon.svelte";
  import Toggle from "../../core/components/ui/Toggle.svelte";
  import Segmented from "../../core/components/ui/Segmented.svelte";
  import {
    settings,
    PRESETS,
    persistSettings,
    applyPreset,
    markCustom,
    resetAll,
    SEARCH_ENGINES,
    DOH_LABELS
  } from "../../core/settings.svelte";
  import type { PrivacyPreset } from "../../core/settings.svelte";
  import { ACCENTS, GRADIENTS } from "../../core/appearance";
  import { history, clearHistory, historySizeKb } from "../../core/history.svelte";
  import { isDefaultBrowser, openDefaultAppsSettings } from "../../core/browser-import";
  import { onMount } from "svelte";

  let {
    onclose = () => {},
    oncheckupdates = async () => null,
    oninstallupdate = async () => {},
    appversion = "0.1.0"
  } = $props();

  type SectionId =
    | "appearance"
    | "privacy"
    | "search"
    | "history"
    | "tabs"
    | "updates"
    | "advanced"
    | "about";

  const sections: { id: SectionId; label: string; icon: IconName }[] = [
    { id: "appearance", label: "Внешний вид", icon: "palette" },
    { id: "privacy", label: "Приватность", icon: "shield" },
    { id: "search", label: "Поиск", icon: "search" },
    { id: "history", label: "История", icon: "history" },
    { id: "tabs", label: "Вкладки", icon: "layers" },
    { id: "updates", label: "Обновления", icon: "download" },
    { id: "advanced", label: "Дополнительно", icon: "bolt" },
    { id: "about", label: "О браузере", icon: "eye" }
  ];

  let active = $state<SectionId>("appearance");
  let updateStatus = $state("");
  let updateProgress = $state(0);
  let checking = $state(false);
  let defaultBrowser = $state(false);

  let activeMeta = $derived(sections.find((s) => s.id === active)!);
  let sizeKb = $derived(historySizeKb());

  onMount(async () => {
    defaultBrowser = await isDefaultBrowser();
  });

  async function refreshDefault() {
    defaultBrowser = await isDefaultBrowser();
  }

  async function makeDefault() {
    await openDefaultAppsSettings();
    setTimeout(refreshDefault, 1200);
  }

  function save() {
    persistSettings(settings);
  }

  function setPreset(p: Exclude<PrivacyPreset, "custom">) {
    applyPreset(p);
    save();
  }

  function toggle<K extends keyof typeof settings.privacy>(key: K, v: boolean) {
    (settings.privacy[key] as boolean) = v;
    markCustom();
    save();
  }

  async function checkUpdates() {
    checking = true;
    updateStatus = "Проверяю…";
    try {
      const offer = await oncheckupdates(appversion);
      updateStatus = offer ? `Доступна ${offer.version}` : "Обновлений нет";
      pendingUpdate = offer;
    } catch (e) {
      updateStatus = `Ошибка: ${e}`;
    } finally {
      checking = false;
    }
  }

  let pendingUpdate = $state<any>(null);

  async function installUpdateClick() {
    if (!pendingUpdate) return;
    updateStatus = "Скачиваю…";
    try {
      await oninstallupdate(pendingUpdate, (p: number) => (updateProgress = p));
    } catch (e) {
      updateStatus = `Ошибка установки: ${e}`;
    }
  }

  const presetOptions = [
    { value: "minimal", label: "Минимум" },
    { value: "balanced", label: "Баланс" },
    { value: "maximal", label: "Максимум" },
    { value: "custom", label: "Свой" }
  ] as const;

  type BoolKey = keyof { [K in keyof typeof settings.privacy as typeof settings.privacy[K] extends boolean ? K : never]: true };

  let privacyToggles: { key: BoolKey; title: string; sub: string }[] = $derived([
    { key: "blockAds" as BoolKey, title: "Реклама", sub: "adnxs, taboola, criteo и др." },
    { key: "blockTrackers" as BoolKey, title: "Трекеры", sub: "аналитика и пиксели" },
    { key: "blockFingerprint" as BoolKey, title: "Фингерпринтинг", sub: "canvas, WebGL, шрифты" },
    { key: "blockThirdPartyCookies" as BoolKey, title: "Сторонние cookies", sub: "изоляция по сайту" },
    { key: "blockWebRTC" as BoolKey, title: "WebRTC", sub: "не раскрывать локальный IP" },
    { key: "httpsOnly" as BoolKey, title: "Только HTTPS", sub: "апгрейд и блок http" },
    { key: "prefetch" as BoolKey, title: "Предзагрузка ссылок", sub: "быстрее, но заметнее" },
    { key: "safeSearch" as BoolKey, title: "Безопасный поиск", sub: "фильтр результатов" }
  ]);
</script>

<div
  class="overlay"
  role="presentation"
  onclick={(e) => e.target === e.currentTarget && onclose()}
>
  <div class="window">
    <aside class="nav">
      <div class="nav-head">
        <Icon name="settings" size={20} class="nav-gear" />
        <span>Настройки</span>
      </div>
      {#each sections as s, i (s.id)}
        <button
          class="nav-item"
          class:active={active === s.id}
          style="--d:{i * 30}ms"
          onclick={() => (active = s.id)}
        >
          <Icon name={s.icon} size={18} animate={false} />
          <span>{s.label}</span>
          {#if active === s.id}<span class="nav-dot"></span>{/if}
        </button>
      {/each}
      <div class="nav-foot">
        <button class="reset" onclick={() => { resetAll(); save(); }}>
          Сбросить всё
        </button>
      </div>
    </aside>

    <section class="content">
      <header class="content-head">
        <div class="ch-title">
          <Icon name={activeMeta.icon} size={20} />
          <h2>{activeMeta.label}</h2>
        </div>
        <button class="x" onclick={() => onclose()} title="Закрыть"><Icon name="close" size={18} /></button>
      </header>

      <div class="scroll">
        {#if active === "appearance"}
          <div class="group anim">
            <h3>Тема</h3>
            <div class="field">
              <span class="flabel">Оформление</span>
              <Segmented
                bind:value={settings.appearance.theme}
                options={[
                  { value: "auto", label: "Системная" },
                  { value: "light", label: "Светлая" },
                  { value: "dark", label: "Тёмная" }
                ]}
                onchange={save}
              />
            </div>
            <div class="field">
              <span class="flabel">Стиль интерфейса</span>
              <Segmented
                bind:value={settings.appearance.platformOverride}
                options={[
                  { value: "auto", label: "Auto" },
                  { value: "fluent", label: "Windows" },
                  { value: "material", label: "Android" },
                  { value: "liquid", label: "iOS" }
                ]}
                onchange={save}
              />
            </div>
            <div class="field">
              <span class="flabel">Плотность</span>
              <Segmented
                bind:value={settings.appearance.density}
                options={[
                  { value: "comfortable", label: "Просторно" },
                  { value: "compact", label: "Компактно" }
                ]}
                onchange={save}
              />
            </div>
          </div>

          <div class="group">
            <h3>Цвета</h3>
            <div class="field column">
              <span class="flabel">Акцент</span>
              <div class="accents">
                {#each ACCENTS as a (a.value)}
                  <button
                    class="accent"
                    class:sel={(settings.appearance.accent || "") === a.value}
                    style="--ac:{a.value || '#00d4aa'}"
                    title={a.label}
                    onclick={() => { settings.appearance.accent = a.value; save(); }}
                  ></button>
                {/each}
              </div>
            </div>
            <div class="field">
              <span class="flabel">Градиентный фон</span>
              <Toggle checked={settings.appearance.gradientBackground} onchange={(v) => { settings.appearance.gradientBackground = v; save(); }} />
            </div>
            {#if settings.appearance.gradientBackground}
              <div class="field column">
                <span class="flabel">Тема фона</span>
                <div class="grad-themes">
                  {#each Object.entries(GRADIENTS) as [id, colors] (id)}
                    <button
                      class="grad"
                      class:sel={settings.appearance.gradientTheme === id}
                      style="background: linear-gradient(135deg, {colors})"
                      title={id}
                      onclick={() => { settings.appearance.gradientTheme = id as any; save(); }}
                    ></button>
                  {/each}
                </div>
              </div>
              <div class="field column">
                <span class="flabel">Насыщенность</span>
                <input
                  type="range"
                  min="0.2"
                  max="1.4"
                  step="0.05"
                  bind:value={settings.appearance.gradientIntensity}
                  oninput={save}
                />
              </div>
            {/if}
          </div>

          <div class="group">
            <h3>Движение</h3>
            <div class="field">
              <span class="flabel">Анимации</span>
              <Toggle checked={settings.appearance.animations} onchange={(v) => { settings.appearance.animations = v; save(); }} />
            </div>
            {#if settings.appearance.animations}
              <div class="field">
                <span class="flabel">Скорость</span>
                <Segmented
                  bind:value={settings.appearance.speed}
                  options={[
                    { value: "slow", label: "Плавно" },
                    { value: "normal", label: "Обычно" },
                    { value: "fast", label: "Быстро" }
                  ]}
                  onchange={save}
                />
              </div>
            {/if}
            <div class="field column">
              <span class="flabel">Скругление ({Math.round(settings.appearance.radiusScale * 100)}%)</span>
              <input
                type="range"
                min="0"
                max="2"
                step="0.05"
                bind:value={settings.appearance.radiusScale}
                oninput={save}
              />
            </div>
          </div>

          <div class="group">
            <h3>Панели</h3>
            <div class="field">
              <span class="flabel">Всегда показывать адресную строку</span>
              <Toggle checked={settings.appearance.alwaysShowAddressBar} onchange={(v) => { settings.appearance.alwaysShowAddressBar = v; save(); }} />
            </div>
          </div>
        {:else if active === "privacy"}
          <div class="group">
            <h3>Профиль защиты</h3>
            <p class="hint">Пресет задаёт набор ниже. Меняете любой пункт — профиль становится «Свой».</p>
            <Segmented bind:value={settings.privacy.preset} options={[...presetOptions]} onchange={(v) => v !== "custom" && setPreset(v as any)} />
          </div>

          <div class="group">
            <h3>Блокировка</h3>
            {#each privacyToggles as t (t.key)}
              <div class="field">
                <div class="label-2">
                  <span>{t.title}</span>
                  <small>{t.sub}</small>
                </div>
                <Toggle
                  checked={settings.privacy[t.key] as boolean}
                  onchange={(v) => { (settings.privacy[t.key] as boolean) = v; markCustom(); save(); }}
                />
              </div>
            {/each}
          </div>

          <div class="group">
            <h3>DNS-over-HTTPS</h3>
            <div class="chips">
              {#each Object.entries(DOH_LABELS) as [id, label] (id)}
                <button class="chip" class:sel={settings.privacy.doh === id} onclick={() => { settings.privacy.doh = id as any; save(); }}>
                  {label}
                </button>
              {/each}
            </div>
            {#if settings.privacy.doh === "nextdns"}
              <input class="text-input" placeholder="NextDNS ID" bind:value={settings.privacy.dohCustom} oninput={save} />
            {/if}
            <div class="field" style="margin-top:12px">
              <span class="flabel">Политика Referer</span>
              <Segmented
                bind:value={settings.privacy.referrer}
                options={[
                  { value: "no-referrer", label: "Не отправлять" },
                  { value: "strict-origin", label: "Только origin" },
                  { value: "same-origin", label: "Same-origin" }
                ]}
                onchange={(v) => { settings.privacy.referrer = v; save(); }}
              />
            </div>
          </div>
        {:else if active === "search"}
          <div class="group">
            <h3>Поисковая система</h3>
            <div class="engine-list">
              {#each Object.entries(SEARCH_ENGINES) as [id, e] (id)}
                <button class="engine" class:sel={settings.search.engine === id} onclick={() => { settings.search.engine = id as any; save(); }}>
                  <span class="engine-icon"><Icon name="search" size={16} animate={false} /></span>
                  <span>{e.label}</span>
                  {#if settings.search.engine === id}<span class="tick"><Icon name="check" size={14} animate={false} /></span>{/if}
                </button>
              {/each}
            </div>
            <div class="field" style="margin-top:12px">
              <span class="flabel">Подсказки при вводе</span>
              <Toggle checked={settings.search.suggestions} onchange={(v) => { settings.search.suggestions = v; save(); }} />
            </div>
          </div>
        {:else if active === "history"}
          <div class="group">
            <h3>Запись истории</h3>
            <div class="field">
              <span class="flabel">Сохранять историю</span>
              <Toggle checked={settings.history.enabled} onchange={(v) => { settings.history.enabled = v; save(); }} />
            </div>
            <div class="field">
              <span class="flabel">Записывать поисковые запросы</span>
              <Toggle checked={settings.history.recordSearch} onchange={(v) => { settings.history.recordSearch = v; save(); }} />
            </div>
            <div class="field">
              <span class="flabel">Срок хранения</span>
              <Segmented
                bind:value={settings.history.retentionDays}
                options={[
                  { value: 1, label: "1 день" },
                  { value: 7, label: "7 дней" },
                  { value: 30, label: "30 дней" },
                  { value: 90, label: "90 дней" },
                  { value: 0, label: "Бессрочно" }
                ]}
                onchange={save}
              />
            </div>
            <div class="stat-row">
              <span>{history.items.length} записей · {sizeKb} КБ</span>
              <button class="danger" onclick={clearHistory} disabled={history.items.length === 0}>
                <Icon name="trash" size={15} animate={false} /> Очистить историю
              </button>
            </div>
          </div>
        {:else if active === "tabs"}
          <div class="group">
            <h3>Вкладки и сессии</h3>
            <div class="field">
              <span class="flabel">Восстанавливать сессию при запуске</span>
              <Toggle checked={settings.tabs.restoreSession} onchange={(v) => { settings.tabs.restoreSession = v; save(); }} />
            </div>
            <div class="field">
              <span class="flabel">Очищать всё при выходе</span>
              <Toggle checked={settings.advanced.clearOnExit} onchange={(v) => { settings.advanced.clearOnExit = v; save(); }} />
            </div>
          </div>
        {:else if active === "updates"}
          <div class="group">
            <h3>Обновления</h3>
            <div class="field">
              <span class="flabel">Текущая версия</span>
              <span class="ver">Obscura {appversion}</span>
            </div>
            <div class="field">
              <span class="flabel">Канал</span>
              <Segmented
                bind:value={settings.updates.channel}
                options={[
                  { value: "stable", label: "Stable" },
                  { value: "beta", label: "Beta" },
                  { value: "nightly", label: "Nightly" }
                ]}
                onchange={save}
              />
            </div>
            <div class="field">
              <span class="flabel">Проверять автоматически</span>
              <Toggle checked={settings.updates.autoCheck} onchange={(v) => { settings.updates.autoCheck = v; save(); }} />
            </div>
            <div class="update-row">
              <button class="ghost" onclick={checkUpdates} disabled={checking}>
                <Icon name="refresh" size={15} spin={checking} /> {checking ? "Проверяю…" : "Проверить"}
              </button>
              {#if pendingUpdate}
                <button class="primary" onclick={installUpdateClick}>
                  <Icon name="download" size={15} animate={false} /> Обновить до {pendingUpdate.version}
                </button>
              {/if}
            </div>
            {#if updateProgress > 0 && updateProgress < 100}
              <div class="progress"><div class="bar" style="width:{updateProgress}%"></div></div>
            {/if}
            {#if updateStatus}<p class="status">{updateStatus}</p>{/if}
            <p class="hint">Android обновляется вручную из GitHub Releases.</p>
          </div>
        {:else if active === "advanced"}
          <div class="group">
            <h3>Браузер по умолчанию</h3>
            <div class="default-row">
              <div class="default-state" class:ok={defaultBrowser}>
                <span class="ds-dot"></span>
                {#if defaultBrowser}
                  Obscura — браузер по умолчанию
                {:else}
                  Obscura не является браузером по умолчанию
                {/if}
              </div>
              <div class="row-actions">
                <button class="ghost" onclick={makeDefault}>
                  <Icon name="star" size={15} animate={false} />
                  {defaultBrowser ? "Открыть настройки Windows" : "Сделать по умолчанию"}
                </button>
                <button class="ghost small" onclick={refreshDefault} title="Обновить статус">
                  <Icon name="refresh" size={15} />
                </button>
              </div>
            </div>
            <p class="hint">Откроются системные настройки Windows — выберите Obscura для протоколов HTTP и HTTPS.</p>
          </div>

          <div class="group">
            <h3>Производительность</h3>
            <div class="field">
              <span class="flabel">Аппаратное ускорение</span>
              <Toggle checked={settings.advanced.hardwareAcceleration} onchange={(v) => { settings.advanced.hardwareAcceleration = v; save(); }} />
            </div>
            <div class="field">
              <span class="flabel">Телеметрия</span>
              <Toggle checked={settings.advanced.telemetry} onchange={(v) => { settings.advanced.telemetry = v; save(); }} />
            </div>
            <p class="hint">Телеметрия по умолчанию выключена и не влияет на функциональность.</p>
          </div>
        {:else if active === "about"}
          <div class="about">
            <div class="about-logo">
              <Icon name="eye" size={40} />
            </div>
            <h2>Obscura</h2>
            <p class="ver-line">Версия {appversion}</p>
            <p class="about-text">
              Приватный браузер. Без телеметрии. С открытой логикой приватности.
            </p>
            <div class="about-rows">
              <div><span>Движок</span><span>Tauri 2 + системный WebView</span></div>
              <div><span>UI</span><span>Svelte 5</span></div>
              <div><span>Логика</span><span>Rust</span></div>
              <div><span>Репозиторий</span><span>github.com/Greznish297477/obscura</span></div>
            </div>
          </div>
        {/if}
      </div>
    </section>
  </div>
</div>

<style>
  .overlay {
    position: fixed;
    inset: 0;
    z-index: 50;
    display: grid;
    place-items: center;
    padding: var(--space-4);
    background: color-mix(in srgb, #000 45%, transparent);
    backdrop-filter: blur(6px);
    -webkit-backdrop-filter: blur(6px);
    animation: fade 200ms ease both;
  }
  @keyframes fade { from { opacity: 0; } }

  .window {
    display: grid;
    grid-template-columns: 220px 1fr;
    width: min(900px, 100%);
    height: min(640px, 88vh);
    border-radius: var(--radius-xl);
    overflow: hidden;
    background: var(--color-surface-strong);
    backdrop-filter: var(--backdrop-blur);
    -webkit-backdrop-filter: var(--backdrop-blur);
    border: 1px solid var(--color-stroke);
    box-shadow: var(--shadow-elevation-3);
    animation: rise 300ms var(--motion-ease-emphasized) both;
  }
  @keyframes rise {
    from { opacity: 0; transform: translateY(14px) scale(0.98); }
  }
  @media (max-width: 680px) {
    .window { grid-template-columns: 1fr; grid-template-rows: auto 1fr; height: 92vh; }
  }

  .nav {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: var(--space-3);
    background: var(--color-surface-variant);
    border-right: 1px solid var(--color-stroke);
    overflow: auto;
  }
  @media (max-width: 680px) {
    .nav { flex-direction: row; overflow-x: auto; border-right: none; border-bottom: 1px solid var(--color-stroke); }
    .nav-head, .nav-foot { display: none; }
  }
  .nav-head {
    display: flex;
    align-items: center;
    gap: 8px;
    font-weight: 600;
    padding: 6px 10px var(--space-3);
    color: var(--color-on-surface);
  }
  .nav-head :global(.nav-gear) { color: var(--color-primary); }

  .nav-item {
    position: relative;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 9px 12px;
    border: none;
    border-radius: var(--radius-m);
    background: transparent;
    color: var(--color-on-surface-muted);
    font: inherit;
    font-size: 13px;
    cursor: pointer;
    white-space: nowrap;
    transition: color var(--motion-fast), background-color var(--motion-fast), transform var(--motion-fast);
    animation: nav-in 260ms var(--motion-ease-decelerate) both;
    animation-delay: var(--d);
  }
  @keyframes nav-in { from { opacity: 0; transform: translateX(-6px); } }
  .nav-item:hover { color: var(--color-on-surface); background: var(--color-surface-hover); }
  .nav-item.active {
    color: var(--color-on-primary);
    background: var(--color-primary);
  }
  .nav-dot {
    margin-left: auto;
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: currentColor;
    animation: icon-pop 300ms var(--motion-ease-spring);
  }
  @keyframes icon-pop { 0% { transform: scale(0); } 60% { transform: scale(1.4); } 100% { transform: scale(1); } }

  .nav-foot { margin-top: auto; padding-top: var(--space-3); }
  .reset {
    width: 100%;
    padding: 9px;
    border: 1px solid var(--color-stroke);
    border-radius: var(--radius-m);
    background: transparent;
    color: var(--color-on-surface-muted);
    font: inherit;
    font-size: 12px;
    cursor: pointer;
    transition: color var(--motion-fast), background-color var(--motion-fast);
  }
  .reset:hover { color: var(--color-danger); background: color-mix(in srgb, var(--color-danger) 10%, transparent); }

  .content { display: flex; flex-direction: column; min-width: 0; }
  .content-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: var(--space-4);
    border-bottom: 1px solid var(--color-stroke);
  }
  .ch-title { display: flex; align-items: center; gap: 10px; }
  .ch-title :global(.icon) { color: var(--color-primary); }
  h2 { margin: 0; font-size: 17px; }
  .x {
    display: grid; place-items: center;
    width: 34px; height: 34px;
    border: none; border-radius: var(--radius-m);
    background: transparent; color: var(--color-on-surface);
    cursor: pointer; transition: background-color var(--motion-fast);
  }
  .x:hover { background: var(--color-surface-hover); }

  .scroll { flex: 1; overflow: auto; padding: var(--space-4); }

  .group { animation: sec-in 300ms var(--motion-ease-decelerate) both; }
  @keyframes sec-in { from { opacity: 0; transform: translateY(8px); } }
  .group + .group { margin-top: var(--space-4); }

  h3 {
    margin: 0 0 var(--space-2);
    font-size: 12px;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    color: var(--color-on-surface-muted);
  }

  .field {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    padding: 10px 0;
    border-bottom: 1px solid var(--color-stroke);
  }
  .field.column { flex-direction: column; align-items: stretch; gap: 8px; }
  .field > .flabel { font-size: 13px; }
  .label-2 { display: flex; flex-direction: column; gap: 2px; }
  .label-2 span { font-size: 13px; }
  .label-2 small { font-size: 11px; color: var(--color-on-surface-muted); }

  .hint { font-size: 12px; color: var(--color-on-surface-muted); margin: 0 0 var(--space-2); }
  .ver { font-size: 13px; color: var(--color-on-surface-muted); }

  .accents { display: flex; gap: 10px; flex-wrap: wrap; }
  .accent {
    width: 30px; height: 30px;
    border-radius: 50%;
    border: 2px solid transparent;
    background: var(--ac);
    cursor: pointer;
    transition: transform var(--motion-fast) var(--motion-ease-spring), box-shadow var(--motion-fast);
  }
  .accent:hover { transform: scale(1.12); }
  .accent.sel { box-shadow: 0 0 0 2px var(--color-surface-strong), 0 0 0 4px var(--ac); }

  .grad-themes { display: flex; gap: 10px; flex-wrap: wrap; }
  .grad {
    width: 46px; height: 34px;
    border-radius: var(--radius-m);
    border: 2px solid transparent;
    cursor: pointer;
    transition: transform var(--motion-fast) var(--motion-ease-spring), box-shadow var(--motion-fast);
  }
  .grad:hover { transform: scale(1.06); }
  .grad.sel { box-shadow: 0 0 0 2px var(--color-surface-strong), 0 0 0 4px var(--color-primary); }

  input[type="range"] {
    width: 100%;
    accent-color: var(--color-primary);
    cursor: pointer;
  }

  .chips { display: flex; flex-wrap: wrap; gap: 8px; }
  .chip {
    padding: 8px 12px;
    border-radius: var(--radius-full);
    border: 1px solid var(--color-stroke);
    background: transparent;
    color: var(--color-on-surface);
    font: inherit;
    font-size: 12px;
    cursor: pointer;
    transition: background-color var(--motion-fast), border-color var(--motion-fast), transform var(--motion-fast);
  }
  .chip:hover { transform: translateY(-1px); }
  .chip.sel { background: var(--color-primary); color: var(--color-on-primary); border-color: transparent; }

  .text-input {
    width: 100%;
    margin-top: 10px;
    height: 38px;
    padding: 0 12px;
    border-radius: var(--radius-m);
    border: 1px solid var(--color-stroke);
    background: var(--color-surface);
    color: var(--color-on-surface);
    font: inherit;
    outlines: none;
  }
  .text-input:focus { outline: none; border-color: var(--color-primary); box-shadow: var(--focus-ring); }

  .engine-list { display: grid; gap: 6px; }
  .engine {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 12px;
    border-radius: var(--radius-m);
    border: 1px solid var(--color-stroke);
    background: transparent;
    color: var(--color-on-surface);
    font: inherit;
    font-size: 13px;
    cursor: pointer;
    transition: background-color var(--motion-fast), border-color var(--motion-fast);
  }
  .engine:hover { background: var(--color-surface-hover); }
  .engine.sel { border-color: var(--color-primary); background: color-mix(in srgb, var(--color-primary) 10%, transparent); }
  .engine-icon { display: grid; place-items: center; color: var(--color-on-surface-muted); }
  .tick { margin-left: auto; color: var(--color-primary); display: grid; place-items: center; }

  .stat-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    margin-top: var(--space-3);
    font-size: 12px;
    color: var(--color-on-surface-muted);
  }
  .danger {
    display: inline-flex; align-items: center; gap: 6px;
    height: 34px; padding: 0 14px;
    border: none; border-radius: var(--radius-full);
    background: var(--color-danger); color: #fff;
    font: inherit; font-size: 12px; cursor: pointer;
    transition: filter var(--motion-fast);
  }
  .danger:hover { filter: brightness(1.08); }
  .danger:disabled { opacity: 0.4; cursor: default; }

  .update-row { display: flex; gap: 8px; margin-top: var(--space-3); flex-wrap: wrap; }

  .default-row { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); padding: 10px 0; flex-wrap: wrap; }
  .default-state { display: flex; align-items: center; gap: 8px; font-size: 13px; color: var(--color-on-surface-muted); }
  .ds-dot { width: 9px; height: 9px; border-radius: 50%; background: var(--color-on-surface-muted); opacity: 0.5; }
  .default-state.ok { color: var(--color-primary); }
  .default-state.ok .ds-dot { background: var(--color-primary); opacity: 1; box-shadow: 0 0 0 4px color-mix(in srgb, var(--color-primary) 22%, transparent); animation: dot-glow 2s ease-in-out infinite; }
  @keyframes dot-glow { 50% { box-shadow: 0 0 0 7px color-mix(in srgb, var(--color-primary) 5%, transparent); } }
  .row-actions { display: flex; gap: 6px; }
  .ghost.small { padding: 0 10px; height: 38px; }
  .ghost.small :global(.icon) { transition: transform var(--motion-medium) var(--motion-ease-primary); }
  .ghost.small:hover :global(.icon) { transform: rotate(120deg); }  .ghost {
    display: inline-flex; align-items: center; gap: 6px;
    height: 38px; padding: 0 14px;
    border: 1px solid var(--color-stroke); border-radius: var(--radius-m);
    background: transparent; color: var(--color-on-surface);
    font: inherit; font-size: 13px; cursor: pointer;
    transition: background-color var(--motion-fast);
  }
  .ghost:hover:not(:disabled) { background: var(--color-surface-hover); }
  .ghost:disabled { opacity: 0.5; cursor: default; }
  .primary {
    display: inline-flex; align-items: center; gap: 6px;
    height: 38px; padding: 0 14px;
    border: none; border-radius: var(--radius-m);
    background: var(--color-primary); color: var(--color-on-primary);
    font: inherit; font-size: 13px; font-weight: 500; cursor: pointer;
    transition: filter var(--motion-fast), transform var(--motion-fast);
  }
  .primary:hover { filter: brightness(1.07); }
  .primary:active { transform: scale(0.98); }
  .progress { height: 4px; border-radius: var(--radius-full); background: var(--color-surface-variant); overflow: hidden; margin-top: 12px; }
  .bar { height: 100%; background: var(--color-primary); transition: width var(--motion-medium); }
  .status { font-size: 12px; color: var(--color-on-surface); margin: 12px 0 0; }

  .about { display: flex; flex-direction: column; align-items: center; text-align: center; gap: 8px; padding-top: var(--space-4); }
  .about-logo {
    display: grid; place-items: center;
    width: 84px; height: 84px; border-radius: 50%;
    background: var(--color-primary-container); color: var(--color-on-primary-container);
    animation: icon-pop 400ms var(--motion-ease-spring);
  }
  .about h2 { font-size: 22px; }
  .ver-line { margin: 0; font-size: 12px; color: var(--color-on-surface-muted); }
  .about-text { margin: var(--space-2) 0; color: var(--color-on-surface-muted); max-width: 40ch; }
  .about-rows { width: 100%; margin-top: var(--space-3); display: grid; gap: 1px; }
  .about-rows > div {
    display: flex; justify-content: space-between;
    padding: 10px 0; border-bottom: 1px solid var(--color-stroke);
    font-size: 13px;
  }
  .about-rows > div span:first-child { color: var(--color-on-surface-muted); }
</style>