package main

import (
	"os"
	"strings"

	"github.com/google/uuid"
	"github.com/wailsapp/wails/v3/pkg/application"
	"github.com/wailsapp/wails/v3/pkg/services/notifications"

	"mc-simple-launcher/internal/launcher"
)

// LauncherService exposes the backend to the frontend. Its methods are the
// direct equivalent of the former #[tauri::command] functions.
type LauncherService struct{}

func NewLauncherService() *LauncherService {
	return &LauncherService{}
}

func wailsApp() *application.App {
	return application.Get()
}

func (l *LauncherService) PickFile() (string, error) {
	return wailsApp().Dialog.OpenFile().
		SetTitle("Select Java Executable").
		AddFilter("Java", "*.exe;*.bat;*.cmd").
		AllowsOtherFileTypes(true).
		PromptForSingleSelection()
}

func (l *LauncherService) PickDirectory() (string, error) {
	dialog := wailsApp().Dialog.OpenFile()
	dialog.CanChooseFiles(false)
	dialog.CanChooseDirectories(true)
	dialog.SetTitle("Select Game Directory")
	return dialog.PromptForSingleSelection()
}

func (l *LauncherService) CheckPathExists(path string) bool {
	_, err := os.Stat(path)
	return err == nil
}

func (l *LauncherService) DetectJava() (string, error) {
	return launcher.DetectJava()
}

func (l *LauncherService) DetectGameDir() (string, error) {
	return launcher.DetectGameDir()
}

func (l *LauncherService) OpenGameDir(path string) error {
	launcher.OpenInExplorer(path)
	return nil
}

func (l *LauncherService) OpenURL(url string) error {
	if err := wailsApp().Browser.OpenURL(url); err != nil {
		return launcher.LaunchFailed(err.Error())
	}
	return nil
}

func (l *LauncherService) DetectSystemLanguage() (string, error) {
	return launcher.DetectSystemLanguage(), nil
}

func (l *LauncherService) GetVersionDetails(url string) (launcher.VersionJSON, error) {
	version, err := launcher.FetchVersionJSON(url)
	if err != nil {
		return launcher.VersionJSON{}, err
	}
	if version.InheritsFrom != nil {
		parent, err := launcher.FetchVersionJSON(*version.InheritsFrom)
		if err != nil {
			return launcher.VersionJSON{}, err
		}
		version = launcher.ResolveInheritance(version, parent)
	}
	return version, nil
}

func (l *LauncherService) InstallVersion(versionURL, gameDir string) error {
	return launcher.InstallVersion(versionURL, gameDir, func(percent float64, message string) {
		wailsApp().Event.Emit("install-progress", map[string]any{
			"percent": percent,
			"message": message,
		})
	})
}

func (l *LauncherService) LoadLocalVersionJSON(gameDir, versionID string) (launcher.VersionJSON, error) {
	return launcher.LoadLocalVersionJSON(gameDir, versionID)
}

func (l *LauncherService) GetInstalledVersions(gameDir string) ([]string, error) {
	return launcher.GetInstalledVersions(gameDir)
}

func (l *LauncherService) SaveSettings(settings launcher.Settings) error {
	return launcher.SaveToActiveProfile(settings)
}

func (l *LauncherService) LoadSettings() (launcher.Settings, error) {
	return launcher.LoadActiveSettings()
}

func (l *LauncherService) LaunchGame(config launcher.LaunchConfig) (launcher.LaunchResult, error) {
	if err := launcher.PrepareNatives(config.GameDir, config.VersionID, config.VersionJSON); err != nil {
		return launcher.LaunchResult{}, err
	}
	args, err := launcher.BuildLaunchCommand(config)
	if err != nil {
		return launcher.LaunchResult{}, err
	}
	return launcher.LaunchWithOutput(config.JavaPath, args)
}

func (l *LauncherService) DebugBuildCommand(config launcher.LaunchConfig) (string, error) {
	args, err := launcher.BuildLaunchCommand(config)
	if err != nil {
		return "", err
	}
	return strings.Join(args, " "), nil
}

func (l *LauncherService) GetRecommendedMemory() (launcher.RecommendedMemory, error) {
	minMemory, maxMemory := launcher.CalculateRecommendedMemory()
	return launcher.RecommendedMemory{MinMemory: minMemory, MaxMemory: maxMemory}, nil
}

// --- Profile commands ---

func (l *LauncherService) LoadProfiles() (launcher.ProfilesManifest, error) {
	return launcher.LoadProfiles()
}

func (l *LauncherService) CreateProfile(name string) (launcher.Profile, error) {
	return launcher.CreateProfile(name)
}

func (l *LauncherService) RenameProfile(id, name string) error {
	return launcher.RenameProfile(id, name)
}

func (l *LauncherService) DeleteProfile(id string) error {
	return launcher.DeleteProfile(id)
}

func (l *LauncherService) SwitchProfile(id string) (launcher.Settings, error) {
	return launcher.SwitchProfile(id)
}

// --- Notifications ---

func (l *LauncherService) IsNotificationPermissionGranted() bool {
	granted, err := notifications.New().CheckNotificationAuthorization()
	return err == nil && granted
}

func (l *LauncherService) RequestNotificationPermission() string {
	granted, err := notifications.New().RequestNotificationAuthorization()
	if err == nil && granted {
		return "granted"
	}
	return "denied"
}

func (l *LauncherService) SendNotification(title, body string) error {
	return notifications.New().SendNotification(notifications.NotificationOptions{
		ID:    uuid.NewString(),
		Title: title,
		Body:  body,
	})
}
