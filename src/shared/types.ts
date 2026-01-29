// File system types
export interface FileNode {
  id: string;
  name: string;
  path: string;
  isDirectory: boolean;
  children?: FileNode[];
}

export interface FileContent {
  path: string;
  content: string;
  lastModified: number;
}

// Editor types
export interface EditorTab {
  id: string;
  path: string;
  name: string;
  content: string;
  isDirty: boolean;
  lastSaved?: number;
}

// Citation types
export interface Citation {
  filePath: string;
  lineStart: number;
  lineEnd?: number;
  rawText: string;
  startIndex: number;
  endIndex: number;
}

// Claude types
export interface ClaudeMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
}

export interface ClaudeResponse {
  type: string;
  message?: string;
  content?: string;
  tool_use?: {
    name: string;
    input: Record<string, unknown>;
  };
}

// Settings types
export interface Settings {
  theme: 'dark' | 'light';
  fontSize: number;
  autoSave: boolean;
  autoSaveDelay: number;
  showHiddenFiles: boolean;
  claudePath?: string;
  lastOpenedFolder?: string;
}

// IPC channel names
export const IPC_CHANNELS = {
  // File system
  OPEN_FOLDER_DIALOG: 'fs:open-folder-dialog',
  READ_DIRECTORY: 'fs:read-directory',
  READ_FILE: 'fs:read-file',
  WRITE_FILE: 'fs:write-file',
  WATCH_DIRECTORY: 'fs:watch-directory',
  UNWATCH_DIRECTORY: 'fs:unwatch-directory',
  FILE_CHANGED: 'fs:file-changed',

  // Claude
  CLAUDE_EXECUTE: 'claude:execute',
  CLAUDE_STREAM: 'claude:stream',
  CLAUDE_CANCEL: 'claude:cancel',
  CLAUDE_CHECK: 'claude:check',

  // Settings
  GET_SETTINGS: 'settings:get',
  SET_SETTINGS: 'settings:set',

  // Window
  MINIMIZE: 'window:minimize',
  MAXIMIZE: 'window:maximize',
  CLOSE: 'window:close',
} as const;
