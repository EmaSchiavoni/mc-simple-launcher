import { invoke } from "@tauri-apps/api/core";

export async function detectJava(): Promise<string> {
  return invoke("detect_java");
}

export async function detectGameDir(): Promise<string> {
  return invoke("detect_game_dir");
}

export async function openGameDir(path: string): Promise<void> {
  return invoke("open_game_dir", { path });
}

export async function fetchVersions(): Promise<VersionEntry[]> {
  return invoke("fetch_versions");
}

export async function getVersionDetails(url: string): Promise<VersionJson> {
  return invoke("get_version_details", { url });
}

export async function installVersion(
  versionUrl: string,
  gameDir: string,
): Promise<void> {
  return invoke("install_version", { versionUrl, gameDir });
}

export async function getInstalledVersions(
  gameDir: string,
): Promise<string[]> {
  return invoke("get_installed_versions", { gameDir });
}

export async function loadLocalVersionJson(
  gameDir: string,
  versionId: string,
): Promise<VersionJson> {
  return invoke("load_local_version_json", { gameDir, versionId });
}

export async function launchGame(config: LaunchConfig): Promise<LaunchResult> {
  return invoke("launch_game", { config });
}

// DEBUG: remove after launch issues are fixed
export async function debugBuildCommand(config: LaunchConfig): Promise<string> {
  return invoke("debug_build_command", { config });
}

export async function saveSettings(settings: LauncherSettings): Promise<void> {
  return invoke("save_settings", { settings });
}

export async function loadSettings(): Promise<LauncherSettings> {
  return invoke("load_settings");
}

export async function openUrl(url: string): Promise<void> {
  return invoke("open_url", { url });
}

export async function detectSystemLanguage(): Promise<string> {
  return invoke("detect_system_language");
}

export async function checkPathExists(path: string): Promise<boolean> {
  return invoke("check_path_exists", { path });
}

export async function getRecommendedMemory(): Promise<RecommendedMemory> {
  return invoke("get_recommended_memory");
}

export async function pickFile(): Promise<string | null> {
  return invoke("pick_file");
}

export async function pickDirectory(): Promise<string | null> {
  return invoke("pick_directory");
}

export interface VersionEntry {
  id: string;
  version_type: string;
  url: string;
  time: string;
  release_time: string;
}

export interface VersionJson {
  id: string;
  inherits_from?: string;
  main_class?: string;
  minecraft_arguments?: string;
  arguments?: {
    game: unknown[];
    jvm: unknown[];
  };
  libraries: unknown[];
  asset_index?: { id: string; url: string };
  downloads?: { client?: { url: string } };
  release_time?: string;
  minimum_launcher_version?: number;
}

export interface LaunchConfig {
  java_path: string;
  game_dir: string;
  version_id: string;
  version_json: VersionJson;
  username: string;
  min_memory: number;
  max_memory: number;
}

export interface LauncherSettings {
  java_path?: string;
  game_dir?: string;
  min_memory?: number;
  max_memory?: number;
  theme?: string;
  username?: string;
  selected_version?: string;
  selected_version_url?: string;
}

export interface RecommendedMemory {
  min_memory: number;
  max_memory: number;
}

export interface LaunchResult {
  pid: number;
  stdout: string;
  stderr: string;
}