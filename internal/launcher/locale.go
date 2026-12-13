package launcher

import (
	"strings"

	"github.com/jeandeaual/go-locale"
)

// DetectSystemLanguage mirrors the Tauri command: get the system locale,
// keep the language part and fall back to English when it is not supported.
func DetectSystemLanguage() string {
	lang, err := locale.GetLocale()
	if err != nil {
		lang = ""
	}
	langCode := strings.SplitN(lang, "-", 2)[0]
	switch langCode {
	case "en", "es":
		return langCode
	default:
		return "en"
	}
}
