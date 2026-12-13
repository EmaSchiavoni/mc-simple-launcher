package launcher

import (
	"encoding/json"
	"testing"
)

func TestSettingsJSONShape(t *testing.T) {
	encoded, err := json.Marshal(DefaultSettings())
	if err != nil {
		t.Fatal(err)
	}
	want := `{"java_path":null,"game_dir":null,"min_memory":null,"max_memory":null,"theme":null,"username":null,"selected_version":null,"selected_version_url":null}`
	if string(encoded) != want {
		t.Errorf("settings JSON = %s, want %s", encoded, want)
	}

	settings := Settings{
		JavaPath:        strptr("C:\\Java\\bin\\javaw.exe"),
		MinMemory:       ptrUint64(1024),
		SelectedVersion: strptr("1.20.1"),
	}
	encoded, err = json.Marshal(settings)
	if err != nil {
		t.Fatal(err)
	}
	var decoded map[string]any
	if err := json.Unmarshal(encoded, &decoded); err != nil {
		t.Fatal(err)
	}
	if decoded["java_path"] != "C:\\Java\\bin\\javaw.exe" {
		t.Errorf("java_path = %v", decoded["java_path"])
	}
	if decoded["min_memory"].(float64) != 1024 {
		t.Errorf("min_memory = %v", decoded["min_memory"])
	}
	if decoded["game_dir"] != nil {
		t.Errorf("game_dir = %v, want null", decoded["game_dir"])
	}

	// Old Rust-written settings.json must still deserialize.
	var legacy Settings
	legacyJSON := `{"java_path":"C:\\Java\\bin\\javaw.exe","game_dir":null,"min_memory":2048,"max_memory":4096,"theme":"dark","username":"Steve","selected_version":"1.20.1","selected_version_url":null}`
	if err := json.Unmarshal([]byte(legacyJSON), &legacy); err != nil {
		t.Fatal(err)
	}
	if legacy.JavaPath == nil || *legacy.JavaPath != "C:\\Java\\bin\\javaw.exe" {
		t.Errorf("legacy java_path not parsed")
	}
	if legacy.MaxMemory == nil || *legacy.MaxMemory != 4096 {
		t.Errorf("legacy max_memory not parsed")
	}
}

func ptrUint64(v uint64) *uint64 { return &v }
