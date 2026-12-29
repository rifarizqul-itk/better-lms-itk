// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

use serde::Serialize;
use std::path::{Path, PathBuf};
use std::time::UNIX_EPOCH;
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

#[derive(Debug, Serialize)]
pub struct OfflineFileEntry {
    pub filename: String,
    pub display_name: String,
    pub path: String,
    pub size: u64,
    pub modified_ms: u64,
    pub course_id: Option<u64>,
    pub cmid: Option<u64>,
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

fn parse_offline_filename_meta(filename: &str) -> (Option<u64>, Option<u64>, String) {
    let Some(rest) = filename.strip_prefix('c') else {
        return (None, None, filename.to_string());
    };
    let Some((course_str, after_course)) = rest.split_once("_m") else {
        return (None, None, filename.to_string());
    };
    let Some((cmid_str, display)) = after_course.split_once('_') else {
        return (None, None, filename.to_string());
    };
    match (course_str.parse::<u64>(), cmid_str.parse::<u64>()) {
        (Ok(cid), Ok(cmid)) if !display.is_empty() => {
            (Some(cid), Some(cmid), display.to_string())
        }
        _ => (None, None, filename.to_string()),
    }
}

#[tauri::command]
pub async fn list_offline_files(
    app: tauri::AppHandle,
    custom_dir: Option<String>,
) -> Result<Vec<OfflineFileEntry>, String> {
    let dir = resolve_downloads_dir(&app, custom_dir)?;
    if !dir.exists() {
        return Ok(Vec::new());
    }

    let mut items = Vec::new();
    let mut entries = tokio::fs::read_dir(&dir)
        .await
        .map_err(|e| format!("Gagal membaca folder offline: {e}"))?;

    while let Some(entry) = entries
        .next_entry()
        .await
        .map_err(|e| format!("Gagal iterasi file offline: {e}"))?
    {
        let Ok(meta) = entry.metadata().await else {
            continue;
        };
        if !meta.is_file() {
            continue;
        }
        let path = entry.path();
        let filename = entry.file_name().to_string_lossy().to_string();
        let (course_id, cmid, display_name) = parse_offline_filename_meta(&filename);
        let modified_ms = meta
            .modified()
            .ok()
            .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
            .map(|d| d.as_millis() as u64)
            .unwrap_or(0);

        items.push(OfflineFileEntry {
            filename,
            display_name,
            path: path.to_string_lossy().to_string(),
            size: meta.len(),
            modified_ms,
            course_id,
            cmid,
        });
    }

    items.sort_by(|a, b| b.modified_ms.cmp(&a.modified_ms));
    Ok(items)
}

#[tauri::command]
pub async fn delete_offline_file(
    app: tauri::AppHandle,
    path: String,
    custom_dir: Option<String>,
) -> Result<(), String> {
    let canon_file = validate_offline_file_path(&app, &path, custom_dir)?;
    tokio::fs::remove_file(&canon_file)
        .await
        .map_err(|e| format!("Gagal menghapus file offline: {e}"))
}

#[tauri::command]
pub async fn export_text_to_downloads(
    app: tauri::AppHandle,
    filename: String,
    content: String,
    mime_type: Option<String>,
) -> Result<String, String> {
    let safe_name = sanitize_filename(&filename);

    #[cfg(target_os = "android")]
    {
        let cache_dir = app
            .path()
            .app_cache_dir()
            .map_err(|e| format!("Gagal mengakses cache dir: {e}"))?;
        let export_dir = cache_dir.join("exports");
        tokio::fs::create_dir_all(&export_dir)
            .await
            .map_err(|e| format!("Gagal menyiapkan folder ekspor: {e}"))?;
        let staged = export_dir.join(&safe_name);
        tokio::fs::write(&staged, content.as_bytes())
            .await
            .map_err(|e| format!("Gagal menulis file ekspor: {e}"))?;
        let saved = app.local_file_opener().save_to_downloads(
            staged.to_string_lossy().to_string(),
            safe_name,
            mime_type,
        );
        let _ = tokio::fs::remove_file(&staged).await;
        return saved.map_err(|e| format!("Gagal menyimpan ke Downloads: {e}"));
    }

    #[cfg(not(target_os = "android"))]
    {
        let _ = mime_type;
        let target_dir = app
            .path()
            .download_dir()
            .or_else(|_| app.path().app_local_data_dir())
            .map_err(|e| format!("Gagal menemukan folder Downloads: {e}"))?;
        tokio::fs::create_dir_all(&target_dir)
            .await
            .map_err(|e| format!("Gagal menyiapkan folder Downloads: {e}"))?;
        let dest = resolve_unique_export_path(&target_dir, &safe_name);
        tokio::fs::write(&dest, content.as_bytes())
            .await
            .map_err(|e| format!("Gagal menyimpan file ke Downloads: {e}"))?;
        Ok(dest.to_string_lossy().to_string())
    }
}
