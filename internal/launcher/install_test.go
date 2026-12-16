package launcher

import (
	"archive/zip"
	"crypto/sha1"
	"encoding/hex"
	"encoding/json"
	"os"
	"path/filepath"
	"testing"
)

func writeZip(t *testing.T, path string, files map[string]string) {
	t.Helper()
	f, err := os.Create(path)
	if err != nil {
		t.Fatal(err)
	}
	defer f.Close()
	w := zip.NewWriter(f)
	for name, content := range files {
		entry, err := w.Create(name)
		if err != nil {
			t.Fatal(err)
		}
		if _, err := entry.Write([]byte(content)); err != nil {
			t.Fatal(err)
		}
	}
	if err := w.Close(); err != nil {
		t.Fatal(err)
	}
}

func TestVerifySHA1(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "file.bin")
	if err := os.WriteFile(path, []byte("hello"), 0o644); err != nil {
		t.Fatal(err)
	}

	// sha1("hello")
	good := "aaf4c61ddcc5e8a2dabede0f3b482cd9aea9434d"
	if err := verifySHA1(path, good); err != nil {
		t.Errorf("verifySHA1() = %v", err)
	}

	err := verifySHA1(path, "deadbeef")
	if err == nil {
		t.Fatal("expected a mismatch error")
	}
	// The error payload is JSON, so path separators are escaped exactly like
	// serde_json did for the Tauri backend.
	wantBytes, marshalErr := json.Marshal(map[string]string{
		"InstallFailed": "SHA-1 mismatch for " + path + ": expected deadbeef, got " + good,
	})
	if marshalErr != nil {
		t.Fatal(marshalErr)
	}
	if err.Error() != string(wantBytes) {
		t.Errorf("error = %s, want %s", err, wantBytes)
	}
}

func TestExtractNative(t *testing.T) {
	dir := t.TempDir()
	zipPath := filepath.Join(dir, "natives.zip")
	writeZip(t, zipPath, map[string]string{
		"META-INF/MANIFEST.MF": "manifest",
		"nested/lib.dll":       "binary",
		"root.txt":             "root",
	})
	target := filepath.Join(dir, "out")

	err := extractNative(zipPath, target, &ExtractRules{Exclude: []string{"META-INF/"}})
	if err != nil {
		t.Fatal(err)
	}

	if _, err := os.Stat(filepath.Join(target, "META-INF", "MANIFEST.MF")); !os.IsNotExist(err) {
		t.Errorf("excluded entry was extracted")
	}
	content, err := os.ReadFile(filepath.Join(target, "nested", "lib.dll"))
	if err != nil || string(content) != "binary" {
		t.Errorf("nested file = %q, %v", content, err)
	}
	content, err = os.ReadFile(filepath.Join(target, "root.txt"))
	if err != nil || string(content) != "root" {
		t.Errorf("root file = %q, %v", content, err)
	}
}

func TestGetInstalledVersions(t *testing.T) {
	dir := t.TempDir()
	versions := filepath.Join(dir, "versions")
	for _, name := range []string{"1.20.1", "1.20", "1.21", "OptiFine_1.20.1_HD_U_I6", "1.20.1-forge-47.2.0", "fabric-loader-0.15.11-1.20.1"} {
		if err := os.MkdirAll(filepath.Join(versions, name), 0o755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(filepath.Join(versions, name, name+".json"), []byte(`{"id":"`+name+`"}`), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	// Directory without a version JSON must not be listed as installed.
	if err := os.MkdirAll(filepath.Join(versions, "incomplete"), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(versions, "not-a-version.txt"), []byte("x"), 0o644); err != nil {
		t.Fatal(err)
	}

	got, err := GetInstalledVersions(dir)
	if err != nil {
		t.Fatal(err)
	}
	want := []string{"1.20", "1.20.1", "1.20.1-forge-47.2.0", "1.21", "OptiFine_1.20.1_HD_U_I6", "fabric-loader-0.15.11-1.20.1"}
	if len(got) != len(want) {
		t.Fatalf("versions = %v, want %v", got, want)
	}
	for i := range want {
		if got[i] != want[i] {
			t.Errorf("versions = %v, want %v", got, want)
			break
		}
	}

	missing, err := GetInstalledVersions(filepath.Join(dir, "missing"))
	if err != nil {
		t.Fatal(err)
	}
	if missing == nil || len(missing) != 0 {
		t.Errorf("missing versions dir = %#v, want empty non-nil slice", missing)
	}
}

func TestDownloadAssetsUsesExistingVerifiedObject(t *testing.T) {
	dir := t.TempDir()
	content := []byte("asset-content")
	sum := sha1.Sum(content)
	hash := hex.EncodeToString(sum[:])
	prefix := hash[:2]

	objectPath := filepath.Join(dir, "objects", prefix, hash)
	if err := os.MkdirAll(filepath.Dir(objectPath), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(objectPath, content, 0o644); err != nil {
		t.Fatal(err)
	}

	index := `{"objects":{"minecraft/sounds/test.ogg":{"hash":"` + hash + `","size":` + "13" + `}}}`
	indexPath := filepath.Join(dir, "index.json")
	if err := os.WriteFile(indexPath, []byte(index), 0o644); err != nil {
		t.Fatal(err)
	}

	var progressCalls int
	var lastPercent float64
	err := downloadAssets(indexPath, filepath.Join(dir, "objects"), func(percent float64, message string) {
		progressCalls++
		lastPercent = percent
	})
	if err != nil {
		t.Fatal(err)
	}
	if progressCalls != 1 {
		t.Errorf("progress calls = %d, want 1", progressCalls)
	}
	if lastPercent != 65 {
		t.Errorf("progress percent = %v, want 65", lastPercent)
	}
}

func TestDownloadAssetsInvalidIndex(t *testing.T) {
	dir := t.TempDir()
	indexPath := filepath.Join(dir, "index.json")
	if err := os.WriteFile(indexPath, []byte("not json"), 0o644); err != nil {
		t.Fatal(err)
	}
	err := downloadAssets(indexPath, dir, func(float64, string) {})
	if err == nil {
		t.Fatal("expected an error")
	}
}
