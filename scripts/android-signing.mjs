#!/usr/bin/env node
/**
 * Прописывает signingConfig для release-сборки Android в gen/android/app/build.gradle.kts
 * Читает параметры из переменных окружения (в CI) или из ~/.obscura/signing/keystore.properties (локально).
 * Идемпотентен: повторный запуск не дублирует блок.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const gradle = join("src-tauri", "gen", "android", "app", "build.gradle.kts");

if (!existsSync(gradle)) {
  console.error("Сначала выполни: npx tauri android init");
  process.exit(1);
}

function fromProps() {
  const p = join(homedir(), ".obscura", "signing", "keystore.properties");
  if (!existsSync(p)) return null;
  const out = {};
  for (const line of readFileSync(p, "utf8").split(/\r?\n/)) {
    const m = line.match(/^(\w+)=(.*)$/);
    if (m) out[m[1]] = m[2];
  }
  return out;
}

const props = fromProps();
const storeFile = process.env.OBSCURA_KEYSTORE_PATH ?? props?.storeFile;
const storePassword = process.env.OBSCURA_KEYSTORE_PASSWORD ?? props?.storePassword;
const keyAlias = process.env.OBSCURA_KEY_ALIAS ?? props?.keyAlias ?? "obscura";
const keyPassword = process.env.OBSCURA_KEY_PASSWORD ?? props?.keyPassword;

if (!storeFile || !storePassword) {
  console.error("Нет данных keystore. Задай OBSCURA_KEYSTORE_PATH + OBSCURA_KEYSTORE_PASSWORD.");
  process.exit(1);
}

let src = readFileSync(gradle, "utf8");
const marker = "// OBSCURA_SIGNING_BEGIN";

if (src.includes(marker)) {
  console.log("signingConfig уже прописан — пропускаю.");
  process.exit(0);
}

const escapedPath = storeFile.replace(/\\/g, "/");

const signingBlock = `
${marker}
val obscuraStoreFile = System.getenv("OBSCURA_KEYSTORE_PATH") ?: "${escapedPath}"
val obscuraStorePassword = System.getenv("OBSCURA_KEYSTORE_PASSWORD") ?: "${storePassword}"
val obscuraKeyAlias = System.getenv("OBSCURA_KEY_ALIAS") ?: "${keyAlias}"
val obscuraKeyPassword = System.getenv("OBSCURA_KEY_PASSWORD") ?: "${keyPassword}"
// OBSCURA_SIGNING_END
`;

// Вставляем переменные на верхнем уровне (после первого import-блока)
src = src.replace(/^(import .*?\n)(?!import)/ms, (m) => m + signingBlock);

// Добавляем signingConfigs внутрь android { }
const signingConfigs = `
    signingConfigs {
        create("release") {
            storeFile = file(obscuraStoreFile)
            storePassword = obscuraStorePassword
            keyAlias = obscuraKeyAlias
            keyPassword = obscuraKeyPassword
        }
    }
`;

if (!src.includes("signingConfigs")) {
  src = src.replace(/(\n\s*android\s*\{)/, `$1${signingConfigs}`);
}

// Привязываем к release buildType
if (!src.includes('signingConfig = signingConfigs.getByName("release")')) {
  src = src.replace(
    /(buildTypes\s*\{[\s\S]*?release\s*\{)/,
    `$1\n            signingConfig = signingConfigs.getByName("release")`
  );
}

writeFileSync(gradle, src, "utf8");
console.log("✓ signingConfig для release добавлен в", gradle);
