use std::collections::HashMap;
use std::fs;
use std::path::Path;

use serde::{Deserialize, Serialize};

use crate::error::LauncherError;

pub fn offline_uuid(username: &str) -> String {
    use uuid::Uuid;
    let uuid = Uuid::new_v3(&Uuid::NAMESPACE_DNS, username.as_bytes());
    uuid.to_string()
}

#[derive(Deserialize, Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct VersionJson {
    pub id: String,
    #[serde(default)]
    pub inherits_from: Option<String>,
    #[serde(default)]
    pub main_class: Option<String>,
    #[serde(default)]
    pub minecraft_arguments: Option<String>,
    #[serde(default)]
    pub arguments: Option<Arguments>,
    #[serde(default)]
    pub libraries: Vec<Library>,
    #[serde(default)]
    pub asset_index: Option<AssetIndex>,
    #[serde(default)]
    pub downloads: Option<VersionDownloads>,
    #[serde(default)]
    pub logging: Option<LoggingConfig>,
    #[serde(default)]
    pub release_time: Option<String>,
    #[serde(default)]
    pub minimum_launcher_version: Option<i32>,
}

#[derive(Deserialize, Serialize, Clone, Debug)]
pub struct Arguments {
    #[serde(default)]
    pub game: Vec<ArgValue>,
    #[serde(default)]
    pub jvm: Vec<ArgValue>,
    #[serde(default)]
    pub default_user_jvm: Vec<ArgValue>,
}

#[derive(Deserialize, Serialize, Clone, Debug)]
#[serde(untagged)]
pub enum ArgValue {
    String(String),
    Object {
        rules: Option<Vec<Rule>>,
        value: ArgValueValue,
    },
}

#[derive(Deserialize, Serialize, Clone, Debug)]
#[serde(untagged)]
pub enum ArgValueValue {
    String(String),
    Array(Vec<String>),
}

#[derive(Deserialize, Serialize, Clone, Debug)]
pub struct Rule {
    pub action: String,
    pub os: Option<OsRule>,
}

#[derive(Deserialize, Serialize, Clone, Debug)]
pub struct OsRule {
    #[serde(default)]
    pub name: Option<String>,
    #[serde(default)]
    pub arch: Option<String>,
    #[serde(default)]
    pub version: Option<String>,
}

#[derive(Deserialize, Serialize, Clone, Debug)]
pub struct Library {
    pub name: String,
    #[serde(default)]
    pub downloads: Option<LibraryDownloads>,
    #[serde(default)]
    pub rules: Option<Vec<Rule>>,
    #[serde(default)]
    pub natives: Option<HashMap<String, String>>,
    #[serde(default)]
    pub extract: Option<ExtractRules>,
}

#[derive(Deserialize, Serialize, Clone, Debug)]
pub struct LibraryDownloads {
    #[serde(default)]
    pub artifact: Option<LibraryArtifact>,
    #[serde(default)]
    pub classifiers: Option<HashMap<String, LibraryArtifact>>,
}

#[derive(Deserialize, Serialize, Clone, Debug)]
pub struct LibraryArtifact {
    pub path: String,
    pub url: String,
    #[serde(default)]
    pub sha1: Option<String>,
    #[serde(default)]
    pub size: Option<u64>,
}

#[derive(Deserialize, Serialize, Clone, Debug)]
pub struct ExtractRules {
    #[serde(default)]
    pub exclude: Vec<String>,
}

#[derive(Deserialize, Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct AssetIndex {
    pub id: String,
    pub url: String,
    #[serde(default)]
    pub total_size: Option<u64>,
}

#[derive(Deserialize, Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct VersionDownloads {
    #[serde(default)]
    pub client: Option<VersionDownload>,
    #[serde(default)]
    pub server: Option<VersionDownload>,
}

#[derive(Deserialize, Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct VersionDownload {
    pub url: String,
    #[serde(default)]
    pub sha1: Option<String>,
    #[serde(default)]
    pub size: Option<u64>,
}

#[derive(Deserialize, Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct LoggingConfig {
    #[serde(default)]
    pub client: Option<LoggingConfigEntry>,
}

