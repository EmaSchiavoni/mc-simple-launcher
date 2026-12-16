package launcher

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"

	"github.com/google/uuid"
)

// OfflineUUID mirrors version_json::offline_uuid: UUID v3 (MD5) of the
// username in the DNS namespace.
func OfflineUUID(username string) string {
	return uuid.NewMD5(uuid.NameSpaceDNS, []byte(username)).String()
}

// VersionJSON mirrors the Rust VersionJson struct. The JSON tags follow the
// serde configuration (camelCase at the top level) exactly.
type VersionJSON struct {
	ID                     string            `json:"id"`
	InheritsFrom           *string           `json:"inheritsFrom"`
	MainClass              *string           `json:"mainClass"`
	MinecraftArguments     *string           `json:"minecraftArguments"`
	Arguments              *Arguments        `json:"arguments"`
	Libraries              []Library         `json:"libraries"`
	AssetIndex             *AssetIndex       `json:"assetIndex"`
	Downloads              *VersionDownloads `json:"downloads"`
	Logging                *LoggingConfig    `json:"logging"`
	ReleaseTime            *string           `json:"releaseTime"`
	MinimumLauncherVersion *int32            `json:"minimumLauncherVersion"`
}

// Arguments mirrors the Rust Arguments struct.
type Arguments struct {
	Game           []ArgValue `json:"game"`
	JVM            []ArgValue `json:"jvm"`
	DefaultUserJVM []ArgValue `json:"default_user_jvm"`
}

// ArgValue is the untagged Rust enum: either a plain string or an object
// with rules and a value.
type ArgValue struct {
	String *string
	Object *ArgObject
}

// ArgObject is the object variant of ArgValue.
type ArgObject struct {
	Rules []Rule        `json:"rules"`
	Value ArgValueValue `json:"value"`
}

func (a *ArgValue) UnmarshalJSON(data []byte) error {
	if bytes.Equal(bytes.TrimSpace(data), []byte("null")) {
		return fmt.Errorf("invalid arg value: null")
	}
	var s string
	if err := json.Unmarshal(data, &s); err == nil {
		a.String = &s
		a.Object = nil
		return nil
	}
	var obj ArgObject
	if err := json.Unmarshal(data, &obj); err != nil {
		return err
	}
	a.String = nil
	a.Object = &obj
	return nil
}

func (a ArgValue) MarshalJSON() ([]byte, error) {
	if a.String != nil {
		return json.Marshal(*a.String)
	}
	if a.Object != nil {
		return json.Marshal(a.Object)
	}
	return []byte("null"), nil
}

// ArgValueValue is the untagged Rust enum: string or string array.
type ArgValueValue struct {
	String *string
	Array  []string
}

func (a *ArgValueValue) UnmarshalJSON(data []byte) error {
	if bytes.Equal(bytes.TrimSpace(data), []byte("null")) {
		return fmt.Errorf("invalid arg value value: null")
	}
	var s string
	if err := json.Unmarshal(data, &s); err == nil {
		a.String = &s
		a.Array = nil
		return nil
	}
	var arr []string
	if err := json.Unmarshal(data, &arr); err != nil {
		return err
	}
	a.String = nil
	a.Array = arr
	return nil
}

func (a ArgValueValue) MarshalJSON() ([]byte, error) {
	if a.String != nil {
		return json.Marshal(*a.String)
	}
	return json.Marshal(a.Array)
}

// Rule mirrors the Rust Rule struct.
type Rule struct {
	Action string  `json:"action"`
	OS     *OSRule `json:"os"`
}

// OSRule mirrors the Rust OsRule struct.
type OSRule struct {
	Name    *string `json:"name"`
	Arch    *string `json:"arch"`
	Version *string `json:"version"`
}

// Library mirrors the Rust Library struct.
type Library struct {
	Name      string            `json:"name"`
	Downloads *LibraryDownloads `json:"downloads"`
	Rules     []Rule            `json:"rules"`
	Natives   map[string]string `json:"natives"`
	Extract   *ExtractRules     `json:"extract"`
}

