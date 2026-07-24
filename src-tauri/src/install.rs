use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::fs;

use serde::Deserialize;
use sha1::{Digest, Sha1};
use tauri::{AppHandle, Emitter};

use crate::error::LauncherError;
use crate::version_json::VersionJson;
use crate::version_json;

fn hex_encode(data: &[u8]) -> String {
    const CHARS: &[u8] = b"0123456789abcdef";
    let mut result = String::with_capacity(data.len() * 2);
    for &b in data {
        result.push(CHARS[(b >> 4) as usize] as char);
        result.push(CHARS[(b & 0xf) as usize] as char);
    }
    result
}

fn verify_sha1(path: &Path, expected: &str) -> Result<(), LauncherError> {
    let data = fs::read(path)?;
    let mut hasher = Sha1::new();
    hasher.update(&data);
    let result = hex_encode(&hasher.finalize());
    if result != expected {
        return Err(LauncherError::InstallFailed(format!(
            "SHA-1 mismatch for {}: expected {}, got {}",
            path.display(),
            expected,
            result
        )));
    }
    Ok(())
}

async fn download_file(url: &str, path: &Path) -> Result<(), LauncherError> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)?;
    }
    let response = reqwest::get(url)
        .await
        .map_err(|e| LauncherError::Network(e.to_string()))?;
    let bytes = response
        .bytes()
        .await
        .map_err(|e| LauncherError::Network(e.to_string()))?;
    fs::write(path, &bytes)?;
    Ok(())
}

fn emit_progress(app_handle: &AppHandle, percent: f64, message: &str) {
    let _ = app_handle.emit(
        "install-progress",
        serde_json::json!({ "percent": percent, "message": message }),
    );
}

fn extract_native(
    zip_path: &Path,
    target_dir: &Path,
    extract: Option<&version_json::ExtractRules>,
) -> Result<(), LauncherError> {
    let file = fs::File::open(zip_path)?;
    let mut archive = zip::ZipArchive::new(file)?;
    let exclude_list: Vec<String> = extract
        .map(|e| e.exclude.clone())
        .unwrap_or_default();

    for i in 0..archive.len() {
        let mut entry = archive.by_index(i)?;
        let name = entry.name().to_string();

        if exclude_list.iter().any(|e| name.starts_with(e) || name == *e) {
            continue;
        }

        if entry.is_dir() {
            continue;
        }

        let output_path = target_dir.join(&name);
        if let Some(parent) = output_path.parent() {
            fs::create_dir_all(parent)?;
        }
        let mut out = fs::File::create(&output_path)?;
        std::io::copy(&mut entry, &mut out)?;

        #[cfg(unix)]
        if let Some(mode) = entry.unix_mode() {
            use std::os::unix::fs::PermissionsExt;
            fs::set_permissions(&output_path, fs::Permissions::from_mode(mode))?;
        }
    }
    Ok(())
}

async fn download_assets(
    index_path: &Path,
    objects_dir: &Path,
    app_handle: &AppHandle,
) -> Result<(), LauncherError> {
    let content = fs::read_to_string(index_path)?;
    let index: AssetIndexContent = serde_json::from_str(&content)
        .map_err(|e| LauncherError::InstallFailed(format!("Invalid asset index: {}", e)))?;

    let total = index.objects.len();
    for (i, (path, obj)) in index.objects.iter().enumerate() {
        if i % 100 == 0 {
            let progress = 65.0 + (i as f64 / total as f64) * 30.0;
            emit_progress(
                app_handle,
                progress,
                &format!("Downloading assets... ({}/{})", i, total),
            );
        }

        let hash_prefix = &obj.hash[..2];
        let object_path = objects_dir.join(hash_prefix).join(&obj.hash);

        if object_path.exists() {
            if let Ok(data) = fs::read(&object_path) {
                let mut hasher = Sha1::new();
                hasher.update(&data);
                if hex_encode(&hasher.finalize()) == obj.hash {
                    continue;
                }
            }
        }

        let url = format!(
            "https://resources.download.minecraft.net/{}/{}",
            hash_prefix, obj.hash
        );
        download_file(&url, &object_path).await?;

        let data = fs::read(&object_path)?;
        let mut hasher = Sha1::new();
        hasher.update(&data);
        let result = hex_encode(&hasher.finalize());
        if result != obj.hash {
            return Err(LauncherError::InstallFailed(format!(
                "Asset SHA-1 mismatch for {}: expected {}, got {}",
                path, obj.hash, result
            )));
        }
    }
    Ok(())
}

#[derive(Deserialize)]
struct AssetIndexContent {
    objects: HashMap<String, AssetObjectEntry>,
}

#[derive(Deserialize)]
struct AssetObjectEntry {
    hash: String,
    #[allow(dead_code)]
    size: u64,
}

