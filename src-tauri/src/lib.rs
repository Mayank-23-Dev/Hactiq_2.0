use std::io::{Read, Write};
use std::net::TcpListener;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use std::thread;
use tauri::image::Image;
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager, WindowEvent};
use tauri_plugin_autostart::ManagerExt as AutostartManagerExt;
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

const APP_ID: &str = "com.mayankdev.hactiq";

/// Tracks whether the user intentionally clicked Quit (via tray menu).
static IS_QUITTING: AtomicBool = AtomicBool::new(false);
static LAUNCHED_MINIMIZED: AtomicBool = AtomicBool::new(false);

/// Preference: closing the main window hides to system tray instead of exiting.
struct AppPrefs {
    minimize_to_tray: Mutex<bool>,
}

const CALLBACK_SUCCESS_HTML: &str = r#"<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Hactiq — Logged in</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      background: #f5f5f5;
      color: #171717;
      font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      text-align: center;
      padding: 24px;
    }
    .brand {
      position: fixed;
      top: 28px;
      font-weight: 600;
      font-size: 16px;
      letter-spacing: -0.02em;
    }
    .check {
      width: 48px;
      height: 48px;
      border-radius: 9999px;
      background: #dcfce7;
      border: 1px solid rgba(22, 163, 74, 0.25);
      display: flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 18px;
      color: #16a34a;
      font-size: 24px;
      font-weight: 600;
    }
    h1 { font-size: 26px; font-weight: 500; letter-spacing: -0.02em; margin-bottom: 8px; }
    p { font-size: 14px; color: #737373; }
  </style>
</head>
<body>
  <div class="brand">Hactiq</div>
  <div class="check">✓</div>
  <h1>You're now logged in!</h1>
  <p>You can close this window now and return to Hactiq.</p>
</body>
</html>"#;

fn show_main_window(app: &AppHandle) {
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.unminimize();
        let _ = win.show();
        let _ = win.set_focus();
    }
}

fn toggle_quick_add_window(app: &AppHandle) {
    if let Some(win) = app.get_webview_window("quick-add") {
        let is_visible = win.is_visible().unwrap_or(false);
        if is_visible {
            let _ = win.hide();
        } else {
            let _ = win.center();
            let _ = win.show();
            let _ = win.set_focus();
            let _ = app.emit("quick-add-focus", ());
        }
    }
}

/// Starts a temporary loopback HTTP server on 127.0.0.1:<random-port>
/// for domain-free desktop OAuth sign-in via the user's system browser.
#[tauri::command]
fn start_oauth_loopback(app: AppHandle) -> Result<String, String> {
    let listener =
        TcpListener::bind("127.0.0.1:0").map_err(|e| format!("Failed to bind loopback: {e}"))?;
    let port = listener
        .local_addr()
        .map_err(|e| format!("Failed to read loopback port: {e}"))?
        .port();
    let callback_url = format!("http://127.0.0.1:{port}/callback");

    thread::spawn(move || {
        if let Ok((mut stream, _)) = listener.accept() {
            let mut buffer = [0u8; 4096];
            let n = stream.read(&mut buffer).unwrap_or(0);
            let request = String::from_utf8_lossy(&buffer[..n]);

            if let Some(first_line) = request.lines().next() {
                if let Some(path_and_query) = first_line.split_whitespace().nth(1) {
                    let query = path_and_query
                        .split_once('?')
                        .map(|(_, q)| q.to_string())
                        .unwrap_or_default();

                    let response = format!(
                        "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                        CALLBACK_SUCCESS_HTML.len(),
                        CALLBACK_SUCCESS_HTML
                    );
                    let _ = stream.write_all(response.as_bytes());
                    let _ = stream.flush();

                    if !query.is_empty() {
                        let _ = app.emit("oauth-callback", query);
                    }

                    show_main_window(&app);
                }
            }
        }
    });

    Ok(callback_url)
}

