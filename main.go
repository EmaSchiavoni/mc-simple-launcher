package main

import (
	"embed"
	"fmt"
	"log"
	"os"
	"path/filepath"

	"github.com/wailsapp/wails/v3/pkg/application"
	"github.com/wailsapp/wails/v3/pkg/services/notifications"
)

// The built frontend (Vite output) is embedded into the binary.
//
//go:embed all:dist
var assets embed.FS

func main() {
	app := application.New(application.Options{
		Name:        "MC Simple Launcher",
		Description: "A lightweight, offline-only Minecraft launcher",
		Services: []application.Service{
			application.NewService(notifications.New()),
			application.NewService(NewLauncherService()),
		},
		Assets: application.AssetOptions{
			Handler: application.AssetFileServerFS(assets),
		},
		// Equivalent of the Rust panic hook: keep a crash log next to the
		// system temp directory for post-mortem debugging.
		PanicHandler: func(details *application.PanicDetails) {
			message := fmt.Sprintf("PANIC: %v\n%s", details.Error, details.FullStackTrace)
			_ = os.WriteFile(filepath.Join(os.TempDir(), "mc-launcher-panic.log"), []byte(message), 0o644)
			log.Print(message)
		},
		Mac: application.MacOptions{
			ApplicationShouldTerminateAfterLastWindowClosed: true,
		},
		Linux: application.LinuxOptions{
			ProgramName:   "mc-simple-launcher",
			ApplicationID: "dev.schiavoni.mc-simple-launcher",
		},
	})

	app.Window.NewWithOptions(application.WebviewWindowOptions{
		Title:  "MC Simple Launcher",
		Width:  1100,
		Height: 750,
		URL:    "/",
	})

	if err := app.Run(); err != nil {
		log.Fatal(err)
	}
}