// LibraryDownloads mirrors the Rust LibraryDownloads struct.
type LibraryDownloads struct {
	Artifact    *LibraryArtifact           `json:"artifact"`
	Classifiers map[string]LibraryArtifact `json:"classifiers"`
}

// LibraryArtifact mirrors the Rust LibraryArtifact struct.
type LibraryArtifact struct {
	Path string  `json:"path"`
	URL  string  `json:"url"`
	SHA1 *string `json:"sha1"`
	Size *uint64 `json:"size"`
}

// ExtractRules mirrors the Rust ExtractRules struct.
type ExtractRules struct {
	Exclude []string `json:"exclude"`
}

// AssetIndex mirrors the Rust AssetIndex struct (camelCase).
type AssetIndex struct {
	ID        string  `json:"id"`
	URL       string  `json:"url"`
	TotalSize *uint64 `json:"totalSize"`
}

// VersionDownloads mirrors the Rust VersionDownloads struct (camelCase).
type VersionDownloads struct {
	Client *VersionDownload `json:"client"`
	Server *VersionDownload `json:"server"`
}

// VersionDownload mirrors the Rust VersionDownload struct (camelCase).
type VersionDownload struct {
	URL  string  `json:"url"`
	SHA1 *string `json:"sha1"`
	Size *uint64 `json:"size"`
}

// LoggingConfig mirrors the Rust LoggingConfig struct (camelCase).
type LoggingConfig struct {
	Client *LoggingConfigEntry `json:"client"`
}

// LoggingConfigEntry mirrors the Rust LoggingConfigEntry struct (camelCase).
type LoggingConfigEntry struct {
	File     LoggingFile `json:"file"`
	Argument string      `json:"argument"`
	Type     *string     `json:"type"`
}

// LoggingFile mirrors the Rust LoggingFile struct (camelCase).
type LoggingFile struct {
	ID   string  `json:"id"`
	URL  string  `json:"url"`
	SHA1 *string `json:"sha1"`
	Size *uint64 `json:"size"`
}

// UnmarshalJSON decodes a version JSON and normalizes plain Vec<T> fields,
// matching serde's behaviour (a missing Vec is an empty Vec, not null).
func (v *VersionJSON) UnmarshalJSON(data []byte) error {
	type versionJSONAlias VersionJSON
	var alias versionJSONAlias
	if err := json.Unmarshal(data, &alias); err != nil {
		return err
	}
	*v = VersionJSON(alias)
	v.normalize()
	return nil
}

// normalize turns nil slices into empty slices for the fields the Rust
// structs declared as plain Vec<T>, so the serialized JSON stays identical
// to the old backend (serde always wrote [] for those).
func (v *VersionJSON) normalize() {
	if v.Libraries == nil {
		v.Libraries = []Library{}
	}
	if v.Arguments != nil {
		if v.Arguments.Game == nil {
			v.Arguments.Game = []ArgValue{}
		}
		if v.Arguments.JVM == nil {
			v.Arguments.JVM = []ArgValue{}
		}
		if v.Arguments.DefaultUserJVM == nil {
			v.Arguments.DefaultUserJVM = []ArgValue{}
		}
	}
}

// CurrentOS mirrors version_json::current_os.
func CurrentOS() string {
	switch runtime.GOOS {
	case "windows":
		return "windows"
	case "darwin":
		return "osx"
	case "linux":
		return "linux"
	default:
		return runtime.GOOS
	}
}

// CurrentArch mirrors version_json::current_arch. The Rust code mapped both
// x86_64 and x86 to "x86" and aarch64 to "arm64".
func CurrentArch() string {
	switch runtime.GOARCH {
	case "amd64", "386":
		return "x86"
	case "arm64":
		return "arm64"
	default:
		return runtime.GOARCH
	}
}

// FetchVersionJSON mirrors version_json::fetch_version_json. Like the Rust
// implementation it does not check the HTTP status code.
func FetchVersionJSON(url string) (VersionJSON, error) {
	resp, err := http.Get(url)
	if err != nil {
		return VersionJSON{}, NetworkError(err.Error())
	}
	defer resp.Body.Close()

	var version VersionJSON
	if err := json.NewDecoder(resp.Body).Decode(&version); err != nil {
		return VersionJSON{}, NetworkError(err.Error())
	}
	version.normalize()
	return version, nil
}

