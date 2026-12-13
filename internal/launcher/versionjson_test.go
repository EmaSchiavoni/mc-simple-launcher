package launcher

import (
	"encoding/json"
	"testing"
)

func strptr(s string) *string { return &s }

func TestOfflineUUID(t *testing.T) {
	// UUID v3 in the DNS namespace, identical to Rust's Uuid::new_v3.
	if got := OfflineUUID("Steve"); got != "e9df5bd1-28bb-31c6-8eb0-4ad41f47d874" {
		t.Errorf("OfflineUUID(Steve) = %s", got)
	}
	if got := OfflineUUID("example.com"); got != "9073926b-929f-31c2-abc9-fad77ae3e8eb" {
		t.Errorf("OfflineUUID(example.com) = %s", got)
	}
}

func TestCompareVersions(t *testing.T) {
	tests := []struct {
		a, b string
		want int
	}{
		{"10.0.19045", "10.0", 1},
		{"10.0", "10.0.1", -1},
		{"10.0.19045", "10.0.19045", 0},
		{"10.0.2", "10.0.10", -1},
		{"10.0.19045.3803", "10.0.19045", 1},
		{"1.0-beta", "1.0", 0},
		{"abc", "def", 0},
		{"6.1.7601", "6.2", -1},
	}
	for _, tt := range tests {
		if got := compareVersions(tt.a, tt.b); got != tt.want {
			t.Errorf("compareVersions(%q, %q) = %d, want %d", tt.a, tt.b, got, tt.want)
		}
	}
}

func TestEvaluateRules(t *testing.T) {
	current := CurrentOS()
	other := "other-os"
	allowCurrent := Rule{Action: "allow", OS: &OSRule{Name: &current}}
	denyCurrent := Rule{Action: "deny", OS: &OSRule{Name: &current}}
	allowOther := Rule{Action: "allow", OS: &OSRule{Name: &other}}
	allowAll := Rule{Action: "allow"}

	tests := []struct {
		name  string
		rules []Rule
		want  bool
	}{
		{"empty rules are denied", []Rule{}, false},
		{"unmatched allow", []Rule{allowOther}, false},
		{"matching allow", []Rule{allowCurrent}, true},
		{"allow then deny", []Rule{allowCurrent, denyCurrent}, false},
		{"deny then allow", []Rule{denyCurrent, allowCurrent}, true},
		{"no os restriction", []Rule{allowAll}, true},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := evaluateRules(tt.rules); got != tt.want {
				t.Errorf("evaluateRules() = %v, want %v", got, tt.want)
			}
		})
	}
}

func TestIsLibraryAllowed(t *testing.T) {
	if !IsLibraryAllowed(Library{Name: "no-rules"}) {
		t.Error("library without rules should be allowed")
	}
	if IsLibraryAllowed(Library{Name: "empty-rules", Rules: []Rule{}}) {
		t.Error("library with empty rules should not be allowed")
	}
	if !IsLibraryAllowed(Library{Name: "allow", Rules: []Rule{{Action: "allow"}}}) {
		t.Error("library with allow rule should be allowed")
	}
}

func TestResolveInheritance(t *testing.T) {
	baseMain := "base.Main"
	parentMain := "parent.Main"
	base := VersionJSON{
		ID:        "base",
		MainClass: &baseMain,
		Libraries: []Library{{Name: "shared"}, {Name: "base-only"}},
	}
	parent := VersionJSON{
		ID:        "parent",
		MainClass: &parentMain,
		Libraries: []Library{{Name: "shared"}, {Name: "parent-only"}},
	}

	merged := ResolveInheritance(base, parent)

	if merged.ID != "base" {
		t.Errorf("id = %q, want base", merged.ID)
	}
	if merged.MainClass == nil || *merged.MainClass != "base.Main" {
		t.Errorf("main class should not be overwritten")
	}
	names := make([]string, len(merged.Libraries))
	for i, lib := range merged.Libraries {
		names[i] = lib.Name
	}
	want := []string{"shared", "base-only", "parent-only"}
	if len(names) != len(want) {
		t.Fatalf("libraries = %v, want %v", names, want)
	}
	for i := range want {
		if names[i] != want[i] {
			t.Errorf("libraries = %v, want %v", names, want)
			break
		}
	}

	emptyBase := VersionJSON{ID: "base"}
	merged = ResolveInheritance(emptyBase, parent)
	if merged.MainClass == nil || *merged.MainClass != "parent.Main" {
		t.Errorf("main class should be inherited from parent")
	}
}

