import { create } from "zustand";
import type { VersionEntry, VersionJson, LaunchResult } from "@/lib/tauri";
import * as tauri from "@/lib/tauri";
import i18n from "@/lib/i18n";
import { startListening } from "@/lib/listen-backend-event";
import { playError, playNotification } from "@/lib/audio";
import { errorToString } from "@/lib/utils";
import { initNotifications, notifyInstallComplete } from "@/lib/notify";

let _debugLogInitialized = false;

export interface InstalledVersion {
  id: string;
}

export interface ProfileInfo {
  id: string;
  name: string;
  selectedVersion: string | null;
}

interface LauncherStore {
  javaPath: string;
  gameDir: string;
  minMemory: number;
  maxMemory: number;
  recommendedMinMemory: number;
  recommendedMaxMemory: number;
  theme: "light" | "dark" | "system";
  language: string;
  username: string;
  selectedVersion: string | null;
  selectedVersionUrl: string | null;
  installedVersions: InstalledVersion[];
  availableVersions: VersionEntry[];
  versionInInstallation: string | null;
  installProgress: string;
  isLaunching: boolean;
  error: string | null;
  _loaded: boolean;
  versionDetails: Record<string, VersionJson>;
  debugLogEntries: string[];
  lastCommand: string | null;
  lastLaunchResult: LaunchResult | null;

  // --- Profile state ---
  profiles: ProfileInfo[];
  activeProfileId: string;
  createProfilePending: boolean;

  setJavaPath: (path: string) => void;
  setGameDir: (path: string) => void;
  setUsername: (name: string) => void;
  setSelectedVersion: (id: string | null, url?: string | null) => void;
  setMinMemory: (mb: number) => void;
  setMaxMemory: (mb: number) => void;
  setTheme: (theme: "light" | "dark" | "system") => void;
  setLanguage: (lang: string) => void;
  setError: (error: string | null) => void;
  pushDebugLog: (msg: string) => void;
  clearDebugLog: () => void;

  detectJava: () => Promise<void>;
  detectGameDir: () => Promise<void>;
  refreshInstalledVersions: () => Promise<void>;
  fetchAvailableVersions: () => Promise<void>;
  fetchVersionDetails: (url: string) => Promise<VersionJson>;
  fetchRecommendedMemory: () => Promise<void>;
  installVersion: (v: string, url: string) => Promise<void>;
  launch: () => Promise<void>;
  loadSettings: () => Promise<void>;
  saveSettings: () => Promise<void>;

  setCreateProfilePending: (pending: boolean) => void;

  // --- Profile actions ---
  switchProfile: (id: string) => Promise<void>;
  createProfile: (name: string) => Promise<void>;
  renameProfile: (id: string, name: string) => Promise<void>;
  deleteProfile: (id: string) => Promise<void>;
  refreshProfiles: () => Promise<void>;
}

