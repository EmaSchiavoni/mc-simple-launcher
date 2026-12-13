package launcher

import (
	"bytes"
	"encoding/json"
)

// marshalPretty matches serde_json::to_string_pretty: two-space indentation,
// no HTML escaping and no trailing newline.
func marshalPretty(v any) ([]byte, error) {
	var buffer bytes.Buffer
	encoder := json.NewEncoder(&buffer)
	encoder.SetEscapeHTML(false)
	encoder.SetIndent("", "  ")
	if err := encoder.Encode(v); err != nil {
		return nil, err
	}
	return bytes.TrimSuffix(buffer.Bytes(), []byte("\n")), nil
}
