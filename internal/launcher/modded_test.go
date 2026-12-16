package launcher

import (
	"archive/zip"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func writeVersionJSON(t *testing.T, gameDir, id, content string) {
	t.Helper()
	dir := filepath.Join(gameDir, "versions", id)
	if err := os.MkdirAll(dir, 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir, id+".json"), []byte(content), 0o644); err != nil {
		t.Fatal(err)
	}
}

func TestMavenLibraryPath(t *testing.T) {
	tests := []struct {
		name string
		want string
		ok   bool
	}{
		{"net.fabricmc:fabric-loader:0.15.11", "net/fabricmc/fabric-loader/0.15.11/fabric-loader-0.15.11.jar", true},
		{"net.fabricmc:intermediary:1.20.1", "net/fabricmc/intermediary/1.20.1/intermediary-1.20.1.jar", true},
		{"net.minecraftforge:forge:1.12.2-14.23.5.2859", "net/minecraftforge/forge/1.12.2-14.23.5.2859/forge-1.12.2-14.23.5.2859.jar", true},
		{"optifine:OptiFine:1.20.1_HD_U_I6", "optifine/OptiFine/1.20.1_HD_U_I6/OptiFine-1.20.1_HD_U_I6.jar", true},
		{"org.lwjgl:lwjgl:3.3.1:natives-windows", "org/lwjgl/lwjgl/3.3.1/lwjgl-3.3.1-natives-windows.jar", true},
		{"example:lib:1.0@zip", "example/lib/1.0/lib-1.0.zip", true},
		{"invalid", "", false},
	}
	for _, tt := range tests {
		got, ok := MavenLibraryPath(tt.name)
		if ok != tt.ok || got != tt.want {
			t.Errorf("MavenLibraryPath(%q) = (%q, %v), want (%q, %v)", tt.name, got, ok, tt.want, tt.ok)
		}
	}
}

func TestResolveInheritanceMergesArguments(t *testing.T) {
	baseMain := "fabric.Main"
	parent := VersionJSON{
		ID:        "1.20.1",
		MainClass: strptr("net.minecraft.client.main.Main"),
		AssetIndex: &AssetIndex{ID: "5"},
		Arguments: &Arguments{
			Game: []ArgValue{{String: strptr("--username")}},
			JVM:  []ArgValue{{String: strptr("-Djava.library.path=${natives_directory}")}},
		},
		Libraries: []Library{{Name: "parent:lib:1.0"}},
		Logging:   &LoggingConfig{Client: &LoggingConfigEntry{Argument: "-Dlog4j.configurationFile=${path}"}},
	}
	base := VersionJSON{
		ID:           "modded",
		InheritsFrom: strptr("1.20.1"),
		MainClass:    &baseMain,
		Arguments: &Arguments{
			Game: []ArgValue{{String: strptr("--tweakClass")}},
			JVM:  []ArgValue{{String: strptr("-Dmodded=true")}},
		},
		Libraries: []Library{{Name: "mod:loader:2.0"}},
		Logging:   &LoggingConfig{},
	}

	merged := ResolveInheritance(base, parent)
	if merged.MainClass == nil || *merged.MainClass != "fabric.Main" {
		t.Errorf("mainClass = %v", merged.MainClass)
	}
	if merged.AssetIndex == nil || merged.AssetIndex.ID != "5" {
		t.Errorf("assetIndex not inherited")
	}
	if merged.Logging == nil || merged.Logging.Client == nil {
		t.Errorf("logging not inherited when child logging is empty")
	}
	if merged.Arguments == nil || len(merged.Arguments.Game) != 2 || len(merged.Arguments.JVM) != 2 {
		t.Fatalf("arguments not merged: %+v", merged.Arguments)
	}
	if *merged.Arguments.Game[0].String != "--username" || *merged.Arguments.Game[1].String != "--tweakClass" {
		t.Errorf("game arguments = %v", merged.Arguments.Game)
	}
	if len(merged.Libraries) != 2 {
		t.Errorf("libraries = %v", merged.Libraries)
	}
}

func TestLoadLocalVersionJSONResolvesExternalModdedVersion(t *testing.T) {
	gameDir := t.TempDir()
	writeVersionJSON(t, gameDir, "1.20.1", `{
		"id": "1.20.1",
		"mainClass": "net.minecraft.client.main.Main",
		"minecraftArguments": "--username ${auth_player_name}",
		"assetIndex": {"id": "5", "url": "https://example.com/5.json"},
		"arguments": {
			"game": ["--username", "${auth_player_name}"],
			"jvm": ["-Djava.library.path=${natives_directory}"]
		},
		"libraries": [
			{"name": "org.lwjgl:lwjgl:3.3.1", "downloads": {"artifact": {"path": "org/lwjgl/lwjgl/3.3.1/lwjgl-3.3.1.jar", "url": "https://example.com/lwjgl.jar"}}}
		]
	}`)
	writeVersionJSON(t, gameDir, "fabric-loader-0.15.11-1.20.1", `{
		"id": "fabric-loader-0.15.11-1.20.1",
		"inheritsFrom": "1.20.1",
		"mainClass": "net.fabricmc.loader.impl.launch.knot.KnotClient",
		"arguments": {"game": [], "jvm": ["-DFabricMcEmu= net.minecraft.client.main.Main "]},
		"libraries": [
			{"name": "net.fabricmc:fabric-loader:0.15.11", "url": "https://maven.fabricmc.net/"}
		]
	}`)

	version, err := LoadLocalVersionJSON(gameDir, "fabric-loader-0.15.11-1.20.1")
	if err != nil {
		t.Fatal(err)
	}
	if version.ID != "fabric-loader-0.15.11-1.20.1" {
		t.Errorf("id = %q", version.ID)
	}
	if version.MainClass == nil || *version.MainClass != "net.fabricmc.loader.impl.launch.knot.KnotClient" {
		t.Errorf("mainClass = %v", version.MainClass)
	}
	if version.AssetIndex == nil || version.AssetIndex.ID != "5" {
		t.Errorf("assetIndex not inherited: %+v", version.AssetIndex)
	}
	if len(version.Libraries) != 2 {
		t.Fatalf("libraries = %+v", version.Libraries)
	}
	if got := GetGameArguments(version); len(got) < 2 || got[0] != "--username" {
		t.Errorf("game args = %v", got)
	}
	if got := GetJVMArguments(version); len(got) != 2 || !strings.Contains(got[1], "FabricMcEmu") {
		t.Errorf("jvm args = %v", got)
	}
}

