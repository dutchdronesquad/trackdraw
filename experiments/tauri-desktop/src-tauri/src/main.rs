#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod cloud_repository;
mod login;

use cloud_repository::CloudRepository;

use login::{AccountStatus, DesktopLogin, StudioTarget};
use serde::Deserialize;
use serde_json::Value;
use std::{
    path::PathBuf,
    sync::{
        atomic::{AtomicBool, Ordering},
        Mutex,
    },
};
use tauri::{Emitter, Manager, State, WebviewUrl, WebviewWindow, WebviewWindowBuilder};
use tauri_plugin_dialog::DialogExt;
use trackdraw_desktop::{
    assets::verify_embedded,
    files::{import_legacy_database, read_project, validate_project_text, write_backup},
    repository::Repository,
};

struct DesktopState {
    repository: Mutex<Repository>,
    cloud_repository: Mutex<Option<CloudRepository>>,
    approved_close: AtomicBool,
    quitting: AtomicBool,
    profile: PathBuf,
    login: DesktopLogin,
}
fn trusted(window: &WebviewWindow) -> Result<(), String> {
    if window.label() != "main" || !local_url(&window.url().map_err(|e| e.to_string())?) {
        return Err("Untrusted desktop request".into());
    }
    Ok(())
}
fn trusted_account(window: &WebviewWindow) -> Result<(), String> {
    if !matches!(window.label(), "main" | "settings")
        || !local_url(&window.url().map_err(|e| e.to_string())?)
    {
        return Err("Untrusted desktop request".into());
    }
    Ok(())
}
fn trusted_settings(window: &WebviewWindow) -> Result<(), String> {
    trusted_account(window)?;
    if window.label() != "settings" {
        return Err("Settings window required".into());
    }
    Ok(())
}

fn local_url(url: &tauri::Url) -> bool {
    ((url.scheme() == "tauri" && url.host_str() == Some("localhost"))
        || (matches!(url.scheme(), "http" | "https") && url.host_str() == Some("tauri.localhost")))
        && matches!(url.path(), "" | "/" | "/index.html" | "/studio")
}

#[cfg(test)]
mod navigation_tests {
    use super::local_url;
    #[test]
    fn allows_local_startup_and_editor_but_refuses_remote_and_account_routes() {
        for url in [
            "tauri://localhost",
            "tauri://localhost/index.html",
            "tauri://localhost/studio?view=3d&dialog=export",
            "http://tauri.localhost/studio",
            "https://tauri.localhost/",
        ] {
            assert!(local_url(&tauri::Url::parse(url).unwrap()), "{url}");
        }
        for url in [
            "https://trackdraw.app/studio",
            "https://example.com/",
            "tauri://localhost/login",
            "tauri://other/studio",
            "file:///index.html",
            "about:blank",
        ] {
            assert!(!local_url(&tauri::Url::parse(url).unwrap()), "{url}");
        }
    }
}
#[tauri::command]
fn desktop_platform(window: WebviewWindow) -> Result<&'static str, String> {
    trusted_account(&window)?;
    Ok(match std::env::consts::OS {
        "macos" => "darwin",
        "windows" => "win32",
        other => other,
    })
}

