pub mod commands;
pub mod error;
pub mod game_dir;
pub mod install;
pub mod java;
pub mod launch;
pub mod process;
pub mod profiles;
pub mod settings;
pub mod version_json;
pub mod windows;

pub fn run() {
    std::panic::set_hook(Box::new(|info| {
        let msg = format!("PANIC: {}", info);
        let _ = std::fs::write(
            std::env::temp_dir().join("mc-launcher-panic.log"),
            &msg,
        );
    }));

    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_notification::init())
        .invoke_handler(tauri::generate_handler![
            commands::setup_shortcut,
            commands::detect_java,
            commands::detect_game_dir,
            commands::open_game_dir,
            commands::open_url,
            commands::pick_file,
            commands::pick_directory,
            commands::detect_system_language,
            commands::get_version_details,
            commands::install_version,
            commands::load_local_version_json,
            commands::get_installed_versions,
            commands::save_settings,
            commands::load_settings,
            commands::launch_game,
            commands::debug_build_command,
            commands::check_path_exists,
            commands::get_recommended_memory,
            commands::load_profiles,
            commands::create_profile,
            commands::rename_profile,
            commands::delete_profile,
            commands::switch_profile,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
