use std::fmt;

#[derive(Debug, serde::Serialize)]
pub enum LauncherError {
    JavaNotFound(String),
    GameDirNotFound(String),
    Network(String),
    Io(String),
    VersionNotFound(String),
    VersionJsonNotFound(String, String),
    InstallFailed(String),
    LaunchFailed(String),
    Settings(String),
}

impl fmt::Display for LauncherError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            LauncherError::JavaNotFound(s) => write!(f, "Java not found: {}", s),
            LauncherError::GameDirNotFound(s) => write!(f, "Game directory not found: {}", s),
            LauncherError::Network(s) => write!(f, "Network error: {}", s),
            LauncherError::Io(s) => write!(f, "IO error: {}", s),
            LauncherError::VersionNotFound(s) => write!(f, "Version not found: {}", s),
            LauncherError::VersionJsonNotFound(path, msg) => write!(f, "Version JSON not found at {}: {}", path, msg),
            LauncherError::InstallFailed(s) => write!(f, "Installation failed: {}", s),
            LauncherError::LaunchFailed(s) => write!(f, "Launch failed: {}", s),
            LauncherError::Settings(s) => write!(f, "Settings error: {}", s),
        }
    }
}

impl std::error::Error for LauncherError {}

impl From<reqwest::Error> for LauncherError {
    fn from(e: reqwest::Error) -> Self {
        LauncherError::Network(e.to_string())
    }
}

impl From<std::io::Error> for LauncherError {
    fn from(e: std::io::Error) -> Self {
        LauncherError::Io(e.to_string())
    }
}

impl From<zip::result::ZipError> for LauncherError {
    fn from(e: zip::result::ZipError) -> Self {
        LauncherError::InstallFailed(e.to_string())
    }
}
