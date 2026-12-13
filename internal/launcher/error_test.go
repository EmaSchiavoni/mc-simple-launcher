package launcher

import "testing"

func TestErrorJSONMatchesSerdeRepresentation(t *testing.T) {
	tests := []struct {
		name string
		err  error
		want string
	}{
		{
			name: "unit variant with message",
			err:  JavaNotFound("No Java installation found."),
			want: `{"JavaNotFound":"No Java installation found."}`,
		},
		{
			name: "variant with two fields",
			err:  VersionJSONNotFound(`C:\games\1.20\1.20.json`, "file not found"),
			want: `{"VersionJsonNotFound":["C:\\games\\1.20\\1.20.json","file not found"]}`,
		},
		{
			name: "settings",
			err:  SettingsError("boom"),
			want: `{"Settings":"boom"}`,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := tt.err.Error(); got != tt.want {
				t.Errorf("Error() = %q, want %q", got, tt.want)
			}
		})
	}
}

func TestErrorDisplayKeepsRustMessages(t *testing.T) {
	if got := JavaNotFound("x").Display(); got != "Java not found: x" {
		t.Errorf("Display() = %q", got)
	}
	if got := VersionJSONNotFound("p", "m").Display(); got != "Version JSON not found at p: m" {
		t.Errorf("Display() = %q", got)
	}
}
