# Подпись Android (отдельное приложение)

Obscura должен быть **независимым приложением**, а не обновлением другого проекта.
В Android идентичность приложения определяют две вещи:

1. **`applicationId`** — `app.obscura.browser` (уже задан в `tauri.conf.json` → `identifier`)
2. **Подпись (keystore)** — своя, отдельная от любых других приложений

Если хотя бы одно из двух совпадёт с другим приложением, установка перетрёт его.
Поэтому мы создали отдельный keystore.

## Что уже сделано

```
C:\Users\Gryaz\.obscura\signing\
├── obscura-release.keystore   # ключ (RSA 4096, PKCS12, до 2056 года)
└── keystore.properties        # пароль, alias, путь
```

Отпечаток: `15:41:8E:BB:0A:8A:6E:24:...:90:19`
Alias: `obscura`

> Эти файлы **вне репозитория** и не должны туда попадать. `.gitignore` их исключает.

## Сделай бэкап сейчас

Скопируй **оба** файла из `C:\Users\Gryaz\.obscura\signing\` в два независимых места
(флешка + облако). Если потеряешь keystore:

- Android не даст обновить установленное приложение (подпись не совпадёт);
- придётся просить пользователей удалить приложение и поставить заново.

Пароль лежит в `keystore.properties` в поле `storePassword`.

## Как подпись подключается к сборке

```powershell
npx tauri android init --ci
node scripts/android-signing.mjs
```

Скрипт находит `src-tauri/gen/android/app/build.gradle.kts` и добавляет:

```kotlin
signingConfigs {
    create("release") {
        storeFile = file(obscuraStoreFile)
        storePassword = obscuraStorePassword
        keyAlias = obscuraKeyAlias
        keyPassword = obscuraKeyPassword
    }
}
```

Значения берутся из `~/.obscura/signing/keystore.properties` локально
или из переменных окружения в CI:

| Переменная | Смысл |
|-----------|-------|
| `OBSCURA_KEYSTORE_PATH` | путь к `.keystore` |
| `OBSCURA_KEYSTORE_PASSWORD` | пароль хранилища |
| `OBSCURA_KEY_ALIAS` | `obscura` |
| `OBSCURA_KEY_PASSWORD` | пароль ключа |

## GitHub Actions: секреты для Android

Settings → Secrets and variables → Actions:

| Секрет | Значение |
|--------|----------|
| `ANDROID_KEYSTORE_BASE64` | `base64 -w0 obscura-release.keystore` |
| `ANDROID_KEYSTORE_PASSWORD` | пароль |
| `ANDROID_KEY_ALIAS` | `obscura` |
| `ANDROID_KEY_PASSWORD` | пароль ключа |

Получить base64 в PowerShell:

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("$env:USERPROFILE\.obscura\signing\obscura-release.keystore")) | Set-Clipboard
```

В workflow перед сборкой APK добавь шаг, который восстанавливает keystore:

```yaml
      - name: Restore keystore
        run: |
          echo "${{ secrets.ANDROID_KEYSTORE_BASE64 }}" | base64 -d > $RUNNER_TEMP/obscura.keystore
          echo "OBSCURA_KEYSTORE_PATH=$RUNNER_TEMP/obscura.keystore" >> $GITHUB_ENV
          echo "OBSCURA_KEYSTORE_PASSWORD=${{ secrets.ANDROID_KEYSTORE_PASSWORD }}" >> $GITHUB_ENV
          echo "OBSCURA_KEY_ALIAS=${{ secrets.ANDROID_KEY_ALIAS }}" >> $GITHUB_ENV
          echo "OBSCURA_KEY_PASSWORD=${{ secrets.ANDROID_KEY_PASSWORD }}" >> $GITHUB_ENV

      - name: Wire signing into Gradle
        run: node scripts/android-signing.mjs
```

## Проверка, что приложения действительно отдельные

```powershell
# пакет и отпечаток установленного приложения
adb shell dumpsys package app.obscura.browser | Select-String "versionName|versionCode"

# список всех пакетов, где есть obscura и freshgram одновременно
adb shell pm list packages | Select-String "obscura|freshgram"
```

Ожидаемо: `package:app.obscura.browser` и `package:app.freshgram.android` присутствуют
одновременно и не мешают друг другу.

## Release-подпись и отладка

`tauri android build --apk` без `--release` подписывается debug-ключом Android —
это нормально для тестов, но такой APK **не совместим** с release-подписью.
Для теста автообновления и «настоящей» установки используй `--release`.