#[cfg(target_os = "windows")]
fn ensure_windows_toast_identity() -> Option<std::path::PathBuf> {
    use std::os::windows::process::CommandExt;
    use std::process::Command;

    const CREATE_NO_WINDOW: u32 = 0x0800_0000;
    let base = std::env::var_os("LOCALAPPDATA")?;
    let dir = std::path::PathBuf::from(base).join("Hactiq");
    let _ = std::fs::create_dir_all(&dir);

    let png_path = dir.join("hactiq.png");
    let png_bytes = include_bytes!("../icons/128x128.png");
    let _ = std::fs::write(&png_path, png_bytes);

    let reg_key = format!(r"HKCU\Software\Classes\AppUserModelId\{APP_ID}");
    let icon_str = png_path.to_string_lossy().to_string();

    let _ = Command::new("reg")
        .args(["add", &reg_key, "/v", "DisplayName", "/t", "REG_SZ", "/d", "Hactiq", "/f"])
        .creation_flags(CREATE_NO_WINDOW)
        .status();
    let _ = Command::new("reg")
        .args(["add", &reg_key, "/v", "IconUri", "/t", "REG_SZ", "/d", &icon_str, "/f"])
        .creation_flags(CREATE_NO_WINDOW)
        .status();
    let _ = Command::new("reg")
        .args(["add", &reg_key, "/v", "IconBackgroundColor", "/t", "REG_SZ", "/d", "00000000", "/f"])
        .creation_flags(CREATE_NO_WINDOW)
        .status();

    Some(png_path)
}

#[tauri::command]
fn send_branded_notification(_app: AppHandle, title: String, body: String) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        use tauri_winrt_notification::{IconCrop, Sound, Toast};
        let icon_path = ensure_windows_toast_identity();
        let mut toast = Toast::new(APP_ID)
            .title(&title)
            .text1(&body)
            .sound(Some(Sound::Default));
        if let Some(ref p) = icon_path {
            if p.exists() {
                toast = toast.icon(p, IconCrop::Square, "Hactiq");
            }
        }
        return toast.show().map_err(|e| format!("Notification error: {e}"));
    }

    #[cfg(not(target_os = "windows"))]
    {
        use tauri_plugin_notification::NotificationExt;
        let _ = _app
            .notification()
            .builder()
            .title(title)
            .body(body)
            .show();
        Ok(())
    }
}

#[tauri::command]
fn close_splashscreen(app: AppHandle) {
    if let Some(splash) = app.get_webview_window("splashscreen") {
        let _ = splash.close();
    }
    if !LAUNCHED_MINIMIZED.load(Ordering::SeqCst) {
        show_main_window(&app);
    }
}

#[tauri::command]
fn hide_quick_add(app: AppHandle) {
    if let Some(win) = app.get_webview_window("quick-add") {
        let _ = win.hide();
    }
}

#[tauri::command]
fn toggle_quick_add(app: AppHandle) {
    toggle_quick_add_window(&app);
}

#[tauri::command]
fn set_minimize_to_tray(state: tauri::State<'_, AppPrefs>, enabled: bool) {
    if let Ok(mut guard) = state.minimize_to_tray.lock() {
        *guard = enabled;
    }
}

#[tauri::command]
fn get_autostart_enabled(app: AppHandle) -> Result<bool, String> {
    app.autolaunch()
        .is_enabled()
        .map_err(|e| format!("Autostart check failed: {e}"))
}

