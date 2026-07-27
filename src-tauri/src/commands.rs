use tauri::AppHandle;

use crate::error::LauncherError;
use crate::{game_dir, install, java, launch, process, profiles, settings, version_json, windows};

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
pub fn setup_shortcut(app_handle: AppHandle) {
    windows::set_app_user_model_id(&app_handle);
    windows::ensure_start_menu_shortcut(&app_handle);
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
    profiles::save_to_active_profile(&settings, &app_handle)
}

#[tauri::command]
pub async fn load_settings(app_handle: AppHandle) -> Result<settings::LauncherSettings, LauncherError> {
    profiles::load_active_settings(&app_handle)
}

#[tauri::command]
pub async fn launch_game(config: launch::LaunchConfig) -> Result<process::LaunchResult, LauncherError> {
    let args = launch::build_launch_command(&config)?;
    process::launch_with_output(&config.java_path, &args)
}

#[tauri::command]
pub async fn debug_build_command(config: launch::LaunchConfig) -> Result<String, LauncherError> {
    let args = launch::build_launch_command(&config)?;
    Ok(args.join(" "))
}

#[derive(Debug, serde::Serialize, serde::Deserialize)]
pub struct RecommendedMemory {
    pub min_memory: u64,
    pub max_memory: u64,
}

fn calculate_recommended_memory() -> (u64, u64) {
    use sysinfo::System;

    #[cfg(target_arch = "x86")]
    {
        println!("[memory] 32-bit x86 detected, capping at 1 GB");
        return (1024, 1024);
    }

    let mut sys = System::new();
    sys.refresh_memory();
    let total_kb = sys.total_memory();
    let total_mb = (total_kb / 1024) as u64;

    println!("[memory] Total system RAM: {} MB", total_mb);

    let max_by_percent = (total_mb as f64 * 0.75) as u64;
    let max_by_os = total_mb.saturating_sub(2048);
    let max_allowed = max_by_percent.min(max_by_os).min(8192).max(1024);

    println!("[memory] 75% of RAM: {} MB, leaving 2 GB for OS: {} MB, capped at 8192 MB", max_by_percent, max_by_os);
    println!("[memory] Recommended: {} MB (min = max = {} MB)", max_allowed, max_allowed);

    (max_allowed, max_allowed)
}

#[tauri::command]
pub async fn get_recommended_memory() -> Result<RecommendedMemory, LauncherError> {
    let (min_memory, max_memory) = calculate_recommended_memory();
    println!("[get_recommended_memory] Returning {}M min, {}M max", min_memory, max_memory);
    Ok(RecommendedMemory { min_memory, max_memory })
}

// --- Profile commands ---

pub type ProfilesManifest = profiles::ProfilesManifest;

#[tauri::command]
pub async fn load_profiles(app_handle: AppHandle) -> Result<ProfilesManifest, LauncherError> {
    profiles::load_profiles(&app_handle)
}

#[tauri::command]
pub async fn create_profile(name: String, app_handle: AppHandle) -> Result<profiles::Profile, LauncherError> {
    profiles::create_profile(name, &app_handle)
}

#[tauri::command]
pub async fn rename_profile(id: String, name: String, app_handle: AppHandle) -> Result<(), LauncherError> {
    profiles::rename_profile(id, name, &app_handle)
}

#[tauri::command]
pub async fn delete_profile(id: String, app_handle: AppHandle) -> Result<(), LauncherError> {
    profiles::delete_profile(id, &app_handle)
}

#[tauri::command]
pub async fn switch_profile(id: String, app_handle: AppHandle) -> Result<settings::LauncherSettings, LauncherError> {
    profiles::switch_profile(id, &app_handle)
}
