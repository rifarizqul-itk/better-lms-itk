// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};
use std::sync::OnceLock;
use std::time::{Duration, Instant};
use tauri::{Emitter, Manager};
use tauri_plugin_local_file_opener::LocalFileOpenerExt;
use tokio::io::AsyncWriteExt;
use url::Url;

use crate::moodle::sanitize_filename;

const GITHUB_LATEST_RELEASE_URL: &str =
    "https://api.github.com/repos/rifarizqul-itk/better-lms-itk/releases/latest";
const UPDATE_PROGRESS_EVENT: &str = "app-update-progress";
const UPDATES_SUBDIR: &str = "app_updates";
const SHARED_PREVIEW_SUBDIR: &str = "shared_preview";
const STARTUP_CLEANUP_DELAY_SECS: u64 = 3;
const PROGRESS_EMIT_INTERVAL_MS: u64 = 120;

static UPDATER_HTTP_CLIENT: OnceLock<Result<reqwest::Client, String>> = OnceLock::new();

fn updater_http_client() -> Result<&'static reqwest::Client, String> {
    UPDATER_HTTP_CLIENT
        .get_or_init(|| {
            reqwest::Client::builder()
                .user_agent("BetterLMSITK-Updater")
                .connect_timeout(Duration::from_secs(15))
                .timeout(Duration::from_secs(300))
                .build()
                .map_err(|e| format!("Gagal menyiapkan HTTP client updater: {e}"))
        })
        .as_ref()
        .map_err(Clone::clone)
}

#[derive(Debug, Deserialize)]
struct GitHubReleaseAsset {
    name: String,
    browser_download_url: String,
    #[serde(default)]
    size: u64,
}

#[derive(Debug, Deserialize)]
struct GitHubRelease {
    tag_name: String,
    #[serde(default)]
    body: String,
    published_at: Option<String>,
    html_url: Option<String>,
    #[serde(default)]
    assets: Vec<GitHubReleaseAsset>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AndroidUpdateInfo {
    pub version: String,
    pub current_version: String,
    pub notes: String,
    pub published_at: Option<String>,
    pub asset_name: String,
    pub download_url: String,
    pub size_bytes: u64,
    pub release_url: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct UpdateProgressPayload {
    downloaded: u64,
    total: Option<u64>,
    percent: Option<u8>,
}

#[derive(Debug, PartialEq, Eq)]
struct ParsedVersion {
    core: (u64, u64, u64),
    prerelease: Option<String>,
}

fn parse_version(raw: &str) -> Option<ParsedVersion> {
    let trimmed = raw.trim().trim_start_matches(['v', 'V']);
    let (core_str, prerelease) = match trimmed.split_once('-') {
        Some((core, pre)) => (core, Some(pre.to_lowercase())),
        None => (trimmed, None),
    };
    let mut parts = core_str.split('.');
    let major = parts.next()?.parse::<u64>().ok()?;
    let minor = parts.next().unwrap_or("0").parse::<u64>().ok()?;
    let patch = parts.next().unwrap_or("0").parse::<u64>().ok()?;
    Some(ParsedVersion {
        core: (major, minor, patch),
        prerelease,
    })
}

fn is_newer_version(current: &str, latest: &str) -> bool {
    let (Some(cur), Some(lat)) = (parse_version(current), parse_version(latest)) else {
        return false;
    };
    if lat.core != cur.core {
        return lat.core > cur.core;
    }
    match (&cur.prerelease, &lat.prerelease) {
        (Some(_), None) => true,
        (None, Some(_)) => false,
        (Some(cur_pre), Some(lat_pre)) => lat_pre > cur_pre,
        (None, None) => false,
    }
}

fn is_allowed_release_url(raw: &str) -> bool {
    let Ok(parsed) = Url::parse(raw) else {
        return false;
    };
    if parsed.scheme() != "https" {
        return false;
    }
    let Some(host) = parsed.host_str().map(str::to_ascii_lowercase) else {
        return false;
    };
    host == "github.com" || host.ends_with(".githubusercontent.com")
}

fn pick_android_apk_asset(assets: &[GitHubReleaseAsset]) -> Option<&GitHubReleaseAsset> {
    let apks: Vec<&GitHubReleaseAsset> = assets
        .iter()
        .filter(|a| a.name.to_ascii_lowercase().ends_with(".apk"))
        .collect();
    if apks.is_empty() {
        return None;
    }
    apks.iter()
        .copied()
        .find(|a| {
            let lower = a.name.to_ascii_lowercase();
            lower.contains("arm64") || lower.contains("aarch64")
        })
        .or_else(|| apks.first().copied())
}

fn resolve_updates_dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let base = app
        .path()
        .app_cache_dir()
        .or_else(|_| app.path().temp_dir())
        .map_err(|e| format!("Gagal menentukan folder cache update: {e}"))?;
    Ok(base.join(UPDATES_SUBDIR))
}

fn is_apk_file(path: &Path) -> bool {
    if !path.is_file() {
        return false;
    }
    path.extension()
        .and_then(|e| e.to_str())
        .is_some_and(|ext| ext.eq_ignore_ascii_case("apk"))
}

fn remove_matching_entries<F>(dir: &Path, predicate: F) -> u32
where
    F: Fn(&Path) -> bool,
{
    let Ok(entries) = std::fs::read_dir(dir) else {
        return 0;
    };
    let mut removed = 0u32;
    for entry in entries.flatten() {
        let path = entry.path();
        if !predicate(&path) {
            continue;
        }
        let ok = if path.is_dir() {
            std::fs::remove_dir_all(&path).is_ok()
        } else {
            std::fs::remove_file(&path).is_ok()
        };
        if ok {
            removed += 1;
        }
    }
    removed
}

#[cfg(target_os = "windows")]
fn is_our_windows_updater_dir(dir_name: &str) -> bool {
    let lower = dir_name.to_ascii_lowercase();
    let matches_app = lower.starts_with("betterlms-")
        || lower.starts_with("better-lms-itk-")
        || lower.starts_with("better lms itk-");
    matches_app && lower.contains("-updater-")
}

#[cfg(target_os = "windows")]
fn cleanup_windows_updater_temp_dirs() -> u32 {
    let temp_root = std::env::temp_dir();
    let Ok(entries) = std::fs::read_dir(&temp_root) else {
        return 0;
    };
    let mut removed = 0u32;
    for entry in entries.flatten() {
        let path = entry.path();
        if !path.is_dir() {
            continue;
        }
        let Some(name) = entry.file_name().to_str().map(str::to_string) else {
            continue;
        };
        if is_our_windows_updater_dir(&name) && std::fs::remove_dir_all(&path).is_ok() {
            removed += 1;
        }
    }
    removed
}

pub fn cleanup_stale_installers_sync(app: &tauri::AppHandle) -> u32 {
    let mut removed = 0u32;
    if let Ok(updates_dir) = resolve_updates_dir(app) {
        removed += remove_matching_entries(&updates_dir, |_| true);
    }
    if let Ok(cache_dir) = app.path().app_cache_dir() {
        removed += remove_matching_entries(&cache_dir.join(SHARED_PREVIEW_SUBDIR), is_apk_file);
    }
    #[cfg(target_os = "windows")]
    {
        removed += cleanup_windows_updater_temp_dirs();
    }
    removed
}

pub fn schedule_startup_installer_cleanup(app: tauri::AppHandle) {
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(Duration::from_secs(STARTUP_CLEANUP_DELAY_SECS)).await;
        let handle = app.clone();
        let _ = tokio::task::spawn_blocking(move || cleanup_stale_installers_sync(&handle)).await;
    });
}

