mod history_import;
mod privacy;

use privacy::PrivacyEngine;
use std::sync::Mutex;
use tauri_plugin_updater::UpdaterExt;

#[tauri::command]
fn privacy_check_url(url: String, engine: tauri::State<'_, Mutex<PrivacyEngine>>) -> Result<serde_json::Value, String> {
    let e = engine.lock().map_err(|_| "lock")?;
    let categories = e.classify(&url);
    Ok(serde_json::json!({
        "blocked": !categories.is_empty(),
        "categories": categories
    }))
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
async fn updater_check(app: tauri::AppHandle) -> Result<Option<serde_json::Value>, String> {
    let updater = app.updater().map_err(|e| e.to_string())?;
    match updater.check().await {
        Ok(Some(u)) => Ok(Some(serde_json::json!({
            "version": u.version,
            "currentVersion": u.current_version,
            "date": u.date.map(|d| d.to_string()),
            "body": u.body
        }))),
        Ok(None) => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}

#[tauri::command]
async fn updater_install(app: tauri::AppHandle) -> Result<(), String> {
    let updater = app.updater().map_err(|e| e.to_string())?;
    let update = updater
        .check()
        .await
        .map_err(|e| e.to_string())?
        .ok_or("Обновлений нет")?;

    let handle = app.clone();
    update
        .download_and_install(
            move |chunk, total| {
                use tauri::Emitter;
                let _ = handle.emit(
                    "updater://progress",
                    serde_json::json!({ "chunk": chunk, "total": total }),
                );
            },
            || {},
        )
        .await
        .map_err(|e| e.to_string())?;

    app.restart();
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
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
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