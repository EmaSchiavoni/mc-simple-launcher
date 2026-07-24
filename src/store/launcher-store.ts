import { create } from "zustand";
import type { VersionEntry, VersionJson } from "@/lib/tauri";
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

  setJavaPath: (path: string) => void;
  setGameDir: (path: string) => void;
  setUsername: (name: string) => void;
  setSelectedVersion: (id: string | null, url?: string | null) => void;
  setMinMemory: (mb: number) => void;
  setMaxMemory: (mb: number) => void;
  setTheme: (theme: "light" | "dark" | "system") => void;
  setLanguage: (lang: string) => void;
  setError: (error: string | null) => void;

  detectJava: () => Promise<void>;
  detectGameDir: () => Promise<void>;
  refreshInstalledVersions: () => Promise<void>;
  fetchAvailableVersions: () => Promise<void>;
  fetchVersionDetails: (url: string) => Promise<VersionJson>;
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

  setJavaPath: (path) => set({ javaPath: path }),
  setGameDir: (path) => {
    set({ gameDir: path });
    if (path) {
      get().refreshInstalledVersions();
    }
  },
  setUsername: (name) => set({ username: name }),
  setSelectedVersion: (id, url) => set({ selectedVersion: id, selectedVersionUrl: url ?? null }),
  setMinMemory: (mb) => set({ minMemory: mb }),
  setMaxMemory: (mb) => set({ maxMemory: mb }),
  setTheme: (theme) => set({ theme }),
  setLanguage: (lang) => set({ language: lang }),
  setError: (error) => set({ error }),

  detectJava: async () => {
    try {
      const path = await tauri.detectJava();
      set({ javaPath: path, error: null });
    } catch {
      set({ error: "Failed to detect Java" });
    }
  },

  detectGameDir: async () => {
    try {
      const path = await tauri.detectGameDir();
      set({ gameDir: path, error: null });
    } catch {
      set({ error: "Failed to detect game directory" });
    }
  },

  refreshInstalledVersions: async () => {
    try {
      const { gameDir } = get();
      if (!gameDir) return;
      const ids = await tauri.getInstalledVersions(gameDir);
      set({ installedVersions: ids.map((id) => ({ id })) });
    } catch {
      set({ error: "Failed to refresh installed versions" });
    }
  },

  fetchAvailableVersions: async () => {
    try {
      const versions = await tauri.fetchVersions();
      set({ availableVersions: versions, error: null });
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

  installVersion: async (url) => {
    const { gameDir } = get();
    if (!gameDir) return;
    set({ isInstalling: true, installProgress: "" });
    try {
      await tauri.installVersion(url, gameDir);
      set({ isInstalling: false, installProgress: "" });
      await get().refreshInstalledVersions();
    } catch {
      set({ isInstalling: false, installProgress: "", error: "Failed to install version" });
    }
  },

  launch: async () => {
    const state = get();
    if (!state.javaPath || !state.gameDir || !state.selectedVersion || !state.selectedVersionUrl) return;
    set({ isLaunching: true });
    try {
      const versionJson = await get().fetchVersionDetails(state.selectedVersionUrl);
      const pid = await tauri.launchGame({
        java_path: state.javaPath,
        game_dir: state.gameDir,
        version_id: state.selectedVersion,
        version_json: versionJson,
        username: state.username || "Player",
        min_memory: state.minMemory,
        max_memory: state.maxMemory,
      });
      set({ isLaunching: false });
    } catch {
      set({ isLaunching: false, error: "Failed to launch game" });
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
      set({ ...(updates as Partial<LauncherStore>), _loaded: true });

      const lang = await tauri.detectSystemLanguage();
      set({ language: lang, _loaded: true });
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
      });
    } catch {
      set({ error: "Failed to save settings" });
    }
  },
}));
