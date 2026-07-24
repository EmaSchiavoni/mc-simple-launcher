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

fn resolve_tokens(arg: &str, config: &LaunchConfig) -> String {
    use uuid::Uuid;

    let auth_uuid = version_json::offline_uuid(&config.username);
    let auth_access_token = Uuid::new_v4().to_string();
    let assets_root = format!("{}/assets", config.game_dir);
    let assets_index_name = config.version_json.asset_index.as_ref().map_or("".to_string(), |a| a.id.clone());
    let game_assets = format!("{}/assets", config.game_dir);
    let natives_directory = format!("{}/versions/{}/{}-natives", config.game_dir, config.version_id, config.version_id);
    let library_directory = format!("{}/libraries", config.game_dir);

    let token_map = vec![
        ("${auth_player_name}", config.username.as_str()),
        ("${auth_uuid}", auth_uuid.as_str()),
        ("${auth_access_token}", auth_access_token.as_str()),
        ("${user_type}", "mojang"),
        ("${version_name}", config.version_id.as_str()),
        ("${game_directory}", config.game_dir.as_str()),
        ("${assets_root}", assets_root.as_str()),
        ("${assets_index_name}", assets_index_name.as_str()),
        ("${game_assets}", game_assets.as_str()),
        ("${natives_directory}", natives_directory.as_str()),
        ("${launcher_name}", "mc-simple-launcher"),
        ("${launcher_version}", "1.0.0"),
        ("${library_directory}", library_directory.as_str()),
    ];

    let mut result = arg.to_string();
    for (token, value) in &token_map {
        result = result.replace(token, value);
    }
    result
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
    for arg in &mut jvm_args {
        *arg = resolve_tokens(arg, config);
    }
    cmd.append(&mut jvm_args);

    if let Some(main_class) = &config.version_json.main_class {
        cmd.push(main_class.clone());
    }

    let mut game_args = build_game_args(&config.version_json);
    for arg in &mut game_args {
        *arg = resolve_tokens(arg, config);
    }
    cmd.append(&mut game_args);

    Ok(cmd)
}

fn build_classpath(
    version: &version_json::VersionJson,
    game_dir: &str,
    version_id: &str,
) -> Result<String, LauncherError> {
    let mut paths = Vec::new();

    paths.push(format!(
        "{}/versions/{}/{}.jar",
        game_dir, version_id, version_id
    ));

    for library in &version.libraries {
        if version_json::is_library_allowed(library) {
            if let Some(download) = &library.downloads {
                if let Some(artifact) = &download.artifact {
                    paths.push(format!("{}/libraries/{}", game_dir, artifact.path));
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
) -> Vec<String> {
    let mut args = Vec::new();

    let game_args = version_json::get_game_arguments(version);
    args.extend(game_args);

    args
}