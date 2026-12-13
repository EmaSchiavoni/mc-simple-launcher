package launcher

import (
	"encoding/json"
	"fmt"
)

// Error is the Go equivalent of the Rust LauncherError enum.
//
// The Rust enum was serialized by serde using its default externally tagged
// representation, which is what the frontend received on a rejected invoke:
//
//	{ "JavaNotFound": "..." }
//	{ "VersionJsonNotFound": ["path", "..."] }
//
// The JSON representation is kept identical so the frontend keeps displaying
// exactly the same error text as before the migration.
type Error struct {
	Variant string
	Args    []string
}

// Error implements the error interface. It returns the same JSON payload the
// Tauri backend used to send, so errorToString() in the frontend is unchanged.
func (e *Error) Error() string {
	data, err := json.Marshal(e)
	if err != nil {
		return e.Variant
	}
	return string(data)
}

// MarshalJSON reproduces serde's externally tagged enum representation.
func (e *Error) MarshalJSON() ([]byte, error) {
	if len(e.Args) == 1 {
		return json.Marshal(map[string]string{e.Variant: e.Args[0]})
	}
	return json.Marshal(map[string][]string{e.Variant: e.Args})
}

// Display returns the human readable message the Rust Display implementation
// produced. It is only used for logging; the frontend receives Error().
func (e *Error) Display() string {
	if len(e.Args) == 0 {
		return e.Variant
	}
	switch e.Variant {
	case "JavaNotFound":
		return fmt.Sprintf("Java not found: %s", e.Args[0])
	case "GameDirNotFound":
		return fmt.Sprintf("Game directory not found: %s", e.Args[0])
	case "Network":
		return fmt.Sprintf("Network error: %s", e.Args[0])
	case "Io":
		return fmt.Sprintf("IO error: %s", e.Args[0])
	case "VersionNotFound":
		return fmt.Sprintf("Version not found: %s", e.Args[0])
	case "InstallFailed":
		return fmt.Sprintf("Installation failed: %s", e.Args[0])
	case "LaunchFailed":
		return fmt.Sprintf("Launch failed: %s", e.Args[0])
	case "Settings":
		return fmt.Sprintf("Settings error: %s", e.Args[0])
	}
	if e.Variant == "VersionJsonNotFound" && len(e.Args) >= 2 {
		return fmt.Sprintf("Version JSON not found at %s: %s", e.Args[0], e.Args[1])
	}
	return e.Args[0]
}

func newError(variant string, args ...string) *Error {
	return &Error{Variant: variant, Args: args}
}

func JavaNotFound(message string) *Error    { return newError("JavaNotFound", message) }
func GameDirNotFound(message string) *Error { return newError("GameDirNotFound", message) }
func NetworkError(message string) *Error    { return newError("Network", message) }
func IOError(message string) *Error         { return newError("Io", message) }
func VersionNotFound(message string) *Error { return newError("VersionNotFound", message) }
func VersionJSONNotFound(path, message string) *Error {
	return newError("VersionJsonNotFound", path, message)
}
func InstallFailed(message string) *Error { return newError("InstallFailed", message) }
func LaunchFailed(message string) *Error  { return newError("LaunchFailed", message) }
func SettingsError(message string) *Error { return newError("Settings", message) }
