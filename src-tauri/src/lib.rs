mod diagnostics;
mod models;
mod policy;
mod settings;

use std::path::PathBuf;
use std::sync::atomic::{AtomicU64, Ordering};

use percent_encoding::percent_decode_str;
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem, Submenu};
use tauri::webview::{DownloadEvent, NewWindowResponse};
use tauri::{AppHandle, Emitter, Manager, Runtime, WebviewUrl, WebviewWindowBuilder, WindowEvent};
use tauri_plugin_opener::OpenerExt;
use url::Url;

use models::{ConnectionReport, DesktopInfo, DesktopSettings, DiagnosticReport};
use policy::{
    classify_navigation, is_allowed_external_url, is_external_application_url, production_url,
    validate_external_url, NavigationDecision, PRODUCTION_ORIGIN,
};

const MAIN_LABEL: &str = "main";
const WORKSPACE_LABEL: &str = "workspace";
const EXTERNAL_APP_LABEL_PREFIX: &str = "external-app-";
const MAX_EXTERNAL_APPLICATION_WINDOWS: usize = 8;
static EXTERNAL_APP_WINDOW_SEQUENCE: AtomicU64 = AtomicU64::new(1);

const INSTALLATION_GUIDE: &str =
    "https://github.com/admin-smkmil/emunshi/blob/main/docs/INSTALLATION.md";
const ISSUE_TRACKER: &str = "https://github.com/admin-smkmil/emunshi/issues";

const BLOCKED_DOWNLOAD_EXTENSIONS: &[&str] = &[
    "appx",
    "appxbundle",
    "bat",
    "cmd",
    "com",
    "cpl",
    "exe",
    "hta",
    "img",
    "iso",
    "jar",
    "js",
    "jse",
    "lnk",
    "msi",
    "msix",
    "msixbundle",
    "msp",
    "pif",
    "ps1",
    "psd1",
    "psm1",
    "reg",
    "scr",
    "vbe",
    "vbs",
    "wsf",
    "wsh",
];

fn settings_path(app: &AppHandle) -> Result<PathBuf, String> {
    app.path()
        .app_config_dir()
        .map(|directory| directory.join("settings.json"))
        .map_err(|_| "The desktop settings location could not be resolved.".to_string())
}

fn show_main(app: &AppHandle) {
    if let Some(main) = app.get_webview_window(MAIN_LABEL) {
        let _ = main.unminimize();
        let _ = main.show();
        let _ = main.set_focus();
    }
}

fn hide_main(app: &AppHandle) {
    if let Some(main) = app.get_webview_window(MAIN_LABEL) {
        let _ = main.hide();
    }
}

fn emit_page(app: &AppHandle, page: &str) {
    let _ = app.emit_to(MAIN_LABEL, "desktop:navigate", page);
}

fn open_in_browser(app: &AppHandle, url: &Url) -> Result<(), String> {
    if !is_allowed_external_url(url) {
        return Err("This destination is not on the e-Munshi Desktop allowlist.".to_string());
    }
    app.opener()
        .open_url(url.as_str(), None::<&str>)
        .map_err(|_| "The default browser could not be opened.".to_string())
}

fn next_external_app_label() -> String {
    format!(
        "{EXTERNAL_APP_LABEL_PREFIX}{}",
        EXTERNAL_APP_WINDOW_SEQUENCE.fetch_add(1, Ordering::Relaxed)
    )
}

fn external_application_window_count(app: &AppHandle) -> usize {
    app.webview_windows()
        .keys()
        .filter(|label| label.starts_with(EXTERNAL_APP_LABEL_PREFIX))
        .count()
}

fn allow_external_application_navigation(url: &Url) -> bool {
    // WebView2 may dispatch internal document navigations (about:, blob:,
    // data:) while attaching or while running an embedded auth/captcha frame.
    // These schemes are still isolated inside the capability-free external-app
    // window; file:/javascript:/custom OS schemes remain denied.
    is_external_application_url(url) || matches!(url.scheme(), "about" | "blob" | "data")
}

