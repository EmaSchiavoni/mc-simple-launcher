package launcher

import (
	"fmt"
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
		{"${user_type}", "mojang"},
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

func buildClasspath(version VersionJSON, gameDir, versionID string) (string, error) {
	paths := []string{
		fmt.Sprintf("%s/versions/%s/%s.jar", gameDir, versionID, versionID),
	}

	for _, library := range version.Libraries {
		if IsLibraryAllowed(library) {
			if library.Downloads != nil && library.Downloads.Artifact != nil {
				paths = append(paths, fmt.Sprintf("%s/libraries/%s", gameDir, library.Downloads.Artifact.Path))
			}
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
	args = append(args, GetJVMArguments(version)...)
	return args
}

func buildGameArgs(version VersionJSON) []string {
	var args []string
	args = append(args, GetGameArguments(version)...)
	return args
}
