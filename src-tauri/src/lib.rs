// Chief of Stuff for Mac (SPEC §3, Phase 2).
//
//  - "main" window: the full app (bundled, works offline). Closing it hides it; the app keeps
//    running in the menu bar so ⌥Space and the morning notification still work.
//  - "capture" window: a small floating box, toggled by ⌥Space from any app.
//  - Menu-bar icon: Quick capture, Open, Open at login, Quit.

use tauri::{
    image::Image,
    menu::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Manager, WindowEvent,
};
use tauri_plugin_autostart::{MacosLauncher, ManagerExt};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

const CAPTURE: &str = "capture";
const MAIN: &str = "main";

fn show_main(app: &AppHandle) {
    if let Some(w) = app.get_webview_window(MAIN) {
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_focus();
    }
}

fn toggle_capture(app: &AppHandle) {
    let Some(w) = app.get_webview_window(CAPTURE) else { return };
    if w.is_visible().unwrap_or(false) && w.is_focused().unwrap_or(false) {
        let _ = w.hide();
    } else {
        let _ = w.center();
        let _ = w.show();
        let _ = w.set_focus();
        // Tell the page to clear and focus its input.
        let _ = w.eval("window.dispatchEvent(new Event('cos:capture-open'))");
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let opt_space = Shortcut::new(Some(Modifiers::ALT), Code::Space);

    tauri::Builder::default()
        // A second launch just brings the existing app forward.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| show_main(app)))
        .plugin(tauri_plugin_autostart::init(MacosLauncher::LaunchAgent, None))
        .plugin(tauri_plugin_notification::init())
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(move |app, shortcut, event| {
                    if shortcut == &opt_space && event.state() == ShortcutState::Pressed {
                        toggle_capture(app);
                    }
                })
                .build(),
        )
        .setup(move |app| {
            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default().level(log::LevelFilter::Info).build(),
                )?;
            }

            // ⌥Space from anywhere. If another app already owns it, keep going without it.
            if let Err(e) = app.global_shortcut().register(opt_space) {
                log::warn!("Couldn't register ⌥Space: {e}");
            }

            // Open at login: on by default the first time the app runs.
            let marker = app.path().app_data_dir()?.join(".autostart-set");
            if !marker.exists() {
                let _ = app.autolaunch().enable();
                let _ = std::fs::create_dir_all(marker.parent().unwrap());
                let _ = std::fs::write(&marker, b"1");
            }
            let at_login = app.autolaunch().is_enabled().unwrap_or(false);

            // Menu-bar icon and menu.
            let capture_i = MenuItem::with_id(app, "capture", "Quick capture", true, Some("Alt+Space"))?;
            let open_i = MenuItem::with_id(app, "open", "Open Chief of Stuff", true, None::<&str>)?;
            let login_i = CheckMenuItem::with_id(app, "login", "Open at login", true, at_login, None::<&str>)?;
            let quit_i = MenuItem::with_id(app, "quit", "Quit Chief of Stuff", true, Some("Cmd+Q"))?;
            let sep = PredefinedMenuItem::separator(app)?;
            let sep2 = PredefinedMenuItem::separator(app)?;
            let menu = Menu::with_items(app, &[&capture_i, &open_i, &sep, &login_i, &sep2, &quit_i])?;

            let login_for_menu = login_i.clone();
            TrayIconBuilder::with_id("tray")
                .icon(Image::from_bytes(include_bytes!("../icons/tray.png"))?)
                .icon_as_template(true)
                .tooltip("Chief of Stuff")
                .menu(&menu)
                .show_menu_on_left_click(true)
                .on_menu_event(move |app, event| match event.id.as_ref() {
                    "capture" => toggle_capture(app),
                    "open" => show_main(app),
                    "login" => {
                        let al = app.autolaunch();
                        let on = al.is_enabled().unwrap_or(false);
                        let _ = if on { al.disable() } else { al.enable() };
                        let _ = login_for_menu.set_checked(!on);
                    }
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::DoubleClick { button: MouseButton::Left, .. } = event {
                        show_main(tray.app_handle());
                    }
                    let _ = MouseButtonState::Up;
                })
                .build(app)?;
            Ok(())
        })
        .on_window_event(|window, event| match event {
            // Closing the main window hides it; the app keeps running in the menu bar.
            WindowEvent::CloseRequested { api, .. } if window.label() == MAIN => {
                api.prevent_close();
                let _ = window.hide();
            }
            // The capture box disappears when you click away from it.
            WindowEvent::Focused(false) if window.label() == CAPTURE => {
                let _ = window.hide();
            }
            _ => {}
        })
        .build(tauri::generate_context!())
        .expect("error while building Chief of Stuff")
        .run(|app, event| {
            // Clicking the Dock icon brings the main window back.
            if let tauri::RunEvent::Reopen { .. } = event {
                show_main(app);
            }
        });
}
