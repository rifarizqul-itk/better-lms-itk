mod moodle;
mod tray;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default();

    #[cfg(desktop)]
    let builder = builder.plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
        tray::focus_main_window(app);
    }));

    builder
        .manage(tray::AppRuntimeState::default())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_store::Builder::new().build())
        .setup(|app| {
            #[cfg(desktop)]
            {
                tray::setup_desktop_tray(app)?;
                tray::focus_main_window(app.handle());
            }
            tray::setup_notification_action_handler(app);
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
            tray::set_minimize_to_tray,
            tray::get_runtime_platform,
            tray::take_pending_notification_action,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
