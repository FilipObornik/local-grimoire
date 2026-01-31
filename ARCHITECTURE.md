# Architecture

This document describes the architecture of Local Grimoire, an Electron application that provides a GUI wrapper for Claude Code CLI.

## Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                        Electron App                              │
│  ┌─────────────────────┐      ┌─────────────────────────────┐   │
│  │    Main Process     │      │      Renderer Process       │   │
│  │    (Node.js)        │◄────►│      (React + Vite)         │   │
│  │                     │ IPC  │                             │   │
│  │  - File System      │      │  - UI Components            │   │
│  │  - Claude CLI       │      │  - State Management         │   │
│  │  - Workspace Mgmt   │      │  - Code Editor              │   │
│  │  - Settings         │      │  - Chat Interface           │   │
│  └─────────────────────┘      └─────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
                                        │
                                        ▼
                              ┌─────────────────┐
                              │   Claude CLI    │
                              │  (External)     │
                              └─────────────────┘
```

## Directory Structure

```
src/
├── main/                    # Electron main process
│   ├── index.ts             # App entry point, window creation
│   ├── preload.ts           # Secure bridge between main and renderer
│   └── services/            # Main process services
│       ├── claudeCode.ts    # Claude CLI integration
│       ├── fileSystem.ts    # File operations
│       ├── workspace.ts     # Workspace management
│       ├── settings.ts      # User preferences
│       ├── chatHistory.ts   # Chat persistence
│       └── conversationPersistence.ts  # Session mapping
│
├── renderer/                # React application
│   ├── App.tsx              # Root component
│   ├── components/          # UI components
│   │   ├── ClaudePanel/     # Chat interface
│   │   ├── Editor/          # Code editor (CodeMirror)
│   │   ├── FileTree/        # File browser
│   │   ├── ChatTabs/        # Multi-chat tabs
│   │   └── Workspace/       # Workspace management UI
│   ├── stores/              # Zustand state management
│   │   ├── useClaudeStore.ts     # Claude interaction state
│   │   ├── useWorkspaceStore.ts  # Workspace state
│   │   ├── useEditorStore.ts     # Editor state
│   │   ├── useProjectStore.ts    # Project/file state
│   │   └── useLayoutStore.ts     # UI layout state
│   └── utils/               # Utility functions
│       └── citationParser.ts # Parse file citations
│
└── shared/                  # Shared between main and renderer
    ├── types.ts             # TypeScript interfaces
    └── logger.ts            # Centralized logging
```

## Main Process

The main process (`src/main/`) handles all Node.js operations that require system access.

### Services

| Service | Responsibility |
|---------|----------------|
| `claudeCode.ts` | Spawns Claude CLI, streams output, handles cancellation |
| `fileSystem.ts` | File read/write, directory watching, CLAUDE.md management |
| `workspace.ts` | Create/delete workspaces, manage symlinked folders |
| `settings.ts` | Load/save user preferences |
| `chatHistory.ts` | Persist chat sessions per workspace |
| `conversationPersistence.ts` | Map sessions to Claude's JSONL files |

### Security

- Context isolation enabled
- Node integration disabled in renderer
- Preload script exposes only necessary APIs via `contextBridge`

## Renderer Process

The renderer (`src/renderer/`) is a React application built with Vite.

### State Management

Uses [Zustand](https://github.com/pmndrs/zustand) for state management with separate stores:

```
┌──────────────────┐     ┌──────────────────┐
│  useClaudeStore  │◄───►│useWorkspaceStore │
│                  │     │                  │
│  - messages      │     │  - workspaces    │
│  - streaming     │     │  - current state │
│  - sessionId     │     │  - chat history  │
└──────────────────┘     └──────────────────┘
         │                        │
         ▼                        ▼