#[derive(Deserialize, Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct LoggingConfigEntry {
    pub file: LoggingFile,
    pub argument: String,
    #[serde(rename = "type")]
    pub type_: Option<String>,
}

#[derive(Deserialize, Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct LoggingFile {
    pub id: String,
    pub url: String,
    #[serde(default)]
    pub sha1: Option<String>,
    #[serde(default)]
    pub size: Option<u64>,
}

pub fn current_os() -> &'static str {
    #[cfg(target_os = "windows")]
    {
        "windows"
    }
    #[cfg(target_os = "macos")]
    {
        "osx"
    }
    #[cfg(target_os = "linux")]
    {
        "linux"
    }
}

pub fn current_arch() -> &'static str {
    #[cfg(target_arch = "x86_64")]
    {
        "x86"
    }
    #[cfg(target_arch = "x86")]
    {
        "x86"
    }
    #[cfg(target_arch = "aarch64")]
    {
        "arm64"
    }
}

pub async fn fetch_version_json(url: &str) -> Result<VersionJson, LauncherError> {
    let resp = reqwest::get(url)
        .await
        .map_err(|e| LauncherError::Network(e.to_string()))?;
    let version: VersionJson = resp
        .json()
        .await
        .map_err(|e| LauncherError::Network(e.to_string()))?;
    Ok(version)
}

pub fn load_local_version_json(game_dir: &str, version_id: &str) -> Result<VersionJson, LauncherError> {
    let path = Path::new(game_dir)
        .join("versions")
        .join(version_id)
        .join(format!("{}.json", version_id));
    let content = fs::read_to_string(&path)
        .map_err(|e| LauncherError::VersionJsonNotFound(path.to_string_lossy().to_string(), e.to_string()))?;
    let version: VersionJson = serde_json::from_str(&content)
        .map_err(|e| LauncherError::VersionJsonNotFound(path.to_string_lossy().to_string(), e.to_string()))?;
    Ok(version)
}

pub fn resolve_inheritance(base: VersionJson, parent: VersionJson) -> VersionJson {
    let mut merged = base.clone();
    if merged.main_class.is_none() {
        merged.main_class = parent.main_class;
    }
    if merged.minecraft_arguments.is_none() {
        merged.minecraft_arguments = parent.minecraft_arguments;
    }
    if merged.arguments.is_none() {
        merged.arguments = parent.arguments;
    }
    if merged.asset_index.is_none() {
        merged.asset_index = parent.asset_index;
    }
    if merged.downloads.is_none() {
        merged.downloads = parent.downloads;
    }
    if merged.logging.is_none() {
        merged.logging = parent.logging;
    }
    for parent_lib in parent.libraries {
        if !merged.libraries.iter().any(|l| l.name == parent_lib.name) {
            merged.libraries.push(parent_lib);
        }
    }
    merged
}

fn evaluate_rules(rules: &[Rule]) -> bool {
    let mut allowed = false;
    for rule in rules {
        let matches_os = match &rule.os {
            None => true,
            Some(os) => {
                let name_match = os
                    .name
                    .as_deref()
                    .map_or(true, |name| name == current_os());
                let arch_match = os
                    .arch
                    .as_deref()
                    .map_or(true, |arch| arch == current_arch());
                let version_match = os
                    .version
                    .as_deref()
                    .map_or(true, |v| is_os_version_match(v));
                name_match && arch_match && version_match
            }
        };
        if matches_os {
            allowed = rule.action == "allow";
        }
    }
    allowed
}

fn get_os_version() -> String {
    #[cfg(target_os = "windows")]
    {
        if let Ok(output) = std::process::Command::new("cmd")
            .args(&["/C", "ver"])
            .output()
        {
            if output.status.success() {
                if let Ok(s) = String::from_utf8(output.stdout) {
                    let trimmed = s.trim();
                    if let Some(start) = trimmed.find('[') {
                        if let Some(end) = trimmed[start..].find(']') {
                            return trimmed[start + 1..start + end].to_string();
                        }
                    }
                }
            }
        }
    }
    if let Ok(output) = std::process::Command::new("uname").arg("-r").output() {
        if output.status.success() {
            if let Ok(s) = String::from_utf8(output.stdout) {
                return s.trim().to_string();
            }
        }
    }
    String::new()
}

