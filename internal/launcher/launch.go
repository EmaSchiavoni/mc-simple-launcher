package launcher

import (
	"fmt"
	"os"
	"path/filepath"
	"runtime"
	"strings"
)

// LaunchConfig mirrors the Rust LaunchConfig struct (snake_case fields).
type LaunchConfig struct {
	JavaPath    string      `json:"java_path"`
	GameDir     string      `json:"game_dir"`
	VersionID   string      `json:"version_id"`
	VersionJSON VersionJSON `json:"version_json"`
	Username    string      `json:"username"`
	MinMemory   uint64      `json:"min_memory"`
	MaxMemory   uint64      `json:"max_memory"`
}

func normalizePathSeparator(s string) string {
	return strings.ReplaceAll(s, `\`, "/")
}

func resolveTokens(arg string, config LaunchConfig, classpath string) string {
	authUUID := OfflineUUID(config.Username)
	gameDir := normalizePathSeparator(config.GameDir)
	assetsRoot := gameDir + "/assets"
	assetsIndexName := ""
	if config.VersionJSON.AssetIndex != nil {
		assetsIndexName = config.VersionJSON.AssetIndex.ID
	}
	gameAssets := gameDir + "/assets"
	nativesDirectory := fmt.Sprintf("%s/versions/%s/%s-natives", gameDir, config.VersionID, config.VersionID)
	libraryDirectory := gameDir + "/libraries"

	tokenMap := [][2]string{
		{"${auth_player_name}", config.Username},
		{"${auth_uuid}", authUUID},
		{"${auth_access_token}", "0"},
		{"${auth_session}", "token:0:" + authUUID},
		{"${user_type}", "mojang"},
		{"${user_properties}", "{}"},
		{"${version_name}", config.VersionID},
		{"${game_directory}", gameDir},
		{"${assets_root}", assetsRoot},
		{"${assets_index_name}", assetsIndexName},
		{"${game_assets}", gameAssets},
		{"${natives_directory}", nativesDirectory},
		{"${classpath}", classpath},
		{"${launcher_name}", "mc-simple-launcher"},
		{"${launcher_version}", "1.0.0"},
		{"${library_directory}", libraryDirectory},
	}

	result := arg
	for _, token := range tokenMap {
		result = strings.ReplaceAll(result, token[0], token[1])
	}
	return result
}

// BuildLaunchCommand mirrors launch::build_launch_command.
func BuildLaunchCommand(config LaunchConfig) ([]string, error) {
	var cmd []string

	classpath, err := buildClasspath(config.VersionJSON, config.GameDir, config.VersionID)
	if err != nil {
		return nil, err
	}
	classpath = normalizePathSeparator(classpath)

	jvmArgs := buildJVMArgs(config.VersionJSON, config.MinMemory, config.MaxMemory)
	for i := range jvmArgs {
		jvmArgs[i] = resolveTokens(jvmArgs[i], config, classpath)
	}
	jvmArgs = stripClasspathArgs(jvmArgs)

	cmd = append(cmd, jvmArgs...)
	cmd = append(cmd, "-classpath", classpath)

	if config.VersionJSON.MainClass != nil {
		cmd = append(cmd, *config.VersionJSON.MainClass)
	}

	gameArgs := buildGameArgs(config.VersionJSON)
	for i := range gameArgs {
		gameArgs[i] = resolveTokens(gameArgs[i], config, classpath)
	}
	gameArgs = filterUnusedArgs(gameArgs)
	cmd = append(cmd, gameArgs...)

	return cmd, nil
}

func stripClasspathArgs(args []string) []string {
	var result []string
	for i := 0; i < len(args); i++ {
		trimmed := strings.TrimSpace(args[i])
		if trimmed == "-cp" || trimmed == "-classpath" {
			i++
			continue
		}
		if strings.HasPrefix(trimmed, "-cp=") || strings.HasPrefix(trimmed, "-classpath=") {
			continue
		}
		if strings.HasPrefix(trimmed, "-cp ") || strings.HasPrefix(trimmed, "-classpath ") {
			continue
		}
		result = append(result, args[i])
	}
	return result
}

func shouldSkipArg(arg string) bool {
	switch arg {
	case "--clientId", "--xuid", "--versionType", "--width", "--height",
		"--quickPlayPath", "--quickPlaySingleplayer", "--quickPlayMultiplayer",
		"--quickPlayRealms", "--demo":
		return true
	}
	return false
}

func filterUnusedArgs(args []string) []string {
	var result []string
	i := 0
	for i < len(args) {
		if shouldSkipArg(args[i]) {
			if args[i] == "--demo" {
				i++
			} else {
				i += 2
			}
		} else {
			result = append(result, args[i])
			i++
		}
	}
	return result
}

// resolveClientJarID finds the version directory that actually contains the
// Minecraft client JAR. External modded profiles (OptiFine, Forge, Fabric)
// usually do not ship a JAR of their own and rely on the parent vanilla JAR.
func resolveClientJarID(gameDir, versionID string, version VersionJSON) string {
	id := versionID
	current := &version
	visited := map[string]bool{}
	lastID := versionID
	for {
		if visited[id] {
			break
		}
		visited[id] = true
		lastID = id
		jarPath := filepath.Join(gameDir, "versions", id, id+".jar")
		if info, err := os.Stat(jarPath); err == nil && !info.IsDir() {
			return id
		}
		if current == nil || current.InheritsFrom == nil {
			break
		}
		parentID := strings.TrimSpace(*current.InheritsFrom)
		if parentID == "" || strings.HasPrefix(parentID, "http://") || strings.HasPrefix(parentID, "https://") {
			break
		}
		id = parentID
		parent, err := loadLocalVersionJSONFile(gameDir, parentID)
		if err != nil {
			current = nil
			continue
		}
		current = &parent
	}
	return lastID
}

func buildClasspath(version VersionJSON, gameDir, versionID string) (string, error) {
	jarID := resolveClientJarID(gameDir, versionID, version)
	paths := []string{
		fmt.Sprintf("%s/versions/%s/%s.jar", gameDir, jarID, jarID),
	}

	for _, library := range version.Libraries {
		if !IsLibraryAllowed(library) || library.Natives != nil {
			continue
		}
		if path, ok := LibraryPath(library); ok {
			paths = append(paths, fmt.Sprintf("%s/libraries/%s", gameDir, path))
		}
	}

	separator := ":"
	if runtime.GOOS == "windows" {
		separator = ";"
	}
	return strings.Join(paths, separator), nil
}

func buildJVMArgs(version VersionJSON, minMemory, maxMemory uint64) []string {
	args := []string{
		fmt.Sprintf("-Xmx%dM", maxMemory),
		fmt.Sprintf("-Xms%dM", minMemory),
	}
	versionArgs := GetJVMArguments(version)
	hasNativesPath := false
	for _, arg := range versionArgs {
		if strings.Contains(arg, "${natives_directory}") || strings.HasPrefix(arg, "-Djava.library.path") {
			hasNativesPath = true
			break
		}
	}
	if !hasNativesPath {
		// Legacy profiles (<= 1.12.2, old Forge/OptiFine) do not declare
		// -Djava.library.path themselves.
		args = append(args, "-Djava.library.path=${natives_directory}")
	}
	args = append(args, versionArgs...)
	return args
}

// PrepareNatives extracts the native libraries of the resolved version into
// the version natives directory. Versions installed by the official launcher
// or by third-party installers do not have this directory prepared, so it has
// to be created before launching them.
func PrepareNatives(gameDir, versionID string, version VersionJSON) error {
	nativesDir := filepath.Join(gameDir, "versions", versionID, versionID+"-natives")
	if err := os.MkdirAll(nativesDir, 0o755); err != nil {
		return IOError(err.Error())
	}

	arch := "32"
	if runtime.GOARCH == "amd64" || runtime.GOARCH == "arm64" {
		arch = "64"
	}
	currentOS := CurrentOS()

	for _, lib := range version.Libraries {
		if !IsLibraryAllowed(lib) || lib.Natives == nil || lib.Downloads == nil || lib.Downloads.Classifiers == nil {
			continue
		}
		classifier, ok := lib.Natives[currentOS]
		if !ok {
			continue
		}
		classifier = strings.ReplaceAll(classifier, "${arch}", arch)
		artifact, ok := lib.Downloads.Classifiers[classifier]
		if !ok || artifact.Path == "" {
			continue
		}
		zipPath := filepath.Join(gameDir, "libraries", filepath.FromSlash(artifact.Path))
		if _, err := os.Stat(zipPath); err != nil {
			// Missing native archive: the external installer may not have
			// downloaded it. Nothing to extract in that case.
			continue
		}
		if err := extractNative(zipPath, nativesDir, lib.Extract); err != nil {
			return err
		}
	}
	return nil
}

func buildGameArgs(version VersionJSON) []string {
	var args []string
	args = append(args, GetGameArguments(version)...)
	return args
}
