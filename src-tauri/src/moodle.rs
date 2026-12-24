use reqwest::multipart;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::OnceLock;
use std::time::Duration;
use tauri::Manager;
use tauri_plugin_opener::OpenerExt;
use url::Url;

const MOODLE_UA: &str = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) BetterLMSITK/0.7 MoodleMobile 4.4.0";
const HTTP_TIMEOUT_SECS: u64 = 30;
const TRANSFER_TIMEOUT_SECS: u64 = 300;
const CONNECT_TIMEOUT_SECS: u64 = 15;
const POOL_IDLE_TIMEOUT_SECS: u64 = 45;
const POOL_MAX_IDLE_PER_HOST: usize = 4;

static HTTP_CLIENT: OnceLock<Result<reqwest::Client, String>> = OnceLock::new();

fn http_client() -> Result<&'static reqwest::Client, String> {
    HTTP_CLIENT
        .get_or_init(|| {
            reqwest::Client::builder()
                .user_agent(MOODLE_UA)
                .connect_timeout(Duration::from_secs(CONNECT_TIMEOUT_SECS))
                .timeout(Duration::from_secs(HTTP_TIMEOUT_SECS))
                .pool_idle_timeout(Duration::from_secs(POOL_IDLE_TIMEOUT_SECS))
                .pool_max_idle_per_host(POOL_MAX_IDLE_PER_HOST)
                .build()
                .map_err(|e| format!("Failed to build HTTP client: {e}"))
        })
        .as_ref()
        .map_err(Clone::clone)
}

fn should_attach_token(parsed: &Url, base_url: Option<&str>) -> bool {
    if parsed.query_pairs().any(|(k, _)| k == "token") {
        return false;
    }
    let Some(base_raw) = base_url.filter(|s| !s.trim().is_empty()) else {
        return true;
    };
    let Ok(base_parsed) = Url::parse(&normalize_base_url(base_raw)) else {
        return false;
    };
    parsed.host_str().zip(base_parsed.host_str()).is_some_and(|(a, b)| a.eq_ignore_ascii_case(b))
}

fn normalize_base_url(base_url: &str) -> String {
    base_url.trim().trim_end_matches('/').to_string()
}

#[derive(Debug, Serialize, Deserialize)]
pub struct LoginResponse {
    pub token: String,
    pub privatetoken: Option<String>,
}

#[tauri::command]
pub async fn moodle_login(
    base_url: String,
    username: String,
    password: String,
) -> Result<LoginResponse, String> {
    let client = http_client()?;
    let url = format!("{}/login/token.php", normalize_base_url(&base_url));

    let mut form = HashMap::new();
    form.insert("username", username);
    form.insert("password", password);
    form.insert("service", "moodle_mobile_app".to_string());

    let resp = client
        .post(&url)
        .form(&form)
        .send()
        .await
        .map_err(|e| format!("Koneksi ke server gagal: {e}"))?;

    let status = resp.status();
    let json: Value = resp
        .json()
        .await
        .map_err(|e| format!("Respon server tidak valid (HTTP {status}): {e}"))?;

    if let Some(err) = json.get("error").and_then(|v| v.as_str()) {
        return Err(err.to_string());
    }

    let token = json
        .get("token")
        .and_then(|v| v.as_str())
        .ok_or_else(|| "Server tidak mengembalikan token login.".to_string())?
        .to_string();

    let privatetoken = json
        .get("privatetoken")
        .and_then(|v| v.as_str())
        .filter(|s| !s.is_empty())
        .map(|s| s.to_string());

    Ok(LoginResponse {
        token,
        privatetoken,
    })
}

#[tauri::command]
pub async fn moodle_call(
    base_url: String,
    token: String,
    wsfunction: String,
    params: HashMap<String, String>,
) -> Result<Value, String> {
    let client = http_client()?;
    let url = format!("{}/webservice/rest/server.php", normalize_base_url(&base_url));

    let mut form = params;
    form.insert("wstoken".to_string(), token);
    form.insert("wsfunction".to_string(), wsfunction.clone());
    form.insert("moodlewsrestformat".to_string(), "json".to_string());

    let resp = client
        .post(&url)
        .form(&form)
        .send()
        .await
        .map_err(|e| format!("Gagal memanggil {wsfunction}: {e}"))?;

    let status = resp.status();
    let text = resp
        .text()
        .await
        .map_err(|e| format!("Gagal membaca respon {wsfunction}: {e}"))?;

    if text.trim().is_empty() || text.trim() == "null" {
        return Ok(Value::Null);
    }

    let json: Value = serde_json::from_str(&text)
        .map_err(|e| format!("JSON tidak valid dari {wsfunction} (HTTP {status}): {e}"))?;

    if let Some(exception) = json.get("exception").and_then(|v| v.as_str()) {
        let code = json
            .get("errorcode")
            .and_then(|v| v.as_str())
            .unwrap_or("moodle_error");
        let message = json
            .get("message")
            .and_then(|v| v.as_str())
            .unwrap_or(exception);
        return Err(format!("[{code}] {message}"));
    }

    Ok(json)
}

