# Автообновление из GitHub Releases

## Как это работает

```
git tag v0.2.0 && git push --follow-tags
        │
        ▼
GitHub Actions (tauri-action)
   сборка → latest.json + *.sig + установщики
        │
        ▼
Приложение: GET .../releases/latest/download/latest.json
   сравнило версию → скачало → проверило подпись pubkey → установило → restart
```

Приложение не «качает что-то по ссылке» — оно качает манифест и проверяет криптоподпись твоим публичным ключом. Без приватного ключа подделать обновление нельзя.

## Шаг 1. Ключи подписи обновлений (один раз, навсегда)

Отдельно от Android-keystore. Это ключ Tauri для верификации пакетов обновлений.

```powershell
$env:Path += ";$env:USERPROFILE\.cargo\bin"
cd obscura
tauri signer generate -w "$env:USERPROFILE\.obscura\updater.key"
```

Выведет **публичный ключ** — вставь его в `src-tauri/tauri.conf.json` → `plugins.updater.pubkey`
(сейчас там заглушка `REPLACE_WITH_UPDATER_PUBLIC_KEY`).

Приватный ключ + пароль → в GitHub Secrets:

| Секрет | Значение |
|--------|----------|
| `TAURI_SIGNING_PRIVATE_KEY` | содержимое `updater.key` целиком |
| `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` | пароль (пустая строка, если не задавал) |

## Шаг 2. Права репозитория

Settings → Actions → General → **Read and write permissions** (иначе релиз не создастся).

## Шаг 3. Сборка и релиз

```powershell
node scripts/bump-version.mjs 0.2.0
git add -A
git commit -m "chore: release v0.2.0"
git tag v0.2.0
git push origin master --follow-tags
```

Workflow `.github/workflows/release.yml` соберёт все платформы и опубликует релиз.

## Шаг 4. Проверка

```powershell
# Манифест должен вернуть JSON с полем version
curl.exe -L https://github.com/Greznish297477/obscura/releases/latest/download/latest.json
```

Затем: поставь версию 0.1.0, опубликуй 0.2.0, в приложении Настройки → Обновления → «Проверить».

## Обязательные условия

- Релиз **опубликован** (не draft) — драфты не видны по `releases/latest`.
- Релиз **не помечен prerelease** — иначе `/releases/latest/` его пропустит.
- `latest.json` лежит **в корне assets** релиза.
- Версия в трёх файлах совпадает с тегом: `package.json`, `tauri.conf.json`, `Cargo.toml`.

## Каналы (stable / beta / nightly)

Приложение читает `settings.updates.channel`, но endpoint один — `releases/latest`.
Для настоящих каналов нужно три workflow с разными тегами (`v*`, `v*-beta`, `v*-nightly`)
и отдельными `updater.endpoints`, выбираемыми по каналу в `updater.ts`.

## Ограничения платформ

| Платформа | Поддержка |
|-----------|-----------|
| Windows | ✅ MSI/NSIS, `installMode: passive` |
| Linux | ✅ AppImage (`.deb` — только с правами) |
| macOS | ✅ DMG, но нужна подпись + нотаризация Apple |
| **Android** | ❌ официальный плагин не поддерживает. Обновление APK — вручную из Releases |

## Windows: SmartScreen

Обновления проверяются подписью Tauri, но SmartScreen всё равно ругается на неподписанный `.exe`.
Нужен сертификат code signing (OV/EV) — отдельные деньги и квест.

## Про приватность

Проверка обновлений ходит на `github.com` — это сетевой запрос к третьей стороне.
Если критично: выключи автопроверку (Настройки → Обновления → «Проверять автоматически»),
оставь только кнопку.