/// Queue external-application window creation for a later main-thread turn.
///
/// This MUST NOT call `open_external_application` directly from a WebView2
/// navigation/new-window callback. Creating another WebView2 controller while
/// the first WebView2 is still dispatching that callback re-enters WebView2,
/// leaving the new window blank and its renderer/GPU process spinning. Posting
/// the work through Tauri's event loop lets the navigation callback return
/// first, then creates the window safely on the UI thread.
fn schedule_external_application(app: &AppHandle, url: &Url) {
    let task_app = app.clone();
    let task_url = url.clone();
    if app
        .run_on_main_thread(move || {
            let _ = open_external_application(&task_app, &task_url);
        })
        .is_err()
    {
        let _ = app.opener().open_url(url.as_str(), None::<&str>);
    }
}

/// Open a user-added external application in its own top-level window.
///
/// The window label is deliberately not included in any Tauri capability, so
/// the external application has no IPC commands, updater, notification or
/// filesystem authority. Navigation inside the window is limited to HTTP(S).
/// Callers must reach this through `schedule_external_application`, never
/// directly inside a WebView2 callback. A bounded number of windows prevents
/// a page from repeatedly opening windows until memory is exhausted.
/// If the native window cannot be created, fall back to the system browser so
/// the user's external application still opens in a separate window.
fn open_external_application(app: &AppHandle, url: &Url) -> Result<(), String> {
    if !is_external_application_url(url) {
        return Err("This external application address is not a valid HTTP(S) URL.".to_string());
    }
    if external_application_window_count(app) >= MAX_EXTERNAL_APPLICATION_WINDOWS {
        return Err(
            "The external application window limit was reached. Close an external application window and try again."
                .to_string(),
        );
    }

    let host = url.host_str().unwrap_or("External application");
    let popup_app = app.clone();
    let download_app = app.clone();
    let window = WebviewWindowBuilder::new(
        app,
        next_external_app_label(),
        WebviewUrl::External(url.clone()),
    )
    .title(format!("{host} — e-Munshi Desktop"))
    .inner_size(1100.0, 800.0)
    .min_inner_size(680.0, 520.0)
    .resizable(true)
    .center()
    .on_navigation(allow_external_application_navigation)
    .on_new_window(move |candidate, _features| {
        if is_external_application_url(&candidate) {
            schedule_external_application(&popup_app, &candidate);
        }
        NewWindowResponse::Deny
    })
    .on_download(move |_webview, event| handle_download(&download_app, event))
    .build();

    match window {
        Ok(window) => {
            let _ = window.set_focus();
            Ok(())
        }
        Err(_) => app
            .opener()
            .open_url(url.as_str(), None::<&str>)
            .map_err(|_| "The external application window could not be opened.".to_string()),
    }
}

#[tauri::command]
fn get_settings(app: AppHandle) -> Result<DesktopSettings, String> {
    let path = settings_path(&app)?;
    Ok(settings::load(&path))
}

#[tauri::command]
fn save_settings(app: AppHandle, settings: DesktopSettings) -> Result<DesktopSettings, String> {
    let path = settings_path(&app)?;
    settings::save(&path, &settings)?;
    Ok(settings)
}

#[tauri::command]
fn get_desktop_info(app: AppHandle) -> DesktopInfo {
    let os = match std::env::consts::OS {
        "windows" => "Windows",
        "macos" => "macOS",
        "linux" => "Linux",
        other => other,
    };
    let arch = match std::env::consts::ARCH {
        "x86_64" => "x64",
        "aarch64" => "ARM64",
        other => other,
    };
    DesktopInfo {
        app_version: app.package_info().version.to_string(),
        tauri_version: tauri::VERSION.to_string(),
        os: os.to_string(),
        arch: arch.to_string(),
        webview_version: tauri::webview_version().unwrap_or_else(|_| "Unavailable".to_string()),
        workspace_origin: PRODUCTION_ORIGIN.to_string(),
        build_profile: if cfg!(debug_assertions) {
            "Debug build".to_string()
        } else {
            "Release build".to_string()
        },
        distribution_channel: if cfg!(feature = "store-channel") {
            "store".to_string()
        } else {
            "direct".to_string()
        },
    }
}

