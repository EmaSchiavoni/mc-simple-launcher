package launcher

import (
	"runtime"
	"testing"
)

func TestRustLines(t *testing.T) {
	tests := []struct {
		in   string
		want []string
	}{
		{"", nil},
		{"a\nb\n", []string{"a", "b"}},
		{"a\r\nb\r\n", []string{"a", "b"}},
		{"a\n\n", []string{"a", ""}},
		{"\n", []string{""}},
		{"single", []string{"single"}},
	}
	for _, tt := range tests {
		got := rustLines(tt.in)
		if len(got) != len(tt.want) {
			t.Errorf("rustLines(%q) = %q, want %q", tt.in, got, tt.want)
			continue
		}
		for i := range tt.want {
			if got[i] != tt.want[i] {
				t.Errorf("rustLines(%q) = %q, want %q", tt.in, got, tt.want)
				break
			}
		}
	}
}

func TestRegistryValue(t *testing.T) {
	output := "HKEY_LOCAL_MACHINE\\SOFTWARE\\JavaSoft\\Java Runtime Environment\r\n" +
		"    CurrentVersion    REG_SZ    1.8\r\n"
	if got, ok := registryValue(output, "CurrentVersion"); !ok || got != "1.8" {
		t.Errorf("registryValue = %q, %v", got, ok)
	}

	javaHomeOutput := "HKEY_LOCAL_MACHINE\\SOFTWARE\\JavaSoft\\Java Runtime Environment\\1.8\r\n" +
		"    JavaHome    REG_SZ    C:\\Program Files\\Java\\jre1.8\r\n"
	if got, ok := registryValue(javaHomeOutput, "JavaHome"); !ok || got != `C:\Program Files\Java\jre1.8` {
		t.Errorf("registryValue = %q, %v", got, ok)
	}

	if _, ok := registryValue("", "CurrentVersion"); ok {
		t.Errorf("empty output should not produce a value")
	}
}

func TestJavaExecutableName(t *testing.T) {
	want := "java"
	if runtime.GOOS == "windows" {
		want = "javaw.exe"
	}
	if got := javaExecutableName(); got != want {
		t.Errorf("javaExecutableName() = %q, want %q", got, want)
	}
}