fn emit_progress(app: &tauri::AppHandle, downloaded: u64, total: Option<u64>) {
    let percent = total
        .filter(|&t| t > 0)
        .map(|t| ((downloaded.saturating_mul(100)) / t).min(100) as u8);
    let _ = app.emit(
        UPDATE_PROGRESS_EVENT,
        UpdateProgressPayload {
            downloaded,
            total,
            percent,
        },
    );
}

async fn download_apk_to_path(
    app: &tauri::AppHandle,
    download_url: &str,
    dest: &Path,
    expected_size: Option<u64>,
) -> Result<(), String> {
    let client = updater_http_client()?;
    let mut resp = client
        .get(download_url)
        .send()
        .await
        .map_err(|e| format!("Gagal mengunduh APK pembaruan: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!("Gagal mengunduh APK (HTTP {}).", resp.status()));
    }

    let total = resp.content_length().or(expected_size);
    let mut file = tokio::fs::File::create(dest)
        .await
        .map_err(|e| format!("Gagal menyiapkan file APK lokal: {e}"))?;

    let mut downloaded = 0u64;
    let mut last_emit = Instant::now();
    emit_progress(app, 0, total);

    loop {
        match resp.chunk().await {
            Ok(Some(chunk)) => {
                if let Err(err) = file.write_all(&chunk).await {
                    let _ = tokio::fs::remove_file(dest).await;
                    return Err(format!("Gagal menulis file APK: {err}"));
                }
                downloaded = downloaded.saturating_add(chunk.len() as u64);
                if last_emit.elapsed() >= Duration::from_millis(PROGRESS_EMIT_INTERVAL_MS) {
                    emit_progress(app, downloaded, total);
                    last_emit = Instant::now();
                }
            }
            Ok(None) => break,
            Err(err) => {
                let _ = tokio::fs::remove_file(dest).await;
                return Err(format!("Koneksi terputus saat mengunduh APK: {err}"));
            }
        }
    }

    file.flush()
        .await
        .map_err(|e| format!("Gagal menyelesaikan file APK: {e}"))?;
    emit_progress(app, downloaded, total.or(Some(downloaded)));
    Ok(())
}

#[tauri::command]
pub async fn check_android_update(
    app: tauri::AppHandle,
) -> Result<Option<AndroidUpdateInfo>, String> {
    let current_version = app.package_info().version.to_string();
    let client = updater_http_client()?;

    let resp = client
        .get(GITHUB_LATEST_RELEASE_URL)
        .header("Accept", "application/vnd.github+json")
        .send()
        .await
        .map_err(|e| format!("Gagal menghubungi GitHub Releases: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!(
            "Gagal memeriksa pembaruan (HTTP {}).",
            resp.status()
        ));
    }

    let release: GitHubRelease = resp
        .json()
        .await
        .map_err(|e| format!("Respons rilis GitHub tidak valid: {e}"))?;

    if !is_newer_version(&current_version, &release.tag_name) {
        return Ok(None);
    }

    let Some(asset) = pick_android_apk_asset(&release.assets) else {
        return Ok(None);
    };

    if !is_allowed_release_url(&asset.browser_download_url) {
        return Err("URL unduhan APK tidak berasal dari host GitHub resmi.".to_string());
    }

    let latest_version = release
        .tag_name
        .trim()
        .trim_start_matches(['v', 'V'])
        .to_string();

    Ok(Some(AndroidUpdateInfo {
        version: latest_version,
        current_version,
        notes: release.body,
        published_at: release.published_at,
        asset_name: sanitize_filename(&asset.name),
        download_url: asset.browser_download_url.clone(),
        size_bytes: asset.size,
        release_url: release.html_url.unwrap_or_else(|| {
            "https://github.com/rifarizqul-itk/better-lms-itk/releases/latest".to_string()
        }),
    }))
}

