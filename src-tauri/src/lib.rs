mod history_import;
mod privacy;

use privacy::PrivacyEngine;
use std::sync::Mutex;

#[tauri::command]
fn privacy_check_url(url: String, engine: tauri::State<'_, Mutex<PrivacyEngine>>) -> Result<bool, String> {
    let e = engine.lock().map_err(|_| "lock")?;
    Ok(e.is_blocked(&url))
}

#[tauri::command]
fn privacy_stats(engine: tauri::State<'_, Mutex<PrivacyEngine>>) -> Result<serde_json::Value, String> {
    let e = engine.lock().map_err(|_| "lock")?;
    Ok(serde_json::json!({
        "blocked": e.blocked_count(),
        "checks": e.checks_count()
    }))
}

#[tauri::command]
fn privacy_clear_stats(engine: tauri::State<'_, Mutex<PrivacyEngine>>) -> Result<(), String> {
    let mut e = engine.lock().map_err(|_| "lock")?;
    e.reset();
    Ok(())
}

#[tauri::command]
async fn updater_check(_app: tauri::AppHandle) -> Result<Option<serde_json::Value>, String> {
    // Апдейтер отключён до настройки ключа подписи (docs/UPDATER.md).
    Ok(None)
}

#[tauri::command]
async fn updater_install(_app: tauri::AppHandle) -> Result<(), String> {
    Err("Автообновление ещё не настроено".into())
}

#[tauri::command]
fn import_detect_browsers() -> Result<Vec<history_import::DetectedBrowser>, String> {
    Ok(history_import::detect())
}

#[tauri::command]
fn import_history_from(source: String, limit: Option<usize>) -> Result<serde_json::Value, String> {
    let entries = history_import::import(&source, limit.unwrap_or(500))?;
    let count = entries.len();
    Ok(serde_json::json!({
        "entries": entries,
        "count": count
    }))
}

#[tauri::command]
fn default_browser_status() -> bool {
    history_import::is_default()
}

#[tauri::command]
fn open_default_apps() -> Result<(), String> {
    history_import::open_default_apps()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let engine = Mutex::new(PrivacyEngine::new());

    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(engine)
        .invoke_handler(tauri::generate_handler![
            privacy_check_url,
            privacy_stats,
            privacy_clear_stats,
            updater_check,
            updater_install,
            import_detect_browsers,
            import_history_from,
            default_browser_status,
            open_default_apps
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}