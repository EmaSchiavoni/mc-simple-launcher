# MC Simple Launcher

A lightweight, offline-only Minecraft launcher built with **Wails v3** (Go backend) and **React + TypeScript** frontend. No Microsoft auth — just enter a username and play.

## Features

- **Offline mode** — Username-based authentication, no Microsoft account required.
- **Version management** — Browse, install, and launch any Minecraft version (releases, snapshots, old betas/alphas).
- **Automatic Java detection** — Finds Java via `JAVA_HOME`, `PATH`, Windows Registry, `/usr/libexec/java_home` (macOS), or `/usr/lib/jvm/` (Linux).
- **Automatic game directory detection** — Finds `.minecraft` in OS-specific default locations.
- **Full Minecraft installation** — Downloads client JAR, libraries, native libraries, and assets. Verifies SHA-1 checksums.
- **Version inheritance resolution** — Merges parent version JSON for inherited version types.
- **OS-aware library/argument filtering** — Correctly evaluates Mojang's rule system for cross-platform compatibility.
- **Token substitution** — Replaces all `${tokens}` in JVM and game arguments (classpath, natives, assets, etc.).
- **Process launch with output capture** — The game process is started and its stdout/stderr are collected.
- **Settings persistence** — Java path, game directory, memory, and theme saved to app data directory.
- **Multi-language** — English and Spanish. Auto-detects system language, falls back to English.
- **Dark/light theme** — System-aware with manual toggle.
- **Responsive sidebar UI** — Fixed sidebar with anchor-linked cards, Vercel-inspired Geist font, subtle animations.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Desktop framework | [Wails v3](https://v3.wails.io/) |
| Backend language | Go 1.26+ |
| Frontend | React 18 + TypeScript (Vite) |
| State management | Zustand |
| UI library | Shadcn UI (Radix primitives) |
| Styling | Tailwind CSS v4 |
| Routing | React Router v6 |
| Icons | Lucide React |
| Internationalization | i18next + react-i18next |
| Package manager | pnpm |

### Go Dependencies

| Module | Purpose |
|--------|---------|
| `github.com/wailsapp/wails/v3` | Desktop framework, dialogs, events, notifications |
| `github.com/google/uuid` | Offline UUID generation and profile IDs |
| `github.com/jeandeaual/go-locale` | System language detection |
| stdlib `net/http`, `archive/zip`, `crypto/sha1`, `encoding/json` | HTTP, native extraction, checksums, serialization |

## Prerequisites

- **Node.js** >= 18
- **pnpm** (`npm install -g pnpm`)
- **Go** >= 1.26
- **Wails v3 CLI** (`go install github.com/wailsapp/wails/v3/cmd/wails3@v3.0.0`)
- **Platform dependencies** — See [Wails installation docs](https://v3.wails.io/quick-start/installation/) (Windows: WebView2; macOS: Xcode command line tools; Linux: GTK4 + WebKitGTK 6.0)

## Development

```bash
# Install frontend dependencies
pnpm install

# Run in development mode (hot-reload, full app)
wails3 dev

# Or through the Taskfile shortcut
wails3 task dev

# Run Go tests only (no UI)
go test ./...

# Build the frontend only
pnpm build

# Build the desktop application
wails3 build
# or
wails3 task build
```

The Vite dev server runs on `http://localhost:1420` and Wails loads it in a native window (1100x750).

### Regenerating bindings

Go-to-JavaScript bindings live in `src/bindings` and are generated automatically by `wails3 dev`/`wails3 build`. To regenerate them manually:

```bash
wails3 generate bindings -ts -clean -d ./src/bindings
```

### Build

```bash
wails3 task build            # build for the host OS
wails3 task package          # create the platform package/installer
```

The compiled binary is written to `bin/`.

## Project Structure

```
mc-simple-launcher/
├── main.go                       # Wails application entry point
├── app.go                        # LauncherService: methods exposed to the frontend
├── internal/launcher/            # Backend logic (Go)
│   ├── error.go                  # Error type mirroring the old LauncherError enum
│   ├── java.go                   # Java path detection
│   ├── gamedir.go                # .minecraft directory detection
│   ├── versionjson.go            # Version JSON parsing + inheritance + filtering
│   ├── install.go                # Version installation (JAR, libraries, assets, natives)
│   ├── launch.go                 # JVM command builder
│   ├── process.go                # Game process spawning and output capture
│   ├── settings.go               # Settings model
│   ├── profiles.go               # Profile persistence
│   ├── locale.go                 # System language detection
│   ├── memory.go                 # Recommended memory calculation
│   └── paths.go                  # OS data directories
├── build/                        # Wails build configuration and platform assets
├── src/                          # Frontend (React + TypeScript)
│   ├── bindings/                 # Auto-generated Go bindings (do not edit)
│   ├── components/
│   │   ├── layout/               # ActionBar, DebugPanel
│   │   ├── settings/             # Setting cards (Java, GameDir, Version, Profile, Memory)
│   │   ├── modals/               # InstallVersionModal, ReportBugModal
│   │   └── ui/                   # Shadcn UI primitives
│   ├── hooks/
│   ├── lib/
│   │   ├── backend.ts            # Typed wrappers around the generated bindings
│   │   ├── i18n.ts               # i18next config
│   │   └── utils.ts
│   ├── locales/                  # en.json, es.json
│   ├── pages/                    # LauncherPage
│   ├── store/                    # Zustand store (launcher-store.ts)
│   └── styles/                   # globals.css
├── Taskfile.yml                  # Build/dev tasks
├── package.json
└── vite.config.ts
```

## Architecture

### Data Flow

```
User Action → Zustand Action → backend.ts → LauncherService (Go) → internal/launcher
                  ↑                                                        │
                  │                                                        ▼
             Update state ←─── Result (via JS promise or Wails event) ←─────
```

Install progress is reported via Wails events (`install-progress` with `{ percent, message }`).

### Go Modules

| Module | Responsibility |
|--------|---------------|
| `java.go` | Cross-platform Java detection (6 fallback strategies) |
| `gamedir.go` | `.minecraft` directory detection + open-in-explorer |
| `versionjson.go` | Parse version JSON, resolve inheritance, filter libraries/args by OS |
| `install.go` | Download/extract client JAR, libraries, natives, assets with SHA-1 verification |
| `launch.go` | Build JVM command with tokens, classpath, memory args |
| `process.go` | Spawn game process and capture output |
| `settings.go` | Settings model |
| `profiles.go` | Save/load profiles and settings as JSON |
| `app.go` | All bound service methods (former Tauri commands) |

### Version JSON Handling

The launcher fully supports Mojang's version JSON format:
- **Inheritance resolution** — Merges `inheritsFrom` parent versions
- **Rule evaluation** — Libraries and arguments are filtered by OS (`name`, `arch`, `version`)
- **Token substitution** — All `${tokens}` (e.g. `${auth_player_name}`, `${game_directory}`, `${classpath}`) are replaced with actual values
- **Memory extraction** — Parses `-Xms`/`-Xmx` from JVM arguments to recommend memory values

## Usage

1. **Java** — Click "Detect" to auto-find Java, or browse manually.
2. **Game Directory** — Click "Detect" to find your `.minecraft` folder, or browse manually.
3. **Version** — Select an installed version from the dropdown, or click "Install Version" to browse and install from Mojang's manifest. Versions are searchable and filterable by type.
4. **Profile** — Enter your desired in-game username.
5. **Memory** — Adjust min/max memory sliders. Recommended values from the version JSON are marked.
6. **Launch** — Click "Launch Game" to start Minecraft.

## Configuration

Settings are saved to the OS-specific app data directory as `profiles.json` (older `settings.json` files are migrated automatically on first run):
- **Windows**: `%APPDATA%/dev.schiavoni.mc-simple-launcher/profiles.json`
- **macOS**: `~/Library/Application Support/dev.schiavoni.mc-simple-launcher/profiles.json`
- **Linux**: `~/.local/share/dev.schiavoni.mc-simple-launcher/profiles.json`

The application identifier (`dev.schiavoni.mc-simple-launcher`) is unchanged from the Tauri build, so existing settings keep working after the migration.

## Localization

The launcher supports English (`en`) and Spanish (`es`). It detects your system language on startup and falls back to English if your language is not supported. Translation files are in `src/locales/`.

## License

[GNU General Public License v3.0](LICENSE)