#[tauri::command]
async fn check_connection() -> Result<ConnectionReport, String> {
    let outcome = diagnostics::probe().await;
    Ok(diagnostics::to_connection_report(&outcome))
}

#[tauri::command]
async fn run_diagnostics() -> Result<DiagnosticReport, String> {
    Ok(diagnostics::probe().await.report)
}

#[tauri::command]
async fn open_workspace(app: AppHandle) -> Result<(), String> {
    if let Some(workspace) = app.get_webview_window(WORKSPACE_LABEL) {
        let _ = workspace.unminimize();
        let _ = workspace.show();
        let _ = workspace.set_focus();
        hide_main(&app);
        return Ok(());
    }

    let navigation_app = app.clone();
    let new_window_app = app.clone();
    let download_app = app.clone();

    let workspace = WebviewWindowBuilder::new(
        &app,
        WORKSPACE_LABEL,
        WebviewUrl::External(production_url()),
    )
    .title("e-Munshi — Workspace")
    .inner_size(1280.0, 840.0)
    .min_inner_size(960.0, 640.0)
    .resizable(true)
    .center()
    .initialization_script(include_str!("workspace_init.js"))
    .on_navigation(move |url| match classify_navigation(url) {
        NavigationDecision::Internal | NavigationDecision::Auth => true,
        NavigationDecision::External => {
            let _ = open_in_browser(&navigation_app, url);
            false
        }
        NavigationDecision::ExternalApp => {
            schedule_external_application(&navigation_app, url);
            false
        }
        NavigationDecision::Blocked => false,
    })
    .on_new_window(move |url, _features| {
        match classify_navigation(&url) {
            NavigationDecision::External => {
                let _ = open_in_browser(&new_window_app, &url);
            }
            NavigationDecision::ExternalApp => {
                schedule_external_application(&new_window_app, &url);
            }
            NavigationDecision::Internal
            | NavigationDecision::Auth
            | NavigationDecision::Blocked => {}
        }
        NewWindowResponse::Deny
    })
    .on_download(move |_webview, event| handle_download(&download_app, event))
    .build()
    .map_err(|_| {
        "The workspace window could not be created. Close any existing workspace window and try again."
            .to_string()
    })?;

    let _ = workspace.set_focus();
    hide_main(&app);
    Ok(())
}

#[tauri::command]
async fn clear_workspace_session(app: AppHandle) -> Result<(), String> {
    if let Some(workspace) = app.get_webview_window(WORKSPACE_LABEL) {
        workspace
            .clear_all_browsing_data()
            .map_err(|_| "The workspace session data could not be cleared.".to_string())?;
        let _ = workspace.close();
        return Ok(());
    }

    // WebView2 stores the workspace cookies in the app's WebView2 profile.
    // When the workspace window is already closed, create a hidden same-profile
    // view just long enough to clear that profile, then remove it immediately.
    let label = format!(
        "session-cleaner-{}",
        chrono::Utc::now().timestamp_nanos_opt().unwrap_or_default()
    );
    let cleaner = WebviewWindowBuilder::new(&app, label, WebviewUrl::App("index.html".into()))
        .title("e-Munshi Desktop")
        .inner_size(32.0, 32.0)
        .visible(false)
        .skip_taskbar(true)
        .build()
        .map_err(|_| "The local session store could not be opened for cleanup.".to_string())?;
    let result = cleaner.clear_all_browsing_data();
    let _ = cleaner.close();
    result.map_err(|_| "The workspace session data could not be cleared.".to_string())
}

#[tauri::command]
fn open_external_link(app: AppHandle, url: String) -> Result<(), String> {
    let validated = validate_external_url(&url)?;
    open_in_browser(&app, &validated)
}

