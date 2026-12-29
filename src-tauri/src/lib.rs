// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

mod local_files;
mod moodle;
mod tray;
mod updater;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default();

    #[cfg(desktop)]
    let builder = builder
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            tray::focus_main_window(app);
        }))
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init());

    builder
        .manage(tray::AppRuntimeState::default())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_local_file_opener::init())
        .setup(|app| {
            #[cfg(desktop)]
            {
                tray::setup_desktop_tray(app)?;
                tray::focus_main_window(app.handle());
            }
            tray::setup_notification_action_handler(app);
            updater::schedule_startup_installer_cleanup(app.handle().clone());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            moodle::moodle_login,
            moodle::moodle_call,
            moodle::moodle_get_autologin_url,
            moodle::moodle_upload_file,
            moodle::moodle_download_file,
            moodle::moodle_check_cached_file,
            moodle::moodle_check_cached_files_batch,
            local_files::open_local_path,
            local_files::read_local_file_bytes,
            local_files::export_offline_file,
            local_files::export_text_to_downloads,
            local_files::list_offline_files,
            local_files::delete_offline_file,
            local_files::get_local_files_metadata,
            local_files::take_pending_deep_link,
            moodle::get_offline_files_stats,
            moodle::clear_offline_files,
            moodle::open_in_app_browser,
            moodle::moodle_fetch_text,
            tray::set_minimize_to_tray,
            tray::get_runtime_platform,
            tray::take_pending_notification_action,
            updater::check_android_update,
            updater::download_and_install_android_update,
            updater::install_cached_android_apk,
            updater::cleanup_update_installers,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
