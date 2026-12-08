use serde::Serialize;
use std::path::{Path, PathBuf};

#[derive(Debug, Serialize, Clone)]
pub struct ImportEntry {
    pub url: String,
    pub title: String,
    pub ts: i64,
}

#[derive(Debug, Serialize, Clone)]
pub struct DetectedBrowser {
    pub id: String,
    pub name: String,
    pub available: bool,
}

fn local() -> Option<PathBuf> {
    std::env::var_os("LOCALAPPDATA").map(PathBuf::from)
}

fn roaming() -> Option<PathBuf> {
    std::env::var_os("APPDATA").map(PathBuf::from)
}

fn home() -> Option<PathBuf> {
    std::env::var_os("USERPROFILE")
        .map(PathBuf::from)
        .or_else(|| std::env::var_os("HOME").map(PathBuf::from))
}

/// Путь к SQLite-файлу истории конкретного браузера (первый найденный профиль).
fn history_db(id: &str) -> Option<(PathBuf, DbKind)> {
    match id {
        "chrome" => local().map(|p| p.join("Google/Chrome/User Data/Default/History")).map(|p| (p, DbKind::Chromium)),
        "edge" => local().map(|p| p.join("Microsoft/Edge/User Data/Default/History")).map(|p| (p, DbKind::Chromium)),
        "brave" => local().map(|p| p.join("BraveSoftware/Brave-Browser/User Data/Default/History")).map(|p| (p, DbKind::Chromium)),
        "vivaldi" => local().map(|p| p.join("Vivaldi/User Data/Default/History")).map(|p| (p, DbKind::Chromium)),
        "opera" => roaming().map(|p| p.join("Opera Software/Opera Stable/History")).map(|p| (p, DbKind::Chromium)),
        "firefox" => find_firefox_places().map(|p| (p, DbKind::Firefox)),
        "yandex" => local().map(|p| p.join("Yandex/YandexBrowser/User Data/Default/History")).map(|p| (p, DbKind::Chromium)),
        _ => None,
    }
}

fn find_firefox_places() -> Option<PathBuf> {
    let base = roaming()?.join("Mozilla/Firefox/Profiles");
    let entries = std::fs::read_dir(&base).ok()?;
    let mut best: Option<(std::time::SystemTime, PathBuf)> = None;
    for e in entries.flatten() {
        let path = e.path().join("places.sqlite");
        if !path.exists() {
            continue;
        }
        let modified = e.metadata().ok().and_then(|m| m.modified().ok());
        if let Some(m) = modified {
            if best.as_ref().map(|(t, _)| m > *t).unwrap_or(true) {
                best = Some((m, path));
            }
        }
    }
    best.map(|(_, p)| p)
}

#[derive(Clone, Copy)]
enum DbKind {
    Chromium,
    Firefox,
}

pub fn detect() -> Vec<DetectedBrowser> {
    let all = [
        ("chrome", "Google Chrome"),
        ("edge", "Microsoft Edge"),
        ("firefox", "Mozilla Firefox"),
        ("brave", "Brave"),
        ("vivaldi", "Vivaldi"),
        ("opera", "Opera"),
        ("yandex", "Яндекс Браузер"),
    ];

    all.iter()
        .map(|(id, name)| DetectedBrowser {
            id: (*id).to_string(),
            name: (*name).to_string(),
            available: history_db(id).map(|(p, _)| p.exists()).unwrap_or(false),
        })
        .collect()
}

/// Копируем БД во временный файл: браузер держит её открытой и может блокировать чтение.
fn copy_to_temp(src: &Path, kind: DbKind) -> Result<PathBuf, String> {
    let ext = match kind {
        DbKind::Chromium => "db",
        DbKind::Firefox => "sqlite",
    };
    let tmp = std::env::temp_dir().join(format!(
        "obscura-import-{}.{}",
        std::process::id(),
        ext
    ));
    std::fs::copy(src, &tmp).map_err(|e| format!("Не удалось прочитать файл истории: {e}"))?;
    Ok(tmp)
}

pub fn import(id: &str, limit: usize) -> Result<Vec<ImportEntry>, String> {
    let (db_path, kind) = history_db(id).ok_or("Браузер не найден")?;
    if !db_path.exists() {
        return Err("Файл истории не найден".into());
    }

    let tmp = copy_to_temp(&db_path, kind)?;
    let result = read_entries(&tmp, kind, limit);
    let _ = std::fs::remove_file(&tmp);
    result
}

fn read_entries(path: &Path, kind: DbKind, limit: usize) -> Result<Vec<ImportEntry>, String> {
    use rusqlite::{Connection, OpenFlags};

    let conn = Connection::open_with_flags(path, OpenFlags::SQLITE_OPEN_READ_ONLY)
        .map_err(|e| format!("Не удалось открыть базу истории: {e}"))?;

    let sql = match kind {
        DbKind::Chromium => {
            "SELECT url, title, last_visit_time FROM urls \
             WHERE hidden = 0 AND last_visit_time > 0 \
             ORDER BY last_visit_time DESC LIMIT ?1"
        }
        DbKind::Firefox => {
            "SELECT url, COALESCE(title, ''), last_visit_date FROM moz_places \
             WHERE last_visit_date IS NOT NULL \
             ORDER BY last_visit_date DESC LIMIT ?1"
        }
    };

    let mut stmt = conn.prepare(sql).map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([limit as i64], |row| {
            let url: String = row.get(0)?;
            let title: String = row.get(1).unwrap_or_default();
            let raw: i64 = row.get(2).unwrap_or(0);
            Ok((url, title, raw))
        })
        .map_err(|e| e.to_string())?;

    let mut out = Vec::new();
    for row in rows.flatten() {
        let (url, title, raw) = row;
        if url.is_empty() || url.starts_with("chrome://") || url.starts_with("about:") {
            continue;
        }
        // Chromium: микросекунды с 1601 года. Firefox: микросекунды с 1970.
        let ts = match kind {
            DbKind::Chromium => raw / 1000 - 11_644_473_600_000,
            DbKind::Firefox => raw / 1000,
        };
        if ts <= 0 {
            continue;
        }
        out.push(ImportEntry { url, title, ts });
    }

    Ok(out)
}

// ---------- Браузер по умолчанию (Windows) ----------

#[cfg(windows)]
pub fn is_default() -> bool {
    use std::process::Command;
    // UserChoice хранит ProgId обработчика http. Формат: <exe>.<hash>
    let out = Command::new("reg")
        .args([
            "query",
            r"HKCU\Software\Microsoft\Windows\Shell\Associations\UrlAssociations\http\UserChoice",
            "/v",
            "ProgId",
        ])
        .output();

    match out {
        Ok(o) => {
            let text = String::from_utf8_lossy(&o.stdout).to_ascii_lowercase();
            text.contains("obscura")
        }
        Err(_) => false,
    }
}

#[cfg(not(windows))]
pub fn is_default() -> bool {
    false
}

#[cfg(windows)]
pub fn open_default_apps() -> Result<(), String> {
    std::process::Command::new("cmd")
        .args(["/C", "start", "", "ms-settings:defaultapps"])
        .spawn()
        .map(|_| ())
        .map_err(|e| e.to_string())
}

#[cfg(not(windows))]
pub fn open_default_apps() -> Result<(), String> {
    Err("Настройки приложений по умолчанию доступны только в Windows".into())
}
