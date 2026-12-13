//go:build !windows && !darwin && !linux

package launcher

func totalMemoryBytes() uint64 {
	return 0
}
