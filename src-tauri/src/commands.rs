use tauri::AppHandle;
use tauri_plugin_shell::ShellExt;

use crate::error::LauncherError;
use crate::{game_dir, java};

#[tauri::command]
pub async fn detect_java() -> Result<String, LauncherError> {
    java::detect_java()
}

#[tauri::command]
pub async fn detect_game_dir() -> Result<String, LauncherError> {
    game_dir::detect_game_dir()
}

#[tauri::command]
pub async fn open_game_dir(path: String) -> Result<(), LauncherError> {
    game_dir::open_in_explorer(&path);
    Ok(())
}

#[tauri::command]
pub async fn open_url(url: String, app_handle: AppHandle) -> Result<(), LauncherError> {
    app_handle
        .shell()
        .open(&url, None)
        .map_err(|e| LauncherError::LaunchFailed(e.to_string()))?;
    Ok(())
}

#[tauri::command]
pub async fn detect_system_language() -> Result<String, LauncherError> {
    let lang = sys_locale::get_locale().unwrap_or_default();
    let lang_code = lang.split('-').next().unwrap_or("en").to_string();
    let supported = ["en", "es"];
    if supported.contains(&lang_code.as_str()) {
        Ok(lang_code)
    } else {
        Ok("en".to_string())
    }
}
