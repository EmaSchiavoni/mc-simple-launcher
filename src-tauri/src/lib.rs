pub mod commands;
pub mod error;
pub mod game_dir;
pub mod install;
pub mod java;
pub mod launch;
pub mod manifest;
pub mod process;
pub mod settings;
pub mod version_json;

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .invoke_handler(tauri::generate_handler![
            commands::detect_java,
            commands::detect_game_dir,
            commands::open_game_dir,
            commands::open_url,
            commands::pick_file,
            commands::pick_directory,
            commands::detect_system_language,
            commands::fetch_versions,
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
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