#[tauri::command]
pub async fn moodle_get_autologin_url(
    base_url: String,
    token: String,
    privatetoken: String,
    userid: u64,
    target_url: String,
) -> Result<String, String> {
    let mut params = HashMap::new();
    params.insert("privatetoken".to_string(), privatetoken);

    let result = moodle_call(
        base_url.clone(),
        token,
        "tool_mobile_get_autologin_key".to_string(),
        params,
    )
    .await?;

    let key = result
        .get("key")
        .and_then(|v| v.as_str())
        .ok_or_else(|| "Server tidak mengembalikan autologin key.".to_string())?;

    let autologin_base = result
        .get("autologinurl")
        .and_then(|v| v.as_str())
        .map(|s| s.to_string())
        .unwrap_or_else(|| format!("{}/admin/tool/mobile/autologin.php", normalize_base_url(&base_url)));

    let mut parsed = Url::parse(&autologin_base)
        .map_err(|e| format!("Autologin URL tidak valid: {e}"))?;
    parsed
        .query_pairs_mut()
        .append_pair("userid", &userid.to_string())
        .append_pair("key", key)
        .append_pair("urltogo", &target_url);

    Ok(parsed.to_string())
}

#[tauri::command]
pub async fn moodle_upload_file(
    base_url: String,
    token: String,
    file_path: String,
    itemid: Option<u64>,
) -> Result<Value, String> {
    let path = PathBuf::from(&file_path);
    let file_name = path
        .file_name()
        .and_then(|n| n.to_str())
        .ok_or_else(|| "Nama file tidak valid.".to_string())?
        .to_string();

    let bytes = tokio::fs::read(&path)
        .await
        .map_err(|e| format!("Gagal membaca file lokal: {e}"))?;

    let client = http_client()?;
    let mut url = Url::parse(&format!("{}/webservice/upload.php", normalize_base_url(&base_url)))
        .map_err(|e| format!("URL upload tidak valid: {e}"))?;

    url.query_pairs_mut()
        .append_pair("token", &token)
        .append_pair("filearea", "draft")
        .append_pair("itemid", &itemid.unwrap_or(0).to_string());

    let part = multipart::Part::bytes(bytes).file_name(file_name);
    let form = multipart::Form::new().part("file_1", part);

    let resp = client
        .post(url)
        .timeout(Duration::from_secs(TRANSFER_TIMEOUT_SECS))
        .multipart(form)
        .send()
        .await
        .map_err(|e| format!("Gagal mengunggah file: {e}"))?;

    let json: Value = resp
        .json()
        .await
        .map_err(|e| format!("Respon upload tidak valid: {e}"))?;

    if let Some(err) = json.get("error").and_then(|v| v.as_str()) {
        return Err(err.to_string());
    }

    Ok(json)
}

const WINDOWS_RESERVED_NAMES: &[&str] = &[
    "CON", "PRN", "AUX", "NUL", "COM1", "COM2", "COM3", "COM4", "COM5", "COM6", "COM7", "COM8",
    "COM9", "LPT1", "LPT2", "LPT3", "LPT4", "LPT5", "LPT6", "LPT7", "LPT8", "LPT9",
];

fn is_windows_reserved_name(name: &str) -> bool {
    let stem = name.split('.').next().unwrap_or(name);
    WINDOWS_RESERVED_NAMES
        .iter()
        .any(|reserved| reserved.eq_ignore_ascii_case(stem))
}

fn sanitize_filename(name: &str) -> String {
    let cleaned: String = name
        .chars()
        .filter(|c| !c.is_control())
        .map(|c| match c {
            '/' | '\\' | ':' | '*' | '?' | '"' | '<' | '>' | '|' => '_',
            _ => c,
        })
        .collect();
    let trimmed = cleaned.trim().trim_end_matches(['.', ' ']);
    if matches!(trimmed, "" | "." | "..") {
        return "file_download".to_string();
    }
    if is_windows_reserved_name(trimmed) {
        return format!("_{trimmed}");
    }
    trimmed.to_string()
}

