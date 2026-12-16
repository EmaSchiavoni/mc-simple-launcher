package launcher

import (
	"archive/zip"
	"crypto/sha1"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"runtime"
	"sort"
	"strings"
)

// ProgressFunc receives the same values the Rust backend emitted through the
// "install-progress" Tauri event.
type ProgressFunc func(percent float64, message string)

func verifySHA1(path, expected string) error {
	data, err := os.ReadFile(path)
	if err != nil {
		return IOError(err.Error())
	}
	sum := sha1.Sum(data)
	result := hex.EncodeToString(sum[:])
	if result != expected {
		return InstallFailed(fmt.Sprintf(
			"SHA-1 mismatch for %s: expected %s, got %s",
			path, expected, result,
		))
	}
	return nil
}

func downloadFile(url, path string) error {
	if parent := filepath.Dir(path); parent != "" {
		if err := os.MkdirAll(parent, 0o755); err != nil {
			return IOError(err.Error())
		}
	}
	resp, err := http.Get(url)
	if err != nil {
		return NetworkError(err.Error())
	}
	defer resp.Body.Close()
	data, err := io.ReadAll(resp.Body)
	if err != nil {
		return NetworkError(err.Error())
	}
	if err := os.WriteFile(path, data, 0o644); err != nil {
		return IOError(err.Error())
	}
	return nil
}

func extractNative(zipPath, targetDir string, extract *ExtractRules) error {
	reader, err := zip.OpenReader(zipPath)
	if err != nil {
		return InstallFailed(err.Error())
	}
	defer reader.Close()

	var excludeList []string
	if extract != nil {
		excludeList = extract.Exclude
	}

	for _, entry := range reader.File {
		name := entry.Name

		excluded := false
		for _, e := range excludeList {
			if strings.HasPrefix(name, e) {
				excluded = true
				break
			}
		}
		if excluded {
			continue
		}

		if entry.FileInfo().IsDir() {
			continue
		}

		outputPath := filepath.Join(targetDir, name)
		if err := os.MkdirAll(filepath.Dir(outputPath), 0o755); err != nil {
			return IOError(err.Error())
		}
		out, err := os.Create(outputPath)
		if err != nil {
			return IOError(err.Error())
		}
		in, err := entry.Open()
		if err != nil {
			out.Close()
			return InstallFailed(err.Error())
		}
		_, copyErr := io.Copy(out, in)
		in.Close()
		closeErr := out.Close()
		if copyErr != nil {
			return IOError(copyErr.Error())
		}
		if closeErr != nil {
			return IOError(closeErr.Error())
		}

		// The Rust code only restored permissions on Unix when the zip entry
		// carried a Unix mode.
		if runtime.GOOS != "windows" && entry.CreatorVersion>>8 == 3 {
			_ = os.Chmod(outputPath, os.FileMode(entry.ExternalAttrs>>16))
		}
	}
	return nil
}

type assetObjectEntry struct {
	Hash string `json:"hash"`
	Size uint64 `json:"size"`
}

type assetIndexContent struct {
	Objects map[string]assetObjectEntry `json:"objects"`
}

func downloadAssets(indexPath, objectsDir string, progress ProgressFunc) error {
	content, err := os.ReadFile(indexPath)
	if err != nil {
		return IOError(err.Error())
	}

	var index assetIndexContent
	if err := json.Unmarshal(content, &index); err != nil {
		return InstallFailed(fmt.Sprintf("Invalid asset index: %s", err))
	}

	total := len(index.Objects)
	i := 0
	for path, obj := range index.Objects {
		if i%100 == 0 {
			p := 65.0 + (float64(i)/float64(total))*30.0
			progress(p, fmt.Sprintf("Downloading assets... (%d/%d)", i, total))
		}

		hashPrefix := obj.Hash[:2]
		objectPath := filepath.Join(objectsDir, hashPrefix, obj.Hash)

		if _, statErr := os.Stat(objectPath); statErr == nil {
			if data, readErr := os.ReadFile(objectPath); readErr == nil {
				sum := sha1.Sum(data)
				if hex.EncodeToString(sum[:]) == obj.Hash {
					i++
					continue
				}
			}
		}

		url := fmt.Sprintf("https://resources.download.minecraft.net/%s/%s", hashPrefix, obj.Hash)
		if err := downloadFile(url, objectPath); err != nil {
			return err
		}

		data, err := os.ReadFile(objectPath)
		if err != nil {
			return IOError(err.Error())
		}
		sum := sha1.Sum(data)
		result := hex.EncodeToString(sum[:])
		if result != obj.Hash {
			return InstallFailed(fmt.Sprintf(
				"Asset SHA-1 mismatch for %s: expected %s, got %s",
				path, obj.Hash, result,
			))
		}
		i++
	}
	return nil
}

