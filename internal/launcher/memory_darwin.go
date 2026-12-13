//go:build darwin

package launcher

import (
	"os/exec"
	"strconv"
	"strings"
)

func totalMemoryBytes() uint64 {
	output, err := exec.Command("sysctl", "-n", "hw.memsize").Output()
	if err != nil {
		return 0
	}
	value, err := strconv.ParseUint(strings.TrimSpace(string(output)), 10, 64)
	if err != nil {
		return 0
	}
	return value
}