fn resolve_downloads_dir(
    app: &tauri::AppHandle,
    custom_dir: Option<String>,
) -> Result<PathBuf, String> {
    if let Some(dir) = custom_dir {
        let trimmed = dir.trim();
        if !trimmed.is_empty() {
            return Ok(PathBuf::from(trimmed));
        }
    }
    let base = app
        .path()
        .app_local_data_dir()
        .map_err(|e| format!("Gagal mendapatkan direktori aplikasi: {e}"))?;
    Ok(base.join("offline_files"))
}

fn is_cache_file_fresh(path: &PathBuf, min_modified: Option<u64>) -> bool {
    if !path.exists() {
        return false;
    }
    let Some(expected_ts) = min_modified else {
        return true;
    };
    if expected_ts == 0 {
        return true;
    }
    let Ok(meta) = std::fs::metadata(path) else {
        return false;
    };
    let Ok(modified) = meta.modified() else {
        return true;
    };
    let Ok(duration) = modified.duration_since(std::time::UNIX_EPOCH) else {
        return false;
    };
    duration.as_secs() >= expected_ts
}

#[tauri::command]
pub async fn moodle_check_cached_file(
    app: tauri::AppHandle,
    cache_key: String,
    custom_dir: Option<String>,
    min_modified: Option<u64>,
) -> Result<Option<String>, String> {
    let dir = resolve_downloads_dir(&app, custom_dir)?;
    let path = dir.join(sanitize_filename(&cache_key));
    if is_cache_file_fresh(&path, min_modified) {
        Ok(Some(path.to_string_lossy().to_string()))
    } else {
        Ok(None)
    }
}

#[derive(Debug, Deserialize)]
pub struct CacheCheckItem {
    pub cache_key: String,
    pub timemodified: Option<u64>,
}

#[derive(Debug, Deserialize)]
pub struct BatchCacheCheckRequest {
    pub items: Vec<CacheCheckItem>,
    pub custom_dir: Option<String>,
}

#[tauri::command]
pub async fn moodle_check_cached_files_batch(
    app: tauri::AppHandle,
    req: BatchCacheCheckRequest,
) -> Result<Vec<String>, String> {
    let dir = resolve_downloads_dir(&app, req.custom_dir)?;
    let mut cached = Vec::new();
    for item in req.items {
        let path = dir.join(sanitize_filename(&item.cache_key));
        if is_cache_file_fresh(&path, item.timemodified) {
            cached.push(item.cache_key);
        }
    }
    Ok(cached)
}

#[derive(Debug, Deserialize)]
pub struct DownloadFileRequest {
    pub file_url: String,
    pub token: String,
    pub cache_key: String,
    pub custom_dir: Option<String>,
    pub base_url: Option<String>,
}

