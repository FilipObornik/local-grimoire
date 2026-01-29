# Product Requirements Document (PRD)
## Markdown Documentation Tool with Claude Code Integration

**Version:** 1.0 (MVP)  
**Date:** January 2026  
**Author:** [TBD]  
**Status:** Draft

---

## 1. Executive Summary

### 1.1 Product Vision
A minimalist, modern desktop application that combines a Markdown documentation viewer/editor with Claude Code AI integration. The unique value proposition is **clickable citations** - when Claude Code references a file or line in its responses, users can click to navigate directly to that location in the editor.

### 1.2 Target Audience
- **Primary:** Developers working with technical documentation who have a Claude Code subscription
- **Secondary:** Open source community - the project will be released as a free, open source tool
- **Educational:** Serves as a reference implementation for "AI s rozumem" (AI with reason) educational content

### 1.3 Key Objectives
1. Provide seamless integration between Markdown editing and AI assistance
2. Enable clickable file/line citations from Claude Code responses
3. Create an open source reference for building AI-integrated desktop tools
4. Leverage existing Claude Code subscription (no additional API costs)

---

## 2. Core Features and Functionality

### 2.1 Three-Panel Layout

```
┌─────────────────────────────────────────────────────────────────────┐
│  App Header (project name, settings)                                │
├──────────────┬─────────────────────────┬───────────────────────────┤
│              │                         │                           │
│  FILE TREE   │   MARKDOWN EDITOR       │   CLAUDE CODE PANEL       │
│  (200-300px) │   (flexible)            │   (300-400px)             │
│              │                         │                           │
│  📁 docs     │  ┌─────┬─────┬─────┐    │   [User Input Area]       │
│  ├── api.md  │  │Tab 1│Tab 2│ + │    │                           │
│  ├── guide.md│  └─────┴─────┴─────┘    │   [Claude Response]       │
│  └── faq.md  │                         │   "According to           │
│              │  # Authentication       │   `auth.md:45-52`,        │
│  📁 src      │                         │   the JWT token..."       │
│  └── ...     │  JWT tokens are used    │         ↓ click           │
│              │  for session mgmt...    │   ──────────────────      │
│              │         ↑               │                           │
│              │         └───────────────┼───── scrolls here         │
└──────────────┴─────────────────────────┴───────────────────────────┘
```

### 2.2 File Tree Panel (Left)

**Feature ID:** `FT-001`

| Requirement | Description | Priority |
|-------------|-------------|----------|
| FT-001-01 | Display folder structure as expandable tree | Must Have |
| FT-001-02 | Filter to show only Markdown files (.md, .mdx) by default | Must Have |
| FT-001-03 | Option to show all files | Should Have |
| FT-001-04 | Single-click to preview, double-click to open in tab | Must Have |
| FT-001-05 | Right-click context menu (rename, delete, new file) | Should Have |
| FT-001-06 | Drag & drop file reordering | Won't Have (MVP) |

**Acceptance Criteria:**
- User can open any folder via File > Open Folder or drag & drop
- Tree updates automatically when files change on disk (fs.watch)
- Current open file is highlighted in tree
- Collapsed/expanded state persists during session

### 2.3 Markdown Editor Panel (Center)

**Feature ID:** `FT-002`

| Requirement | Description | Priority |
|-------------|-------------|----------|
| FT-002-01 | Tab-based interface for multiple open files | Must Have |
| FT-002-02 | Toggle between Edit mode (raw MD) and Preview mode | Must Have |
| FT-002-03 | WYSIWYG editing - text selection enables formatting | Must Have |
| FT-002-04 | Syntax highlighting in edit mode | Must Have |
| FT-002-05 | Auto-save with configurable delay | Should Have |
| FT-002-06 | Scroll sync between edit and preview | Should Have |
| FT-002-07 | Line numbers in edit mode | Must Have |
| FT-002-08 | Search & replace (Cmd/Ctrl+F) | Must Have |

**WYSIWYG Toolbar (on text selection):**
- Bold, Italic, Strikethrough
- Heading levels (H1-H6)
- Link, Image
- Code (inline), Code block
- List (bullet, numbered)
- Quote

**Acceptance Criteria:**
- Unsaved changes indicated with dot on tab
- Cmd/Ctrl+S saves current file
- Tab can be closed with middle-click or X button
- Closing tab with unsaved changes prompts confirmation