export const useLauncherStore = create<LauncherStore>((set, get) => ({
  javaPath: "",
  gameDir: "",
  minMemory: 1024,
  maxMemory: 4096,
  recommendedMinMemory: 0,
  recommendedMaxMemory: 0,
  theme: "system",
  language: "en",
  username: "",
  selectedVersion: null,
  selectedVersionUrl: null,
  installedVersions: [],
  availableVersions: [],
  versionInInstallation: null,
  installProgress: "",
  isLaunching: false,
  error: null,
  _loaded: false,
  versionDetails: {},
  debugLogEntries: [],
  lastCommand: null,
  lastLaunchResult: null,
  profiles: [],
  activeProfileId: "",
  createProfilePending: false,

  setJavaPath: (path) => {
    set({ javaPath: path });
    get().pushDebugLog(`Java path set to: ${path}`);
  },
  setGameDir: (path) => {
    set({ gameDir: path });
    get().pushDebugLog(`Game directory set to: ${path}`);
    if (path) {
      get().refreshInstalledVersions();
    }
  },
  setUsername: (name) => set({ username: name }),
  setSelectedVersion: (id, url) => {
    const { activeProfileId } = get();
    set((state) => ({
      selectedVersion: id,
      selectedVersionUrl: url ?? null,
      profiles: state.profiles.map((p) =>
        p.id === activeProfileId ? { ...p, selectedVersion: id } : p
      ),
    }));
    get().pushDebugLog(`Version selected: ${id}`);
  },
  setMinMemory: (mb) => {
    set({ minMemory: mb });
    get().pushDebugLog(`Min memory set to: ${mb}`);
  },
  setMaxMemory: (mb) => {
    set({ maxMemory: mb });
    get().pushDebugLog(`Max memory set to: ${mb}`);
  },
  setTheme: (theme) => set({ theme }),
  setLanguage: (lang) => set({ language: lang }),
  setError: (error) => {
    set({ error });
    if (error) playError();
  },
  pushDebugLog: (msg) => {
    const time = new Date().toLocaleTimeString();
    const text = typeof msg === "object" ? JSON.stringify(msg) : String(msg);
    set((s) => ({ debugLogEntries: [...s.debugLogEntries, `[${time}] ${text}`] }));
  },
  clearDebugLog: () => set({ debugLogEntries: [], lastCommand: null, lastLaunchResult: null }),
  setCreateProfilePending: (pending) => set({ createProfilePending: pending }),

  detectJava: async () => {
    try {
      const path = await tauri.detectJava();
      set({ javaPath: path, error: null });
      get().pushDebugLog(`Java detected automatically: ${path}`);
    } catch (err) {
      const msg = `Failed to detect Java: ${errorToString(err)}`;
      set({ error: msg });
      get().pushDebugLog(msg);
    }
  },

  detectGameDir: async () => {
    try {
      const path = await tauri.detectGameDir();
      set({ gameDir: path, error: null });
      get().pushDebugLog(`Game directory detected automatically: ${path}`);
    } catch (err) {
      const msg = `Failed to detect game directory: ${errorToString(err)}`;
      set({ error: msg });
      get().pushDebugLog(msg);
    }
  },

  refreshInstalledVersions: async () => {
    try {
      const { gameDir } = get();
      if (!gameDir) return;
      const ids = await tauri.getInstalledVersions(gameDir);
      set({ installedVersions: ids.map((id) => ({ id })) });
      get().pushDebugLog(`Installed versions refreshed: ${ids.length} found`);
    } catch (err) {
      const msg = `Failed to refresh installed versions: ${errorToString(err)}`;
      set({ error: msg });
      get().pushDebugLog(msg);
    }
  },

  fetchAvailableVersions: async () => {
    try {
      console.log("[store] fetchAvailableVersions: calling fetchManifest()...");
      const versions = await tauri.fetchManifest();
      console.log(`[store] fetchAvailableVersions: received ${versions.length} entries`);
      set({ availableVersions: versions, error: null });
      get().pushDebugLog(`Available versions fetched: ${versions.length} entries`);
    } catch (err) {
      const errText = errorToString(err);
      const msg = `Failed to fetch available versions: ${errText}`;
      console.error("[store] fetchAvailableVersions error:", err);
      get().pushDebugLog(`fetchAvailableVersions error: ${errText}`);
      set({ error: msg });
    }
  },

  fetchVersionDetails: async (url) => {
    const { versionDetails } = get();
    if (versionDetails[url]) {
      return versionDetails[url];
    }
    const details = await tauri.getVersionDetails(url);
    set((state) => ({
      versionDetails: { ...state.versionDetails, [url]: details },
    }));
    return details;
  },

  fetchRecommendedMemory: async () => {
    try {
      const mem = await tauri.getRecommendedMemory();
      set({
        recommendedMinMemory: mem.min_memory,
        recommendedMaxMemory: mem.max_memory,
      });
      get().pushDebugLog(`System recommended memory: ${mem.min_memory}M (min), ${mem.max_memory}M (max)`);
    } catch (err) {
      set({ recommendedMinMemory: 0, recommendedMaxMemory: 0 });
      const msg = `Failed to get recommended memory: ${errorToString(err)}`;
      get().pushDebugLog(msg);
      set({ error: msg });
    }
  },

  installVersion: async (v, url) => {
    const { gameDir } = get();
    if (!gameDir) return;
    set({ versionInInstallation: v, installProgress: "" });
    get().pushDebugLog(`Starting installation from URL: ${url}`);
    
    const stopListening = await startListening("install-progress", (e: {payload: {message: string, percent: number}}) => {
      set({ installProgress: `${Math.trunc(e.payload.percent)}%` });
      get().pushDebugLog(`${Math.trunc(e.payload.percent)}% ${e.payload.message}`);
    })

    try {
      await tauri.installVersion(url, gameDir);
      get().pushDebugLog("Installation complete");
      await get().refreshInstalledVersions();
      get().setSelectedVersion(v, url);
      playNotification();
      notifyInstallComplete(v);
    } catch (err) {
      const msg = `Failed to install version: ${errorToString(err)}`;
      set({ error: msg });
      get().pushDebugLog(msg);
    } finally {
      set({ versionInInstallation: null, installProgress: "" });
      stopListening?.();
    }
  },

  launch: async () => {
    const state = get();
    const missing: string[] = [];
    if (!state.javaPath) missing.push("javaPath");
    if (!state.gameDir) missing.push("gameDir");
    if (!state.selectedVersion) missing.push("selectedVersion");
    if (!state.username) missing.push("username");

    if (missing.length > 0) {
      const msg = `Cannot launch: missing ${missing.join(", ")}`;
      get().pushDebugLog(msg);
      return;
    }

    const javaPath = state.javaPath!;
    const gameDir = state.gameDir!;
    const selectedVersion = state.selectedVersion!;

    get().pushDebugLog("Launching game...");
    set({ isLaunching: true, lastCommand: null, lastLaunchResult: null });
    try {
      get().pushDebugLog(`Loading local version JSON for ${selectedVersion}...`);
      const versionJson = await tauri.loadLocalVersionJson(gameDir, selectedVersion);

      get().pushDebugLog("Version details loaded successfully");

      const minMem = state.minMemory;
      const maxMem = state.maxMemory;

      const config = {
        java_path: javaPath,
        game_dir: gameDir,
        version_id: selectedVersion,
        version_json: versionJson,
        username: state.username || "Player",
        min_memory: minMem,
        max_memory: maxMem,
      };

      try {
        const cmd = await tauri.debugBuildCommand(config);
        set({ lastCommand: cmd });
        get().pushDebugLog(`Launch command: ${cmd}`);
      } catch (e) {
        get().pushDebugLog(`Failed to build command for preview: ${errorToString(e)}`);
      }

      get().pushDebugLog("Invoking launch_game...");
      const result = await tauri.launchGame(config);
      get().pushDebugLog(`Game launched with PID ${result.pid}`);
      if (result.stdout) get().pushDebugLog(`stdout: ${result.stdout}`);
      if (result.stderr) get().pushDebugLog(`stderr: ${result.stderr}`);
      set({ isLaunching: false, lastLaunchResult: result });
    } catch (err) {
      const errMsg = errorToString(err);
      set({ isLaunching: false, error: errMsg });
      get().pushDebugLog(`ERROR: ${errMsg}`);
    }
  },

  loadSettings: async () => {
    try {
      const settings = await tauri.loadSettings();
      const updates: Record<string, unknown> = {};
      if (settings.java_path) updates.javaPath = settings.java_path;
      if (settings.game_dir) updates.gameDir = settings.game_dir;
      if (settings.min_memory) updates.minMemory = settings.min_memory;
      if (settings.max_memory) updates.maxMemory = settings.max_memory;
      if (settings.theme) updates.theme = settings.theme;
      if (settings.username !== undefined) updates.username = settings.username;
      if (settings.selected_version) {
        updates.selectedVersion = settings.selected_version;
      }
      if (settings.selected_version_url) {
        updates.selectedVersionUrl = settings.selected_version_url;
      }
      set({ ...(updates as Partial<LauncherStore>), _loaded: true });

      if (!_debugLogInitialized) {
        _debugLogInitialized = true;
        await startListening("debug-log", (e: { payload: { message: string } }) => {
          get().pushDebugLog(e.payload.message);
        });
        try {
          await tauri.setupShortcut();
          get().pushDebugLog("[shortcut] setup_shortcut completed");
        } catch (err) {
          get().pushDebugLog(`[shortcut] setup_shortcut error: ${errorToString(err)}`);
        }
      }

      get().fetchRecommendedMemory();

      const lang = await tauri.detectSystemLanguage();
      set({ language: lang });
      i18n.changeLanguage(lang);
      get().refreshInstalledVersions();
      initNotifications();

      // Load profiles
      await get().refreshProfiles();
    } catch (err) {
      const msg = `Failed to load settings: ${errorToString(err)}`;
      set({ error: msg, _loaded: true });
    }
  },

  saveSettings: async () => {
    try {
      const state = get();
      await tauri.saveSettings({
        java_path: state.javaPath || undefined,
        game_dir: state.gameDir || undefined,
        min_memory: state.minMemory,
        max_memory: state.maxMemory,
        theme: state.theme,
        username: state.username || undefined,
        selected_version: state.selectedVersion || undefined,
        selected_version_url: state.selectedVersionUrl || undefined,
      });
    } catch (err) {
      const msg = `Failed to save settings: ${errorToString(err)}`;
      set({ error: msg });
    }
  },

  // --- Profile actions ---

  refreshProfiles: async () => {
    try {
      const manifest = await tauri.loadProfiles();
      const profiles: ProfileInfo[] = Object.values(manifest.profiles).map((p) => ({
        id: p.id as string,
        name: p.name as string,
        selectedVersion: ((p as unknown as Record<string, unknown>).settings as Record<string, unknown>)?.selected_version as string || null,
      }));
      set({ profiles, activeProfileId: manifest.active_profile_id });
    } catch (err) {
      const msg = `Failed to load profiles: ${errorToString(err)}`;
      get().pushDebugLog(msg);
    }
  },

  switchProfile: async (id) => {
    try {
      const settings = await tauri.switchProfile(id);
      set({
        javaPath: settings.java_path || "",
        gameDir: settings.game_dir || "",
        minMemory: settings.min_memory ?? 1024,
        maxMemory: settings.max_memory ?? 4096,
        theme: (settings.theme as "light" | "dark" | "system") || "system",
        username: settings.username || "",
        selectedVersion: settings.selected_version ?? null,
        selectedVersionUrl: settings.selected_version_url ?? null,
      });
      await get().refreshProfiles();
      if (settings.game_dir) {
        get().refreshInstalledVersions();
      }
      get().pushDebugLog(`Switched to profile: ${id}`);
    } catch (err) {
      const msg = `Failed to switch profile: ${errorToString(err)}`;
      set({ error: msg });
      get().pushDebugLog(msg);
    }
  },

  createProfile: async (name) => {
    try {
      const profile = await tauri.createProfile(name);
      // Settings are already loaded from the new profile (Rust sets it active)
      const settings = await tauri.loadSettings();
      set({
        javaPath: settings.java_path || "",
        gameDir: settings.game_dir || "",
        minMemory: settings.min_memory ?? 1024,
        maxMemory: settings.max_memory ?? 4096,
        theme: (settings.theme as "light" | "dark" | "system") || "system",
        username: settings.username || "",
        selectedVersion: settings.selected_version ?? null,
        selectedVersionUrl: settings.selected_version_url ?? null,
        activeProfileId: profile.id,
        profiles: [...get().profiles.filter((p) => p.id !== profile.id), { id: profile.id, name: profile.name, selectedVersion: settings.selected_version ?? null }],
      });
      get().pushDebugLog(`Created profile: ${name}`);
    } catch (err) {
      const msg = `Failed to create profile: ${errorToString(err)}`;
      set({ error: msg });
      get().pushDebugLog(msg);
    }
  },

  renameProfile: async (id, name) => {
    try {
      await tauri.renameProfile(id, name);
      set({
        profiles: get().profiles.map((p) => (p.id === id ? { ...p, name } : p)),
      });
      get().pushDebugLog(`Renamed profile ${id} to ${name}`);
    } catch (err) {
      const msg = `Failed to rename profile: ${errorToString(err)}`;
      set({ error: msg });
      get().pushDebugLog(msg);
    }
  },

  deleteProfile: async (id) => {
    try {
      await tauri.deleteProfile(id);
      await get().refreshProfiles();
      // Reload settings in case the active profile changed
      const settings = await tauri.loadSettings();
      set({
        javaPath: settings.java_path || "",
        gameDir: settings.game_dir || "",
        minMemory: settings.min_memory ?? 1024,
        maxMemory: settings.max_memory ?? 4096,
        theme: (settings.theme as "light" | "dark" | "system") || "system",
        username: settings.username || "",
        selectedVersion: settings.selected_version || null,
        selectedVersionUrl: settings.selected_version_url || null,
      });
      get().pushDebugLog(`Deleted profile: ${id}`);
    } catch (err) {
      const msg = `Failed to delete profile: ${errorToString(err)}`;
      set({ error: msg });
      get().pushDebugLog(msg);
    }
  },
}));