fn is_os_version_match(rule_version: &str) -> bool {
    let version = get_os_version();
    if version.is_empty() {
        return true;
    }

    if let Some(rest) = rule_version.strip_prefix(">=") {
        return compare_versions(&version, rest) != std::cmp::Ordering::Less;
    }
    if let Some(rest) = rule_version.strip_prefix('>') {
        return compare_versions(&version, rest) == std::cmp::Ordering::Greater;
    }
    if let Some(rest) = rule_version.strip_prefix("<=") {
        return compare_versions(&version, rest) != std::cmp::Ordering::Greater;
    }
    if let Some(rest) = rule_version.strip_prefix('<') {
        return compare_versions(&version, rest) == std::cmp::Ordering::Less;
    }
    if let Some(rest) = rule_version.strip_prefix('=') {
        return version == rest;
    }

    version == rule_version
}

fn compare_versions(a: &str, b: &str) -> std::cmp::Ordering {
    let a_parts: Vec<u64> = a
        .split('.')
        .filter_map(|s| s.chars().take_while(|c| c.is_ascii_digit()).collect::<String>().parse().ok())
        .collect();
    let b_parts: Vec<u64> = b
        .split('.')
        .filter_map(|s| s.chars().take_while(|c| c.is_ascii_digit()).collect::<String>().parse().ok())
        .collect();

    for (a_part, b_part) in a_parts.iter().zip(b_parts.iter()) {
        match a_part.cmp(b_part) {
            std::cmp::Ordering::Equal => continue,
            other => return other,
        }
    }
    a_parts.len().cmp(&b_parts.len())
}

pub fn is_library_allowed(lib: &Library) -> bool {
    match &lib.rules {
        None => true,
        Some(rules) => evaluate_rules(rules),
    }
}

pub fn is_arg_allowed(rules: Option<&Vec<Rule>>) -> bool {
    match rules {
        None => true,
        Some(rules) => evaluate_rules(rules),
    }
}

pub fn get_classpath(libraries: &[Library]) -> Vec<String> {
    libraries
        .iter()
        .filter(|lib| is_library_allowed(lib))
        .filter_map(|lib| {
            if lib.natives.is_some() {
                return None;
            }
            lib.downloads
                .as_ref()
                .and_then(|d| d.artifact.as_ref())
                .map(|a| a.path.clone())
        })
        .collect()
}

pub fn get_full_classpath(
    libraries: &[Library],
    version_id: &str,
    game_dir: &str,
) -> Vec<String> {
    let mut classpath = Vec::new();
    classpath.push(format!(
        "{}/versions/{}/{}.jar",
        game_dir, version_id, version_id
    ));
    classpath.extend(get_classpath(libraries));
    classpath
}

pub fn get_jvm_arguments(version: &VersionJson) -> Vec<String> {
    let mut args = Vec::new();
    if let Some(arguments) = &version.arguments {
        for source in [&arguments.jvm, &arguments.default_user_jvm] {
            for arg in source {
                match arg {
                    ArgValue::String(s) => args.push(s.clone()),
                    ArgValue::Object { rules, value } => {
                        if is_arg_allowed(rules.as_ref()) {
                            match value {
                                ArgValueValue::String(s) => args.push(s.clone()),
                                ArgValueValue::Array(arr) => args.extend(arr.clone()),
                            }
                        }
                    }
                }
            }
        }
    }
    args
}

pub fn get_game_arguments(version: &VersionJson) -> Vec<String> {
    let mut args = Vec::new();
    if let Some(arguments) = &version.arguments {
        for arg in &arguments.game {
            match arg {
                ArgValue::String(s) => args.push(s.clone()),
                ArgValue::Object { rules, value } => {
                    if is_arg_allowed(rules.as_ref()) {
                        match value {
                            ArgValueValue::String(s) => args.push(s.clone()),
                            ArgValueValue::Array(arr) => args.extend(arr.clone()),
                        }
                    }
                }
            }
        }
    }
    args
}

