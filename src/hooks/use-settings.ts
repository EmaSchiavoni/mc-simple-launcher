import { useEffect, useRef } from "react";
import { useLauncherStore } from "@/store/launcher-store";

export function useSettings() {
  const loadSettings = useLauncherStore((s) => s.loadSettings);
  const saveSettings = useLauncherStore((s) => s.saveSettings);
  const javaPath = useLauncherStore((s) => s.javaPath);
  const gameDir = useLauncherStore((s) => s.gameDir);
  const theme = useLauncherStore((s) => s.theme);
  const minMemory = useLauncherStore((s) => s.minMemory);
  const maxMemory = useLauncherStore((s) => s.maxMemory);
  const loaded = useLauncherStore((s) => s._loaded);
  const firstSave = useRef(true);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  useEffect(() => {
    if (!loaded) return;
    if (firstSave.current) {
      firstSave.current = false;
      return;
    }
    saveSettings();
  }, [javaPath, gameDir, theme, minMemory, maxMemory, saveSettings, loaded]);

  return { loadSettings, saveSettings };
}
