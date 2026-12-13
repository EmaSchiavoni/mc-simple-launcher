package launcher

import (
	"runtime"
	"strings"
	"testing"
)

func TestStripClasspathArgs(t *testing.T) {
	input := []string{
		"-Xmx2G",
		"-cp",
		"short-classpath",
		"-classpath",
		"long-classpath",
		"-cp=inline",
		"-classpath=inline",
		"-cp inline",
		"-classpath inline",
		"-Dkeep=1",
	}
	got := stripClasspathArgs(input)
	want := []string{"-Xmx2G", "-Dkeep=1"}
	if len(got) != len(want) {
		t.Fatalf("got %v, want %v", got, want)
	}
	for i := range want {
		if got[i] != want[i] {
			t.Errorf("got %v, want %v", got, want)
			break
		}
	}
}

func TestFilterUnusedArgs(t *testing.T) {
	input := []string{
		"--username", "Steve",
		"--clientId", "abc",
		"--demo",
		"--width", "854",
		"--version", "1.20.1",
	}
	got := filterUnusedArgs(input)
	want := []string{"--username", "Steve", "--version", "1.20.1"}
	if len(got) != len(want) {
		t.Fatalf("got %v, want %v", got, want)
	}
	for i := range want {
		if got[i] != want[i] {
			t.Errorf("got %v, want %v", got, want)
			break
		}
	}
}

func TestGetClasspath(t *testing.T) {
	libraries := []Library{
		{Name: "allowed", Downloads: &LibraryDownloads{Artifact: &LibraryArtifact{Path: "a/b/c.jar"}}},
		{Name: "native", Natives: map[string]string{}, Downloads: &LibraryDownloads{Artifact: &LibraryArtifact{Path: "n/native.jar"}}},
		{Name: "denied", Rules: []Rule{{Action: "deny"}}, Downloads: &LibraryDownloads{Artifact: &LibraryArtifact{Path: "d/d.jar"}}},
	}
	got := GetClasspath(libraries)
	if len(got) != 1 || got[0] != "a/b/c.jar" {
		t.Errorf("classpath = %v", got)
	}

	full := GetFullClasspath(libraries, "1.20.1", "/games/.minecraft")
	if len(full) != 2 || full[0] != "/games/.minecraft/versions/1.20.1/1.20.1.jar" {
		t.Errorf("full classpath = %v", full)
	}
}

func TestBuildLaunchCommand(t *testing.T) {
	mainClass := "net.minecraft.client.main.Main"
	version := VersionJSON{
		ID:        "1.20.1",
		MainClass: &mainClass,
		Arguments: &Arguments{
			JVM: []ArgValue{
				{String: strptr("-Djava.library.path=${natives_directory}")},
				{String: strptr("-cp")},
				{String: strptr("ignored-classpath")},
				{Object: &ArgObject{Rules: []Rule{{Action: "allow"}}, Value: ArgValueValue{String: strptr("-Dtest=${library_directory}")}}},
			},
			Game: []ArgValue{
				{String: strptr("--username")},
				{String: strptr("${auth_player_name}")},
				{String: strptr("--uuid")},
				{String: strptr("${auth_uuid}")},
				{String: strptr("--demo")},
				{String: strptr("--width")},
				{String: strptr("854")},
				{String: strptr("--version")},
				{String: strptr("${version_name}")},
			},
		},
		Libraries: []Library{},
	}

	config := LaunchConfig{
		JavaPath:    "java",
		GameDir:     `C:\games\.minecraft`,
		VersionID:   "1.20.1",
		VersionJSON: version,
		Username:    "Steve",
		MinMemory:   1024,
		MaxMemory:   2048,
	}

	args, err := BuildLaunchCommand(config)
	if err != nil {
		t.Fatal(err)
	}

	joined := strings.Join(args, "\n")
	for _, expected := range []string{
		"-Xmx2048M",
		"-Xms1024M",
		"-Djava.library.path=C:/games/.minecraft/versions/1.20.1/1.20.1-natives",
		"-Dtest=C:/games/.minecraft/libraries",
		"-classpath",
		"net.minecraft.client.main.Main",
		"Steve",
		"e9df5bd1-28bb-31c6-8eb0-4ad41f47d874",
		"--version",
		"1.20.1",
	} {
		if !strings.Contains(joined, expected) {
			t.Errorf("command is missing %q:\n%s", expected, joined)
		}
	}
	if strings.Contains(joined, "ignored-classpath") {
		t.Errorf("classpath argument was not stripped:\n%s", joined)
	}
	if strings.Contains(joined, "--demo") || strings.Contains(joined, "--width") {
		t.Errorf("unused arguments were not filtered:\n%s", joined)
	}

	separator := ":"
	if runtime.GOOS == "windows" {
		separator = ";"
	}
	expectedClasspath := "C:/games/.minecraft/versions/1.20.1/1.20.1.jar"
	_ = separator // classpath has a single entry here
	for i := 0; i < len(args)-1; i++ {
		if args[i] == "-classpath" {
			if args[i+1] != expectedClasspath {
				t.Errorf("classpath = %q, want %q", args[i+1], expectedClasspath)
			}
		}
	}
}

func TestBuildLaunchCommandClasspathSeparator(t *testing.T) {
	version := VersionJSON{
		ID: "1.20.1",
		Libraries: []Library{
			{Name: "lib", Downloads: &LibraryDownloads{Artifact: &LibraryArtifact{Path: "a/b/c.jar"}}},
		},
	}
	config := LaunchConfig{
		GameDir:     "/games/.minecraft",
		VersionID:   "1.20.1",
		VersionJSON: version,
	}
	args, err := BuildLaunchCommand(config)
	if err != nil {
		t.Fatal(err)
	}
	separator := ":"
	if runtime.GOOS == "windows" {
		separator = ";"
	}
	expected := "/games/.minecraft/versions/1.20.1/1.20.1.jar" + separator + "/games/.minecraft/libraries/a/b/c.jar"
	for i := 0; i < len(args)-1; i++ {
		if args[i] == "-classpath" {
			if args[i+1] != expected {
				t.Errorf("classpath = %q, want %q", args[i+1], expected)
			}
			return
		}
	}
	t.Fatal("no -classpath argument found")
}

func TestResolveTokensOrder(t *testing.T) {
	version := VersionJSON{
		AssetIndex: &AssetIndex{ID: "5"},
	}
	config := LaunchConfig{
		GameDir:     `C:\games\.minecraft`,
		VersionID:   "1.20.1",
		VersionJSON: version,
		Username:    "Steve",
	}
	got := resolveTokens("${game_directory}|${assets_root}|${assets_index_name}|${natives_directory}", config, "cp")
	want := "C:/games/.minecraft|C:/games/.minecraft/assets|5|C:/games/.minecraft/versions/1.20.1/1.20.1-natives"
	if got != want {
		t.Errorf("resolveTokens = %q, want %q", got, want)
	}
}