#[tauri::command]
fn set_autostart_enabled(app: AppHandle, enabled: bool) -> Result<bool, String> {
    let mgr = app.autolaunch();
    if enabled {
        mgr.enable()
            .map_err(|e| format!("Failed to enable autostart: {e}"))?;
    } else {
        mgr.disable()
            .map_err(|e| format!("Failed to disable autostart: {e}"))?;
    }
    mgr.is_enabled()
        .map_err(|e| format!("Autostart check failed: {e}"))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let shortcut = Shortcut::new(Some(Modifiers::CONTROL | Modifiers::SHIFT), Code::KeyH);

    tauri::Builder::default()
        .manage(AppPrefs {
            minimize_to_tray: Mutex::new(true),
        })
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            Some(vec!["--minimized"]),
        ))
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(move |app, sc, event| {
                    if sc == &shortcut && event.state() == ShortcutState::Pressed {
                        toggle_quick_add_window(app);
                    }
                })
                .build(),
        )
        .invoke_handler(tauri::generate_handler![
            start_oauth_loopback,
            close_splashscreen,
            send_branded_notification,
            hide_quick_add,
            toggle_quick_add,
            set_minimize_to_tray,
            get_autostart_enabled,
            set_autostart_enabled
        ])
        .on_window_event(|window, event| {
            if window.label() == "main" {
                if let WindowEvent::CloseRequested { api, .. } = event {
                    let should_hide = window
                        .app_handle()
                        .state::<AppPrefs>()
                        .minimize_to_tray
                        .lock()
                        .map(|g| *g)
                        .unwrap_or(true);
                    if should_hide && !IS_QUITTING.load(Ordering::SeqCst) {
                        api.prevent_close();
                        let _ = window.hide();
                    }
                }
            } else if window.label() == "quick-add" {
                if let WindowEvent::Focused(false) = event {
                    let _ = window.hide();
                }
            }
        })
        .setup(move |app| {
            #[cfg(target_os = "windows")]
            {
                let _ = ensure_windows_toast_identity();
            }

            // Register global quick-add shortcut (Ctrl+Shift+H) safely
            if let Err(e) = app.global_shortcut().register(shortcut) {
                eprintln!("Global shortcut registration skipped: {e}");
            }

            // Build native System Tray with the origami swan icon
            let open_item = MenuItem::with_id(app, "open", "Open Hactiq", true, None::<&str>)?;
            let quick_add_item = MenuItem::with_id(
                app,
                "quick_add",
                "Quick Add Goal  (Ctrl+Shift+H)",
                true,
                None::<&str>,
            )?;
            let sep = PredefinedMenuItem::separator(app)?;
            let quit_item = MenuItem::with_id(app, "quit", "Quit Hactiq", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&open_item, &quick_add_item, &sep, &quit_item])?;

            let tray_icon_img = Image::from_bytes(include_bytes!("../icons/32x32.png"))
                .expect("failed to load tray icon");

            let _tray = TrayIconBuilder::with_id("main-tray")
                .icon(tray_icon_img)
                .tooltip("Hactiq")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "open" => show_main_window(app),
                    "quick_add" => toggle_quick_add_window(app),
                    "quit" => {
                        IS_QUITTING.store(true, Ordering::SeqCst);
                        app.exit(0);
                    }
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        show_main_window(tray.app_handle());
                    }
                })
                .build(app)?;

            // Safety fallback: guarantee main window shows even if frontend splash handoff fails
            // (Skip auto-show if launched silently with --minimized)
            let launched_minimized = std::env::args().any(|a| a == "--minimized");
            LAUNCHED_MINIMIZED.store(launched_minimized, Ordering::SeqCst);
            let handle = app.handle().clone();
            if launched_minimized {
                if let Some(splash) = handle.get_webview_window("splashscreen") {
                    let _ = splash.close();
                }
            } else {
                thread::spawn(move || {
                    thread::sleep(std::time::Duration::from_secs(6));
                    if let Some(splash) = handle.get_webview_window("splashscreen") {
                        let _ = splash.close();
                    }
                    if let Some(main) = handle.get_webview_window("main") {
                        if !main.is_visible().unwrap_or(false) {
                            let _ = main.show();
                            let _ = main.set_focus();
                        }
                    }
                });
            }

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running Hactiq desktop app");
}
