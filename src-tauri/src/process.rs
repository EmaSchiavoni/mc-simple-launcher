use std::process::Command;
use std::process::Stdio;
use std::io::{BufRead, BufReader};
use std::thread;

use crate::error::LauncherError;

#[derive(Debug, serde::Serialize)]
pub struct LaunchResult {
    pub pid: u32,
    pub stdout: String,
    pub stderr: String,
}

pub fn launch_with_output(java_path: &str, args: &[String]) -> Result<LaunchResult, LauncherError> {
    let mut child = Command::new(java_path)
        .args(args)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| LauncherError::LaunchFailed(e.to_string()))?;

    let pid = child.id();

    let stdout = child.stdout.take().unwrap();
    let stderr = child.stderr.take().unwrap();

    let mut stdout_lines = Vec::new();
    let mut stderr_lines = Vec::new();

    let stdout_thread = thread::spawn(move || {
        let reader = BufReader::new(stdout);
        for line in reader.lines() {
            if let Ok(line) = line {
                stdout_lines.push(line);
            }
        }
        stdout_lines.join("\n")
    });

    let stderr_thread = thread::spawn(move || {
        let reader = BufReader::new(stderr);
        for line in reader.lines() {
            if let Ok(line) = line {
                stderr_lines.push(line);
            }
        }
        stderr_lines.join("\n")
    });

    let stdout_output = stdout_thread.join().unwrap_or_default();
    let stderr_output = stderr_thread.join().unwrap_or_default();

    Ok(LaunchResult {
        pid,
        stdout: stdout_output,
        stderr: stderr_output,
    })
}