func versionJSONPath(gameDir, versionID string) string {
	return filepath.Join(gameDir, "versions", versionID, versionID+".json")
}

func loadLocalVersionJSONFile(gameDir, versionID string) (VersionJSON, error) {
	path := versionJSONPath(gameDir, versionID)
	content, err := os.ReadFile(path)
	if err != nil {
		return VersionJSON{}, VersionJSONNotFound(path, err.Error())
	}
	var version VersionJSON
	if err := json.Unmarshal(content, &version); err != nil {
		return VersionJSON{}, VersionJSONNotFound(path, err.Error())
	}
	version.normalize()
	return version, nil
}

// LoadLocalVersionJSON loads a version installed in the game directory and
// resolves its inheritance chain. Externally installed modded versions
// (OptiFine, Forge, Fabric, Quilt...) only carry their own overrides and use
// inheritsFrom to point at the vanilla version, so the parent JSON has to be
// merged in before launching or inspecting the version.
func LoadLocalVersionJSON(gameDir, versionID string) (VersionJSON, error) {
	return loadLocalVersionResolved(gameDir, versionID, map[string]bool{})
}

func loadLocalVersionResolved(gameDir, versionID string, visiting map[string]bool) (VersionJSON, error) {
	if visiting[versionID] {
		return VersionJSON{}, VersionJSONNotFound(versionJSONPath(gameDir, versionID), "circular version inheritance")
	}
	visiting[versionID] = true
	defer delete(visiting, versionID)

	version, err := loadLocalVersionJSONFile(gameDir, versionID)
	if err != nil {
		return VersionJSON{}, err
	}
	if version.InheritsFrom == nil || strings.TrimSpace(*version.InheritsFrom) == "" {
		return version, nil
	}

	parentID := strings.TrimSpace(*version.InheritsFrom)
	var parent VersionJSON
	if strings.HasPrefix(parentID, "http://") || strings.HasPrefix(parentID, "https://") {
		parent, err = FetchVersionJSON(parentID)
	} else if _, statErr := os.Stat(versionJSONPath(gameDir, parentID)); statErr == nil {
		parent, err = loadLocalVersionResolved(gameDir, parentID, visiting)
	} else {
		parent, err = fetchVersionJSONByID(parentID)
	}
	if err != nil {
		return VersionJSON{}, err
	}
	return ResolveInheritance(version, parent), nil
}

const versionManifestURL = "https://piston-meta.mojang.com/mc/game/version_manifest_v2.json"

type versionManifest struct {
	Versions []struct {
		ID  string `json:"id"`
		URL string `json:"url"`
	} `json:"versions"`
}

// fetchVersionJSONByID is a fallback for parents whose local JSON is missing:
// look the version ID up in Mojang's manifest and fetch its JSON.
func fetchVersionJSONByID(versionID string) (VersionJSON, error) {
	resp, err := http.Get(versionManifestURL)
	if err != nil {
		return VersionJSON{}, NetworkError(err.Error())
	}
	defer resp.Body.Close()

	var manifest versionManifest
	if err := json.NewDecoder(resp.Body).Decode(&manifest); err != nil {
		return VersionJSON{}, NetworkError(err.Error())
	}
	for _, entry := range manifest.Versions {
		if entry.ID == versionID {
			return FetchVersionJSON(entry.URL)
		}
	}
	return VersionJSON{}, VersionJSONNotFound(versionID, "parent version not found in Mojang manifest")
}

func appendArgValues(a, b []ArgValue) []ArgValue {
	result := make([]ArgValue, 0, len(a)+len(b))
	result = append(result, a...)
	result = append(result, b...)
	return result
}

