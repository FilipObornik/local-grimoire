# Local Grimoire

A desktop application that provides a GUI for [Claude Code](https://claude.ai/download) CLI with workspace management, multi-chat support, and clickable file citations.

## Features

- **Workspace Management** – Organize multiple project folders into workspaces with symlink-based aggregation
- **Multi-Chat Tabs** – Run multiple conversations per workspace with tab-based navigation
- **Clickable Citations** – File references in Claude's responses become clickable links (`[file.ts:42]`)
- **Integrated Editor** – CodeMirror-based editor with syntax highlighting
- **File Browser** – Navigate project files with drag-and-drop support
- **Session Persistence** – Conversations persist across app restarts
- **Cross-Platform** – Available for macOS, Windows, and Linux

## Requirements

- [Claude Code CLI](https://claude.ai/download) installed and authenticated
- Node.js 18+ (for development)

## Installation

### From Release

Download the latest release for your platform from the [Releases](../../releases) page.

### From Source

```bash
# Clone the repository
git clone https://github.com/your-username/local-grimoire.git
cd local-grimoire

# Install dependencies
npm install

# Build and run
npm run build && npm run start
```

## Building

```bash
# Build for current platform
npm run package

# Output will be in the release/ directory
```

### Platform-Specific Builds

The app can be built for:

| Platform | Formats |
|----------|---------|
| macOS | DMG, ZIP |
| Windows | NSIS Installer, Portable |
| Linux | AppImage, DEB |

## Usage

### Workspaces

Workspaces let you group multiple project folders together. Claude can search and reference files across all folders in a workspace.

1. Launch the app – a default workspace is created automatically
2. Click the **+** button in the sidebar to add project folders
3. Each folder appears as a symlink in the workspace, enabling cross-project operations

### Chat

1. Type your message in the input field at the bottom
2. Claude Code processes your request with access to all workspace files
3. File references in responses (like `[src/main.ts:15]`) are clickable
4. Use **Cmd/Ctrl + N** to create a new chat tab

### Editor

- Click any file in the tree to open it in the editor
- Click citations in chat to jump to specific lines
- Changes are auto-saved

## Project Structure

```
src/
├── main/           # Electron main process
│   └── services/   # File system, Claude CLI, workspace management
├── renderer/       # React application
│   ├── components/ # UI components
│   └── stores/     # Zustand state management
└── shared/         # Shared types and utilities
```

See [ARCHITECTURE.md](ARCHITECTURE.md) for detailed documentation.

## Development

```bash
# Development mode (two terminals needed)
npm run dev        # Terminal 1: Start TypeScript watcher and Vite dev server
npm run start:dev  # Terminal 2: Start Electron in dev mode

# Production build and run
npm run build && npm run start

# Lint and format
npm run lint
npm run format
```

## How It Works

Local Grimoire wraps the Claude Code CLI, providing:

1. **Workspace Abstraction** – Multiple folders are symlinked into a single directory that Claude sees as its working directory
2. **Stream Processing** – Claude's `--output-format stream-json` output is parsed and rendered in real-time
3. **Session Management** – Session IDs are tracked per chat, enabling conversation continuity
4. **Citation Parsing** – Regex-based extraction of file references from Claude's markdown responses

## License

[MIT](LICENSE)

## Acknowledgments

- [Claude](https://claude.ai) by Anthropic
- [Electron](https://www.electronjs.org/)
- [React](https://react.dev/)
- [CodeMirror](https://codemirror.net/)
- [Zustand](https://github.com/pmndrs/zustand)
