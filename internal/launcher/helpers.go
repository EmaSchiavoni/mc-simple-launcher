package launcher

import (
	"os/exec"
	"unicode/utf8"
)

// execCommandOutput is a small wrapper so version matching reads like the
// original Rust code (command succeeded -> bytes).
func execCommandOutput(name string, args ...string) ([]byte, error) {
	return exec.Command(name, args...).Output()
}

// isUTF8 mirrors String::from_utf8(...).is_ok() checks in the Rust code.
func isUTF8(s string) bool {
	return utf8.ValidString(s)
}