fn handle_download(app: &AppHandle, event: DownloadEvent<'_>) -> bool {
    if let DownloadEvent::Requested { url, .. } = event {
        if is_blocked_download(&url) {
            let name = url
                .path_segments()
                .and_then(|mut segments| segments.next_back())
                .filter(|name| !name.is_empty())
                .unwrap_or("download")
                .chars()
                .take(80)
                .collect::<String>();
            let _ = app.emit_to(MAIN_LABEL, "workspace:download-blocked", name);
            return false;
        }
    }
    true
}

fn is_blocked_download(url: &Url) -> bool {
    let Some(segment) = url
        .path_segments()
        .and_then(|mut segments| segments.next_back())
    else {
        return false;
    };
    let decoded = percent_decode_str(segment)
        .decode_utf8_lossy()
        .to_ascii_lowercase();
    let extension = decoded.rsplit('.').next().unwrap_or_default();
    decoded.contains('.') && BLOCKED_DOWNLOAD_EXTENSIONS.contains(&extension)
}

fn build_menu<R: Runtime>(app: &AppHandle<R>) -> tauri::Result<Menu<R>> {
    let home = MenuItem::with_id(app, "home", "Desktop Home", true, None::<&str>)?;
    let workspace = MenuItem::with_id(
        app,
        "workspace",
        "Open e-Munshi Workspace",
        true,
        Some("CmdOrCtrl+O"),
    )?;
    let settings = MenuItem::with_id(app, "settings", "Settings…", true, Some("CmdOrCtrl+,"))?;
    let file_separator = PredefinedMenuItem::separator(app)?;
    let quit = MenuItem::with_id(
        app,
        "quit",
        "Quit e-Munshi Desktop",
        true,
        Some("CmdOrCtrl+Q"),
    )?;

    let reload = MenuItem::with_id(
        app,
        "reload_workspace",
        "Reload Workspace",
        true,
        Some("CmdOrCtrl+R"),
    )?;
    let diagnostics = MenuItem::with_id(
        app,
        "diagnostics",
        "Connection Diagnostics",
        true,
        None::<&str>,
    )?;

    let check_updates = MenuItem::with_id(
        app,
        "check_updates",
        "Check for Updates…",
        true,
        None::<&str>,
    )?;
    let installation = MenuItem::with_id(
        app,
        "installation_guide",
        "Installation Guide",
        true,
        None::<&str>,
    )?;
    let issues = MenuItem::with_id(app, "report_issue", "Report an Issue", true, None::<&str>)?;
    let help_separator = PredefinedMenuItem::separator(app)?;
    let about = MenuItem::with_id(app, "about", "About e-Munshi Desktop", true, None::<&str>)?;

    let file_menu = Submenu::with_items(
        app,
        "File",
        true,
        &[&home, &workspace, &settings, &file_separator, &quit],
    )?;
    let view_menu = Submenu::with_items(app, "Workspace", true, &[&reload, &diagnostics])?;
    let help_menu = Submenu::with_items(
        app,
        "Help",
        true,
        &[
            &check_updates,
            &installation,
            &issues,
            &help_separator,
            &about,
        ],
    )?;

    Menu::with_items(app, &[&file_menu, &view_menu, &help_menu])
}

