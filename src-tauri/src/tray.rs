// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;

use serde_json::Value;
use tauri::{Emitter, Manager, Runtime};

#[cfg(desktop)]
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, WindowEvent,
};

use tauri_plugin_notification::NotificationExt;

pub struct AppRuntimeState {
    pub minimize_to_tray: AtomicBool,
    #[cfg(desktop)]
    pub is_quitting: AtomicBool,
    pub pending_notification_action: Mutex<Option<Value>>,
}

impl Default for AppRuntimeState {
    fn default() -> Self {
        Self {
            minimize_to_tray: AtomicBool::new(true),
            #[cfg(desktop)]
            is_quitting: AtomicBool::new(false),
            pending_notification_action: Mutex::new(None),
        }
    }
}

#[tauri::command]
pub fn set_minimize_to_tray(
    state: tauri::State<'_, AppRuntimeState>,
    enabled: bool,
) {
    state.minimize_to_tray.store(enabled, Ordering::Relaxed);
}

#[tauri::command]
pub fn get_runtime_platform() -> &'static str {
    #[cfg(target_os = "android")]
    {
        "android"
    }
    #[cfg(target_os = "ios")]
    {
        "ios"
    }
    #[cfg(target_os = "windows")]
    {
        "windows"
    }
    #[cfg(target_os = "macos")]
    {
        "macos"
    }
    #[cfg(all(unix, not(any(target_os = "android", target_os = "ios", target_os = "macos"))))]
    {
        "linux"
    }
}

#[tauri::command]
pub fn take_pending_notification_action(
    state: tauri::State<'_, AppRuntimeState>,
) -> Option<Value> {
    state
        .pending_notification_action
        .lock()
        .ok()
        .and_then(|mut guard| guard.take())
}

#[cfg(desktop)]
pub fn focus_main_window<R: Runtime>(app: &AppHandle<R>) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

#[cfg(desktop)]
fn should_hide_on_close<R: Runtime>(app_handle: &AppHandle<R>) -> bool {
    app_handle
        .try_state::<AppRuntimeState>()
        .map(|s| {
            s.minimize_to_tray.load(Ordering::Relaxed) && !s.is_quitting.load(Ordering::Relaxed)
        })
        .unwrap_or(false)
}

#[cfg(desktop)]
fn handle_tray_menu_event<R: Runtime>(app_handle: &AppHandle<R>, menu_id: &str) {
    if menu_id == "show" {
        focus_main_window(app_handle);
        return;
    }
    if menu_id == "quit" {
        if let Some(state) = app_handle.try_state::<AppRuntimeState>() {
            state.is_quitting.store(true, Ordering::Relaxed);
        }
        app_handle.exit(0);
    }
}

#[cfg(desktop)]
fn attach_close_to_tray_handler<R: Runtime>(app: &tauri::App<R>) {
    let Some(window) = app.get_webview_window("main") else {
        return;
    };
    let app_handle = app.handle().clone();
    window.on_window_event(move |event| {
        let WindowEvent::CloseRequested { api, .. } = event else {
            return;
        };
        if !should_hide_on_close(&app_handle) {
            return;
        }
        api.prevent_close();
        if let Some(win) = app_handle.get_webview_window("main") {
            let _ = win.hide();
        }
    });
}

#[cfg(desktop)]
pub fn setup_desktop_tray<R: Runtime>(app: &tauri::App<R>) -> tauri::Result<()> {
    let show_item = MenuItem::with_id(app, "show", "Buka BetterLMS", true, None::<&str>)?;
    let quit_item = MenuItem::with_id(app, "quit", "Keluar", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&show_item, &quit_item])?;

    let mut builder = TrayIconBuilder::with_id("main-tray")
        .menu(&menu)
        .tooltip("BetterLMS")
        .show_menu_on_left_click(false)
        .on_menu_event(|app_handle, event| handle_tray_menu_event(app_handle, event.id.as_ref()))
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                focus_main_window(tray.app_handle());
            }
        });

    if let Some(icon) = app.default_window_icon().cloned() {
        builder = builder.icon(icon);
    }

    builder.build(app)?;
    attach_close_to_tray_handler(app);
    Ok(())
}

pub fn setup_notification_action_handler<R: Runtime>(app: &tauri::App<R>) {
    let app_handle = app.handle().clone();
    let _ = app.notification().on_action(move |performed| {
        #[cfg(desktop)]
        focus_main_window(&app_handle);

        let payload = performed
            .notification()
            .and_then(|n| serde_json::to_value(n.extra()).ok())
            .filter(|v| !v.is_null());

        if let Some(extra) = payload {
            if let Some(state) = app_handle.try_state::<AppRuntimeState>() {
                if let Ok(mut guard) = state.pending_notification_action.lock() {
                    *guard = Some(extra.clone());
                }
            }
            let _ = app_handle.emit("blms://notification-action", extra);
        }
    });
}
