import { useEffect, useRef } from "react";
import { useLauncherStore } from "@/store/launcher-store";
import { checkPathExists } from "@/lib/backend";

export function useSettings() {
  const loadSettings = useLauncherStore((s) => s.loadSettings);
  const saveSettings = useLauncherStore((s) => s.saveSettings);
  const javaPath = useLauncherStore((s) => s.javaPath);
  const gameDir = useLauncherStore((s) => s.gameDir);
  const theme = useLauncherStore((s) => s.theme);
  const minMemory = useLauncherStore((s) => s.minMemory);
  const maxMemory = useLauncherStore((s) => s.maxMemory);
  const username = useLauncherStore((s) => s.username);
  const selectedVersion = useLauncherStore((s) => s.selectedVersion);
  const loaded = useLauncherStore((s) => s._loaded);
  const detectJava = useLauncherStore((s) => s.detectJava);
  const detectGameDir = useLauncherStore((s) => s.detectGameDir);
  const setJavaPath = useLauncherStore((s) => s.setJavaPath);
  const setGameDir = useLauncherStore((s) => s.setGameDir);
  const firstSave = useRef(true);
  const validating = useRef(false);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  useEffect(() => {
    if (!loaded || validating.current) return;
    validating.current = true;

    (async () => {
      if (javaPath) {
        const exists = await checkPathExists(javaPath);
        if (!exists) {
          setJavaPath("");
          await detectJava();
        }
      } else {
        await detectJava();
      }

      if (gameDir) {
        const exists = await checkPathExists(gameDir);
        if (!exists) {
          setGameDir("");
          await detectGameDir();
        }
      } else {
        await detectGameDir();
      }

      validating.current = false;
    })();
  }, [loaded, javaPath, gameDir, detectJava, detectGameDir, setJavaPath, setGameDir]);

  useEffect(() => {
    if (!loaded) return;
    if (firstSave.current) {
      firstSave.current = false;
      return;
    }
    saveSettings();
  }, [javaPath, gameDir, theme, minMemory, maxMemory, username, selectedVersion, saveSettings, loaded]);

  return { loadSettings, saveSettings };
}