// ResolveInheritance mirrors version_json::resolve_inheritance.
func ResolveInheritance(base, parent VersionJSON) VersionJSON {
	merged := base
	if merged.MainClass == nil {
		merged.MainClass = parent.MainClass
	}
	if merged.MinecraftArguments == nil {
		merged.MinecraftArguments = parent.MinecraftArguments
	}
	if merged.Arguments == nil {
		merged.Arguments = parent.Arguments
	} else if parent.Arguments != nil {
		// Modded versions (Fabric, Forge, OptiFine) add their own game/JVM
		// arguments on top of the vanilla ones; keep both.
		merged.Arguments = &Arguments{
			Game:           appendArgValues(parent.Arguments.Game, merged.Arguments.Game),
			JVM:            appendArgValues(parent.Arguments.JVM, merged.Arguments.JVM),
			DefaultUserJVM: appendArgValues(parent.Arguments.DefaultUserJVM, merged.Arguments.DefaultUserJVM),
		}
	}
	if merged.AssetIndex == nil {
		merged.AssetIndex = parent.AssetIndex
	}
	if merged.Downloads == nil || (merged.Downloads.Client == nil && merged.Downloads.Server == nil) {
		merged.Downloads = parent.Downloads
	}
	if merged.Logging == nil || merged.Logging.Client == nil {
		merged.Logging = parent.Logging
	}
	for _, parentLib := range parent.Libraries {
		found := false
		for _, lib := range merged.Libraries {
			if lib.Name == parentLib.Name {
				found = true
				break
			}
		}
		if !found {
			merged.Libraries = append(merged.Libraries, parentLib)
		}
	}
	return merged
}

func evaluateRules(rules []Rule) bool {
	allowed := false
	for _, rule := range rules {
		matchesOS := true
		if rule.OS != nil {
			osRule := rule.OS
			nameMatch := osRule.Name == nil || *osRule.Name == CurrentOS()
			archMatch := osRule.Arch == nil || *osRule.Arch == CurrentArch()
			versionMatch := osRule.Version == nil || isOSVersionMatch(*osRule.Version)
			matchesOS = nameMatch && archMatch && versionMatch
		}
		if matchesOS {
			allowed = rule.Action == "allow"
		}
	}
	return allowed
}

func getOSVersion() string {
	if runtime.GOOS == "windows" {
		if output, err := execCommandOutput("cmd", "/C", "ver"); err == nil {
			if s := string(output); isUTF8(s) {
				trimmed := strings.TrimSpace(s)
				if start := strings.Index(trimmed, "["); start >= 0 {
					if end := strings.Index(trimmed[start:], "]"); end >= 0 {
						return trimmed[start+1 : start+end]
					}
				}
			}
		}
	}
	if output, err := execCommandOutput("uname", "-r"); err == nil {
		if s := string(output); isUTF8(s) {
			return strings.TrimSpace(s)
		}
	}
	return ""
}

func isOSVersionMatch(ruleVersion string) bool {
	version := getOSVersion()
	if version == "" {
		return true
	}

	if rest, ok := strings.CutPrefix(ruleVersion, ">="); ok {
		return compareVersions(version, rest) != -1
	}
	if rest, ok := strings.CutPrefix(ruleVersion, ">"); ok {
		return compareVersions(version, rest) == 1
	}
	if rest, ok := strings.CutPrefix(ruleVersion, "<="); ok {
		return compareVersions(version, rest) != 1
	}
	if rest, ok := strings.CutPrefix(ruleVersion, "<"); ok {
		return compareVersions(version, rest) == -1
	}
	if rest, ok := strings.CutPrefix(ruleVersion, "="); ok {
		return version == rest
	}
	return version == ruleVersion
}

// compareVersions returns -1, 0 or 1 like std::cmp::Ordering.
func compareVersions(a, b string) int {
	parse := func(s string) []uint64 {
		var parts []uint64
		for _, part := range strings.Split(s, ".") {
			digits := part
			if idx := strings.IndexFunc(part, func(r rune) bool {
				return r < '0' || r > '9'
			}); idx >= 0 {
				digits = part[:idx]
			}
			if value, err := strconv.ParseUint(digits, 10, 64); err == nil {
				parts = append(parts, value)
			}
		}
		return parts
	}

	aParts := parse(a)
	bParts := parse(b)
	for i := 0; i < len(aParts) && i < len(bParts); i++ {
		if aParts[i] < bParts[i] {
			return -1
		}
		if aParts[i] > bParts[i] {
			return 1
		}
	}
	if len(aParts) < len(bParts) {
		return -1
	}
	if len(aParts) > len(bParts) {
		return 1
	}
	return 0
}

