#![allow(non_snake_case)]
#![allow(non_upper_case_globals)]

#[cfg(target_os = "windows")]
use std::ffi::OsStr;
#[cfg(target_os = "windows")]
use std::ffi::OsString;
#[cfg(target_os = "windows")]
use std::os::windows::ffi::OsStrExt;
#[cfg(target_os = "windows")]
use std::os::windows::ffi::OsStringExt;
use std::path::Path;
use std::ptr::null_mut;
use tauri::{AppHandle, Emitter};

#[cfg(target_os = "windows")]
use windows::core::{Interface, PCWSTR};
#[cfg(target_os = "windows")]
use windows::Win32::System::Com::StructuredStorage::InitPropVariantFromStringAsVector;
#[cfg(target_os = "windows")]
use windows::Win32::System::Com::{
    CoCreateInstance, CoInitializeEx, CoUninitialize,
    CLSCTX_INPROC_SERVER, COINIT_APARTMENTTHREADED, IPersistFile, STGM,
};
#[cfg(target_os = "windows")]
use windows::Win32::Storage::EnhancedStorage::PKEY_AppUserModel_ID;
#[cfg(target_os = "windows")]
use windows::Win32::UI::Shell::PropertiesSystem::IPropertyStore;
#[cfg(target_os = "windows")]
use windows::Win32::UI::Shell::{
    SetCurrentProcessExplicitAppUserModelID, IShellLinkW, ShellLink, SLGP_RAWPATH,
};

const APP_ID: &str = "dev.schiavoni.mc-simple-launcher";
const APP_NAME: &str = "MC Simple Launcher";

#[derive(Clone, serde::Serialize)]
struct DebugLogPayload {
    message: String,
}

fn emit_log(app_handle: &AppHandle, message: String) {
    let _ = app_handle.emit("debug-log", DebugLogPayload { message });
}

#[cfg(target_os = "windows")]
struct ComGuard(bool);

#[cfg(target_os = "windows")]
impl Drop for ComGuard {
    fn drop(&mut self) {
        if self.0 {
            unsafe { CoUninitialize(); }
        }
    }
}

#[cfg(target_os = "windows")]
fn init_com() -> ComGuard {
    ComGuard(unsafe { CoInitializeEx(None, COINIT_APARTMENTTHREADED).is_ok() })
}

#[cfg(target_os = "windows")]
pub fn set_app_user_model_id(app_handle: &AppHandle) {
    let app_id_wide: Vec<u16> = OsStr::new(APP_ID)
        .encode_wide()
        .chain(std::iter::once(0))
        .collect();

    unsafe {
        if SetCurrentProcessExplicitAppUserModelID(PCWSTR(app_id_wide.as_ptr())).is_ok() {
            emit_log(app_handle, format!("[AUMID] SetCurrentProcessExplicitAppUserModelID exitoso ({})", APP_ID));
        } else {
            emit_log(app_handle, "[AUMID] SetCurrentProcessExplicitAppUserModelID fall\u{f3}".to_string());
        }
    }
}

#[cfg(target_os = "windows")]
pub fn is_shortcut_valid(shortcut_path: &Path, expected_target: &Path) -> bool {
    if !shortcut_path.exists() {
        return false;
    }

    let shortcut_wide: Vec<u16> = shortcut_path
        .as_os_str()
        .encode_wide()
        .chain(std::iter::once(0))
        .collect();

    let _com = init_com();

    unsafe {
        let Ok(shell_link) = CoCreateInstance::<_, IShellLinkW>(&ShellLink, None, CLSCTX_INPROC_SERVER) else {
            return false;
        };

        let Ok(persist_file) = shell_link.cast::<IPersistFile>() else {
            return false;
        };

        if persist_file.Load(PCWSTR(shortcut_wide.as_ptr()), STGM(0)).is_err() {
            return false;
        }

        let mut buffer = [0u16; 260];
        if shell_link.GetPath(&mut buffer, null_mut(), SLGP_RAWPATH.0 as u32).is_err() {
            return false;
        }

        let len = buffer.iter().position(|&c| c == 0).unwrap_or(buffer.len());
        let target_os = OsString::from_wide(&buffer[..len]);
        let current_target = Path::new(&target_os);

        current_target == expected_target
    }
}

#[cfg(target_os = "windows")]
pub fn ensure_start_menu_shortcut(app_handle: &AppHandle) {
    if let Some(exe_path) = std::env::current_exe().ok() {
        if let Some(roaming_dir) = dirs::data_dir() {
            let shortcut_dir = roaming_dir
                .join("Microsoft")
                .join("Windows")
                .join("Start Menu")
                .join("Programs");

            if let Err(e) = std::fs::create_dir_all(&shortcut_dir) {
                emit_log(app_handle, format!("[shortcut] error creando directorio del Men\u{fa} Inicio: {}", e));
                return;
            }

            let shortcut_path = shortcut_dir.join(format!("{}.lnk", APP_NAME));

            if !is_shortcut_valid(&shortcut_path, &exe_path) {
                emit_log(app_handle, "[shortcut] acceso directo inv\u{e1}lido o inexistente, recreando...".to_string());
                create_or_update_shortcut(&exe_path, &shortcut_path, app_handle);
            } else {
                emit_log(app_handle, "[shortcut] acceso directo en Men\u{fa} Inicio ya es v\u{e1}lido".to_string());
            }
        }
    }
}

#[cfg(target_os = "windows")]
fn create_or_update_shortcut(target: &Path, shortcut_path: &Path, app_handle: &AppHandle) {
    let target_wide: Vec<u16> = target.as_os_str().encode_wide().chain(std::iter::once(0)).collect();
    let shortcut_wide: Vec<u16> = shortcut_path.as_os_str().encode_wide().chain(std::iter::once(0)).collect();
    let app_id_wide: Vec<u16> = OsStr::new(APP_ID).encode_wide().chain(std::iter::once(0)).collect();

    emit_log(app_handle, format!("[shortcut] creating: target=\"{}\", path=\"{}\"", target.display(), shortcut_path.display()));

    let _com = init_com();

    unsafe {
        let Ok(shell_link) = CoCreateInstance::<_, IShellLinkW>(&ShellLink, None, CLSCTX_INPROC_SERVER) else {
            emit_log(app_handle, "[shortcut] CoCreateInstance fall\u{f3}".to_string());
            return;
        };

        let _ = shell_link.SetPath(PCWSTR(target_wide.as_ptr()));
        let _ = shell_link.SetIconLocation(PCWSTR(target_wide.as_ptr()), 0);

        if let Ok(prop_store) = shell_link.cast::<IPropertyStore>() {
            if let Ok(prop_var) = InitPropVariantFromStringAsVector(PCWSTR(app_id_wide.as_ptr())) {
                let _ = prop_store.SetValue(
                    &PKEY_AppUserModel_ID as *const _,
                    &prop_var as *const _,
                );
                let _ = prop_store.Commit();
            }
        }

        if let Ok(persist_file) = shell_link.cast::<IPersistFile>() {
            let hr = persist_file.Save(PCWSTR(shortcut_wide.as_ptr()), true);
            emit_log(app_handle, format!("[shortcut] Save: {:?}", hr));
        }
    }
}

#[cfg(not(target_os = "windows"))]
pub fn set_app_user_model_id(_app_handle: &AppHandle) {}

#[cfg(not(target_os = "windows"))]
pub fn ensure_start_menu_shortcut(_app_handle: &AppHandle) {}
