package launcher

import (
	"encoding/json"
	"os"
	"path/filepath"

	"github.com/google/uuid"
)

// Profile mirrors the Rust Profile struct.
type Profile struct {
	ID       string   `json:"id"`
	Name     string   `json:"name"`
	Settings Settings `json:"settings"`
}

// ProfilesManifest mirrors the Rust ProfilesManifest struct.
type ProfilesManifest struct {
	ActiveProfileID string             `json:"active_profile_id"`
	Profiles        map[string]Profile `json:"profiles"`
}

// DefaultProfilesManifest matches ProfilesManifest::default(): a single
// "Default" profile with a random UUID v4.
func DefaultProfilesManifest() ProfilesManifest {
	profileID := uuid.NewString()
	profiles := map[string]Profile{
		profileID: {
			ID:       profileID,
			Name:     "Default",
			Settings: DefaultSettings(),
		},
	}
	return ProfilesManifest{
		ActiveProfileID: profileID,
		Profiles:        profiles,
	}
}

func getDataDir() (string, error) {
	dir, err := AppDataDir()
	if err != nil {
		return "", SettingsError(err.Error())
	}
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return "", SettingsError(err.Error())
	}
	return dir, nil
}

func profilesPath() (string, error) {
	dir, err := getDataDir()
	if err != nil {
		return "", err
	}
	return filepath.Join(dir, "profiles.json"), nil
}

func oldSettingsPath() (string, error) {
	dir, err := getDataDir()
	if err != nil {
		return "", err
	}
	return filepath.Join(dir, "settings.json"), nil
}

func migrateFromOldSettings() (ProfilesManifest, error) {
	oldPath, err := oldSettingsPath()
	if err != nil {
		return ProfilesManifest{}, err
	}

	if _, statErr := os.Stat(oldPath); statErr == nil {
		if content, readErr := os.ReadFile(oldPath); readErr == nil {
			var oldSettings Settings
			if jsonErr := json.Unmarshal(content, &oldSettings); jsonErr == nil {
				profileID := uuid.NewString()
				profile := Profile{
					ID:       profileID,
					Name:     "Default",
					Settings: oldSettings,
				}
				_ = os.Remove(oldPath)
				return ProfilesManifest{
					ActiveProfileID: profileID,
					Profiles:        map[string]Profile{profileID: profile},
				}, nil
			}
		}
	}

	return DefaultProfilesManifest(), nil
}

// LoadProfiles mirrors profiles::load_profiles.
func LoadProfiles() (ProfilesManifest, error) {
	path, err := profilesPath()
	if err != nil {
		return ProfilesManifest{}, err
	}

	if _, statErr := os.Stat(path); statErr != nil {
		manifest, migrateErr := migrateFromOldSettings()
		if migrateErr != nil {
			return ProfilesManifest{}, migrateErr
		}
		if err := SaveProfiles(manifest); err != nil {
			return ProfilesManifest{}, err
		}
		return manifest, nil
	}

	content, err := os.ReadFile(path)
	if err != nil {
		return ProfilesManifest{}, SettingsError(err.Error())
	}

	var manifest ProfilesManifest
	if err := json.Unmarshal(content, &manifest); err != nil {
		return ProfilesManifest{}, SettingsError(err.Error())
	}
	return manifest, nil
}

// SaveProfiles mirrors profiles::save_profiles.
func SaveProfiles(manifest ProfilesManifest) error {
	path, err := profilesPath()
	if err != nil {
		return err
	}

	data, err := marshalPretty(manifest)
	if err != nil {
		return SettingsError(err.Error())
	}

	if err := os.WriteFile(path, data, 0o644); err != nil {
		return SettingsError(err.Error())
	}
	return nil
}

// LoadActiveSettings mirrors profiles::load_active_settings.
func LoadActiveSettings() (Settings, error) {
	manifest, err := LoadProfiles()
	if err != nil {
		return Settings{}, err
	}
	profile, ok := manifest.Profiles[manifest.ActiveProfileID]
	if !ok {
		return Settings{}, SettingsError("Active profile not found")
	}
	return profile.Settings, nil
}

// SaveToActiveProfile mirrors profiles::save_to_active_profile.
func SaveToActiveProfile(settings Settings) error {
	manifest, err := LoadProfiles()
	if err != nil {
		return err
	}
	if profile, ok := manifest.Profiles[manifest.ActiveProfileID]; ok {
		profile.Settings = settings
		manifest.Profiles[manifest.ActiveProfileID] = profile
	}
	return SaveProfiles(manifest)
}

// CreateProfile mirrors profiles::create_profile.
func CreateProfile(name string) (Profile, error) {
	manifest, err := LoadProfiles()
	if err != nil {
		return Profile{}, err
	}
	sourceSettings := DefaultSettings()
	if active, ok := manifest.Profiles[manifest.ActiveProfileID]; ok {
		sourceSettings = active.Settings
	}
	id := uuid.NewString()
	profile := Profile{
		ID:       id,
		Name:     name,
		Settings: sourceSettings,
	}
	manifest.Profiles[id] = profile
	manifest.ActiveProfileID = id
	if err := SaveProfiles(manifest); err != nil {
		return Profile{}, err
	}
	return profile, nil
}

// RenameProfile mirrors profiles::rename_profile.
func RenameProfile(id, newName string) error {
	manifest, err := LoadProfiles()
	if err != nil {
		return err
	}
	if profile, ok := manifest.Profiles[id]; ok {
		profile.Name = newName
		manifest.Profiles[id] = profile
	}
	return SaveProfiles(manifest)
}

// DeleteProfile mirrors profiles::delete_profile.
func DeleteProfile(id string) error {
	manifest, err := LoadProfiles()
	if err != nil {
		return err
	}
	if len(manifest.Profiles) <= 1 {
		return SettingsError("Cannot delete the only profile")
	}
	delete(manifest.Profiles, id)
	if manifest.ActiveProfileID == id {
		for key := range manifest.Profiles {
			manifest.ActiveProfileID = key
			break
		}
	}
	return SaveProfiles(manifest)
}

// SwitchProfile mirrors profiles::switch_profile.
func SwitchProfile(id string) (Settings, error) {
	manifest, err := LoadProfiles()
	if err != nil {
		return Settings{}, err
	}
	if _, ok := manifest.Profiles[id]; !ok {
		return Settings{}, SettingsError("Profile not found")
	}
	manifest.ActiveProfileID = id
	if err := SaveProfiles(manifest); err != nil {
		return Settings{}, err
	}
	profile, ok := manifest.Profiles[id]
	if !ok {
		return Settings{}, SettingsError("Profile not found after switch")
	}
	return profile.Settings, nil
}
