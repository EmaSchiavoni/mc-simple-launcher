import { create } from "zustand";
import type { VersionEntry, VersionJson, LaunchResult } from "@/lib/tauri";
import * as tauri from "@/lib/tauri";
import i18n from "@/lib/i18n";

export interface InstalledVersion {
  id: string;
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
  isInstalling: boolean;
  installProgress: string;
  isLaunching: boolean;
  error: string | null;
  _loaded: boolean;
  versionDetails: Record<string, VersionJson>;
  // DEBUG: debug log entries — remove after launch issues are fixed
  debugLogEntries: string[];
  lastCommand: string | null;
  lastLaunchResult: LaunchResult | null;

  setJavaPath: (path: string) => void;
  setGameDir: (path: string) => void;
  setUsername: (name: string) => void;
  setSelectedVersion: (id: string | null, url?: string | null) => void;
  setMinMemory: (mb: number) => void;
  setMaxMemory: (mb: number) => void;
  setTheme: (theme: "light" | "dark" | "system") => void;
  setLanguage: (lang: string) => void;
  setError: (error: string | null) => void;
  // DEBUG: remove after launch issues are fixed
  pushDebugLog: (msg: string) => void;
  clearDebugLog: () => void;

  detectJava: () => Promise<void>;
  detectGameDir: () => Promise<void>;
  refreshInstalledVersions: () => Promise<void>;
  fetchAvailableVersions: () => Promise<void>;
  fetchVersionDetails: (url: string) => Promise<VersionJson>;
  fetchRecommendedMemory: () => Promise<void>;
  installVersion: (url: string) => Promise<void>;
  launch: () => Promise<void>;
  loadSettings: () => Promise<void>;
  saveSettings: () => Promise<void>;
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
  isInstalling: false,
  installProgress: "",
  isLaunching: false,
  error: null,
  _loaded: false,
  versionDetails: {},
  // DEBUG: remove after launch issues are fixed
  debugLogEntries: [],
  lastCommand: null,
  lastLaunchResult: null,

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
    set({ selectedVersion: id, selectedVersionUrl: url ?? null });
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
  setError: (error) => set({ error }),
  // DEBUG: remove after launch issues are fixed
  pushDebugLog: (msg) => {
    const time = new Date().toLocaleTimeString();
    set((s) => ({ debugLogEntries: [...s.debugLogEntries, `[${time}] ${msg}`] }));
  },
  clearDebugLog: () => set({ debugLogEntries: [], lastCommand: null, lastLaunchResult: null }),

  detectJava: async () => {
    try {
      const path = await tauri.detectJava();
      set({ javaPath: path, error: null });
      get().pushDebugLog(`Java detected automatically: ${path}`);
    } catch {
      const msg = "Failed to detect Java";
      set({ error: msg });
      get().pushDebugLog(msg);
    }
  },

  detectGameDir: async () => {
    try {
      const path = await tauri.detectGameDir();
      set({ gameDir: path, error: null });
      get().pushDebugLog(`Game directory detected automatically: ${path}`);
    } catch {
      const msg = "Failed to detect game directory";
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
    } catch {
      set({ error: "Failed to refresh installed versions" });
    }
  },

  fetchAvailableVersions: async () => {
    try {
      const versions = await tauri.fetchVersions();
      set({ availableVersions: versions, error: null });
      get().pushDebugLog(`Available versions fetched: ${versions.length} entries`);
    } catch {
      set({ error: "Failed to fetch available versions" });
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
      get().pushDebugLog(`Failed to get recommended memory: ${err}`);
    }
  },

  installVersion: async (url) => {
    const { gameDir } = get();
    if (!gameDir) return;
    set({ isInstalling: true, installProgress: "" });
    get().pushDebugLog(`Starting installation from URL: ${url}`);
    try {
      await tauri.installVersion(url, gameDir);
      set({ isInstalling: false, installProgress: "" });
      get().pushDebugLog("Installation complete");
      await get().refreshInstalledVersions();
    } catch {
      const msg = "Failed to install version";
      set({ isInstalling: false, installProgress: "", error: msg });
      get().pushDebugLog(msg);
    }
  },

  // DEBUG: the whole launch action has debug logging added — remove after launch issues are fixed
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

      // DEBUG: build the command string for display
      try {
        const cmd = await tauri.debugBuildCommand(config);
        set({ lastCommand: cmd });
        get().pushDebugLog(`Launch command: ${cmd}`);
      } catch (e) {
        get().pushDebugLog(`Failed to build command for preview: ${e}`);
      }

      get().pushDebugLog("Invoking launch_game...");
      const result = await tauri.launchGame(config);
      get().pushDebugLog(`Game launched with PID ${result.pid}`);
      if (result.stdout) get().pushDebugLog(`stdout: ${result.stdout}`);
      if (result.stderr) get().pushDebugLog(`stderr: ${result.stderr}`);
      set({ isLaunching: false, lastLaunchResult: result });
    } catch (err) {
      const errMsg = String(err);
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

      get().fetchRecommendedMemory();

      const lang = await tauri.detectSystemLanguage();
      set({ language: lang });
      i18n.changeLanguage(lang);
      get().refreshInstalledVersions();
    } catch {
      set({ error: "Failed to load settings", _loaded: true });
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
    } catch {
      set({ error: "Failed to save settings" });
    }
  },
}));
