use serde::Serialize;
use std::path::{Path, PathBuf};
#[cfg(not(target_os = "android"))]
use tauri::Manager;
use tauri_plugin_local_file_opener::LocalFileOpenerExt;
#[cfg(not(target_os = "android"))]
use tauri_plugin_opener::OpenerExt;

use crate::moodle::{resolve_downloads_dir, sanitize_filename};

const MAX_PREVIEW_BYTES: u64 = 50 * 1024 * 1024;

#[derive(Debug, Serialize)]
pub struct LocalFileMeta {
    pub path: String,
    pub name: String,
    pub size: u64,
}

pub(crate) struct ResolvedUploadFile {
    pub path: PathBuf,
    pub name: String,
    pub size: u64,
    pub temp_staged: bool,
}

pub(crate) fn resolve_upload_file(
    app: &tauri::AppHandle,
    raw_path: &str,
) -> Result<ResolvedUploadFile, String> {
    #[cfg(target_os = "android")]
    if raw_path.starts_with("content://") {
        let staged = app
            .local_file_opener()
            .stage_content_uri(raw_path.to_string())
            .map_err(|e| format!("Gagal memproses file Android: {e}"))?;
        return Ok(ResolvedUploadFile {
            path: PathBuf::from(staged.path),
            name: staged.name,
            size: staged.size,
            temp_staged: true,
        });
    }

    let _ = app;
    let pb = PathBuf::from(raw_path);
    let name = pb
        .file_name()
        .and_then(|n| n.to_str())
        .ok_or_else(|| "Nama file tidak valid.".to_string())?
        .to_string();
    let meta = std::fs::metadata(&pb)
        .map_err(|e| format!("Gagal membaca info file {name}: {e}"))?;
    Ok(ResolvedUploadFile {
        path: pb,
        name,
        size: meta.len(),
        temp_staged: false,
    })
}

pub(crate) async fn cleanup_staged_file(path: &Path) {
    let _ = tokio::fs::remove_file(path).await;
    if let Some(parent) = path.parent() {
        let _ = tokio::fs::remove_dir(parent).await;
    }
}

fn validate_offline_file_path(
    app: &tauri::AppHandle,
    raw_path: &str,
    custom_dir: Option<String>,
) -> Result<PathBuf, String> {
    let dir = resolve_downloads_dir(app, custom_dir)?;
    let canon_dir = std::fs::canonicalize(&dir)
        .map_err(|e| format!("Folder offline tidak ditemukan: {e}"))?;
    let canon_file = std::fs::canonicalize(PathBuf::from(raw_path))
        .map_err(|e| format!("File lokal tidak ditemukan: {e}"))?;
    if !canon_file.starts_with(&canon_dir) || !canon_file.is_file() {
        return Err("Akses file ditolak: lokasi di luar folder materi offline.".to_string());
    }
    Ok(canon_file)
}

#[cfg(not(target_os = "android"))]
fn resolve_unique_export_path(dir: &Path, safe_name: &str) -> PathBuf {
    let initial = dir.join(safe_name);
    if !initial.exists() {
        return initial;
    }
    let stem = initial
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or("file");
    let ext = initial.extension().and_then(|e| e.to_str());
    for idx in 1..=999 {
        let candidate_name = match ext {
            Some(e) => format!("{stem} ({idx}).{e}"),
            None => format!("{stem} ({idx})"),
        };
        let candidate = dir.join(candidate_name);
        if !candidate.exists() {
            return candidate;
        }
    }
    initial
}

#[tauri::command]
pub async fn open_local_path(app: tauri::AppHandle, path: String) -> Result<(), String> {
    #[cfg(target_os = "android")]
    {
        return app
            .local_file_opener()
            .open_local_file(path, None)
            .map_err(|e| format!("Gagal membuka file di aplikasi lain: {e}"));
    }

    #[cfg(not(target_os = "android"))]
    {
        app.opener()
            .open_path(path, None::<&str>)
            .map_err(|e| format!("Gagal membuka path lokal: {e}"))
    }
}

#[tauri::command]
pub async fn read_local_file_bytes(
    app: tauri::AppHandle,
    path: String,
    custom_dir: Option<String>,
) -> Result<tauri::ipc::Response, String> {
    let canon_file = validate_offline_file_path(&app, &path, custom_dir)?;
    let meta = tokio::fs::metadata(&canon_file)
        .await
        .map_err(|e| format!("Gagal membaca info file lokal: {e}"))?;
    if meta.len() > MAX_PREVIEW_BYTES {
        return Err("Ukuran file melebihi batas preview in-app (50 MB).".to_string());
    }
    let bytes = tokio::fs::read(&canon_file)
        .await
        .map_err(|e| format!("Gagal membaca isi file lokal: {e}"))?;
    Ok(tauri::ipc::Response::new(bytes))
}

#[tauri::command]
pub async fn export_offline_file(
    app: tauri::AppHandle,
    path: String,
    display_name: String,
    custom_dir: Option<String>,
) -> Result<String, String> {
    let canon_file = validate_offline_file_path(&app, &path, custom_dir)?;
    let safe_name = sanitize_filename(&display_name);

    #[cfg(target_os = "android")]
    {
        return app
            .local_file_opener()
            .save_to_downloads(canon_file.to_string_lossy().to_string(), safe_name, None)
            .map_err(|e| format!("Gagal menyimpan ke Downloads: {e}"));
    }

    #[cfg(not(target_os = "android"))]
    {
        let target_dir = app
            .path()
            .download_dir()
            .or_else(|_| app.path().app_local_data_dir())
            .map_err(|e| format!("Gagal menemukan folder Downloads: {e}"))?;
        tokio::fs::create_dir_all(&target_dir)
            .await
            .map_err(|e| format!("Gagal menyiapkan folder Downloads: {e}"))?;
        let dest = resolve_unique_export_path(&target_dir, &safe_name);
        tokio::fs::copy(&canon_file, &dest)
            .await
            .map_err(|e| format!("Gagal menyalin file ke Downloads: {e}"))?;
        Ok(dest.to_string_lossy().to_string())
    }
}

#[tauri::command]
pub async fn get_local_files_metadata(
    app: tauri::AppHandle,
    paths: Vec<String>,
) -> Result<Vec<LocalFileMeta>, String> {
    let mut results = Vec::with_capacity(paths.len());
    for raw_path in paths {
        let resolved = resolve_upload_file(&app, &raw_path)?;
        results.push(LocalFileMeta {
            path: resolved.path.to_string_lossy().to_string(),
            name: resolved.name,
            size: resolved.size,
        });
    }
    Ok(results)
}

#[tauri::command]
pub fn take_pending_deep_link(app: tauri::AppHandle) -> Result<Option<String>, String> {
    app.local_file_opener().take_pending_deep_link()
}
