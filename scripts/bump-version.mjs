#!/usr/bin/env node
// Синхронизирует версию во всех трёх файлах и не даёт им разъехаться.
// Использование: node scripts/bump-version.mjs 0.2.0
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const v = process.argv[2];

if (!v || !/^\d+\.\d+\.\d+$/.test(v)) {
  console.error("Usage: node scripts/bump-version.mjs 0.2.0");
  process.exit(1);
}

function patch(rel, re, label) {
  const p = join(root, rel);
  const src = readFileSync(p, "utf8");
  if (!re.test(src)) {
    console.error(`✗ не нашёл поле версии в ${label}`);
    process.exit(1);
  }
  writeFileSync(p, src.replace(re, `$1"${v}"`), "utf8");
  console.log(`✓ ${label} → ${v}`);
}

patch("package.json", /("version"\s*:\s*)"[^"]+"/, "package.json");
patch("src-tauri/tauri.conf.json", /("version"\s*:\s*)"[^"]+"/, "tauri.conf.json");
patch("src-tauri/Cargo.toml", /(^\[package\][\s\S]*?^version\s*=\s*)"[^"]+"/m, "Cargo.toml");

console.log(`\nДалее:\n  git commit -am "chore: release v${v}"\n  git tag v${v}\n  git push origin main --follow-tags`);
