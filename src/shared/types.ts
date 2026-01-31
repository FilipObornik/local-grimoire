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
  toolCalls?: ToolCall[];
  thinking?: string;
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

// Stream-JSON format types for Claude CLI output
export interface ToolCall {
  id: string;
  name: string;
  input: Record<string, unknown>;
  status: 'running' | 'completed' | 'error';
  result?: string;
}

export interface ContentBlock {
  type: 'text' | 'tool_use' | 'tool_result' | 'thinking';
  text?: string;
  id?: string;
  name?: string;
  input?: Record<string, unknown>;
  tool_use_id?: string;
  content?: string | Array<{ type: string; text?: string }>;
  thinking?: string;
}

export interface AssistantMessage {
  id: string;
  type: 'message';
  role: 'assistant';
  content: ContentBlock[];
  stop_reason: string | null;
}

export type StreamMessage =
  | { type: 'system'; subtype: 'init'; session_id: string; tools: string[]; model: string }
  | { type: 'assistant'; message: AssistantMessage; session_id: string }
  | { type: 'user'; message: { role: 'user'; content: ContentBlock[] }; session_id: string }
  | { type: 'result'; subtype: 'success' | 'error'; result?: string; is_error?: boolean; duration_ms?: number; total_cost_usd?: number; session_id: string }

// Chat types
export interface Chat {
  id: string;
  sessionId: string | null;  // null = new chat without session
  createdAt: number;
  lastActiveAt: number;
  name?: string;  // first message or auto-generated
}

export interface ChatHistoryData {
  chats: Chat[];
  openChatIds: string[];
  activeChatId?: string | null;  // Last active chat to restore on refresh
}

// Workspace types
export interface WorkspaceFolder {
  id: string;
  name: string;           // Název symlinku (originální jméno + suffix při konfliktu)
  originalPath: string;   // Skutečná cesta na disku
  addedAt: number;
}

export interface WorkspaceMetadata {
  id: string;
  name: string;
  createdAt: number;
  lastOpenedAt: number;
  folders: WorkspaceFolder[];
  version: 1;
}

export interface Workspace extends WorkspaceMetadata {
  path: string;           // Cesta k workspace složce
  foldersPath: string;    // Cesta k folders/ (cwd pro Claude)
}

export interface WorkspaceSummary {
  id: string;
  name: string;
  path: string;
  folderCount: number;
  lastOpenedAt: number;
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
  lastWorkspaceId?: string;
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

  // Workspace
  WORKSPACE_LIST: 'workspace:list',
  WORKSPACE_CREATE: 'workspace:create',
  WORKSPACE_OPEN: 'workspace:open',
  WORKSPACE_DELETE: 'workspace:delete',
  WORKSPACE_ADD_FOLDER: 'workspace:add-folder',
  WORKSPACE_REMOVE_FOLDER: 'workspace:remove-folder',

  // Chat history
  CHAT_HISTORY_LOAD: 'chat-history:load',
  CHAT_HISTORY_SAVE: 'chat-history:save',
  CHAT_HISTORY_CREATE_CHAT: 'chat-history:create-chat',
  CHAT_HISTORY_UPDATE_CHAT: 'chat-history:update-chat',
  CHAT_HISTORY_DELETE_CHAT: 'chat-history:delete-chat',

  // Window
  MINIMIZE: 'window:minimize',
  MAXIMIZE: 'window:maximize',
  CLOSE: 'window:close',
} as const;
