use std::fs;
use std::path::PathBuf;

use tauri::{AppHandle, Manager};

use crate::error::LauncherError;

#[derive(Debug, serde::Serialize, serde::Deserialize, Clone)]
pub struct LauncherSettings {
    pub java_path: Option<String>,
    pub game_dir: Option<String>,
    pub min_memory: Option<u64>,
    pub max_memory: Option<u64>,
    pub theme: Option<String>,
    pub username: Option<String>,
    pub selected_version: Option<String>,
    pub selected_version_url: Option<String>,
}

impl Default for LauncherSettings {
    fn default() -> Self {
        Self {
            java_path: None,
            game_dir: None,
            min_memory: None,
            max_memory: None,
            theme: None,
            username: None,
            selected_version: None,
            selected_version_url: None,
        }
    }
}

pub fn get_settings_path(app_handle: &AppHandle) -> Result<PathBuf, LauncherError> {
    let settings_dir = app_handle
        .path()
        .app_data_dir()
        .map_err(|e: tauri::Error| LauncherError::Settings(e.to_string()))?;

    fs::create_dir_all(&settings_dir).map_err(|e| LauncherError::Settings(e.to_string()))?;

    Ok(settings_dir.join("settings.json"))
}

pub fn save_settings(settings: &LauncherSettings, app_handle: &AppHandle) -> Result<(), LauncherError> {
    let settings_path = get_settings_path(app_handle)?;

    let json = serde_json::to_string_pretty(settings)
        .map_err(|e| LauncherError::Settings(e.to_string()))?;

    fs::write(&settings_path, json).map_err(|e| LauncherError::Settings(e.to_string()))?;

    Ok(())
}

pub fn load_settings(app_handle: &AppHandle) -> Result<LauncherSettings, LauncherError> {
    let settings_path = get_settings_path(app_handle)?;

    if !settings_path.exists() {
        return Ok(LauncherSettings::default());
    }

    let content = fs::read_to_string(&settings_path).map_err(|e| LauncherError::Settings(e.to_string()))?;

    let settings: LauncherSettings = serde_json::from_str(&content)
        .map_err(|e| LauncherError::Settings(e.to_string()))?;

    Ok(settings)
}