// IsLibraryAllowed mirrors version_json::is_library_allowed.
func IsLibraryAllowed(lib Library) bool {
	if lib.Rules == nil {
		return true
	}
	return evaluateRules(lib.Rules)
}

// IsArgAllowed mirrors version_json::is_arg_allowed.
func IsArgAllowed(rules []Rule) bool {
	if rules == nil {
		return true
	}
	return evaluateRules(rules)
}

// MavenLibraryPath derives the relative path of a library from its Maven
// coordinates ("group:artifact:version[:classifier][@ext]"). External mod
// loaders (Forge, Fabric, OptiFine, Quilt) usually list libraries without a
// "downloads" block, relying on the standard Maven repository layout instead.
func MavenLibraryPath(name string) (string, bool) {
	ext := "jar"
	coordinate := name
	if at := strings.LastIndex(coordinate, "@"); at >= 0 {
		ext = coordinate[at+1:]
		coordinate = coordinate[:at]
	}
	if ext == "" {
		ext = "jar"
	}
	parts := strings.Split(coordinate, ":")
	if len(parts) < 3 {
		return "", false
	}
	group := parts[0]
	artifact := parts[1]
	version := parts[2]
	if group == "" || artifact == "" || version == "" {
		return "", false
	}
	classifier := ""
	if len(parts) > 3 {
		classifier = parts[3]
	}
	filename := artifact + "-" + version
	if classifier != "" {
		filename += "-" + classifier
	}
	filename += "." + ext
	return strings.ReplaceAll(group, ".", "/") + "/" + artifact + "/" + version + "/" + filename, true
}

// LibraryPath returns the relative path of a library inside the libraries
// directory, using the artifact path when present or deriving it from the
// Maven coordinates otherwise.
func LibraryPath(lib Library) (string, bool) {
	if lib.Downloads != nil && lib.Downloads.Artifact != nil && lib.Downloads.Artifact.Path != "" {
		return lib.Downloads.Artifact.Path, true
	}
	return MavenLibraryPath(lib.Name)
}

// GetClasspath mirrors version_json::get_classpath.
func GetClasspath(libraries []Library) []string {
	var classpath []string
	for _, lib := range libraries {
		if !IsLibraryAllowed(lib) {
			continue
		}
		if lib.Natives != nil {
			continue
		}
		if path, ok := LibraryPath(lib); ok {
			classpath = append(classpath, path)
		}
	}
	return classpath
}

// GetFullClasspath mirrors version_json::get_full_classpath.
func GetFullClasspath(libraries []Library, versionID, gameDir string) []string {
	classpath := []string{
		fmt.Sprintf("%s/versions/%s/%s.jar", gameDir, versionID, versionID),
	}
	classpath = append(classpath, GetClasspath(libraries)...)
	return classpath
}

func argValues(args []ArgValue) []string {
	var result []string
	for _, arg := range args {
		if arg.String != nil {
			result = append(result, *arg.String)
			continue
		}
		if arg.Object == nil {
			continue
		}
		if !IsArgAllowed(arg.Object.Rules) {
			continue
		}
		if arg.Object.Value.String != nil {
			result = append(result, *arg.Object.Value.String)
		} else {
			result = append(result, arg.Object.Value.Array...)
		}
	}
	return result
}

// GetJVMArguments mirrors version_json::get_jvm_arguments.
func GetJVMArguments(version VersionJSON) []string {
	var args []string
	if version.Arguments != nil {
		args = append(args, argValues(version.Arguments.JVM)...)
		args = append(args, argValues(version.Arguments.DefaultUserJVM)...)
	}
	return args
}

// GetGameArguments mirrors version_json::get_game_arguments. Legacy versions
// (<= 1.12.2) and old Forge/OptiFine profiles use minecraftArguments instead
// of the newer arguments object.
func GetGameArguments(version VersionJSON) []string {
	var args []string
	if version.Arguments != nil {
		args = append(args, argValues(version.Arguments.Game)...)
	}
	if len(args) == 0 && version.MinecraftArguments != nil {
		args = strings.Fields(*version.MinecraftArguments)
	}
	return args
}
