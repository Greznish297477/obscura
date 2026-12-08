#!/usr/bin/env node
/**
 * Добавляет release-подпись в сгенерированный gen/android/app/build.gradle.kts.
 * Идемпотентен. Значения берутся из env (CI) или ~/.obscura/signing/keystore.properties (локально).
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
  if (!existsSync(p)) return {};
  const out = {};
  for (const line of readFileSync(p, "utf8").replace(/^\uFEFF/, "").split(/\r?\n/)) {
    const m = line.match(/^(\w+)=(.*)$/);
    if (m) out[m[1]] = m[2];
  }
  return out;
}

const props = fromProps();
const storeFile = process.env.OBSCURA_KEYSTORE_PATH ?? props.storeFile;
const storePassword = process.env.OBSCURA_KEYSTORE_PASSWORD ?? props.storePassword;
const keyAlias = process.env.OBSCURA_KEY_ALIAS ?? props.keyAlias ?? "obscura";
const keyPassword = process.env.OBSCURA_KEY_PASSWORD ?? props.keyPassword;

if (!storeFile || !storePassword) {
  console.error("Нет keystore: задай OBSCURA_KEYSTORE_PATH и OBSCURA_KEYSTORE_PASSWORD");
  process.exit(1);
}

const MARK = "// OBSCURA_SIGNING";
let src = readFileSync(gradle, "utf8");

if (src.includes(MARK)) {
  console.log("Подпись уже прописана — пропускаю.");
  process.exit(0);
}

const g = (v) => String(v ?? "").replace(/\\/g, "/").replace(/"/g, '\\"');

const vars = `
${MARK}_VARS_BEGIN
val obscuraStorePath = System.getenv("OBSCURA_KEYSTORE_PATH") ?: "${g(storeFile)}"
val obscuraStorePassword = System.getenv("OBSCURA_KEYSTORE_PASSWORD") ?: "${g(storePassword)}"
val obscuraKeyAliasValue = System.getenv("OBSCURA_KEY_ALIAS") ?: "${g(keyAlias)}"
val obscuraKeyPassword = System.getenv("OBSCURA_KEY_PASSWORD") ?: "${g(keyPassword)}"
${MARK}_VARS_END
`;

// 1) переменные — после последнего import на верхнем уровне
const importMatches = [...src.matchAll(/^import .*$/gm)];
if (importMatches.length === 0) {
  console.error("Не нашёл import-блок в build.gradle.kts");
  process.exit(1);
}
const lastImport = importMatches[importMatches.length - 1];
const insertAt = lastImport.index + lastImport[0].length;
src = src.slice(0, insertAt) + "\n" + vars + src.slice(insertAt);

// 2) signingConfigs — первым делом внутри android { }
const signingConfigs = `
    ${MARK}_CONFIGS_BEGIN
    signingConfigs {
        create("release") {
            storeFile = file(obscuraStorePath)
            storePassword = obscuraStorePassword
            keyAlias = obscuraKeyAliasValue
            keyPassword = obscuraKeyPassword
        }
    }
    ${MARK}_CONFIGS_END
`;

const androidIdx = src.indexOf("\nandroid {");
if (androidIdx === -1) {
  console.error("Не нашёл блок android { }");
  process.exit(1);
}
let bodyStart = androidIdx + "\nandroid {".length;
src = src.slice(0, bodyStart) + signingConfigs + src.slice(bodyStart);

// 3) привязать к release buildType
const releaseRe = /(getByName\("release"\)\s*\{)/;
if (!releaseRe.test(src)) {
  console.error("Не нашёл getByName(\"release\")");
  process.exit(1);
}
src = src.replace(releaseRe, `$1\n            signingConfig = signingConfigs.getByName("release")`);

writeFileSync(gradle, src, "utf8");
console.log("✓ release-подпись добавлена в", gradle);
