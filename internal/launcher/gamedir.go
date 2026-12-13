package launcher

import (
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
)

// DetectGameDir mirrors game_dir::detect_game_dir.
func DetectGameDir() (string, error) {
	if minecraftHome := os.Getenv("MINECRAFT_HOME"); minecraftHome != "" {
		return minecraftHome, nil
	}

	switch runtime.GOOS {
	case "windows":
		if appData := os.Getenv("APPDATA"); appData != "" {
			return filepath.Join(appData, ".minecraft"), nil
		}
	case "darwin":
		if home := os.Getenv("HOME"); home != "" {
			return filepath.Join(home, "Library", "Application Support", "minecraft"), nil
		}
	case "linux":
		if home := os.Getenv("HOME"); home != "" {
			return filepath.Join(home, ".minecraft"), nil
		}
	}

	if dataDir, ok := SystemDataDir(); ok {
		return filepath.Join(dataDir, ".minecraft"), nil
	}

	if homeDir, ok := HomeDir(); ok {
		return filepath.Join(homeDir, ".minecraft"), nil
	}

	return "", GameDirNotFound("Could not determine Minecraft game directory.")
}

// OpenInExplorer mirrors game_dir::open_in_explorer: it spawns the platform
// file manager and ignores both the result and any error.
func OpenInExplorer(path string) {
	var cmd *exec.Cmd
	switch runtime.GOOS {
	case "windows":
		cmd = exec.Command("explorer", path)
	case "darwin":
		cmd = exec.Command("open", path)
	default:
		cmd = exec.Command("xdg-open", path)
	}
	if err := cmd.Start(); err == nil {
		_ = cmd.Process.Release()
	}
}
