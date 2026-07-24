use crate::{error::LauncherError, version_json};

#[derive(Debug, serde::Serialize, serde::Deserialize, Clone)]
pub struct LaunchConfig {
    pub java_path: String,
    pub game_dir: String,
    pub version_id: String,
    pub version_json: version_json::VersionJson,
    pub username: String,
    pub min_memory: u64,
    pub max_memory: u64,
}

pub fn build_launch_command(config: &LaunchConfig) -> Result<Vec<String>, LauncherError> {
    let mut cmd = Vec::new();

    cmd.push(config.java_path.clone());

    let classpath = build_classpath(
        &config.version_json,
        &config.game_dir,
        &config.version_id,
    )?;
    cmd.push("-classpath".to_string());
    cmd.push(classpath);

    let mut jvm_args = build_jvm_args(&config.version_json, config.min_memory, config.max_memory);
    cmd.append(&mut jvm_args);

    let mut game_args = build_game_args(&config.version_json, &config.username, &config.game_dir);
    cmd.append(&mut game_args);

    Ok(cmd)
}

fn build_classpath(
    version: &version_json::VersionJson,
    game_dir: &str,
    version_id: &str,
) -> Result<String, LauncherError> {
    let mut paths = Vec::new();

    if let Some(downloads) = &version.downloads {
        if let Some(_client) = &downloads.client {
            paths.push(format!(
                "{}/{}/versions/{}/{}.jar",
                game_dir, "versions", version_id, version_id
            ));
        }
    }

    for library in &version.libraries {
        if version_json::is_library_allowed(library) {
            if let Some(download) = &library.downloads {
                if let Some(artifact) = &download.artifact {
                    paths.push(artifact.path.clone());
                }
            }
        }
    }

    let separator = if cfg!(windows) { ";" } else { ":" };
    Ok(paths.join(separator))
}

fn build_jvm_args(
    version: &version_json::VersionJson,
    min_memory: u64,
    max_memory: u64,
) -> Vec<String> {
    let mut args = Vec::new();

    args.push(format!("-Xmx{}M", max_memory));
    args.push(format!("-Xms{}M", min_memory));

    let jvm_args = version_json::get_jvm_arguments(version);
    for arg in jvm_args {
        args.push(arg);
    }

    args
}

fn build_game_args(
    version: &version_json::VersionJson,
    _username: &str,
    _game_dir: &str,
) -> Vec<String> {
    let mut args = Vec::new();

    let game_args = version_json::get_game_arguments(version);
    args.extend(game_args);

    args
}