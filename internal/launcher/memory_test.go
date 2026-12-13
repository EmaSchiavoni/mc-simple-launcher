package launcher

import "testing"

func TestCalculateRecommendedMemoryFrom(t *testing.T) {
	// The Rust implementation fed sysinfo's byte count into a value named
	// total_kb and divided by 1024, so these expectations reproduce that exact
	// arithmetic (bytes / 1024 == "MB").
	tests := []struct {
		name    string
		total   uint64
		wantMin uint64
		wantMax uint64
	}{
		{name: "8 GiB", total: 8 * 1024 * 1024 * 1024, wantMin: 8192, wantMax: 8192},
		// Due to the pre-existing unit quirk, all realistic machines hit the
		// 8192 MB cap.
		{name: "4 GiB", total: 4 * 1024 * 1024 * 1024, wantMin: 8192, wantMax: 8192},
		{name: "1 GiB", total: 1 * 1024 * 1024 * 1024, wantMin: 8192, wantMax: 8192},
		{name: "tiny", total: 1024 * 1024, wantMin: 1024, wantMax: 1024},
		{name: "zero", total: 0, wantMin: 1024, wantMax: 1024},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			minMemory, maxMemory := calculateRecommendedMemoryFrom(tt.total)
			if minMemory != tt.wantMin || maxMemory != tt.wantMax {
				t.Errorf("calculateRecommendedMemoryFrom(%d) = (%d, %d), want (%d, %d)",
					tt.total, minMemory, maxMemory, tt.wantMin, tt.wantMax)
			}
		})
	}
}
