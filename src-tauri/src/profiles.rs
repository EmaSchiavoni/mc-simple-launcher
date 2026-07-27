use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};

use crate::error::LauncherError;
use crate::settings::LauncherSettings;

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Profile {
    pub id: String,
    pub name: String,
    pub settings: LauncherSettings,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ProfilesManifest {
    pub active_profile_id: String,
    pub profiles: HashMap<String, Profile>,
}

impl Default for ProfilesManifest {
    fn default() -> Self {
        let profile_id = uuid::Uuid::new_v4().to_string();
        let mut profiles = HashMap::new();
        profiles.insert(
            profile_id.clone(),
            Profile {
                id: profile_id.clone(),
                name: "Default".to_string(),
                settings: LauncherSettings::default(),
            },
        );
        Self {
            active_profile_id: profile_id,
            profiles,
        }
    }
}

fn get_data_dir(app_handle: &AppHandle) -> Result<PathBuf, LauncherError> {
    let dir = app_handle
        .path()
        .app_data_dir()
        .map_err(|e: tauri::Error| LauncherError::Settings(e.to_string()))?;
    fs::create_dir_all(&dir).map_err(|e| LauncherError::Settings(e.to_string()))?;
    Ok(dir)
}

fn get_profiles_path(app_handle: &AppHandle) -> Result<PathBuf, LauncherError> {
    Ok(get_data_dir(app_handle)?.join("profiles.json"))
}

fn get_old_settings_path(app_handle: &AppHandle) -> Result<PathBuf, LauncherError> {
    Ok(get_data_dir(app_handle)?.join("settings.json"))
}

fn migrate_from_old_settings(app_handle: &AppHandle) -> Result<ProfilesManifest, LauncherError> {
    let old_path = get_old_settings_path(app_handle)?;

    if old_path.exists() {
        if let Ok(content) = fs::read_to_string(&old_path) {
            if let Ok(old_settings) = serde_json::from_str::<LauncherSettings>(&content) {
                let profile_id = uuid::Uuid::new_v4().to_string();
                let profile = Profile {
                    id: profile_id.clone(),
                    name: "Default".to_string(),
                    settings: old_settings,
                };
                let mut profiles = HashMap::new();
                profiles.insert(profile_id.clone(), profile);
                let _ = fs::remove_file(&old_path);
                return Ok(ProfilesManifest {
                    active_profile_id: profile_id,
                    profiles,
                });
            }
        }
    }

    Ok(ProfilesManifest::default())
}

pub fn load_profiles(app_handle: &AppHandle) -> Result<ProfilesManifest, LauncherError> {
    let profiles_path = get_profiles_path(app_handle)?;

    if !profiles_path.exists() {
        let manifest = migrate_from_old_settings(app_handle)?;
        save_profiles(&manifest, app_handle)?;
        return Ok(manifest);
    }

    let content =
        fs::read_to_string(&profiles_path).map_err(|e| LauncherError::Settings(e.to_string()))?;

    let manifest: ProfilesManifest =
        serde_json::from_str(&content).map_err(|e| LauncherError::Settings(e.to_string()))?;

    Ok(manifest)
}

pub fn save_profiles(
    manifest: &ProfilesManifest,
    app_handle: &AppHandle,
) -> Result<(), LauncherError> {
    let profiles_path = get_profiles_path(app_handle)?;

    let json = serde_json::to_string_pretty(manifest)
        .map_err(|e| LauncherError::Settings(e.to_string()))?;

    fs::write(&profiles_path, json).map_err(|e| LauncherError::Settings(e.to_string()))?;

    Ok(())
}

pub fn load_active_settings(app_handle: &AppHandle) -> Result<LauncherSettings, LauncherError> {
    let manifest = load_profiles(app_handle)?;
    let profile = manifest
        .profiles
        .get(&manifest.active_profile_id)
        .ok_or_else(|| LauncherError::Settings("Active profile not found".into()))?;
    Ok(profile.settings.clone())
}

pub fn save_to_active_profile(
    settings: &LauncherSettings,
    app_handle: &AppHandle,
) -> Result<(), LauncherError> {
    let mut manifest = load_profiles(app_handle)?;
    if let Some(profile) = manifest.profiles.get_mut(&manifest.active_profile_id) {
        profile.settings = settings.clone();
    }
    save_profiles(&manifest, app_handle)
}

pub fn create_profile(
    name: String,
    app_handle: &AppHandle,
) -> Result<Profile, LauncherError> {
    let mut manifest = load_profiles(app_handle)?;
    let source_settings = manifest
        .profiles
        .get(&manifest.active_profile_id)
        .map(|p| p.settings.clone())
        .unwrap_or_default();
    let id = uuid::Uuid::new_v4().to_string();
    let profile = Profile {
        id: id.clone(),
        name,
        settings: source_settings,
    };
    manifest.profiles.insert(id.clone(), profile.clone());
    manifest.active_profile_id = id;
    save_profiles(&manifest, app_handle)?;
    Ok(profile)
}

pub fn rename_profile(
    id: String,
    new_name: String,
    app_handle: &AppHandle,
) -> Result<(), LauncherError> {
    let mut manifest = load_profiles(app_handle)?;
    if let Some(profile) = manifest.profiles.get_mut(&id) {
        profile.name = new_name;
    }
    save_profiles(&manifest, app_handle)
}

pub fn delete_profile(
    id: String,
    app_handle: &AppHandle,
) -> Result<(), LauncherError> {
    let mut manifest = load_profiles(app_handle)?;
    if manifest.profiles.len() <= 1 {
        return Err(LauncherError::Settings(
            "Cannot delete the only profile".into(),
        ));
    }
    manifest.profiles.remove(&id);
    if manifest.active_profile_id == id {
        manifest.active_profile_id = manifest.profiles.keys().next().unwrap().clone();
    }
    save_profiles(&manifest, app_handle)
}

pub fn switch_profile(
    id: String,
    app_handle: &AppHandle,
) -> Result<LauncherSettings, LauncherError> {
    let mut manifest = load_profiles(app_handle)?;
    if !manifest.profiles.contains_key(&id) {
        return Err(LauncherError::Settings("Profile not found".into()));
    }
    manifest.active_profile_id = id.clone();
    save_profiles(&manifest, app_handle)?;
    let settings = manifest
        .profiles
        .get(&id)
        .ok_or_else(|| LauncherError::Settings("Profile not found after switch".into()))?
        .settings
        .clone();
    Ok(settings)
}
