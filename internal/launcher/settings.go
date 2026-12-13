package launcher

// Settings mirrors the Rust LauncherSettings struct. Optional fields are
// pointers so they serialize as null (like Option<T> did) instead of being
// omitted.
type Settings struct {
	JavaPath           *string `json:"java_path"`
	GameDir            *string `json:"game_dir"`
	MinMemory          *uint64 `json:"min_memory"`
	MaxMemory          *uint64 `json:"max_memory"`
	Theme              *string `json:"theme"`
	Username           *string `json:"username"`
	SelectedVersion    *string `json:"selected_version"`
	SelectedVersionURL *string `json:"selected_version_url"`
}

// DefaultSettings matches LauncherSettings::default(): every field is None.
func DefaultSettings() Settings {
	return Settings{}
}