#[tauri::command]
async fn desktop_projects(
    window: WebviewWindow,
    name: String,
    payload: Value,
) -> Result<Value, String> {
    trusted(&window)?;
    let app = window.app_handle().clone();
    tauri::async_runtime::spawn_blocking(move || {
        app.state::<DesktopState>()
            .repository
            .lock()
            .map_err(|_| "Project storage is unavailable".to_string())?
            .command(&name, &payload)
    })
    .await
    .map_err(|e| e.to_string())?
}
#[tauri::command]
fn finish_close(window: WebviewWindow, state: State<'_, DesktopState>) -> Result<(), String> {
    trusted(&window)?;
    state.approved_close.store(true, Ordering::SeqCst);
    if let Some(settings) = window.app_handle().get_webview_window("settings") {
        let _ = settings.close();
    }
    window.close().map_err(|e| e.to_string())?;
    if state.quitting.load(Ordering::SeqCst) {
        window.app_handle().exit(0);
    }
    Ok(())
}
#[tauri::command]
async fn open_project(window: WebviewWindow) -> Result<Option<Value>, String> {
    trusted(&window)?;
    tauri::async_runtime::spawn_blocking(move || {
        let Some(file) = window.app_handle().dialog().file().set_parent(&window).set_title("Open a TrackDraw project copy").add_filter("TrackDraw project", &["json"]).blocking_pick_file() else { return Ok(None); };
        let path = file.into_path().map_err(|e| e.to_string())?;
        Ok(Some(serde_json::json!({"name":path.file_name().unwrap_or_default().to_string_lossy(),"text":read_project(&path)?})))
    }).await.map_err(|e| e.to_string())?
}
#[derive(Deserialize)]
struct ProjectSave {
    text: String,
    name: String,
}
#[tauri::command]
async fn save_project(
    window: WebviewWindow,
    payload: ProjectSave,
) -> Result<Option<String>, String> {
    trusted(&window)?;
    validate_project_text(&payload.text)?;
    tauri::async_runtime::spawn_blocking(move || {
        let safe: String = payload
            .name
            .chars()
            .filter(|c| c.is_ascii_alphanumeric() || " _-".contains(*c))
            .take(100)
            .collect();
        let name = format!("{}.json", if safe.is_empty() { "track" } else { &safe });
        let Some(file) = window
            .app_handle()
            .dialog()
            .file()
            .set_parent(&window)
            .set_title("Save a TrackDraw project copy")
            .add_filter("TrackDraw project", &["json"])
            .set_file_name(name)
            .blocking_save_file()
        else {
            return Ok(None);
        };
        let path = file.into_path().map_err(|e| e.to_string())?;
        write_backup(&path, payload.text.as_bytes())?;
        Ok(Some(
            path.file_name()
                .unwrap_or_default()
                .to_string_lossy()
                .into_owned(),
        ))
    })
    .await
    .map_err(|e| e.to_string())?
}
#[derive(Deserialize)]
struct ExportSave {
    bytes: Vec<u8>,
    name: String,
}
#[tauri::command]
async fn save_export(window: WebviewWindow, payload: ExportSave) -> Result<Option<String>, String> {
    trusted(&window)?;
    if payload.bytes.len() > 128 * 1024 * 1024 {
        return Err("Export exceeds the 128 MiB desktop limit.".into());
    }
    tauri::async_runtime::spawn_blocking(move || {
        let name: String = payload
            .name
            .chars()
            .filter(|c| !c.is_control() && !"/\\:".contains(*c))
            .take(180)
            .collect();
        let Some(file) = window
            .app_handle()
            .dialog()
            .file()
            .set_parent(&window)
            .set_title("Export from TrackDraw Desktop Alpha")
            .set_file_name(if name.is_empty() {
                "trackdraw-export"
            } else {
                &name
            })
            .blocking_save_file()
        else {
            return Ok(None);
        };
        let path = file.into_path().map_err(|e| e.to_string())?;
        write_backup(&path, &payload.bytes)?;
        Ok(Some(
            path.file_name()
                .unwrap_or_default()
                .to_string_lossy()
                .into_owned(),
        ))
    })
    .await
    .map_err(|e| e.to_string())?
}
#[tauri::command]
async fn desktop_activate_decoration(window: WebviewWindow) -> Result<&'static str, String> {
    trusted_account(&window)?;
    use tauri_plugin_decoration::WebviewWindowExt;
    match window.activate_decoration().await {
        Ok(()) => {
            window.show().map_err(|error| error.to_string())?;
            Ok("custom")
        }
        Err(error) => {
            // A failed custom frame must never hide the local workspace.
            let restored = window.restore_decoration().await;
            let shown = window.show();
            restored
                .map_err(|restore| format!("Window frame recovery failed: {error}; {restore}"))?;
            shown.map_err(|show| show.to_string())?;
            Ok("native")
        }
    }
}