// InstallVersion mirrors install::install_version.
func InstallVersion(versionURL, gameDir string, progress ProgressFunc) error {
	if progress == nil {
		progress = func(float64, string) {}
	}

	progress(0.0, "Fetching version info...")
	version, err := FetchVersionJSON(versionURL)
	if err != nil {
		return err
	}

	if version.InheritsFrom != nil {
		parent, err := FetchVersionJSON(*version.InheritsFrom)
		if err != nil {
			return err
		}
		version = ResolveInheritance(version, parent)
	}

	versionID := version.ID
	versionDir := filepath.Join(gameDir, "versions", versionID)

	progress(2.0, "Saving version JSON...")
	if err := os.MkdirAll(versionDir, 0o755); err != nil {
		return IOError(err.Error())
	}
	versionJSONPath := filepath.Join(versionDir, versionID+".json")
	versionJSON, err := marshalPretty(version)
	if err != nil {
		return InstallFailed(fmt.Sprintf("Failed to serialize version JSON: %s", err))
	}
	if err := os.WriteFile(versionJSONPath, versionJSON, 0o644); err != nil {
		return IOError(err.Error())
	}

	nativesDir := filepath.Join(versionDir, versionID+"-natives")
	librariesDir := filepath.Join(gameDir, "libraries")
	assetsDir := filepath.Join(gameDir, "assets")
	objectsDir := filepath.Join(assetsDir, "objects")
	indexesDir := filepath.Join(assetsDir, "indexes")

	for _, dir := range []string{versionDir, nativesDir, librariesDir, objectsDir, indexesDir} {
		if err := os.MkdirAll(dir, 0o755); err != nil {
			return IOError(err.Error())
		}
	}

	progress(5.0, "Downloading client JAR...")
	if version.Downloads != nil && version.Downloads.Client != nil {
		client := version.Downloads.Client
		jarPath := filepath.Join(versionDir, versionID+".jar")
		if err := downloadFile(client.URL, jarPath); err != nil {
			return err
		}
		if client.SHA1 != nil {
			if err := verifySHA1(jarPath, *client.SHA1); err != nil {
				return err
			}
		}
	}

	progress(10.0, "Downloading libraries...")
	var allowedLibs []Library
	for _, lib := range version.Libraries {
		if IsLibraryAllowed(lib) {
			allowedLibs = append(allowedLibs, lib)
		}
	}
	libCount := len(allowedLibs)

	for i, lib := range allowedLibs {
		libProgress := 10.0 + (float64(i)/float64(maxInt(libCount, 1)))*40.0
		progress(libProgress, fmt.Sprintf("Downloading library: %s", lib.Name))

		if lib.Downloads == nil || lib.Downloads.Artifact == nil {
			continue
		}
		artifact := lib.Downloads.Artifact
		libPath := filepath.Join(librariesDir, artifact.Path)
		if _, statErr := os.Stat(libPath); statErr == nil {
			continue
		}
		if err := downloadFile(artifact.URL, libPath); err != nil {
			return err
		}
		if artifact.SHA1 != nil {
			if err := verifySHA1(libPath, *artifact.SHA1); err != nil {
				return err
			}
		}
	}

	progress(50.0, "Downloading native libraries...")
	currentOS := CurrentOS()
	for _, lib := range allowedLibs {
		if lib.Natives == nil {
			continue
		}
		classifier, ok := lib.Natives[currentOS]
		if !ok {
			continue
		}
		if lib.Downloads == nil || lib.Downloads.Classifiers == nil {
			continue
		}
		artifact, ok := lib.Downloads.Classifiers[classifier]
		if !ok {
			continue
		}
		nativeZipPath := filepath.Join(librariesDir, artifact.Path)
		if _, statErr := os.Stat(nativeZipPath); statErr != nil {
			if err := downloadFile(artifact.URL, nativeZipPath); err != nil {
				return err
			}
			if artifact.SHA1 != nil {
				if err := verifySHA1(nativeZipPath, *artifact.SHA1); err != nil {
					return err
				}
			}
		}
		if err := extractNative(nativeZipPath, nativesDir, lib.Extract); err != nil {
			return err
		}
	}

	progress(60.0, "Downloading asset index...")
	if version.AssetIndex != nil {
		indexPath := filepath.Join(indexesDir, version.AssetIndex.ID+".json")
		if err := downloadFile(version.AssetIndex.URL, indexPath); err != nil {
			return err
		}

		progress(65.0, "Downloading assets...")
		if err := downloadAssets(indexPath, objectsDir, progress); err != nil {
			return err
		}
	}

	progress(100.0, "Installation complete!")
	return nil
}

// GetInstalledVersions mirrors install::get_installed_versions.
func GetInstalledVersions(gameDir string) ([]string, error) {
	versionsDir := filepath.Join(gameDir, "versions")
	if _, err := os.Stat(versionsDir); err != nil {
		return []string{}, nil
	}
	versions := []string{}
	entries, err := os.ReadDir(versionsDir)
	if err != nil {
		return nil, IOError(err.Error())
	}
	for _, entry := range entries {
		if !entry.IsDir() {
			continue
		}
		jsonPath := filepath.Join(versionsDir, entry.Name(), entry.Name()+".json")
		if info, err := os.Stat(jsonPath); err == nil && !info.IsDir() {
			versions = append(versions, entry.Name())
		}
	}
	sort.Strings(versions)
	return versions, nil
}

func maxInt(a, b int) int {
	if a > b {
		return a
	}
	return b
}
