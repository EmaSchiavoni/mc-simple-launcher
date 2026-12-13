package launcher

import (
	"encoding/json"
	"os"
	"path/filepath"
	"testing"
)

// setupTempAppData points every platform-specific data directory at a fresh
// temporary directory so profile tests never touch the real user data.
func setupTempAppData(t *testing.T) string {
	t.Helper()
	dir := t.TempDir()
	t.Setenv("APPDATA", dir)
	t.Setenv("XDG_DATA_HOME", dir)
	t.Setenv("HOME", dir)
	return dir
}

func TestProfilesMigrateOldSettings(t *testing.T) {
	setupTempAppData(t)
	dir, err := AppDataDir()
	if err != nil {
		t.Fatal(err)
	}
	if err := os.MkdirAll(dir, 0o755); err != nil {
		t.Fatal(err)
	}
	legacy := `{"java_path":"C:\\Java\\bin\\javaw.exe","game_dir":null,"min_memory":2048,"max_memory":4096,"theme":"dark","username":"Steve","selected_version":"1.20.1","selected_version_url":null}`
	oldPath := filepath.Join(dir, "settings.json")
	if err := os.WriteFile(oldPath, []byte(legacy), 0o644); err != nil {
		t.Fatal(err)
	}

	manifest, err := LoadProfiles()
	if err != nil {
		t.Fatal(err)
	}
	if len(manifest.Profiles) != 1 {
		t.Fatalf("profiles = %d, want 1", len(manifest.Profiles))
	}
	profile := manifest.Profiles[manifest.ActiveProfileID]
	if profile.Name != "Default" {
		t.Errorf("profile name = %q", profile.Name)
	}
	if profile.Settings.JavaPath == nil || *profile.Settings.JavaPath != `C:\Java\bin\javaw.exe` {
		t.Errorf("migrated java path = %v", profile.Settings.JavaPath)
	}
	if profile.Settings.MaxMemory == nil || *profile.Settings.MaxMemory != 4096 {
		t.Errorf("migrated max memory = %v", profile.Settings.MaxMemory)
	}

	if _, err := os.Stat(oldPath); !os.IsNotExist(err) {
		t.Errorf("old settings.json should have been removed")
	}
	if _, err := os.Stat(filepath.Join(dir, "profiles.json")); err != nil {
		t.Errorf("profiles.json should have been written: %v", err)
	}

	// The written file must keep the Rust-compatible shape.
	content, err := os.ReadFile(filepath.Join(dir, "profiles.json"))
	if err != nil {
		t.Fatal(err)
	}
	var raw map[string]json.RawMessage
	if err := json.Unmarshal(content, &raw); err != nil {
		t.Fatal(err)
	}
	for _, key := range []string{"active_profile_id", "profiles"} {
		if _, ok := raw[key]; !ok {
			t.Errorf("profiles.json missing %q: %s", key, content)
		}
	}
}

func TestProfilesSaveAndLoadActiveSettings(t *testing.T) {
	setupTempAppData(t)

	initial, err := LoadProfiles()
	if err != nil {
		t.Fatal(err)
	}
	if len(initial.Profiles) != 1 {
		t.Fatalf("default manifest should have one profile")
	}

	settings := Settings{Username: strptr("Steve"), MinMemory: ptrUint64(1024)}
	if err := SaveToActiveProfile(settings); err != nil {
		t.Fatal(err)
	}

	loaded, err := LoadActiveSettings()
	if err != nil {
		t.Fatal(err)
	}
	if loaded.Username == nil || *loaded.Username != "Steve" {
		t.Errorf("username = %v", loaded.Username)
	}
	if loaded.MinMemory == nil || *loaded.MinMemory != 1024 {
		t.Errorf("min memory = %v", loaded.MinMemory)
	}
}

func TestProfilesLifecycle(t *testing.T) {
	setupTempAppData(t)

	first, err := LoadProfiles()
	if err != nil {
		t.Fatal(err)
	}
	firstID := first.ActiveProfileID

	created, err := CreateProfile("Second")
	if err != nil {
		t.Fatal(err)
	}
	if created.Name != "Second" {
		t.Errorf("created profile name = %q", created.Name)
	}

	manifest, err := LoadProfiles()
	if err != nil {
		t.Fatal(err)
	}
	if manifest.ActiveProfileID != created.ID {
		t.Errorf("new profile should become active")
	}

	if err := RenameProfile(created.ID, "Renamed"); err != nil {
		t.Fatal(err)
	}
	manifest, _ = LoadProfiles()
	if manifest.Profiles[created.ID].Name != "Renamed" {
		t.Errorf("rename did not persist")
	}

	settings, err := SwitchProfile(firstID)
	if err != nil {
		t.Fatal(err)
	}
	_ = settings
	manifest, _ = LoadProfiles()
	if manifest.ActiveProfileID != firstID {
		t.Errorf("switch did not persist")
	}

	if err := DeleteProfile(created.ID); err != nil {
		t.Fatal(err)
	}
	manifest, _ = LoadProfiles()
	if len(manifest.Profiles) != 1 {
		t.Errorf("profiles after delete = %d", len(manifest.Profiles))
	}
	if err := DeleteProfile(firstID); err == nil {
		t.Error("deleting the only profile should fail")
	} else if err.Error() != `{"Settings":"Cannot delete the only profile"}` {
		t.Errorf("delete error = %s", err)
	}

	if _, err := SwitchProfile("does-not-exist"); err == nil {
		t.Error("switching to a missing profile should fail")
	}
}