fn create_window(app: &tauri::AppHandle) -> tauri::Result<()> {
    let state = app.state::<DesktopState>();
    state.approved_close.store(false, Ordering::SeqCst);
    state.quitting.store(false, Ordering::SeqCst);
    let window = WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
        .title("TrackDraw Desktop Alpha")
        .inner_size(1440.0, 960.0)
        .min_inner_size(960.0, 640.0);
    #[cfg(not(target_os = "macos"))]
    let window = window.visible(false);
    #[cfg(target_os = "macos")]
    let window = window
        .title_bar_style(tauri::TitleBarStyle::Overlay)
        .hidden_title(true)
        .traffic_light_position(tauri::LogicalPosition::new(16.0, 23.0));
    window
        .data_directory(state.profile.join("webview"))
        .on_navigation(|url| {
            let allowed = local_url(url);
            #[cfg(debug_assertions)]
            if !allowed {
                eprintln!("Blocked desktop navigation: {url}");
            }
            allowed
        })
        .on_new_window(|_, _| tauri::webview::NewWindowResponse::Deny)
        .on_permission_request(|_, _| tauri::webview::PermissionResponse::Deny)
        .on_download(|_, _| false)
        .build()?;
    #[cfg(not(target_os = "macos"))]
    {
        // A broken renderer must not strand the venue workspace in a hidden window.
        let recovery_window = window.clone();
        std::thread::spawn(move || {
            std::thread::sleep(std::time::Duration::from_secs(8));
            if recovery_window.is_visible().ok() == Some(false) {
                let _ = recovery_window.show();
            }
        });
    }
    Ok(())
}
fn menus(app: &tauri::AppHandle) -> tauri::Result<()> {
    use tauri::menu::{Menu, MenuItem, MenuItemKind, PredefinedMenuItem, Submenu};
    let menu = Menu::default(app)?;
    for (index, item) in menu.items()?.iter().enumerate() {
        if let MenuItemKind::Submenu(submenu) = item {
            if submenu.text()? == "File" {
                menu.remove_at(index)?;
                break;
            }
        }
    }
    let file = Submenu::new(app, "File", true)?;
    for (id, label, key) in [
        ("new", "New track", "CmdOrCtrl+N"),
        ("home", "Project library", "CmdOrCtrl+Shift+H"),
        ("open", "Open project copy…", "CmdOrCtrl+O"),
        ("save", "Save project copy as…", "CmdOrCtrl+Shift+S"),
        ("close-tab", "Close document", "CmdOrCtrl+W"),
        ("close-window", "Close window", "CmdOrCtrl+Shift+W"),
    ] {
        file.append(&MenuItem::with_id(app, id, label, true, Some(key))?)?;
    }
    #[cfg(not(target_os = "macos"))]
    file.append(&PredefinedMenuItem::quit(app, None)?)?;
    #[cfg(target_os = "macos")]
    let _ = std::marker::PhantomData::<PredefinedMenuItem<tauri::Wry>>;
    menu.insert(&file, if cfg!(target_os = "macos") { 1 } else { 0 })?;
    let settings = MenuItem::with_id(app, "settings", "Settings…", true, Some("CmdOrCtrl+,"))?;
    #[cfg(target_os = "macos")]
    if let Some(MenuItemKind::Submenu(app_menu)) = menu.items()?.first() {
        app_menu.insert(&settings, 2)?;
    }
    #[cfg(not(target_os = "macos"))]
    file.append(&settings)?;
    app.set_menu(menu)?;
    Ok(())
}
fn legacy_directory() -> Option<PathBuf> {
    #[cfg(target_os = "macos")]
    let root = dirs::data_dir();
    #[cfg(not(target_os = "macos"))]
    let root = dirs::config_dir();
    root.map(|path| path.join("TrackDraw Desktop Alpha"))
}
async fn run_account_operation(
    window: WebviewWindow,
    state: State<'_, DesktopState>,
    action: fn(&DesktopLogin) -> Result<AccountStatus, &'static str>,
) -> Result<AccountStatus, String> {
    trusted_account(&window)?;
    let login = state.login.clone();
    tauri::async_runtime::spawn_blocking(move || action(&login).map_err(str::to_owned))
        .await
        .map_err(|_| "unavailable".to_owned())?
}

