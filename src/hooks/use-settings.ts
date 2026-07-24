import { useEffect } from "react";
import { useLauncherStore } from "@/store/launcher-store";

export function useSettings() {
  const loadSettings = useLauncherStore((s) => s.loadSettings);
  const saveSettings = useLauncherStore((s) => s.saveSettings);
  const javaPath = useLauncherStore((s) => s.javaPath);
  const gameDir = useLauncherStore((s) => s.gameDir);
  const theme = useLauncherStore((s) => s.theme);
  const minMemory = useLauncherStore((s) => s.minMemory);
  const maxMemory = useLauncherStore((s) => s.maxMemory);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  useEffect(() => {
    saveSettings();
  }, [javaPath, gameDir, theme, minMemory, maxMemory, saveSettings]);

  return { loadSettings, saveSettings };
}
