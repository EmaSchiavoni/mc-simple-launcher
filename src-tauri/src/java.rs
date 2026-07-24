use std::env;
use std::path::PathBuf;

use crate::error::LauncherError;

pub fn detect_java() -> Result<String, LauncherError> {
    // 1. Check JAVA_HOME
    if let Ok(java_home) = env::var("JAVA_HOME") {
        let java_path = get_java_bin_path(&java_home);
        if java_path.exists() {
            return Ok(java_path.to_string_lossy().to_string());
        }
    }

    // 2. Check PATH
    if let Some(path_from_path) = find_java_on_path() {
        return Ok(path_from_path);
    }

    // 3. Windows: Registry query
    #[cfg(target_os = "windows")]
    {
        if let Some(path) = find_java_registry() {
            return Ok(path);
        }
    }

    // 4. Windows: Common install dirs
    #[cfg(target_os = "windows")]
    {
        if let Some(path) = find_java_common_dirs() {
            return Ok(path);
        }
    }

    // 5. macOS: /usr/libexec/java_home
    #[cfg(target_os = "macos")]
    {
        if let Some(path) = find_java_macos() {
            return Ok(path);
        }
    }

    // 6. Linux: /usr/lib/jvm/
    #[cfg(target_os = "linux")]
    {
        if let Some(path) = find_java_linux() {
            return Ok(path);
        }
    }

    Err(LauncherError::JavaNotFound(
        "No Java installation found. Install Java or set JAVA_HOME.".to_string(),
    ))
}

fn get_java_bin_path(java_home: &str) -> PathBuf {
    let java_exe = if cfg!(target_os = "windows") {
        "javaw.exe"
    } else {
        "java"
    };
    let mut path = PathBuf::from(java_home);
    path.push("bin");
    path.push(java_exe);
    path
}

fn find_java_on_path() -> Option<String> {
    let paths = env::var("PATH").unwrap_or_default();
    for dir in paths.split(';') {
        let java_exe = if cfg!(target_os = "windows") {
            "javaw.exe"
        } else {
            "java"
        };
        let candidate = PathBuf::from(dir).join(java_exe);
        if candidate.exists() {
            return Some(candidate.to_string_lossy().to_string());
        }
    }
    None
}

#[cfg(target_os = "windows")]
fn find_java_registry() -> Option<String> {
    use std::process::Command;

    let result = Command::new("reg")
        .args([
            "query",
            "HKLM\\SOFTWARE\\JavaSoft\\Java Runtime Environment",
            "/v",
            "CurrentVersion",
        ])
        .output()
        .ok()?;
    if !result.status.success() {
        return None;
    }
    let output = String::from_utf8_lossy(&result.stdout);
    let current_version = output
        .lines()
        .find(|l| l.contains("CurrentVersion"))
        .and_then(|l| l.rsplit("REG_SZ").next())
        .or_else(|| output.lines().last())
        .map(|s| s.trim())
        .filter(|s| !s.is_empty())?;

    let result = Command::new("reg")
        .args([
            "query",
            &format!(
                "HKLM\\SOFTWARE\\JavaSoft\\Java Runtime Environment\\{}",
                current_version
            ),
            "/v",
            "JavaHome",
        ])
        .output()
        .ok()?;
    if !result.status.success() {
        return None;
    }
    let output = String::from_utf8_lossy(&result.stdout);
    let java_home = output
        .lines()
        .find(|l| l.contains("JavaHome"))
        .and_then(|l| l.rsplit("REG_SZ").next())
        .map(|s| s.trim())
        .filter(|s| !s.is_empty())?;

    let java_path = get_java_bin_path(java_home);
    if java_path.exists() {
        Some(java_path.to_string_lossy().to_string())
    } else {
        None
    }
}

#[cfg(target_os = "windows")]
fn find_java_common_dirs() -> Option<String> {
    let program_files = [
        "C:\\Program Files\\Java",
        "C:\\Program Files (x86)\\Java",
    ];
    for base in &program_files {
        if let Ok(entries) = std::fs::read_dir(base) {
            let mut dirs: Vec<_> = entries
                .filter_map(|e| e.ok())
                .filter(|e| e.file_type().map(|t| t.is_dir()).unwrap_or(false))
                .collect();
            dirs.sort_by(|a, b| b.file_name().cmp(&a.file_name()));
            for entry in dirs {
                let java_path = entry.path().join("bin").join("javaw.exe");
                if java_path.exists() {
                    return Some(java_path.to_string_lossy().to_string());
                }
                let java_path = entry.path().join("bin").join("java.exe");
                if java_path.exists() {
                    return Some(java_path.to_string_lossy().to_string());
                }
            }
        }
    }
    None
}

#[cfg(target_os = "macos")]
fn find_java_macos() -> Option<String> {
    use std::process::Command;

    let output = Command::new("/usr/libexec/java_home")
        .output()
        .ok()?;
    if !output.status.success() {
        return None;
    }
    let java_home = String::from_utf8_lossy(&output.stdout)
        .trim()
        .to_string();
    if java_home.is_empty() {
        return None;
    }
    let java_path = get_java_bin_path(&java_home);
    if java_path.exists() {
        Some(java_path.to_string_lossy().to_string())
    } else {
        None
    }
}

#[cfg(target_os = "linux")]
fn find_java_linux() -> Option<String> {
    let jvm_dir = PathBuf::from("/usr/lib/jvm");
    if !jvm_dir.exists() {
        return None;
    }
    let mut entries: Vec<_> = std::fs::read_dir(&jvm_dir)
        .ok()
        .into_iter()
        .flatten()
        .filter_map(|e| e.ok())
        .filter(|e| e.file_type().map(|t| t.is_dir()).unwrap_or(false))
        .collect();
    entries.sort_by(|a, b| b.file_name().cmp(&a.file_name()));
    for entry in entries {
        let java_path = entry.path().join("bin").join("java");
        if java_path.exists() {
            return Some(java_path.to_string_lossy().to_string());
        }
    }
    None
}