#[tauri::command]
async fn desktop_account(
    window: WebviewWindow,
    state: State<'_, DesktopState>,
) -> Result<AccountStatus, String> {
    run_account_operation(window, state, DesktopLogin::restore).await
}

#[tauri::command]
async fn desktop_sign_in(
    window: WebviewWindow,
    state: State<'_, DesktopState>,
) -> Result<AccountStatus, String> {
    run_account_operation(window, state, DesktopLogin::sign_in).await
}

#[tauri::command]
async fn desktop_sign_out(
    window: WebviewWindow,
    state: State<'_, DesktopState>,
) -> Result<AccountStatus, String> {
    run_account_operation(window, state, DesktopLogin::sign_out).await
}

#[tauri::command]
fn desktop_cancel_sign_in(
    window: WebviewWindow,
    state: State<'_, DesktopState>,
) -> Result<(), String> {
    trusted_account(&window)?;
    state.login.cancel();
    Ok(())
}

#[tauri::command]
async fn desktop_library(
    window: WebviewWindow,
    state: State<'_, DesktopState>,
    scope: String,
    team_id: Option<String>,
    after: Option<String>,
) -> Result<Value, String> {
    trusted(&window)?;
    let login = state.login.clone();
    tauri::async_runtime::spawn_blocking(move || {
        login
            .library(&scope, team_id.as_deref(), after.as_deref())
            .map_err(str::to_owned)
    })
    .await
    .map_err(|_| "unavailable".to_owned())?
}

#[tauri::command]
async fn desktop_project(
    window: WebviewWindow,
    state: State<'_, DesktopState>,
    project_id: String,
    team_id: Option<String>,
) -> Result<Value, String> {
    trusted(&window)?;
    let login = state.login.clone();
    tauri::async_runtime::spawn_blocking(move || {
        login
            .project(&project_id, team_id.as_deref())
            .map_err(str::to_owned)
    })
    .await
    .map_err(|_| "unavailable".to_owned())?
}

#[tauri::command]
async fn desktop_cloud_cache(
    window: WebviewWindow,
    account_id: String,
    project_id: Option<String>,
    team_id: Option<String>,
    record: Option<Value>,
) -> Result<Value, String> {
    trusted(&window)?;
    let app = window.app_handle().clone();
    tauri::async_runtime::spawn_blocking(move || {
        let state = app.state::<DesktopState>();
        if state.login.account_id()? != account_id {
            return Err("rejected".into());
        }
        let repository = state.cloud_repository.lock().map_err(|_| "unavailable")?;
        let repository = repository.as_ref().ok_or("unavailable")?;
        match project_id.as_deref() {
            None => repository.list(&account_id),
            Some(project_id) => {
                let team_id = team_id.as_deref().unwrap_or("");
                if let Some(record) = record {
                    repository.put(&account_id, team_id, project_id, &record)?;
                    Ok(Value::Null)
                } else {
                    repository.get(&account_id, team_id, project_id)
                }
            }
        }
    })
    .await
    .map_err(|_| "unavailable".to_owned())?
}

#[tauri::command]
async fn desktop_save_cloud_project(
    window: WebviewWindow,
    state: State<'_, DesktopState>,
    account_id: String,
    body: Value,
) -> Result<Value, String> {
    trusted(&window)?;
    let login = state.login.clone();
    tauri::async_runtime::spawn_blocking(move || {
        login
            .save_project(&account_id, &body)
            .map_err(str::to_owned)
    })
    .await
    .map_err(|_| "unavailable".to_owned())?
}

#[tauri::command]
fn desktop_open_studio(
    window: WebviewWindow,
    state: State<'_, DesktopState>,
    target: StudioTarget,
) -> Result<(), String> {
    trusted(&window)?;
    state.login.open_studio(target).map_err(str::to_owned)
}

