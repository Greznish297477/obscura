# Obscura

Приватный браузер для Windows и Android. UI на Svelte 5, оболочка на Tauri 2, логика приватности на Rust.

- **Пакет:** `app.obscura.browser`
- **Версия:** 0.1.0
- **Репозиторий:** https://github.com/Greznish297477/obscura

## Стек

| Слой | Технология |
|------|-----------|
| Оболочка | Tauri 2 |
| UI | Svelte 5 (runes) + Vite |
| Логика | Rust |
| Стили | Material 3 / Fluent 2 / Liquid Glass через CSS-переменные |
| Движок страниц | системный WebView (WebView2 / Android WebView) |

## Требования (Windows)

- Node.js 20+
- Rust 1.77+ (`rustup`)
- Android SDK + NDK (для Android)
- Java 17+ (для Android Gradle)

`cargo` и `adb` могут отсутствовать в PATH — используй полные пути:

```powershell
$env:Path += ";$env:USERPROFILE\.cargo\bin;$env:LOCALAPPDATA\Android\Sdk\platform-tools"
```

## Разработка

```powershell
npm install
npm run dev          # только фронтенд в браузере (http://localhost:1420)
npm run build        # сборка фронтенда в dist/
```

Полноценный запуск окна Tauri (после установки CLI, см. ниже):

```powershell
tauri dev
tauri build
```

### Если `npm run tauri` падает с «An Application Control policy has blocked this file»

Системная политика (WDAC/App Control) блокирует нативный `.node`-модуль Tauri CLI. Решение — установить CLI в виде обычного exe:

```powershell
cargo install tauri-cli --version "^2" --locked
# затем используй команду tauri напрямую
tauri --version
```

## Android

```powershell
npx tauri android init --ci
node scripts/android-signing.mjs      # подвязывает keystore к release
tauri android dev                      # запуск на подключённом телефоне
tauri android build --apk              # debug APK
tauri android build --apk --release    # подписанный release APK
```

Телефон по USB:

```powershell
adb devices
adb install -r src-tauri/gen/android/app/build/outputs/apk/universal/release/app-universal-release.apk
adb logcat -s "obscura" "chromium" "*:S"
```

Подробности по подписи — в [docs/SIGNING.md](docs/SIGNING.md).

## Автообновление

Desktop (Windows/Linux/macOS) обновляется через `tauri-plugin-updater` из GitHub Releases.
Android обновляется вручную из GitHub Releases (официальный плагин Android не поддерживает).

Полная инструкция — в [docs/UPDATER.md](docs/UPDATER.md).

## Дизайн-система

Три платформенных темы включаются автоматически по user-agent:

| Платформа | `data-platform` | Особенности |
|-----------|-----------------|-------------|
| Windows | `fluent` | Mica/Acrylic, радиус 4-12px |
| Android | `material` | Material 3 Expressive, радиус 12-28px |
| iOS | `liquid` | Стекло, backdrop-filter, пружинные анимации |

Токены: `src/core/theme/tokens.css`
Анимации: `src/core/theme/animations.css` + `src/core/animations.ts`
Все анимации используют только `transform`/`opacity` и уважают `prefers-reduced-motion`.

## Структура

```
obscura/
├── src/                      # Svelte UI
│   ├── App.svelte
│   ├── main.ts
│   └── core/
│       ├── platform.ts       # определение платформы
│       ├── animations.ts     # WAAPI + FLIP + stagger
│       ├── updater.ts        # проверка обновлений
│       ├── components/
│       └── theme/
├── src-tauri/                # Rust
│   ├── src/
│   │   ├── lib.rs
│   │   ├── main.rs
│   │   └── privacy.rs        # движок блокировки
│   ├── capabilities/
│   └── tauri.conf.json
├── scripts/
│   ├── make_icons.py
│   ├── bump-version.mjs
│   └── android-signing.mjs
└── .github/workflows/release.yml
```
