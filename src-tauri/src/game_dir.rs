use std::env;
use std::path::PathBuf;

use crate::error::LauncherError;

pub fn detect_game_dir() -> Result<String, LauncherError> {
    if let Ok(home) = env::var("MINECRAFT_HOME") {
        let path = PathBuf::from(&home);
        if path.exists() {
            return Ok(path.to_string_lossy().to_string());
        }
        return Ok(path.to_string_lossy().to_string());
    }

    #[cfg(target_os = "windows")]
    {
        if let Ok(appdata) = env::var("APPDATA") {
            let path = PathBuf::from(appdata).join(".minecraft");
            if path.exists() {
                return Ok(path.to_string_lossy().to_string());
            }
            return Ok(path.to_string_lossy().to_string());
        }
    }

    #[cfg(target_os = "macos")]
    {
        if let Ok(home) = env::var("HOME") {
            let path = PathBuf::from(home)
                .join("Library")
                .join("Application Support")
                .join("minecraft");
            if path.exists() {
                return Ok(path.to_string_lossy().to_string());
            }
            return Ok(path.to_string_lossy().to_string());
        }
    }

    #[cfg(target_os = "linux")]
    {
        if let Ok(home) = env::var("HOME") {
            let path = PathBuf::from(home).join(".minecraft");
            if path.exists() {
                return Ok(path.to_string_lossy().to_string());
            }
            return Ok(path.to_string_lossy().to_string());
        }
    }

    if let Some(data_dir) = dirs::data_dir() {
        let path = data_dir.join(".minecraft");
        if path.exists() {
            return Ok(path.to_string_lossy().to_string());
        }
        return Ok(path.to_string_lossy().to_string());
    }

    if let Some(home_dir) = dirs::home_dir() {
        let path = home_dir.join(".minecraft");
        return Ok(path.to_string_lossy().to_string());
    }

    Err(LauncherError::GameDirNotFound(
        "Could not determine Minecraft game directory.".to_string(),
    ))
}

pub fn open_in_explorer(path: &str) {
    #[cfg(target_os = "windows")]
    {
        let _ = std::process::Command::new("explorer").arg(path).spawn();
    }

    #[cfg(target_os = "macos")]
    {
        let _ = std::process::Command::new("open").arg(path).spawn();
    }

    #[cfg(target_os = "linux")]
    {
        let _ = std::process::Command::new("xdg-open").arg(path).spawn();
    }
}