#[tauri::command]
pub async fn moodle_download_file(
    app: tauri::AppHandle,
    req: DownloadFileRequest,
) -> Result<String, String> {
    let dir = resolve_downloads_dir(&app, req.custom_dir)?;
    tokio::fs::create_dir_all(&dir)
        .await
        .map_err(|e| format!("Gagal membuat folder tujuan download: {e}"))?;

    let dest = dir.join(sanitize_filename(&req.cache_key));

    let mut parsed = Url::parse(&req.file_url).map_err(|e| format!("URL file tidak valid: {e}"))?;
    if should_attach_token(&parsed, req.base_url.as_deref()) {
        parsed.query_pairs_mut().append_pair("token", &req.token);
    }

    let client = http_client()?;
    let resp = client
        .get(parsed)
        .timeout(Duration::from_secs(TRANSFER_TIMEOUT_SECS))
        .send()
        .await
        .map_err(|e| format!("Gagal mengunduh file: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!("Gagal mengunduh file (HTTP {})", resp.status()));
    }

    let bytes = resp
        .bytes()
        .await
        .map_err(|e| format!("Gagal membaca isi file: {e}"))?;

    tokio::fs::write(&dest, &bytes)
        .await
        .map_err(|e| format!("Gagal menyimpan file ke disk: {e}"))?;

    Ok(dest.to_string_lossy().to_string())
}

#[tauri::command]
pub async fn open_local_path(app: tauri::AppHandle, path: String) -> Result<(), String> {
    app.opener()
        .open_path(path, None::<&str>)
        .map_err(|e| format!("Gagal membuka path lokal: {e}"))
}

#[derive(Debug, Serialize)]
pub struct OfflineFilesStats {
    pub count: usize,
    pub total_bytes: u64,
    pub folder_path: String,
}

#[tauri::command]
pub async fn get_offline_files_stats(
    app: tauri::AppHandle,
    custom_dir: Option<String>,
) -> Result<OfflineFilesStats, String> {
    let dir = resolve_downloads_dir(&app, custom_dir)?;
    tokio::fs::create_dir_all(&dir)
        .await
        .map_err(|e| format!("Gagal mengakses folder offline: {e}"))?;

    let mut count: usize = 0;
    let mut total_bytes: u64 = 0;

    let mut entries = tokio::fs::read_dir(&dir)
        .await
        .map_err(|e| format!("Gagal membaca folder offline: {e}"))?;

    while let Some(entry) = entries
        .next_entry()
        .await
        .map_err(|e| format!("Gagal iterasi file offline: {e}"))?
    {
        if let Ok(meta) = entry.metadata().await {
            if meta.is_file() {
                count += 1;
                total_bytes += meta.len();
            }
        }
    }

    Ok(OfflineFilesStats {
        count,
        total_bytes,
        folder_path: dir.to_string_lossy().to_string(),
    })
}

#[tauri::command]
pub async fn clear_offline_files(
    app: tauri::AppHandle,
    custom_dir: Option<String>,
) -> Result<usize, String> {
    let dir = resolve_downloads_dir(&app, custom_dir)?;
    if !dir.exists() {
        return Ok(0);
    }

    let mut removed: usize = 0;
    let mut entries = tokio::fs::read_dir(&dir)
        .await
        .map_err(|e| format!("Gagal membaca folder offline: {e}"))?;

    while let Some(entry) = entries
        .next_entry()
        .await
        .map_err(|e| format!("Gagal iterasi folder offline: {e}"))?
    {
        let path = entry.path();
        if path.is_file() && tokio::fs::remove_file(&path).await.is_ok() {
            removed += 1;
        }
    }

    Ok(removed)
}

#[tauri::command]
pub async fn open_in_app_browser(
    app: tauri::AppHandle,
    url: String,
    title: Option<String>,
) -> Result<(), String> {
    #[cfg(mobile)]
    {
        let _ = title;
        return app
            .opener()
            .open_url(url, None::<&str>)
            .map_err(|e| format!("Gagal membuka browser: {e}"));
    }

    #[cfg(desktop)]
    {
        let parsed = Url::parse(&url).map_err(|e| format!("URL tidak valid: {e}"))?;
        let win_title = title.unwrap_or_else(|| "E-Learning ITK - Browser".to_string());

        if let Some(existing) = app.get_webview_window("in-app-browser") {
            let _ = existing.set_title(&win_title);
            existing
                .navigate(parsed)
                .map_err(|e| format!("Gagal navigasi In-App Browser: {e}"))?;
            let _ = existing.show();
            let _ = existing.unminimize();
            let _ = existing.set_focus();
            return Ok(());
        }

        tauri::WebviewWindowBuilder::new(
            &app,
            "in-app-browser",
            tauri::WebviewUrl::External(parsed),
        )
        .title(&win_title)
        .inner_size(1140.0, 760.0)
        .center()
        .resizable(true)
        .build()
        .map_err(|e| format!("Gagal membuka In-App Browser: {e}"))?;

        Ok(())
    }
}

#[derive(Debug, Deserialize)]
pub struct FetchTextRequest {
    pub file_url: String,
    pub token: String,
    pub base_url: Option<String>,
}

#[tauri::command]
pub async fn moodle_fetch_text(req: FetchTextRequest) -> Result<String, String> {
    let mut parsed = Url::parse(&req.file_url).map_err(|e| format!("URL tidak valid: {e}"))?;
    if should_attach_token(&parsed, req.base_url.as_deref()) {
        parsed.query_pairs_mut().append_pair("token", &req.token);
    }

    let client = http_client()?;
    let resp = client
        .get(parsed)
        .send()
        .await
        .map_err(|e| format!("Gagal mengambil konten: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!("Gagal mengambil konten (HTTP {})", resp.status()));
    }

    resp.text()
        .await
        .map_err(|e| format!("Gagal membaca teks konten: {e}"))
}

#[derive(Debug, Serialize)]
pub struct LocalFileMeta {
    pub path: String,
    pub name: String,
    pub size: u64,
}

#[tauri::command]
pub async fn get_local_files_metadata(paths: Vec<String>) -> Result<Vec<LocalFileMeta>, String> {
    let mut results = Vec::with_capacity(paths.len());
    for raw_path in paths {
        let pb = PathBuf::from(&raw_path);
        let name = pb
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or(&raw_path)
            .to_string();
        let meta = tokio::fs::metadata(&pb)
            .await
            .map_err(|e| format!("Gagal membaca info file {name}: {e}"))?;
        results.push(LocalFileMeta {
            path: raw_path,
            name,
            size: meta.len(),
        });
    }
    Ok(results)
}
