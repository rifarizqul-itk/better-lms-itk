mod moodle;

#[cfg(desktop)]
use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_store::Builder::new().build())
        .setup(|_app| {
            #[cfg(desktop)]
            if let Some(window) = _app.get_webview_window("main") {
                let _ = window.show();
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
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
            moodle::open_local_path,
            moodle::get_offline_files_stats,
            moodle::clear_offline_files,
            moodle::open_in_app_browser,
            moodle::moodle_fetch_text,
            moodle::get_local_files_metadata,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
