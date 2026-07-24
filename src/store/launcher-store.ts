import { create } from "zustand";
import type { VersionEntry, VersionJson } from "@/lib/tauri";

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
  installedVersions: InstalledVersion[];
  availableVersions: VersionEntry[];
  isInstalling: boolean;
  installProgress: string;
  isLaunching: boolean;
  versionDetails: Record<string, VersionJson>;

  setJavaPath: (path: string) => void;
  setGameDir: (path: string) => void;
  setUsername: (name: string) => void;
  setSelectedVersion: (id: string | null) => void;
  setMinMemory: (mb: number) => void;
  setMaxMemory: (mb: number) => void;
  setTheme: (theme: "light" | "dark" | "system") => void;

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

export const useLauncherStore = create<LauncherStore>((set, _get) => ({
  javaPath: "",
  gameDir: "",
  minMemory: 1024,
  maxMemory: 4096,
  theme: "system",
  language: "en",
  username: "",
  selectedVersion: null,
  installedVersions: [],
  availableVersions: [],
  isInstalling: false,
  installProgress: "",
  isLaunching: false,
  versionDetails: {},

  setJavaPath: (path) => set({ javaPath: path }),
  setGameDir: (path) => set({ gameDir: path }),
  setUsername: (name) => set({ username: name }),
  setSelectedVersion: (id) => set({ selectedVersion: id }),
  setMinMemory: (mb) => set({ minMemory: mb }),
  setMaxMemory: (mb) => set({ maxMemory: mb }),
  setTheme: (theme) => set({ theme }),

  detectJava: async () => {},
  detectGameDir: async () => {},
  refreshInstalledVersions: async () => {},
  fetchAvailableVersions: async () => {},
  fetchVersionDetails: async (_url) => ({} as VersionJson),
  installVersion: async (_url) => {},
  launch: async () => {},
  loadSettings: async () => {},
  saveSettings: async () => {},
}));
