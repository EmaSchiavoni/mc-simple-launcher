# MC Simple Launcher

A lightweight, offline-only Minecraft launcher built with **Tauri v2** (Rust backend) and **React + TypeScript** frontend. No Microsoft auth — just enter a username and play.

## Features

- **Offline mode** — Username-based authentication, no Microsoft account required.
- **Version management** — Browse, install, and launch any Minecraft version (releases, snapshots, old betas/alphas).
- **Automatic Java detection** — Finds Java via `JAVA_HOME`, `PATH`, Windows Registry, `/usr/libexec/java_home` (macOS), or `/usr/lib/jvm/` (Linux).
- **Automatic game directory detection** — Finds `.minecraft` in OS-specific default locations.
- **Full Minecraft installation** — Downloads client JAR, libraries, native libraries, and assets. Verifies SHA-1 checksums.
- **Version inheritance resolution** — Merges parent version JSON for inherited version types.
- **OS-aware library/argument filtering** — Correctly evaluates Mojang's rule system for cross-platform compatibility.
- **Token substitution** — Replaces all `${tokens}` in JVM and game arguments (classpath, natives, assets, etc.).
- **Detached process launch** — Game runs independently after launcher closes (Windows: `DETACHED_PROCESS`, Unix: standard spawn).
- **Settings persistence** — Java path, game directory, memory, and theme saved to app data directory.
- **Multi-language** — English and Spanish. Auto-detects system language, falls back to English.
- **Dark/light theme** — System-aware with manual toggle.
- **Responsive sidebar UI** — Fixed sidebar with anchor-linked cards, Vercel-inspired Geist font, subtle animations.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Desktop framework | [Tauri v2](https://v2.tauri.app/) |
| Frontend | React 18 + TypeScript (Vite) |
| State management | Zustand |
| UI library | Shadcn UI (Radix primitives) |
| Styling | Tailwind CSS v4 |
| Routing | React Router v6 |
| Icons | Lucide React |
| Internationalization | i18next + react-i18next |
| Package manager | pnpm |

### Rust Dependencies

| Crate | Purpose |
|-------|---------|
| `tauri` v2 | Desktop framework |
| `tauri-plugin-shell` v2 | Process spawning |
| `reqwest` 0.12 (rustls-tls) | HTTP client for Mojang API |
| `serde` / `serde_json` | JSON serialization |
| `tokio` | Async runtime |
| `thiserror` | Error handling |
| `uuid` v3 | Offline UUID generation |
| `zip` | Native library extraction |
| `sha1` | Asset validation |
| `dirs` | OS directory detection |
| `sys-locale` | System language detection |

## Prerequisites

- **Node.js** >= 18
- **pnpm** (`npm install -g pnpm`)
- **Rust** (install via [rustup](https://rustup.rs/))
- **Tauri system dependencies** — See [Tauri v2 prerequisites](https://v2.tauri.app/start/prerequisites/)

## Development

```bash
# Install frontend dependencies
pnpm install

# Run in development mode (hot-reload, full app)
pnpm tauri dev

# Run Rust tests only (no UI)
cd src-tauri && cargo test

# Run Rust tests with output (no UI)
cd src-tauri && cargo test -- --nocapture

# Build the Rust backend and run the app (run pnpm tauri dev prev.)
cd src-tauri && cargo run

# Build the Rust backend without running the app
cd src-tauri && cargo build
```

The Vite dev server runs on `http://localhost:1420` and Tauri loads it in a native window (1100x750).

### Build

```bash
pnpm tauri build
```

The bundled installer/executable will be in `src-tauri/target/release/bundle/`.

## Project Structure

```
mc-simple-launcher/
├── src/                          # Frontend (React + TypeScript)
│   ├── components/
│   │   ├── layout/               # Sidebar, MainContent, Layout
│   │   ├── settings/             # Setting cards (Java, GameDir, Version, etc.)
│   │   ├── modals/               # InstallVersionModal
│   │   ├── ui/                   # Shadcn UI primitives
│   │   └── ThemeToggle.tsx
│   ├── hooks/
│   ├── lib/
│   │   ├── i18n.ts               # i18next config
│   │   ├── tauri.ts              # Typed invoke wrappers
│   │   └── utils.ts
│   ├── locales/                  # en.json, es.json
│   ├── pages/                    # LauncherPage
│   ├── store/                    # Zustand store (launcher-store.ts)
│   └── styles/                   # globals.css
├── src-tauri/                    # Backend (Rust)
│   ├── src/
│   │   ├── main.rs / lib.rs      # Entry points
│   │   ├── commands.rs           # All #[tauri::command] functions
│   │   ├── error.rs              # Unified LauncherError enum
│   │   ├── java.rs               # Java path detection
│   │   ├── game_dir.rs           # .minecraft directory detection
│   │   ├── manifest.rs           # Version manifest fetching
│   │   ├── version_json.rs       # Version JSON parsing + inheritance + filtering
│   │   ├── install.rs            # Version installation (JAR, libraries, assets, natives)
│   │   ├── launch.rs             # JVM command builder
│   │   ├── process.rs            # Detached process spawning
│   │   └── settings.rs           # Settings persistence
│   ├── Cargo.toml
│   └── tauri.conf.json
├── package.json
├── vite.config.ts
└── AGENTS.md
```

## Architecture

### Data Flow

```
User Action → Zustand Action → tauri.ts (invoke) → Rust command → Module logic
                  ↑                                                        │
                  │                                                        ▼
             Update state ←─── Result (via JS promise or Tauri event) ←─────
```

Install progress is reported via Tauri events (`install-progress` with `{ percent, message }`).

### Rust Modules

| Module | Responsibility |
|--------|---------------|
| `java.rs` | Cross-platform Java detection (6 fallback strategies) |
| `game_dir.rs` | `.minecraft` directory detection + open-in-explorer |
| `manifest.rs` | Fetch version manifest from `launchermeta.mojang.com` |
| `version_json.rs` | Parse version JSON, resolve inheritance, filter libraries/args by OS |
| `install.rs` | Download/extract client JAR, libraries, natives, assets with SHA-1 verification |
| `launch.rs` | Build JVM command with tokens, classpath, memory args |
| `process.rs` | Spawn game as detached process |
| `settings.rs` | Save/load user settings as JSON |
| `commands.rs` | All Tauri command handlers |

### Version JSON Handling

The launcher fully supports Mojang's version JSON format:
- **Inheritance resolution** — Merges `inherits_from` parent versions
- **Rule evaluation** — Libraries and arguments are filtered by OS (`name`, `arch`, `version`)
- **Token substitution** — All `${tokens}` (e.g. `${auth_player_name}`, `${game_directory}`, `${classpath}`) are replaced with actual values
- **Memory extraction** — Parses `-Xms`/`-Xmx` from JVM arguments to recommend memory values

## Usage

1. **Java** — Click "Detect" to auto-find Java, or browse manually.
2. **Game Directory** — Click "Detect" to find your `.minecraft` folder, or browse manually.
3. **Version** — Select an installed version from the dropdown, or click "Install Version" to browse and install from Mojang's manifest. Versions are searchable and filterable by type.
4. **Profile** — Enter your desired in-game username.
5. **Memory** — Adjust min/max memory sliders. Recommended values from the version JSON are marked.
6. **Launch** — Click "Launch Game" to start Minecraft as a detached process.

## Configuration

Settings are saved to the OS-specific app data directory as `settings.json`:
- **Windows**: `%APPDATA%/dev.schiavoni.mc-simple-launcher/settings.json`
- **macOS**: `~/Library/Application Support/dev.schiavoni.mc-simple-launcher/settings.json`
- **Linux**: `~/.local/share/dev.schiavoni.mc-simple-launcher/settings.json`

## Localization

The launcher supports English (`en`) and Spanish (`es`). It detects your system language on startup and falls back to English if your language is not supported. Translation files are in `src/locales/`.

## License

[GNU General Public License v3.0](LICENSE)