func TestBuildLaunchCommandExternalModdedUsesParentJarAndMavenLibraries(t *testing.T) {
	gameDir := t.TempDir()
	// Vanilla parent is installed locally, the modded profile is not.
	writeVersionJSON(t, gameDir, "1.12.2", `{
		"id": "1.12.2",
		"mainClass": "net.minecraft.client.main.Main",
		"minecraftArguments": "--username ${auth_player_name} --version ${version_name}",
		"assetIndex": {"id": "1.12"},
		"libraries": []
	}`)
	parentJar := filepath.Join(gameDir, "versions", "1.12.2", "1.12.2.jar")
	if err := os.WriteFile(parentJar, []byte("jar"), 0o644); err != nil {
		t.Fatal(err)
	}
	writeVersionJSON(t, gameDir, "1.12.2-forge-14.23.5.2859", `{
		"id": "1.12.2-forge-14.23.5.2859",
		"inheritsFrom": "1.12.2",
		"mainClass": "net.minecraft.launchwrapper.Launch",
		"minecraftArguments": "--username ${auth_player_name} --version ${version_name} --tweakClass net.minecraftforge.fml.common.launcher.FMLTweaker",
		"libraries": [{"name": "net.minecraftforge:forge:1.12.2-14.23.5.2859"}]
	}`)

	version, err := LoadLocalVersionJSON(gameDir, "1.12.2-forge-14.23.5.2859")
	if err != nil {
		t.Fatal(err)
	}
	config := LaunchConfig{
		JavaPath:    "java",
		GameDir:     gameDir,
		VersionID:   "1.12.2-forge-14.23.5.2859",
		VersionJSON: version,
		Username:    "Steve",
		MinMemory:   512,
		MaxMemory:   1024,
	}
	args, err := BuildLaunchCommand(config)
	if err != nil {
		t.Fatal(err)
	}
	joined := strings.Join(args, "\n")
	if !strings.Contains(joined, "--tweakClass\nnet.minecraftforge.fml.common.launcher.FMLTweaker") {
		t.Errorf("legacy minecraftArguments missing tweak class:\n%s", joined)
	}
	if !strings.Contains(joined, "-Djava.library.path=") {
		t.Errorf("legacy profile missing java.library.path:\n%s", joined)
	}
	normalizedGameDir := normalizePathSeparator(gameDir)
	expectedParentJar := normalizedGameDir + "/versions/1.12.2/1.12.2.jar"
	expectedForgeLib := normalizedGameDir + "/libraries/net/minecraftforge/forge/1.12.2-14.23.5.2859/forge-1.12.2-14.23.5.2859.jar"
	for i := 0; i < len(args)-1; i++ {
		if args[i] == "-classpath" {
			parts := strings.Split(args[i+1], ";")
			if len(parts) != 2 {
				t.Fatalf("classpath = %q", args[i+1])
			}
			if parts[0] != expectedParentJar {
				t.Errorf("client jar = %q, want %q", parts[0], expectedParentJar)
			}
			if parts[1] != expectedForgeLib {
				t.Errorf("forge library = %q, want %q", parts[1], expectedForgeLib)
			}
			return
		}
	}
	t.Fatal("no -classpath argument found")
}

func TestPrepareNativesExtractsFromLibrariesDir(t *testing.T) {
	gameDir := t.TempDir()
	classifier := "natives-test"
	relPath := "org/lwjgl/lwjgl-platform/2.9.4/lwjgl-platform-2.9.4-natives-test.jar"
	zipPath := filepath.Join(gameDir, "libraries", filepath.FromSlash(relPath))
	if err := os.MkdirAll(filepath.Dir(zipPath), 0o755); err != nil {
		t.Fatal(err)
	}
	zipFile, err := os.Create(zipPath)
	if err != nil {
		t.Fatal(err)
	}
	zw := zip.NewWriter(zipFile)
	entry, err := zw.Create("lwjgl64.dll")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := entry.Write([]byte("native")); err != nil {
		t.Fatal(err)
	}
	if err := zw.Close(); err != nil {
		t.Fatal(err)
	}
	if err := zipFile.Close(); err != nil {
		t.Fatal(err)
	}

	version := VersionJSON{
		ID: "1.12.2-forge-14.23.5.2859",
		Libraries: []Library{{
			Name: "org.lwjgl.lwjgl:lwjgl-platform:2.9.4",
			Natives: map[string]string{
				CurrentOS(): classifier,
			},
			Downloads: &LibraryDownloads{
				Classifiers: map[string]LibraryArtifact{
					classifier: {Path: relPath},
				},
			},
		}},
	}

	if err := PrepareNatives(gameDir, version.ID, version); err != nil {
		t.Fatal(err)
	}
	extracted := filepath.Join(gameDir, "versions", version.ID, version.ID+"-natives", "lwjgl64.dll")
	content, err := os.ReadFile(extracted)
	if err != nil || string(content) != "native" {
		t.Errorf("natives not extracted: content=%q err=%v", content, err)
	}
}
