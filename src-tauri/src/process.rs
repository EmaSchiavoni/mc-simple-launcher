use std::process::Command;

use crate::error::LauncherError;

#[cfg(target_os = "windows")]
pub fn launch_detached(java_path: &str, args: &[String]) -> Result<u32, LauncherError> {
    use std::os::windows::process::CommandExt;

    const CREATE_NO_WINDOW: u32 = 0x08000000;
    const DETACHED_PROCESS: u32 = 0x00000001;

    let child = Command::new(java_path)
        .args(args)
        .creation_flags(CREATE_NO_WINDOW | DETACHED_PROCESS)
        .spawn()
        .map_err(|e| LauncherError::LaunchFailed(e.to_string()))?;

    Ok(child.id())
}

#[cfg(not(target_os = "windows"))]
pub fn launch_detached(java_path: &str, args: &[String]) -> Result<u32, LauncherError> {
    let child = Command::new(java_path)
        .args(args)
        .spawn()
        .map_err(|e| LauncherError::LaunchFailed(e.to_string()))?;

    Ok(child.id())
}