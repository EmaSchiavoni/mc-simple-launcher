import { LauncherService } from "@/bindings/mc-simple-launcher";
import type {
  LaunchConfig,
  LaunchResult,
  Profile,
  ProfilesManifest,
  RecommendedMemory,
  Settings as LauncherSettings,
  VersionJSON as VersionJson,
} from "@/bindings/mc-simple-launcher/internal/launcher";

export type {
  LaunchConfig,
  LaunchResult,
  Profile,
  ProfilesManifest,
  RecommendedMemory,
  LauncherSettings,
  VersionJson,
};

const MANIFEST_URL = "https://piston-meta.mojang.com/mc/game/version_manifest_v2.json";

export async function fetchManifest(): Promise<VersionEntry[]> {
  const resp = await fetch(MANIFEST_URL);
  if (!resp.ok) {
    throw new Error(`Failed to fetch manifest: ${resp.status}`);
  }
  const data = await resp.json();
  return data.versions.map((v: Record<string, string>) => ({
    id: v.id,
    version_type: v.type,
    url: v.url,
    time: v.time,
    release_time: v.release_time,
  }));
}

export async function detectJava(): Promise<string> {
  return LauncherService.DetectJava();
}

export async function detectGameDir(): Promise<string> {
  return LauncherService.DetectGameDir();
}

export async function openGameDir(path: string): Promise<void> {
  return LauncherService.OpenGameDir(path);
}

export async function getVersionDetails(url: string): Promise<VersionJson> {
  return LauncherService.GetVersionDetails(url);
}

export async function installVersion(
  versionUrl: string,
  gameDir: string,
): Promise<void> {
  return LauncherService.InstallVersion(versionUrl, gameDir);
}

export async function getInstalledVersions(
  gameDir: string,
): Promise<string[]> {
  // The Go signature allows a nil slice; the original Rust command always
  // returned an array, so keep that contract for callers.
  return (await LauncherService.GetInstalledVersions(gameDir)) ?? [];
}

export async function loadLocalVersionJson(
  gameDir: string,
  versionId: string,
): Promise<VersionJson> {
  return LauncherService.LoadLocalVersionJSON(gameDir, versionId);
}

export async function launchGame(config: LaunchConfig): Promise<LaunchResult> {
  return LauncherService.LaunchGame(config);
}

export async function debugBuildCommand(config: LaunchConfig): Promise<string> {
  return LauncherService.DebugBuildCommand(config);
}

export async function saveSettings(settings: LauncherSettings): Promise<void> {
  return LauncherService.SaveSettings(settings);
}

export async function loadSettings(): Promise<LauncherSettings> {
  return LauncherService.LoadSettings();
}

export async function openUrl(url: string): Promise<void> {
  return LauncherService.OpenURL(url);
}

export async function detectSystemLanguage(): Promise<string> {
  return LauncherService.DetectSystemLanguage();
}

export async function checkPathExists(path: string): Promise<boolean> {
  return LauncherService.CheckPathExists(path);
}

export async function getRecommendedMemory(): Promise<RecommendedMemory> {
  return LauncherService.GetRecommendedMemory();
}

export async function pickFile(): Promise<string | null> {
  const file = await LauncherService.PickFile();
  return file || null;
}

export async function pickDirectory(): Promise<string | null> {
  const dir = await LauncherService.PickDirectory();
  return dir || null;
}

// --- Profile commands ---

export async function loadProfiles(): Promise<ProfilesManifest> {
  return LauncherService.LoadProfiles();
}

export async function createProfile(name: string): Promise<Profile> {
  return LauncherService.CreateProfile(name);
}

export async function renameProfile(id: string, name: string): Promise<void> {
  return LauncherService.RenameProfile(id, name);
}

export async function deleteProfile(id: string): Promise<void> {
  return LauncherService.DeleteProfile(id);
}

export async function switchProfile(id: string): Promise<LauncherSettings> {
  return LauncherService.SwitchProfile(id);
}

export interface VersionEntry {
  id: string;
  version_type: string;
  url: string;
  time: string;
  release_time: string;
}