fn handle_menu_event(app: &AppHandle, id: &str) {
    match id {
        "home" => {
            show_main(app);
            emit_page(app, "overview");
        }
        "workspace" => {
            let handle = app.clone();
            tauri::async_runtime::spawn(async move {
                if open_workspace(handle.clone()).await.is_err() {
                    show_main(&handle);
                    emit_page(&handle, "overview");
                }
            });
        }
        "settings" => {
            show_main(app);
            emit_page(app, "settings");
        }
        "diagnostics" => {
            show_main(app);
            emit_page(app, "diagnostics");
        }
        "about" => {
            show_main(app);
            emit_page(app, "about");
        }
        "reload_workspace" => {
            if let Some(workspace) = app.get_webview_window(WORKSPACE_LABEL) {
                let _ = workspace.eval("window.location.reload()");
            }
        }
        "check_updates" => {
            show_main(app);
            emit_page(app, "overview");
            let _ = app.emit_to(MAIN_LABEL, "updates:check", ());
        }
        "installation_guide" => {
            if let Ok(url) = validate_external_url(INSTALLATION_GUIDE) {
                let _ = open_in_browser(app, &url);
            }
        }
        "report_issue" => {
            if let Ok(url) = validate_external_url(ISSUE_TRACKER) {
                let _ = open_in_browser(app, &url);
            }
        }
        "quit" => app.exit(0),
        _ => {}
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(
            |app, _arguments, _cwd| {
                if let Some(workspace) = app.get_webview_window(WORKSPACE_LABEL) {
                    let _ = workspace.unminimize();
                    let _ = workspace.show();
                    let _ = workspace.set_focus();
                } else {
                    show_main(app);
                }
            },
        ))
        .plugin(tauri_plugin_window_state::Builder::default().build())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_notification::init());
    // Store packages are serviced by Microsoft Store. Do not register the
    // GitHub/NSIS updater for that channel; direct installs keep it.
    #[cfg(not(feature = "store-channel"))]
    let builder = builder.plugin(tauri_plugin_updater::Builder::new().build());
    builder
        .invoke_handler(tauri::generate_handler![
            get_settings,
            save_settings,
            get_desktop_info,
            check_connection,
            run_diagnostics,
            open_workspace,
            clear_workspace_session,
            open_external_link
        ])
        .setup(|app| {
            let menu = build_menu(app.handle())?;
            app.set_menu(menu)?;
            if let Some(main) = app.get_webview_window(MAIN_LABEL) {
                let _ = main.set_focus();
            }
            Ok(())
        })
        .on_menu_event(|app, event| handle_menu_event(app, event.id().as_ref()))
        .on_window_event(|window, event| {
            if window.label() == WORKSPACE_LABEL && matches!(event, WindowEvent::Destroyed) {
                let app = window.app_handle();
                show_main(app);
                let _ = app.emit_to(MAIN_LABEL, "workspace:closed", ());
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running e-Munshi Desktop");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn blocks_high_risk_download_extensions_case_insensitively() {
        for raw in [
            "https://emunshi.great-site.net/download/report.exe",
            "https://emunshi.great-site.net/download/REPORT.MSI",
            "https://emunshi.great-site.net/download/script.ps1",
            "https://emunshi.great-site.net/download/name%2Ebat",
            "https://emunshi.great-site.net/download/archive.pdf.exe",
        ] {
            assert!(
                is_blocked_download(&Url::parse(raw).expect("download URL")),
                "expected blocked: {raw}"
            );
        }
    }

    #[test]
    fn ordinary_document_downloads_are_not_blocked_by_extension() {
        for raw in [
            "https://emunshi.great-site.net/download/report.pdf",
            "https://emunshi.great-site.net/download/roster.xlsx",
            "https://emunshi.great-site.net/download/evidence.png",
            "https://emunshi.great-site.net/download/export.csv",
            "https://emunshi.great-site.net/download/noextension",
        ] {
            assert!(
                !is_blocked_download(&Url::parse(raw).expect("download URL")),
                "expected allowed: {raw}"
            );
        }
    }

    #[test]
    fn external_application_window_labels_are_unique_and_outside_capabilities() {
        let first = next_external_app_label();
        let second = next_external_app_label();
        assert_ne!(first, second);
        assert!(first.starts_with(EXTERNAL_APP_LABEL_PREFIX));
        assert!(second.starts_with(EXTERNAL_APP_LABEL_PREFIX));
        assert_ne!(first, MAIN_LABEL);
        assert_ne!(first, WORKSPACE_LABEL);
    }

    #[test]
    fn capability_configuration_excludes_external_application_windows() {
        let raw = include_str!("../capabilities/main-window.json");
        let capability: serde_json::Value =
            serde_json::from_str(raw).expect("main capability must be valid JSON");
        let windows = capability["windows"]
            .as_array()
            .expect("main capability must list windows");
        assert_eq!(windows.len(), 1);
        assert_eq!(windows[0], MAIN_LABEL);
        assert!(!raw.contains(EXTERNAL_APP_LABEL_PREFIX));
    }
}
