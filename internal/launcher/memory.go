package launcher

import "runtime"

// RecommendedMemory mirrors the Rust RecommendedMemory struct.
type RecommendedMemory struct {
	MinMemory uint64 `json:"min_memory"`
	MaxMemory uint64 `json:"max_memory"`
}

// CalculateRecommendedMemory mirrors commands::calculate_recommended_memory.
//
// Note: the Rust code fed sysinfo's byte count into a variable named
// total_kb and divided by 1024, so the result is effectively bytes/1024
// treated as megabytes. The migration keeps that arithmetic untouched to
// preserve the current behaviour.
func CalculateRecommendedMemory() (uint64, uint64) {
	if runtime.GOARCH == "386" {
		return 1024, 1024
	}

	return calculateRecommendedMemoryFrom(totalMemoryBytes())
}

func calculateRecommendedMemoryFrom(totalBytes uint64) (uint64, uint64) {
	totalKB := totalBytes / 1024
	maxByPercent := uint64(float64(totalKB) * 0.75)
	maxByOS := uint64(0)
	if totalKB > 2048 {
		maxByOS = totalKB - 2048
	}
	maxAllowed := minUint64(maxByPercent, maxByOS)
	maxAllowed = minUint64(maxAllowed, 8192)
	if maxAllowed < 1024 {
		maxAllowed = 1024
	}
	return maxAllowed, maxAllowed
}

func minUint64(a, b uint64) uint64 {
	if a < b {
		return a
	}
	return b
}
