use tauri::AppHandle;

use crate::error::LauncherError;
use crate::{game_dir, install, java, launch, manifest, process, settings, version_json};

#[tauri::command]
pub fn pick_file() -> Result<Option<String>, LauncherError> {
    let file = rfd::FileDialog::new()
        .set_title("Select Java Executable")
        .add_filter("Java", &["exe", "bat", "cmd", ""])
        .pick_file();
    Ok(file.map(|f| f.to_string_lossy().to_string()))
}

#[tauri::command]
pub fn pick_directory() -> Result<Option<String>, LauncherError> {
    let dir = rfd::FileDialog::new()
        .set_title("Select Game Directory")
        .pick_folder();
    Ok(dir.map(|d| d.to_string_lossy().to_string()))
}

#[tauri::command]
pub fn check_path_exists(path: String) -> bool {
    std::path::Path::new(&path).exists()
}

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
pub async fn open_url(url: String) -> Result<(), LauncherError> {
    open::that_detached(&url)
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

#[tauri::command]
pub async fn fetch_versions() -> Result<Vec<manifest::VersionEntry>, LauncherError> {
    let manifest = manifest::fetch_manifest().await?;
    Ok(manifest.versions)
}

#[tauri::command]
pub async fn get_version_details(url: String) -> Result<version_json::VersionJson, LauncherError> {
    let mut version = version_json::fetch_version_json(&url).await?;
    if let Some(parent_url) = &version.inherits_from {
        let parent = version_json::fetch_version_json(parent_url).await?;
        version = version_json::resolve_inheritance(version, parent);
    }
    Ok(version)
}

#[tauri::command]
pub async fn install_version(version_url: String, game_dir: String, app_handle: AppHandle) -> Result<(), LauncherError> {
    install::install_version(version_url, game_dir, app_handle).await
}

#[tauri::command]
pub async fn load_local_version_json(game_dir: String, version_id: String) -> Result<version_json::VersionJson, LauncherError> {
    version_json::load_local_version_json(&game_dir, &version_id)
}

#[tauri::command]
pub async fn get_installed_versions(game_dir: String) -> Result<Vec<String>, LauncherError> {
    install::get_installed_versions(&game_dir)
}

#[tauri::command]
pub async fn save_settings(settings: settings::LauncherSettings, app_handle: AppHandle) -> Result<(), LauncherError> {
    settings::save_settings(&settings, &app_handle)
}

#[tauri::command]
pub async fn load_settings(app_handle: AppHandle) -> Result<settings::LauncherSettings, LauncherError> {
    settings::load_settings(&app_handle)
}

#[tauri::command]
pub async fn launch_game(config: launch::LaunchConfig) -> Result<u32, LauncherError> {
    let args = launch::build_launch_command(&config)?;
    process::launch_detached(&config.java_path, &args)
}

// DEBUG: remove after launch issues are fixed
#[tauri::command]
pub async fn debug_build_command(config: launch::LaunchConfig) -> Result<String, LauncherError> {
    let args = launch::build_launch_command(&config)?;
    Ok(args.join(" "))
}