#[tauri::command]
pub async fn download_and_install_android_update(
    app: tauri::AppHandle,
    download_url: String,
    asset_name: String,
    expected_size: Option<u64>,
) -> Result<String, String> {
    if !is_allowed_release_url(&download_url) {
        return Err("URL unduhan tidak valid atau bukan dari GitHub resmi.".to_string());
    }

    let updates_dir = resolve_updates_dir(&app)?;
    tokio::fs::create_dir_all(&updates_dir)
        .await
        .map_err(|e| format!("Gagal membuat folder sementara update: {e}"))?;

    // Wipe previous stale APKs before downloading the new one
    let dir_for_clean = updates_dir.clone();
    let _ = tokio::task::spawn_blocking(move || remove_matching_entries(&dir_for_clean, |_| true))
        .await;

    let safe_name = sanitize_filename(&asset_name);
    let dest = updates_dir.join(safe_name);
    download_apk_to_path(&app, &download_url, &dest, expected_size).await?;

    let install_result = app.local_file_opener().install_apk(&dest);

    if install_result.is_err() {
        let _ = tokio::fs::remove_file(&dest).await;
    }

    install_result
}

#[tauri::command]
pub async fn install_cached_android_apk(
    app: tauri::AppHandle,
    asset_name: String,
) -> Result<String, String> {
    let updates_dir = resolve_updates_dir(&app)?;
    let safe_name = sanitize_filename(&asset_name);
    let dest = updates_dir.join(safe_name);
    if !dest.is_file() {
        return Err("File APK sementara sudah dibersihkan. Silakan unduh ulang.".to_string());
    }
    app.local_file_opener().install_apk(&dest)
}

#[tauri::command]
pub async fn cleanup_update_installers(app: tauri::AppHandle) -> Result<u32, String> {
    let handle = app.clone();
    tokio::task::spawn_blocking(move || cleanup_stale_installers_sync(&handle))
        .await
        .map_err(|e| format!("Gagal membersihkan installer sementara: {e}"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn compares_semver_versions_correctly() {
        assert!(is_newer_version("0.7.0", "v0.7.1"));
        assert!(is_newer_version("0.7.0", "0.8.0"));
        assert!(is_newer_version("0.7.0-beta", "v0.7.0"));
        assert!(!is_newer_version("0.7.0", "v0.7.0"));
        assert!(!is_newer_version("0.7.0", "v0.7.0-beta"));
        assert!(!is_newer_version("0.8.0", "v0.7.9"));
    }

    #[test]
    fn validates_github_release_urls() {
        assert!(is_allowed_release_url(
            "https://github.com/rifarizqul-itk/better-lms-itk/releases/download/v0.8.0/app.apk"
        ));
        assert!(is_allowed_release_url(
            "https://objects.githubusercontent.com/github-production-release-asset/app.apk"
        ));
        assert!(!is_allowed_release_url("http://github.com/app.apk"));
        assert!(!is_allowed_release_url("https://evil.example.com/app.apk"));
    }
}