### 2.4 Claude Code Panel (Right)

**Feature ID:** `FT-003`

| Requirement | Description | Priority |
|-------------|-------------|----------|
| FT-003-01 | Input area for user prompts | Must Have |
| FT-003-02 | Display Claude Code responses with formatting | Must Have |
| FT-003-03 | Parse and highlight file citations | Must Have |
| FT-003-04 | Clickable citations navigate to file/line | Must Have |
| FT-003-05 | Show loading indicator during processing | Must Have |
| FT-003-06 | Display tool usage (read, edit, bash) | Should Have |
| FT-003-07 | Copy response to clipboard | Should Have |
| FT-003-08 | Clear conversation button | Should Have |

**Technical Implementation:**

```typescript
// Claude Code CLI Integration
interface ClaudeCodeConfig {
  workingDirectory: string;  // Opened project folder
  outputFormat: 'json';      // Always use --output-format json
}

// Spawn Claude Code process
function executeClaudeCode(prompt: string): Promise<ClaudeResponse> {
  return new Promise((resolve, reject) => {
    const process = spawn('claude', [
      '-p', prompt,
      '--output-format', 'json'
    ], {
      cwd: config.workingDirectory
    });
    // Parse JSON response
  });
}
```

**Citation Parsing Strategy:**

```typescript
// Citation patterns to detect in Claude responses
const CITATION_PATTERNS = [
  // Backtick with line numbers: `file.md:45` or `file.md:45-52`
  /`([^`]+\.(md|mdx|txt|json|js|ts|py)[^`]*):(\d+)(?:-(\d+))?`/g,
  
  // Natural language: "in file.md on line 45"
  /in\s+[`"]?([^\s`"]+\.(md|mdx))[`"]?\s+(?:on\s+)?lines?\s+(\d+)(?:-(\d+))?/gi,
  
  // Hash format: file.md#L45 or file.md#L45-L52
  /([^\s]+\.(md|mdx))#L(\d+)(?:-L?(\d+))?/g,
  
  // Simple path reference: `docs/auth.md`
  /`((?:\.\/|\.\.\/)?[^\s`]+\.(md|mdx))`/g
];

interface Citation {
  filePath: string;
  lineStart?: number;
  lineEnd?: number;
  originalText: string;
}

function parseCitations(response: string): Citation[] {
  // Extract all citations from response text
}
```

**Acceptance Criteria:**
- Citations render as clickable links (underlined, colored)
- Clicking citation opens file in editor (or switches to existing tab)
- Editor scrolls to cited line and highlights it temporarily (2s)
- If file doesn't exist in project, shows tooltip "File not found"

### 2.5 Citation Click Behavior

**Feature ID:** `FT-004`

```
User clicks citation "auth.md:45-52"
         │
         ▼
┌─────────────────────────────────┐
│ Is auth.md already open in tab? │
└─────────────────────────────────┘
         │
    ┌────┴────┐
    │ Yes     │ No
    ▼         ▼
Switch to   Open file
existing    in new tab
tab              │
    │            │
    └─────┬──────┘
          ▼
┌─────────────────────────────────┐
│ Scroll to line 45               │
│ Highlight lines 45-52 (2 sec)   │
│ Set cursor at line 45           │
└─────────────────────────────────┘
```

---

## 3. Technical Architecture

### 3.1 Technology Stack

| Layer | Technology | Rationale |
|-------|------------|-----------|
| Framework | **Electron** | Best AI training data coverage, mature ecosystem |
| UI Framework | **React 18+** | Component reusability, large ecosystem |
| State Management | **Zustand** | Lightweight, simple API |
| Styling | **Tailwind CSS** | Utility-first, dark mode support |
| MD Editor | **CodeMirror 6** | Extensible, performant, good MD support |
| MD Preview | **react-markdown** + **remark-gfm** | GitHub-flavored MD |
| File Tree | **react-arborist** | Virtual tree, drag/drop ready |
| IPC | **Electron IPC** | Secure main/renderer communication |

### 3.2 Application Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        ELECTRON MAIN PROCESS                     │
├─────────────────────────────────────────────────────────────────┤
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────────┐  │
│  │ File System  │  │ Claude Code  │  │ Settings Manager     │  │
│  │ Service      │  │ Service      │  │                      │  │
│  │              │  │              │  │ - Theme              │  │
│  │ - readDir    │  │ - spawn CLI  │  │ - Default folder     │  │
│  │ - readFile   │  │ - parse JSON │  │ - Claude CLI path    │  │
│  │ - writeFile  │  │ - stream out │  │                      │  │
│  │ - watch      │  │              │  │                      │  │
│  └──────────────┘  └──────────────┘  └──────────────────────┘  │
│           │                │                    │               │
│           └────────────────┼────────────────────┘               │
│                            │ IPC                                │
├────────────────────────────┼────────────────────────────────────┤
│                        RENDERER PROCESS                         │
│  ┌─────────────────────────┴─────────────────────────────────┐ │
│  │                      React Application                     │ │
│  │  ┌────────────┐  ┌────────────────┐  ┌─────────────────┐  │ │
│  │  │ FileTree   │  │ EditorPanel    │  │ ClaudePanel     │  │ │
│  │  │ Component  │  │                │  │                 │  │ │
│  │  │            │  │ ┌────────────┐ │  │ ┌─────────────┐ │  │ │
│  │  │            │  │ │ TabBar     │ │  │ │ InputArea   │ │  │ │
│  │  │            │  │ └────────────┘ │  │ └─────────────┘ │  │ │
│  │  │            │  │ ┌────────────┐ │  │ ┌─────────────┐ │  │ │
│  │  │            │  │ │ CodeMirror │ │  │ │ Response    │ │  │ │
│  │  │            │  │ │ / Preview  │ │  │ │ + Citations │ │  │ │
│  │  │            │  │ └────────────┘ │  │ └─────────────┘ │  │ │
│  │  └────────────┘  └────────────────┘  └─────────────────┘  │ │
│  │                                                            │ │
│  │  ┌─────────────────────────────────────────────────────┐  │ │
│  │  │                   Zustand Store                      │  │ │
│  │  │  - openFiles[]  - currentFile  - projectPath         │  │ │
│  │  │  - claudeHistory[]  - settings                       │  │ │
│  │  └─────────────────────────────────────────────────────┘  │ │
│  └───────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
```

### 3.3 Data Models

```typescript
// Core Types
interface Project {
  path: string;
  name: string;
  lastOpened: Date;
}

interface OpenFile {
  id: string;           // UUID
  path: string;         // Relative to project root
  content: string;
  isDirty: boolean;
  cursorPosition: { line: number; column: number };
  scrollPosition: number;
}

interface Tab {
  fileId: string;
  title: string;        // Filename
  isActive: boolean;
}

interface ClaudeMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  citations?: Citation[];
  toolCalls?: ToolCall[];
}

interface Citation {
  id: string;
  filePath: string;
  lineStart?: number;
  lineEnd?: number;
  originalText: string;  // Text that was matched
  startIndex: number;    // Position in response
  endIndex: number;
}

interface ToolCall {
  type: 'read' | 'edit' | 'bash' | 'grep';
  target: string;
  status: 'pending' | 'complete' | 'error';
}

interface AppSettings {
  theme: 'dark' | 'light';
  claudeCliPath: string | null;  // Auto-detected or manual
  defaultProjectPath: string | null;
  autoSaveDelay: number;  // ms, 0 = disabled
  fontSize: number;
  fontFamily: string;
}
```

### 3.4 Claude Code CLI Integration

```typescript
// main/services/claudeCodeService.ts

import { spawn, ChildProcess } from 'child_process';
import { EventEmitter } from 'events';

interface ClaudeCodeResponse {
  messages: Array<{
    role: string;
    content: Array<{ type: string; text?: string }>;
  }>;
  result: {
    content: Array<{ type: string; text: string }>;
  };
}

class ClaudeCodeService extends EventEmitter {
  private cliPath: string;
  private workingDirectory: string;
  private currentProcess: ChildProcess | null = null;

  constructor(cliPath: string, workingDirectory: string) {
    super();
    this.cliPath = cliPath;
    this.workingDirectory = workingDirectory;
  }

  async detectCliPath(): Promise<string | null> {
    // Try common locations
    const paths = [
      '/usr/local/bin/claude',
      '/opt/homebrew/bin/claude',
      `${process.env.HOME}/.npm-global/bin/claude`,
      // Windows paths
      `${process.env.APPDATA}\\npm\\claude.cmd`,
    ];
    
    for (const p of paths) {
      if (await this.fileExists(p)) return p;
    }
    
    // Try 'which claude' / 'where claude'
    return this.findInPath('claude');
  }

  async execute(prompt: string): Promise<ClaudeCodeResponse> {
    return new Promise((resolve, reject) => {
      const args = ['-p', prompt, '--output-format', 'json'];
      
      this.currentProcess = spawn(this.cliPath, args, {
        cwd: this.workingDirectory,
        env: { ...process.env }
      });

      let stdout = '';
      let stderr = '';

      this.currentProcess.stdout?.on('data', (data) => {
        stdout += data.toString();
        this.emit('data', data.toString());
      });

      this.currentProcess.stderr?.on('data', (data) => {
        stderr += data.toString();
      });

      this.currentProcess.on('close', (code) => {
        this.currentProcess = null;
        if (code === 0) {
          try {
            const response = JSON.parse(stdout);
            resolve(response);
          } catch (e) {
            reject(new Error('Failed to parse Claude response'));
          }
        } else {
          reject(new Error(stderr || `Process exited with code ${code}`));
        }
      });
    });
  }

  cancel(): void {
    if (this.currentProcess) {
      this.currentProcess.kill('SIGTERM');
      this.currentProcess = null;
    }
  }
}
```

---

## 4. User Interface Design

### 4.1 Design Principles

- **Minimalist:** Clean interface without visual clutter
- **Modern:** Contemporary design trends (dark theme default, subtle animations)
- **Focused:** Content-first approach, chrome minimized
- **Accessible:** Proper contrast, keyboard navigation

### 4.2 Color Palette (Dark Theme)

```css
:root {
  /* Backgrounds */
  --bg-primary: #1a1a1a;      /* Main panels */
  --bg-secondary: #242424;    /* Sidebars, headers */
  --bg-tertiary: #2d2d2d;     /* Hover states, cards */
  --bg-input: #333333;        /* Input fields */
  
  /* Text */
  --text-primary: #e0e0e0;
  --text-secondary: #a0a0a0;
  --text-muted: #666666;
  
  /* Accents */
  --accent-primary: #6366f1;   /* Indigo - links, focus */
  --accent-secondary: #818cf8; /* Light indigo - hover */
  --accent-citation: #34d399;  /* Emerald - citations */
  
  /* Borders */
  --border-subtle: #333333;
  --border-strong: #444444;
  
  /* Status */
  --status-success: #22c55e;
  --status-warning: #eab308;
  --status-error: #ef4444;
}
```

### 4.3 Typography

```css
:root {
  --font-ui: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
  --font-mono: 'JetBrains Mono', 'Fira Code', monospace;
  
  --text-xs: 0.75rem;    /* 12px */
  --text-sm: 0.875rem;   /* 14px */
  --text-base: 1rem;     /* 16px */
  --text-lg: 1.125rem;   /* 18px */
}
```

### 4.4 Component Specifications

**File Tree Item:**
```
┌──────────────────────────────────────┐
│ ▶ 📁 docs                    │ <- folder, collapsed
│   📄 README.md               │ <- file
│   📄 api.md ●                │ <- modified indicator
│   📄 guide.md ← active       │ <- highlighted bg
└──────────────────────────────────────┘
Height: 28px per item
Indent: 16px per level
Icon: 16x16px
```

**Tab Bar:**
```
┌─────────────┬─────────────┬─────────────┬─────┐
│ README.md  ×│ api.md   ● ×│ guide.md  ×│  +  │
└─────────────┴─────────────┴─────────────┴─────┘
Active tab: lighter bg, accent border-bottom
Modified: ● indicator before ×
```

**Citation in Response:**
```
According to `auth.md:45-52`, the authentication
              └─────────────┘
              ↑ underline, green color
              ↑ cursor: pointer
              ↑ hover: lighter bg
```

---

## 5. Onboarding & Configuration

### 5.1 First Launch Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                                                                 │
│                    Welcome to [App Name]                        │
│                                                                 │
│  ┌───────────────────────────────────────────────────────────┐ │
│  │                                                           │ │
│  │   1. Claude Code CLI Status                               │ │
│  │      ✅ Detected at /usr/local/bin/claude                 │ │
│  │      OR                                                   │ │
│  │      ⚠️ Claude Code not found                             │ │
│  │      → Install from: https://docs.anthropic.com/...       │ │
│  │                                                           │ │
│  └───────────────────────────────────────────────────────────┘ │
│                                                                 │
│  ┌───────────────────────────────────────────────────────────┐ │
│  │                                                           │ │
│  │   2. Open a Project Folder                                │ │
│  │                                                           │ │
│  │      [ Select Folder... ]                                 │ │
│  │                                                           │ │
│  └───────────────────────────────────────────────────────────┘ │
│                                                                 │
│                                         [ Get Started → ]       │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

### 5.2 Settings Panel

```typescript
interface SettingsSchema {
  general: {
    theme: 'dark' | 'light';
    language: string;  // Future: i18n
  };
  editor: {
    fontSize: number;
    fontFamily: string;
    tabSize: number;
    wordWrap: boolean;
    autoSave: boolean;
    autoSaveDelay: number;
  };
  claudeCode: {
    cliPath: string;
    // Future: custom flags, model selection
  };
}
```

---

## 6. Development Phases

### Phase 1: Foundation (MVP) - 4-6 weeks

| Week | Focus | Deliverables |
|------|-------|--------------|
| 1-2 | Project Setup | Electron + React scaffold, build pipeline, basic window |
| 2-3 | File Tree | Directory reading, tree component, file selection |
| 3-4 | Editor | CodeMirror integration, tabs, basic MD editing |
| 4-5 | Claude Integration | CLI detection, spawn process, JSON parsing |
| 5-6 | Citations | Pattern matching, click handling, scroll-to-line |

**MVP Definition of Done:**
- [ ] Can open folder and browse files
- [ ] Can open, edit, and save Markdown files
- [ ] Can send prompts to Claude Code
- [ ] Citations are clickable and navigate to correct location
- [ ] macOS build works

### Phase 2: Polish - 2-3 weeks

- WYSIWYG formatting toolbar
- Preview mode toggle
- Settings persistence
- Error handling improvements
- Performance optimization

### Phase 3: Cross-Platform - 2 weeks

- Windows build & testing
- Linux build & testing
- Platform-specific adjustments (paths, fonts)

### Phase 4: Open Source Release - 1 week

- Documentation (README, CONTRIBUTING)
- License selection
- GitHub repository setup
- Release workflow (GitHub Actions)

---

## 7. Technical Challenges & Mitigations

| Challenge | Risk | Mitigation |
|-----------|------|------------|
| Claude CLI output format changes | Medium | Abstract parser, version detection |
| Large file performance | Medium | Virtual scrolling, lazy loading |
| Cross-platform CLI detection | Low | Platform-specific path lists + PATH search |
| Citation pattern false positives | Medium | Configurable patterns, user feedback |
| Claude Code session management | Low | Rely on CC's own session handling |

---

## 8. Future Expansion Possibilities

**Not in MVP, but considered for future:**

1. **Git Integration** - Show diff status, commit from app
2. **Multiple AI Providers** - Support Cursor, Copilot CLI
3. **Split View** - Side-by-side edit/preview
4. **Custom Citation Patterns** - User-defined regex
5. **Export** - PDF, HTML export of documentation
6. **Collaboration** - Real-time multi-user editing
7. **Plugins** - Extension system for custom functionality
8. **Search** - Full-text search across project

---

## 9. Success Metrics

| Metric | Target | Measurement |
|--------|--------|-------------|
| First meaningful interaction | < 60 seconds | Time from launch to first Claude response |
| Citation click accuracy | > 95% | Correct file + line navigation |
| App startup time | < 3 seconds | Cold start to interactive |
| Memory usage | < 300MB | Idle with 5 files open |
| GitHub stars (post-release) | 100+ in 3 months | Community interest indicator |

---

## 10. Open Questions

1. **Project Name** - TBD by author
2. **License** - MIT recommended for maximum adoption
3. **Streaming** - Should Claude responses stream or wait for complete? (Recommend: stream for better UX)
4. **Light Theme** - Include in MVP or defer?

---

## Appendix A: Useful Resources

- [Electron Documentation](https://www.electronjs.org/docs)
- [Claude Code CLI Reference](https://docs.anthropic.com/claude-code)
- [CodeMirror 6](https://codemirror.net/)
- [react-arborist](https://github.com/brimdata/react-arborist)
- [Zustand](https://github.com/pmndrs/zustand)

---

*This PRD was generated collaboratively with Claude AI for the "AI s rozumem" educational project.*