┌──────────────────┐     ┌──────────────────┐
│  useEditorStore  │     │ useProjectStore  │
│                  │     │                  │
│  - open tabs     │     │  - file tree     │
│  - active tab    │     │  - root path     │
│  - dirty state   │     │  - watching      │
└──────────────────┘     └──────────────────┘
```

### Key Components

| Component | Purpose |
|-----------|---------|
| `ClaudePanel` | Chat interface, message display, input |
| `CitationRenderer` | Clickable file references in responses |
| `Editor` | CodeMirror-based code editor |
| `FileTree` | Arborist-based file browser |
| `ChatTabs` | Multi-chat tab management |
| `WorkspaceSidebar` | Workspace switching |

## IPC Communication

Main and renderer communicate via IPC channels defined in `src/shared/types.ts`.

### Channel Naming Convention

```
{domain}:{action}

Examples:
- fs:read-file
- claude:execute
- workspace:create
- settings:get
```

### Message Flow Example (Chat)

```
1. User types message in ClaudePanel
2. useClaudeStore.sendPrompt() called
3. IPC: claude:execute sent to main
4. Main spawns Claude CLI with --output-format stream-json
5. Main streams parsed JSON chunks via claude:stream
6. useClaudeStore.handleStreamMessage() updates state
7. React re-renders with new content
```

## Workspace System

Workspaces allow managing multiple project folders together.

```
~/.local-grimoire/workspaces/
└── my-workspace/
    ├── workspace.json     # Metadata (id, name, folders)
    ├── CLAUDE.md          # Instructions for Claude
    ├── chat-history.json  # Persisted chat sessions
    └── folders/           # Symlinks to actual projects
        ├── project-a -> /path/to/project-a
        └── project-b -> /path/to/project-b
```

This symlink approach lets Claude see all projects in a single directory, enabling cross-project search and references.

## Citation System

The app parses Claude's responses for file citations and makes them clickable.

Supported formats:
- `[filename.ts:42]` - file with line number
- `[path/to/file.ts:10-20]` - file with line range
- `[README.md]` - file only

The `citationParser.ts` utility extracts these patterns, and `CitationRenderer` converts them to clickable links that open files in the editor.

## Build System

- **Main process**: TypeScript compiled with `tsc`
- **Renderer**: Vite with React plugin
- **Packaging**: electron-builder

### Platform Targets

| Platform | Formats |
|----------|---------|
| macOS | dmg, zip |
| Windows | NSIS installer, portable |
| Linux | AppImage, deb |

## Data Flow Diagram

```
User Input
    │
    ▼
┌─────────────────────────────────────────────────────────────┐
│ Renderer Process                                             │
│                                                             │
│  ┌─────────────┐    ┌─────────────┐    ┌─────────────┐     │
│  │ ClaudePanel │───►│ useClaudeStore │──►│   IPC       │─────┼──┐
│  └─────────────┘    └─────────────┘    └─────────────┘     │  │
│         ▲                                      ▲           │  │
│         │                                      │           │  │
│         └──────────────────────────────────────┘           │  │
│              Stream messages (claude:stream)               │  │
└─────────────────────────────────────────────────────────────┘  │
                                                                 │
    ┌────────────────────────────────────────────────────────────┘
    │
    ▼
┌─────────────────────────────────────────────────────────────┐
│ Main Process                                                 │
│                                                             │
│  ┌─────────────────┐                                        │
│  │ claudeCode.ts   │                                        │
│  │                 │                                        │
│  │ spawn('claude', │───────────┐                            │
│  │   '--output-    │           │                            │
│  │    format',     │           ▼                            │
│  │   'stream-json')│    ┌─────────────┐                     │
│  └─────────────────┘    │ Claude CLI  │                     │
│                         │ (External)  │                     │
│                         └─────────────┘                     │
└─────────────────────────────────────────────────────────────┘
```

## Logging

The application uses a centralized logger (`src/shared/logger.ts`) with:
- Module prefixes for easy filtering
- Log levels: debug, info, warn, error
- Development mode shows all logs, production only info+

Usage:
```typescript
import { loggers } from '../../shared/logger';
const log = loggers.workspace;

log.debug('Loading workspace', id);
log.error('Failed to load', error);
```
