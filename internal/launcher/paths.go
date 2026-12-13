package launcher

import (
	"os"
	"path/filepath"
	"runtime"
)

// AppIdentifier is the identifier the Tauri configuration used
// (dev.schiavoni.mc-simple-launcher). Keeping it guarantees that existing
// settings and profiles keep being found after the migration.
const AppIdentifier = "dev.schiavoni.mc-simple-launcher"

// AppDataDir returns the per-user application data directory, matching
// Tauri's app_data_dir() on every supported platform.
func AppDataDir() (string, error) {
	switch runtime.GOOS {
	case "windows":
		if appData := os.Getenv("APPDATA"); appData != "" {
			return filepath.Join(appData, AppIdentifier), nil
		}
		dir, err := os.UserConfigDir()
		if err != nil {
			return "", err
		}
		return filepath.Join(dir, AppIdentifier), nil
	case "darwin":
		home, err := os.UserHomeDir()
		if err != nil {
			return "", err
		}
		return filepath.Join(home, "Library", "Application Support", AppIdentifier), nil
	default:
		if dataHome := os.Getenv("XDG_DATA_HOME"); dataHome != "" {
			return filepath.Join(dataHome, AppIdentifier), nil
		}
		home, err := os.UserHomeDir()
		if err != nil {
			return "", err
		}
		return filepath.Join(home, ".local", "share", AppIdentifier), nil
	}
}

// SystemDataDir mirrors dirs::data_dir(): the base directory for user data
// files, without the application identifier.
func SystemDataDir() (string, bool) {
	switch runtime.GOOS {
	case "windows":
		appData := os.Getenv("APPDATA")
		return appData, appData != ""
	case "darwin":
		home, err := os.UserHomeDir()
		if err != nil {
			return "", false
		}
		return filepath.Join(home, "Library", "Application Support"), true
	default:
		if dataHome := os.Getenv("XDG_DATA_HOME"); dataHome != "" {
			return dataHome, true
		}
		home, err := os.UserHomeDir()
		return filepath.Join(home, ".local", "share"), err == nil
	}
}

// HomeDir mirrors dirs::home_dir().
func HomeDir() (string, bool) {
	home, err := os.UserHomeDir()
	return home, err == nil
}
