package launcher

import (
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"sort"
	"strings"
)

// DetectJava mirrors java::detect_java: JAVA_HOME, PATH, and then the
// platform specific locations (Windows registry and common install dirs,
// /usr/libexec/java_home on macOS, /usr/lib/jvm on Linux).
func DetectJava() (string, error) {
	if javaHome := os.Getenv("JAVA_HOME"); javaHome != "" {
		javaPath := javaBinPath(javaHome)
		if pathExists(javaPath) {
			return javaPath, nil
		}
	}

	if path, ok := findJavaOnPath(); ok {
		return path, nil
	}

	switch runtime.GOOS {
	case "windows":
		if path, ok := findJavaRegistry(); ok {
			return path, nil
		}
		if path, ok := findJavaCommonDirs(); ok {
			return path, nil
		}
	case "darwin":
		if path, ok := findJavaMacOS(); ok {
			return path, nil
		}
	case "linux":
		if path, ok := findJavaLinux(); ok {
			return path, nil
		}
	}

	return "", JavaNotFound("No Java installation found. Install Java or set JAVA_HOME.")
}

func javaExecutableName() string {
	if runtime.GOOS == "windows" {
		return "javaw.exe"
	}
	return "java"
}

func javaBinPath(javaHome string) string {
	return filepath.Join(javaHome, "bin", javaExecutableName())
}

// pathExists mirrors Path::exists(): true for files and directories.
func pathExists(path string) bool {
	_, err := os.Stat(path)
	return err == nil
}

// findJavaOnPath reproduces the original implementation exactly, including
// splitting PATH on ';' on every platform.
func findJavaOnPath() (string, bool) {
	paths := os.Getenv("PATH")
	javaExe := javaExecutableName()
	for _, dir := range strings.Split(paths, ";") {
		candidate := filepath.Join(dir, javaExe)
		if pathExists(candidate) {
			return candidate, true
		}
	}
	return "", false
}

// rustLines mimics str::lines(): split on '\n', strip a trailing '\r' and
// ignore a final empty element caused by a trailing newline.
func rustLines(s string) []string {
	if s == "" {
		return nil
	}
	parts := strings.Split(s, "\n")
	if len(parts) > 0 && parts[len(parts)-1] == "" {
		parts = parts[:len(parts)-1]
	}
	for i, part := range parts {
		parts[i] = strings.TrimSuffix(part, "\r")
	}
	return parts
}

func registryValue(output, needle string) (string, bool) {
	for _, line := range rustLines(output) {
		if strings.Contains(line, needle) {
			parts := strings.Split(line, "REG_SZ")
			value := strings.TrimSpace(parts[len(parts)-1])
			if value != "" {
				return value, true
			}
			break
		}
	}
	lines := rustLines(output)
	if len(lines) == 0 {
		return "", false
	}
	value := strings.TrimSpace(lines[len(lines)-1])
	if value == "" {
		return "", false
	}
	return value, true
}

func regQuery(args ...string) (string, bool) {
	cmd := exec.Command("reg", args...)
	output, err := cmd.Output()
	if err != nil {
		return "", false
	}
	return string(output), true
}

func findJavaRegistry() (string, bool) {
	output, ok := regQuery(
		"query",
		`HKLM\SOFTWARE\JavaSoft\Java Runtime Environment`,
		"/v",
		"CurrentVersion",
	)
	if !ok {
		return "", false
	}
	currentVersion, ok := registryValue(output, "CurrentVersion")
	if !ok {
		return "", false
	}

	output, ok = regQuery(
		"query",
		`HKLM\SOFTWARE\JavaSoft\Java Runtime Environment\`+currentVersion,
		"/v",
		"JavaHome",
	)
	if !ok {
		return "", false
	}
	javaHome, ok := registryValue(output, "JavaHome")
	if !ok {
		return "", false
	}

	javaPath := javaBinPath(javaHome)
	if pathExists(javaPath) {
		return javaPath, true
	}
	return "", false
}

func findJavaCommonDirs() (string, bool) {
	programFiles := []string{
		`C:\Program Files\Java`,
		`C:\Program Files (x86)\Java`,
	}
	for _, base := range programFiles {
		entries, err := os.ReadDir(base)
		if err != nil {
			continue
		}
		dirs := make([]string, 0, len(entries))
		for _, entry := range entries {
			if entry.IsDir() {
				dirs = append(dirs, entry.Name())
			}
		}
		// The Rust code sorted descending by file name.
		sort.Sort(sort.Reverse(sort.StringSlice(dirs)))
		for _, dir := range dirs {
			for _, exe := range []string{"javaw.exe", "java.exe"} {
				javaPath := filepath.Join(base, dir, "bin", exe)
				if pathExists(javaPath) {
					return javaPath, true
				}
			}
		}
	}
	return "", false
}

func findJavaMacOS() (string, bool) {
	output, err := exec.Command("/usr/libexec/java_home").Output()
	if err != nil {
		return "", false
	}
	javaHome := strings.TrimSpace(string(output))
	if javaHome == "" {
		return "", false
	}
	javaPath := javaBinPath(javaHome)
	if pathExists(javaPath) {
		return javaPath, true
	}
	return "", false
}

func findJavaLinux() (string, bool) {
	jvmDir := "/usr/lib/jvm"
	entries, err := os.ReadDir(jvmDir)
	if err != nil {
		return "", false
	}
	dirs := make([]string, 0, len(entries))
	for _, entry := range entries {
		if entry.IsDir() {
			dirs = append(dirs, entry.Name())
		}
	}
	sort.Sort(sort.Reverse(sort.StringSlice(dirs)))
	for _, dir := range dirs {
		javaPath := filepath.Join(jvmDir, dir, "bin", "java")
		if pathExists(javaPath) {
			return javaPath, true
		}
	}
	return "", false
}