#[derive(Clone, serde::Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
enum SettingsView {
    Profile,
    Security,
    Privacy,
    ConnectedApps,
    ApiKeys,
    Teams,
    Danger,
}

fn create_settings_window(app: &tauri::AppHandle, view: SettingsView) -> tauri::Result<()> {
    if let Some(window) = app.get_webview_window("settings") {
        window.emit("desktop:settings-tab", view)?;
        window.show()?;
        window.unminimize()?;
        window.set_focus()?;
        return Ok(());
    }
    let view = serde_json::to_value(view).unwrap_or_default();
    let view = view.as_str().unwrap_or("profile");
    let window = WebviewWindowBuilder::new(
        app,
        "settings",
        WebviewUrl::App(format!("index.html?settings={view}").into()),
    )
    .title("Settings")
    .inner_size(720.0, 480.0)
    .min_inner_size(640.0, 360.0)
    .resizable(false);
    #[cfg(target_os = "macos")]
    let window = window
        .title_bar_style(tauri::TitleBarStyle::Overlay)
        .hidden_title(true)
        .traffic_light_position(tauri::LogicalPosition::new(16.0, 20.0));
    #[cfg(not(target_os = "macos"))]
    let window = window.visible(false);
    let _window = window
        .data_directory(app.state::<DesktopState>().profile.join("webview"))
        .on_navigation(local_url)
        .on_new_window(|_, _| tauri::webview::NewWindowResponse::Deny)
        .on_permission_request(|_, _| tauri::webview::PermissionResponse::Deny)
        .on_download(|_, _| false)
        .build()?;
    #[cfg(not(target_os = "macos"))]
    std::thread::spawn(move || {
        std::thread::sleep(std::time::Duration::from_secs(8));
        if _window.is_visible().ok() == Some(false) {
            let _ = _window.show();
        }
    });
    Ok(())
}
#[tauri::command]
fn desktop_open_settings(window: WebviewWindow, view: SettingsView) -> Result<(), String> {
    trusted_account(&window)?;
    create_settings_window(window.app_handle(), view).map_err(|e| e.to_string())
}
#[tauri::command]
fn desktop_resize_settings(window: WebviewWindow, height: u32) -> Result<(), String> {
    trusted_settings(&window)?;
    window
        .set_size(tauri::LogicalSize::new(
            720.0,
            height.clamp(360, 850) as f64,
        ))
        .map_err(|e| e.to_string())
}
#[tauri::command]
fn desktop_close_settings(window: WebviewWindow) -> Result<(), String> {
    trusted_settings(&window)?;
    window.close().map_err(|e| e.to_string())
}
#[tauri::command]
async fn desktop_settings_request(
    window: WebviewWindow,
    state: State<'_, DesktopState>,
    payload: Value,
) -> Result<Value, String> {
    trusted_settings(&window)?;
    let changed = payload["method"].as_str() != Some("GET");
    let login = state.login.clone();
    let result = tauri::async_runtime::spawn_blocking(move || {
        login.settings_request(&payload).map_err(str::to_owned)
    })
    .await
    .map_err(|_| "unavailable".to_owned())??;
    if changed && result["status"].as_u64().is_some_and(|status| status < 300) {
        let _ = window.app_handle().emit("desktop:settings-updated", ());
    }
    Ok(result)
}
#[tauri::command]
async fn desktop_sign_in_settings(
    window: WebviewWindow,
    state: State<'_, DesktopState>,
) -> Result<AccountStatus, String> {
    let app = window.app_handle().clone();
    let result = run_account_operation(window, state, DesktopLogin::sign_in_settings).await;
    if result.is_ok() {
        let _ = app.emit("desktop:settings-updated", ());
    }
    result
}