pub async fn install_version(
    version_url: String,
    game_dir: String,
    app_handle: AppHandle,
) -> Result<(), LauncherError> {
    emit_progress(&app_handle, 0.0, "Fetching version info...");
    let mut version = version_json::fetch_version_json(&version_url).await?;

    if let Some(parent_url) = &version.inherits_from {
        let parent = version_json::fetch_version_json(parent_url).await?;
        version = version_json::resolve_inheritance(version, parent);
    }

    let version_id = &version.id;
    let game_dir = PathBuf::from(&game_dir);
    let version_dir = game_dir.join("versions").join(version_id);

    emit_progress(&app_handle, 2.0, "Saving version JSON...");
    fs::create_dir_all(&version_dir)?;
    let version_json_path = version_dir.join(format!("{}.json", version_id));
    let version_json_str = serde_json::to_string_pretty(&version)
        .map_err(|e| LauncherError::InstallFailed(format!("Failed to serialize version JSON: {}", e)))?;
    fs::write(&version_json_path, &version_json_str)?;

    let natives_dir = version_dir.join(format!("{}-natives", version_id));
    let libraries_dir = game_dir.join("libraries");
    let assets_dir = game_dir.join("assets");
    let objects_dir = assets_dir.join("objects");
    let indexes_dir = assets_dir.join("indexes");

    fs::create_dir_all(&version_dir)?;
    fs::create_dir_all(&natives_dir)?;
    fs::create_dir_all(&libraries_dir)?;
    fs::create_dir_all(&objects_dir)?;
    fs::create_dir_all(&indexes_dir)?;

    emit_progress(&app_handle, 5.0, "Downloading client JAR...");
    if let Some(downloads) = &version.downloads {
        if let Some(client) = &downloads.client {
            let jar_path = version_dir.join(format!("{}.jar", version_id));
            download_file(&client.url, &jar_path).await?;
            if let Some(sha1) = &client.sha1 {
                verify_sha1(&jar_path, sha1)?;
            }
        }
    }

    emit_progress(&app_handle, 10.0, "Downloading libraries...");
    let allowed_libs: Vec<_> = version
        .libraries
        .iter()
        .filter(|lib| version_json::is_library_allowed(lib))
        .collect();
    let lib_count = allowed_libs.len();

    for (i, lib) in allowed_libs.iter().enumerate() {
        let lib_progress = 10.0 + (i as f64 / lib_count.max(1) as f64) * 40.0;
        emit_progress(
            &app_handle,
            lib_progress,
            &format!("Downloading library: {}", lib.name),
        );

        if let Some(downloads) = &lib.downloads {
            if let Some(artifact) = &downloads.artifact {
                let lib_path = libraries_dir.join(&artifact.path);
                if !lib_path.exists() {
                    download_file(&artifact.url, &lib_path).await?;
                    if let Some(sha1) = &artifact.sha1 {
                        verify_sha1(&lib_path, sha1)?;
                    }
                }
            }
        }
    }

    emit_progress(&app_handle, 50.0, "Downloading native libraries...");
    let os = version_json::current_os();
    for lib in &allowed_libs {
        if let Some(natives) = &lib.natives {
            if let Some(classifier) = natives.get(os) {
                if let Some(downloads) = &lib.downloads {
                    if let Some(classifiers) = &downloads.classifiers {
                        if let Some(artifact) = classifiers.get(classifier) {
                            let native_zip_path = libraries_dir.join(&artifact.path);
                            if !native_zip_path.exists() {
                                download_file(&artifact.url, &native_zip_path).await?;
                                if let Some(sha1) = &artifact.sha1 {
                                    verify_sha1(&native_zip_path, sha1)?;
                                }
                            }
                            extract_native(
                                &native_zip_path,
                                &natives_dir,
                                lib.extract.as_ref(),
                            )?;
                        }
                    }
                }
            }
        }
    }

    emit_progress(&app_handle, 60.0, "Downloading asset index...");
    if let Some(asset_index) = &version.asset_index {
        let index_path = indexes_dir.join(format!("{}.json", asset_index.id));
        download_file(&asset_index.url, &index_path).await?;

        emit_progress(&app_handle, 65.0, "Downloading assets...");
        download_assets(&index_path, &objects_dir, &app_handle).await?;
    }

    emit_progress(&app_handle, 100.0, "Installation complete!");
    Ok(())
}

pub fn get_installed_versions(game_dir: &str) -> Result<Vec<String>, LauncherError> {
    let versions_dir = PathBuf::from(game_dir).join("versions");
    if !versions_dir.exists() {
        return Ok(Vec::new());
    }
    let mut versions = Vec::new();
    for entry in fs::read_dir(&versions_dir)? {
        let entry = entry?;
        if entry.file_type()?.is_dir() {
            if let Some(name) = entry.file_name().to_str() {
                versions.push(name.to_string());
            }
        }
    }
    versions.sort();
    Ok(versions)
}
