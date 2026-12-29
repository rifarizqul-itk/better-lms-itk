// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

use serde::{Deserialize, Serialize};
use tauri::{
    plugin::{Builder, TauriPlugin},
    Manager, Runtime,
};

#[cfg(target_os = "android")]
use tauri::plugin::PluginHandle;

#[cfg(target_os = "android")]
const PLUGIN_IDENTIFIER: &str = "com.rifarizqul.betterlms.fileopener";

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StagedContentFile {
    pub path: String,
    pub name: String,
    pub size: u64,
}

#[cfg(target_os = "android")]
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct OpenFileArgs {
    path: String,
    mime_type: Option<String>,
}

#[cfg(target_os = "android")]
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct SaveToDownloadsArgs {
    source_path: String,
    display_name: String,
    mime_type: Option<String>,
}

#[cfg(target_os = "android")]
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct SaveToDownloadsResponse {
    saved_path: String,
}

#[cfg(target_os = "android")]
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct StageContentUriArgs {
    uri: String,
}

#[cfg(target_os = "android")]
#[derive(Serialize)]
struct EmptyArgs {}

#[cfg(target_os = "android")]
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct PendingDeepLinkResponse {
    url: Option<String>,
}

#[cfg(target_os = "android")]
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct InstallApkArgs {
    path: String,
}

#[cfg(target_os = "android")]
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct InstallApkResponse {
    status: String,
}

pub struct LocalFileOpener<R: Runtime> {
    #[cfg(target_os = "android")]
    handle: PluginHandle<R>,
    #[cfg(not(target_os = "android"))]
    _marker: std::marker::PhantomData<fn() -> R>,
}

impl<R: Runtime> LocalFileOpener<R> {
    #[cfg(target_os = "android")]
    pub fn open_local_file(
        &self,
        path: String,
        mime_type: Option<String>,
    ) -> Result<(), String> {
        self.handle
            .run_mobile_plugin::<()>("openFile", OpenFileArgs { path, mime_type })
            .map_err(|e| e.to_string())
    }

    #[cfg(not(target_os = "android"))]
    pub fn open_local_file(
        &self,
        _path: String,
        _mime_type: Option<String>,
    ) -> Result<(), String> {
        Err("LocalFileOpener plugin hanya digunakan pada Android.".to_string())
    }

    #[cfg(target_os = "android")]
    pub fn save_to_downloads(
        &self,
        source_path: String,
        display_name: String,
        mime_type: Option<String>,
    ) -> Result<String, String> {
        let res = self
            .handle
            .run_mobile_plugin::<SaveToDownloadsResponse>(
                "saveToDownloads",
                SaveToDownloadsArgs {
                    source_path,
                    display_name,
                    mime_type,
                },
            )
            .map_err(|e| e.to_string())?;
        Ok(res.saved_path)
    }

    #[cfg(not(target_os = "android"))]
    pub fn save_to_downloads(
        &self,
        _source_path: String,
        _display_name: String,
        _mime_type: Option<String>,
    ) -> Result<String, String> {
        Err("save_to_downloads plugin hanya digunakan pada Android.".to_string())
    }

    #[cfg(target_os = "android")]
    pub fn stage_content_uri(&self, uri: String) -> Result<StagedContentFile, String> {
        self.handle
            .run_mobile_plugin::<StagedContentFile>(
                "stageContentUri",
                StageContentUriArgs { uri },
            )
            .map_err(|e| e.to_string())
    }

    #[cfg(not(target_os = "android"))]
    pub fn stage_content_uri(&self, _uri: String) -> Result<StagedContentFile, String> {
        Err("stage_content_uri hanya didukung pada Android.".to_string())
    }

    #[cfg(target_os = "android")]
    pub fn take_pending_deep_link(&self) -> Result<Option<String>, String> {
        let res = self
            .handle
            .run_mobile_plugin::<PendingDeepLinkResponse>("takePendingDeepLink", EmptyArgs {})
            .map_err(|e| e.to_string())?;
        Ok(res.url)
    }

    #[cfg(not(target_os = "android"))]
    pub fn take_pending_deep_link(&self) -> Result<Option<String>, String> {
        Ok(None)
    }

    #[cfg(target_os = "android")]
    pub fn install_apk(&self, path: &std::path::Path) -> Result<String, String> {
        let res = self
            .handle
            .run_mobile_plugin::<InstallApkResponse>(
                "installApk",
                InstallApkArgs {
                    path: path.to_string_lossy().to_string(),
                },
            )
            .map_err(|e| e.to_string())?;
        Ok(res.status)
    }

    #[cfg(not(target_os = "android"))]
    pub fn install_apk(&self, _path: &std::path::Path) -> Result<String, String> {
        Err("install_apk hanya didukung pada Android.".to_string())
    }
}

pub trait LocalFileOpenerExt<R: Runtime> {
    fn local_file_opener(&self) -> &LocalFileOpener<R>;
}

impl<R: Runtime, T: Manager<R>> LocalFileOpenerExt<R> for T {
    fn local_file_opener(&self) -> &LocalFileOpener<R> {
        self.state::<LocalFileOpener<R>>().inner()
    }
}

pub fn init<R: Runtime>() -> TauriPlugin<R> {
    Builder::new("local-file-opener")
        .setup(|app, api| {
            #[cfg(target_os = "android")]
            {
                let handle =
                    api.register_android_plugin(PLUGIN_IDENTIFIER, "LocalFileOpenerPlugin")?;
                app.manage(LocalFileOpener { handle });
            }
            #[cfg(not(target_os = "android"))]
            {
                let _ = api;
                app.manage(LocalFileOpener {
                    _marker: std::marker::PhantomData::<fn() -> R>,
                });
            }
            Ok(())
        })
        .build()
}