func TestVersionJSONFieldNamesAndRoundTrip(t *testing.T) {
	sample := `{
		"id": "1.20.1",
		"inheritsFrom": "parent-url",
		"mainClass": "net.minecraft.client.main.Main",
		"arguments": {
			"game": ["--username", "${auth_player_name}", {"rules": [{"action": "allow", "os": {"name": "windows"}}], "value": ["--width", "854"]}],
			"jvm": [{"rules": [{"action": "allow", "os": {"name": "osx"}}], "value": "-XstartOnFirstThread"}]
		},
		"libraries": [{"name": "a:b:1.0", "rules": [{"action": "allow"}], "downloads": {"artifact": {"path": "a/b/1.0/b-1.0.jar", "url": "https://example.com/b.jar"}}}],
		"assetIndex": {"id": "5", "url": "https://example.com/assets.json", "totalSize": 123},
		"releaseTime": "2023-06-12T12:00:00+00:00",
		"minimumLauncherVersion": 18
	}`

	var version VersionJSON
	if err := json.Unmarshal([]byte(sample), &version); err != nil {
		t.Fatalf("unmarshal: %v", err)
	}
	if version.InheritsFrom == nil || *version.InheritsFrom != "parent-url" {
		t.Errorf("inheritsFrom not parsed")
	}
	if version.AssetIndex == nil || version.AssetIndex.TotalSize == nil || *version.AssetIndex.TotalSize != 123 {
		t.Errorf("assetIndex not parsed")
	}
	if version.Arguments == nil || len(version.Arguments.Game) != 3 {
		t.Fatalf("game arguments not parsed")
	}
	if version.Arguments.Game[2].Object == nil || version.Arguments.Game[2].Object.Value.Array[1] != "854" {
		t.Errorf("object argument not parsed: %+v", version.Arguments.Game[2])
	}
	if version.Arguments.DefaultUserJVM == nil || len(version.Arguments.DefaultUserJVM) != 0 {
		t.Errorf("missing arguments vectors should be normalized to []")
	}

	encoded, err := json.Marshal(version)
	if err != nil {
		t.Fatalf("marshal: %v", err)
	}
	var asMap map[string]any
	if err := json.Unmarshal(encoded, &asMap); err != nil {
		t.Fatalf("unmarshal map: %v", err)
	}
	for _, key := range []string{"inheritsFrom", "mainClass", "minecraftArguments", "arguments", "libraries", "assetIndex", "downloads", "logging", "releaseTime", "minimumLauncherVersion"} {
		if _, ok := asMap[key]; !ok {
			t.Errorf("serialized version is missing key %q: %s", key, encoded)
		}
	}
	if _, ok := asMap["inherits_from"]; ok {
		t.Errorf("serialized version must not use snake_case keys: %s", encoded)
	}
	libs, ok := asMap["libraries"].([]any)
	if !ok || len(libs) != 1 {
		t.Errorf("libraries should serialize as an array: %s", encoded)
	}
	args := asMap["arguments"].(map[string]any)
	if _, ok := args["default_user_jvm"].([]any); !ok {
		t.Errorf("default_user_jvm should serialize as an array: %s", encoded)
	}
}

func TestArgValueMarshaling(t *testing.T) {
	var plain ArgValue
	if err := json.Unmarshal([]byte(`"hello"`), &plain); err != nil {
		t.Fatal(err)
	}
	data, _ := json.Marshal(plain)
	if string(data) != `"hello"` {
		t.Errorf("string arg = %s", data)
	}

	var object ArgValue
	if err := json.Unmarshal([]byte(`{"value":"x"}`), &object); err != nil {
		t.Fatal(err)
	}
	data, _ = json.Marshal(object)
	if string(data) != `{"rules":null,"value":"x"}` {
		t.Errorf("object arg = %s", data)
	}

	var array ArgValue
	if err := json.Unmarshal([]byte(`{"rules":[{"action":"allow"}],"value":["a","b"]}`), &array); err != nil {
		t.Fatal(err)
	}
	data, _ = json.Marshal(array)
	if string(data) != `{"rules":[{"action":"allow","os":null}],"value":["a","b"]}` {
		t.Errorf("array arg = %s", data)
	}
}

func TestGetJVMAndGameArguments(t *testing.T) {
	version := VersionJSON{
		Arguments: &Arguments{
			JVM: []ArgValue{
				{String: strptr("-Dplain=1")},
				{Object: &ArgObject{Rules: []Rule{{Action: "allow"}}, Value: ArgValueValue{String: strptr("-Dallowed=1")}}},
				{Object: &ArgObject{Rules: []Rule{{Action: "deny"}}, Value: ArgValueValue{String: strptr("-Ddenied=1")}}},
			},
			DefaultUserJVM: []ArgValue{{String: strptr("-Ddefault-user=1")}},
			Game:           []ArgValue{{String: strptr("--game")}},
		},
	}

	jvm := GetJVMArguments(version)
	wantJVM := []string{"-Dplain=1", "-Dallowed=1", "-Ddefault-user=1"}
	if len(jvm) != len(wantJVM) {
		t.Fatalf("jvm args = %v, want %v", jvm, wantJVM)
	}
	for i := range wantJVM {
		if jvm[i] != wantJVM[i] {
			t.Errorf("jvm args = %v, want %v", jvm, wantJVM)
			break
		}
	}

	game := GetGameArguments(version)
	if len(game) != 1 || game[0] != "--game" {
		t.Errorf("game args = %v", game)
	}
}
