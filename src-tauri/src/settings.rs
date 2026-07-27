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