fn main() {
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_decoration::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.show();
                let _ = window.set_focus();
            }
        }))
        .invoke_handler(tauri::generate_handler![
            desktop_projects,
            desktop_platform,
            desktop_activate_decoration,
            desktop_open_settings,
            desktop_resize_settings,
            desktop_close_settings,
            desktop_settings_request,
            desktop_sign_in_settings,
            desktop_account,
            desktop_sign_in,
            desktop_sign_out,
            desktop_cancel_sign_in,
            desktop_library,
            desktop_project,
            desktop_cloud_cache,
            desktop_save_cloud_project,
            desktop_open_studio,
            finish_close,
            open_project,
            save_project,
            save_export
        ])
        .setup(|app| {
            let profile_override = std::env::var_os("TRACKDRAW_DESKTOP_PROFILE");
            let profile = profile_override
                .as_ref()
                .map(PathBuf::from)
                .unwrap_or(app.path().app_data_dir()?);
            std::fs::create_dir_all(&profile)?;
            let database = profile.join("projects.sqlite");
            if profile_override.is_none() {
                if let Some(legacy) = legacy_directory() {
                    import_legacy_database(&legacy.join("projects.sqlite"), &database)
                        .map_err(std::io::Error::other)?;
                }
            }
            // The resolver decompresses embedded bytes. The generated HTML is
            // excluded from the manifest because Tauri injects its IPC/CSP.
            let resolver = app.asset_resolver();
            let manifest = resolver
                .get("offline-manifest.json".into())
                .and_then(|asset| serde_json::from_slice::<Value>(&asset.bytes).ok())
                .ok_or_else(|| {
                    std::io::Error::other("The bundled asset manifest is missing or invalid")
                })?;
            verify_embedded(&manifest, |path| {
                resolver.get(path.into()).map(|asset| asset.bytes)
            })
            .map_err(std::io::Error::other)?;
            let repository =
                Repository::open(&database, Some(manifest)).map_err(std::io::Error::other)?;
            app.manage(DesktopState {
                repository: Mutex::new(repository),
                cloud_repository: Mutex::new(
                    CloudRepository::open(&profile.join("cloud-projects.sqlite")).ok(),
                ),
                approved_close: AtomicBool::new(false),
                quitting: AtomicBool::new(false),
                login: DesktopLogin::new(&profile),
                profile,
            });
            menus(app.handle())?;
            create_window(app.handle())?;
            Ok(())
        })
        .on_menu_event(|app, event| {
            let Some(window) = app.get_webview_window("main") else {
                return;
            };
            match event.id().as_ref() {
                "close-tab"
                    if app
                        .get_webview_window("settings")
                        .is_some_and(|settings| settings.is_focused().unwrap_or(false)) =>
                {
                    if let Some(settings) = app.get_webview_window("settings") {
                        let _ = settings.close();
                    }
                }
                "new" | "home" | "open" | "save" | "close-tab" => {
                    let _ = window.emit("desktop:menu", event.id().as_ref());
                }
                "settings" => {
                    let _ = create_settings_window(app, SettingsView::Profile);
                }
                "close-window" => {
                    let _ = window.close();
                }
                _ => {}
            }
        })
        .on_window_event(|window, event| {
            if window.label() == "settings" {
                if matches!(event, tauri::WindowEvent::CloseRequested { .. }) {
                    window.state::<DesktopState>().login.cancel();
                }
                return;
            }
            if window.label() != "main" {
                return;
            }
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                if !window
                    .state::<DesktopState>()
                    .approved_close
                    .load(Ordering::SeqCst)
                {
                    api.prevent_close();
                    let _ = window.emit("desktop:flush-before-close", ());
                }
            }
        })
        .build(tauri::generate_context!())
        .expect("TrackDraw desktop could not start; the project database was not reset");
    app.run(|app, event| match event {
        tauri::RunEvent::ExitRequested { api, .. } => {
            let state = app.state::<DesktopState>();
            if !state.approved_close.load(Ordering::SeqCst) {
                state.quitting.store(true, Ordering::SeqCst);
                api.prevent_exit();
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.emit("desktop:flush-before-close", ());
                }
            }
        }
        #[cfg(target_os = "macos")]
        tauri::RunEvent::Reopen {
            has_visible_windows: false,
            ..
        } if app.get_webview_window("main").is_none() => {
            let _ = create_window(app);
        }
        _ => {}
    });
}
