use serde::{Deserialize, Serialize};

use crate::error::LauncherError;

const MANIFEST_URL: &str = "https://launchermeta.mojang.com/mc/game/version_manifest_v2.json";

#[derive(Deserialize, Debug)]
pub struct VersionManifest {
    pub latest: LatestVersions,
    pub versions: Vec<VersionEntry>,
}

#[derive(Deserialize, Debug)]
pub struct LatestVersions {
    pub release: String,
    pub snapshot: String,
}

#[derive(Deserialize, Serialize, Debug, Clone)]
pub struct VersionEntry {
    pub id: String,
    #[serde(rename = "type")]
    pub version_type: String,
    pub url: String,
    pub time: String,
    pub release_time: String,
}

pub async fn fetch_manifest() -> Result<VersionManifest, LauncherError> {
    let resp = reqwest::get(MANIFEST_URL)
        .await
        .map_err(|e| LauncherError::Network(e.to_string()))?;
    let manifest: VersionManifest = resp
        .json()
        .await
        .map_err(|e| LauncherError::Network(e.to_string()))?;
    Ok(manifest)
}