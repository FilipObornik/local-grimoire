import { contextBridge, ipcRenderer } from 'electron';

/**
 * IMPORTANT: Types and IPC channels are defined inline in this file because
 * preload scripts run in a sandboxed environment and cannot import from
 * other modules at runtime.
 *
 * The canonical type definitions are in: src/shared/types.ts
 * When updating types, ensure both files stay in sync.
 *
 * IPC channel names are also defined in: src/shared/types.ts
 */

// IPC channel names - keep in sync with src/shared/types.ts
const IPC_CHANNELS = {
  OPEN_FOLDER_DIALOG: 'fs:open-folder-dialog',
  READ_DIRECTORY: 'fs:read-directory',
  READ_FILE: 'fs:read-file',
  WRITE_FILE: 'fs:write-file',
  WATCH_DIRECTORY: 'fs:watch-directory',
  UNWATCH_DIRECTORY: 'fs:unwatch-directory',
  FILE_CHANGED: 'fs:file-changed',
  FIND_FILE: 'fs:find-file',
  RENAME_FILE: 'fs:rename-file',
  DELETE_FILE: 'fs:delete-file',
  MOVE_FILE: 'fs:move-file',
  CREATE_FOLDER: 'fs:create-folder',
  CLAUDE_EXECUTE: 'claude:execute',
  CLAUDE_STREAM: 'claude:stream',
  CLAUDE_CANCEL: 'claude:cancel',
  CLAUDE_CHECK: 'claude:check',
  GET_SETTINGS: 'settings:get',
  SET_SETTINGS: 'settings:set',
  WORKSPACE_LIST: 'workspace:list',
  WORKSPACE_CREATE: 'workspace:create',
  WORKSPACE_OPEN: 'workspace:open',
  WORKSPACE_DELETE: 'workspace:delete',
  WORKSPACE_ADD_FOLDER: 'workspace:add-folder',
  WORKSPACE_REMOVE_FOLDER: 'workspace:remove-folder',
  WORKSPACE_GET_DEFAULT_CLAUDE_MD: 'workspace:get-default-claude-md',
  CONVERSATION_LOAD: 'conversation:load',
  CONVERSATION_SAVE_SESSION_ID: 'conversation:save-session-id',
  CONVERSATION_GET_SESSION_ID: 'conversation:get-session-id',
  CHAT_HISTORY_LOAD: 'chat-history:load',
  CHAT_HISTORY_SAVE: 'chat-history:save',
  CHAT_HISTORY_CREATE_CHAT: 'chat-history:create-chat',
  CHAT_HISTORY_UPDATE_CHAT: 'chat-history:update-chat',
  CHAT_HISTORY_DELETE_CHAT: 'chat-history:delete-chat',
} as const;

// Type definitions for the renderer - keep in sync with src/shared/types.ts
interface FileNode {
  id: string;
  name: string;
  path: string;
  isDirectory: boolean;
  children?: FileNode[];
}

interface FileContent {
  path: string;
  content: string;
  lastModified: number;
}

interface Settings {
  theme: 'dark' | 'light';
  fontSize: number;
  autoSave: boolean;
  autoSaveDelay: number;
  showHiddenFiles: boolean;
  claudePath?: string;
  lastOpenedFolder?: string;
  lastWorkspaceId?: string;
}

interface WorkspaceFolder {
  id: string;
  name: string;
  originalPath: string;
  addedAt: number;
}

interface WorkspaceMetadata {
  id: string;
  name: string;
  createdAt: number;
  lastOpenedAt: number;
  folders: WorkspaceFolder[];
  version: 1;
}

interface Workspace extends WorkspaceMetadata {
  path: string;
  foldersPath: string;
}

interface WorkspaceSummary {
  id: string;
  name: string;
  path: string;
  folderCount: number;
  lastOpenedAt: number;
}

interface ClaudeMessage {
  role: 'user' | 'assistant' | 'tool';
  content: string;
  timestamp: number;
  toolCall?: {
    id: string;
    name: string;
    input: Record<string, unknown>;
    status: 'running' | 'completed' | 'error';
    result?: string;
  };
  thinking?: string;
}

interface Chat {
  id: string;
  sessionId: string | null;
  createdAt: number;
  lastActiveAt: number;
  name?: string;
}

interface ChatHistoryData {
  chats: Chat[];
  openChatIds: string[];
  activeChatId?: string | null;
}

// Expose protected methods to the renderer process
contextBridge.exposeInMainWorld('electronAPI', {
  // File system
  openFolderDialog: (skipClaudeMd?: boolean): Promise<string | null> =>
    ipcRenderer.invoke(IPC_CHANNELS.OPEN_FOLDER_DIALOG, skipClaudeMd),

  readDirectory: (dirPath: string): Promise<FileNode[]> =>
    ipcRenderer.invoke(IPC_CHANNELS.READ_DIRECTORY, dirPath),

  readFile: (filePath: string): Promise<FileContent> =>
    ipcRenderer.invoke(IPC_CHANNELS.READ_FILE, filePath),

  writeFile: (filePath: string, content: string): Promise<void> =>
    ipcRenderer.invoke(IPC_CHANNELS.WRITE_FILE, filePath, content),

  watchDirectory: (dirPath: string): Promise<void> =>
    ipcRenderer.invoke(IPC_CHANNELS.WATCH_DIRECTORY, dirPath),

  unwatchDirectory: (dirPath: string): Promise<void> =>
    ipcRenderer.invoke(IPC_CHANNELS.UNWATCH_DIRECTORY, dirPath),

  findFile: (rootPath: string, fileName: string): Promise<string | null> =>
    ipcRenderer.invoke(IPC_CHANNELS.FIND_FILE, rootPath, fileName),

  renameFile: (oldPath: string, newName: string): Promise<string> =>
    ipcRenderer.invoke(IPC_CHANNELS.RENAME_FILE, oldPath, newName),

  deleteFile: (filePath: string): Promise<void> =>
    ipcRenderer.invoke(IPC_CHANNELS.DELETE_FILE, filePath),

  moveFile: (sourcePath: string, targetDir: string): Promise<string> =>
    ipcRenderer.invoke(IPC_CHANNELS.MOVE_FILE, sourcePath, targetDir),

  createFolder: (parentDir: string, folderName: string): Promise<string> =>
    ipcRenderer.invoke(IPC_CHANNELS.CREATE_FOLDER, parentDir, folderName),

  onFileChanged: (callback: (event: string, filePath: string) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, eventType: string, filePath: string) => {
      callback(eventType, filePath);
    };
    ipcRenderer.on(IPC_CHANNELS.FILE_CHANGED, listener);
    return () => ipcRenderer.removeListener(IPC_CHANNELS.FILE_CHANGED, listener);
  },

  // Claude
  executeClaudeCommand: (
    prompt: string,
    workingDir: string,
    sessionId?: string | null,
    workspaceId?: string | null
  ): Promise<{ success: boolean; output: string; error?: string }> =>
    ipcRenderer.invoke(IPC_CHANNELS.CLAUDE_EXECUTE, prompt, workingDir, sessionId, workspaceId),

  onClaudeStream: (callback: (data: unknown) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, data: unknown) => callback(data);
    ipcRenderer.on(IPC_CHANNELS.CLAUDE_STREAM, listener);
    return () => ipcRenderer.removeListener(IPC_CHANNELS.CLAUDE_STREAM, listener);
  },

  cancelClaudeCommand: (): Promise<void> => ipcRenderer.invoke(IPC_CHANNELS.CLAUDE_CANCEL),

  checkClaudeInstalled: (): Promise<{ installed: boolean; path?: string; error?: string }> =>
    ipcRenderer.invoke(IPC_CHANNELS.CLAUDE_CHECK),

  // Settings
  getSettings: (): Promise<Settings> => ipcRenderer.invoke(IPC_CHANNELS.GET_SETTINGS),

  setSettings: (settings: Partial<Settings>): Promise<void> =>
    ipcRenderer.invoke(IPC_CHANNELS.SET_SETTINGS, settings),

  // Workspace
  listWorkspaces: (): Promise<WorkspaceSummary[]> =>
    ipcRenderer.invoke(IPC_CHANNELS.WORKSPACE_LIST),

  createWorkspace: (name: string): Promise<Workspace> =>
    ipcRenderer.invoke(IPC_CHANNELS.WORKSPACE_CREATE, name),

  openWorkspace: (id: string): Promise<Workspace | null> =>
    ipcRenderer.invoke(IPC_CHANNELS.WORKSPACE_OPEN, id),

  deleteWorkspace: (id: string): Promise<boolean> =>
    ipcRenderer.invoke(IPC_CHANNELS.WORKSPACE_DELETE, id),

  addFolderToWorkspace: (workspaceId: string, folderPath: string): Promise<WorkspaceFolder | null> =>
    ipcRenderer.invoke(IPC_CHANNELS.WORKSPACE_ADD_FOLDER, workspaceId, folderPath),

  removeFolderFromWorkspace: (workspaceId: string, folderId: string): Promise<boolean> =>
    ipcRenderer.invoke(IPC_CHANNELS.WORKSPACE_REMOVE_FOLDER, workspaceId, folderId),

  getDefaultClaudeMd: (): Promise<string> =>
    ipcRenderer.invoke(IPC_CHANNELS.WORKSPACE_GET_DEFAULT_CLAUDE_MD),

  // Conversation persistence
  loadConversation: (workspaceId: string, workspaceCwd: string): Promise<{ messages: ClaudeMessage[]; sessionId: string | null }> =>
    ipcRenderer.invoke(IPC_CHANNELS.CONVERSATION_LOAD, workspaceId, workspaceCwd),

  saveSessionId: (workspaceId: string, sessionId: string | null): Promise<void> =>
    ipcRenderer.invoke(IPC_CHANNELS.CONVERSATION_SAVE_SESSION_ID, workspaceId, sessionId),

  getSessionId: (workspaceId: string): Promise<string | null> =>
    ipcRenderer.invoke(IPC_CHANNELS.CONVERSATION_GET_SESSION_ID, workspaceId),

  // Chat history
  loadChatHistory: (workspaceId: string, workspaceCwd: string): Promise<{ history: ChatHistoryData; chatMessages: Record<string, ClaudeMessage[]> }> =>
    ipcRenderer.invoke(IPC_CHANNELS.CHAT_HISTORY_LOAD, workspaceId, workspaceCwd),

  saveChatHistory: (workspaceId: string, data: ChatHistoryData): Promise<void> =>
    ipcRenderer.invoke(IPC_CHANNELS.CHAT_HISTORY_SAVE, workspaceId, data),

  createChat: (workspaceId: string, name?: string): Promise<Chat> =>
    ipcRenderer.invoke(IPC_CHANNELS.CHAT_HISTORY_CREATE_CHAT, workspaceId, name),

  updateChat: (workspaceId: string, chatId: string, updates: Partial<Chat>): Promise<Chat | null> =>
    ipcRenderer.invoke(IPC_CHANNELS.CHAT_HISTORY_UPDATE_CHAT, workspaceId, chatId, updates),

  deleteChat: (workspaceId: string, chatId: string): Promise<boolean> =>
    ipcRenderer.invoke(IPC_CHANNELS.CHAT_HISTORY_DELETE_CHAT, workspaceId, chatId),
});

// Type declaration for the renderer
declare global {
  interface Window {
    electronAPI: {
      openFolderDialog: (skipClaudeMd?: boolean) => Promise<string | null>;
      readDirectory: (dirPath: string) => Promise<FileNode[]>;
      readFile: (filePath: string) => Promise<FileContent>;
      writeFile: (filePath: string, content: string) => Promise<void>;
      watchDirectory: (dirPath: string) => Promise<void>;
      unwatchDirectory: (dirPath: string) => Promise<void>;
      findFile: (rootPath: string, fileName: string) => Promise<string | null>;
      renameFile: (oldPath: string, newName: string) => Promise<string>;
      deleteFile: (filePath: string) => Promise<void>;
      moveFile: (sourcePath: string, targetDir: string) => Promise<string>;
      createFolder: (parentDir: string, folderName: string) => Promise<string>;
      onFileChanged: (callback: (event: string, filePath: string) => void) => () => void;
      executeClaudeCommand: (
        prompt: string,
        workingDir: string,
        sessionId?: string | null,
        workspaceId?: string | null
      ) => Promise<{ success: boolean; output: string; error?: string }>;
      onClaudeStream: (callback: (data: unknown) => void) => () => void;
      cancelClaudeCommand: () => Promise<void>;
      checkClaudeInstalled: () => Promise<{ installed: boolean; path?: string; error?: string }>;
      getSettings: () => Promise<Settings>;
      setSettings: (settings: Partial<Settings>) => Promise<void>;
      listWorkspaces: () => Promise<WorkspaceSummary[]>;
      createWorkspace: (name: string) => Promise<Workspace>;
      openWorkspace: (id: string) => Promise<Workspace | null>;
      deleteWorkspace: (id: string) => Promise<boolean>;
      addFolderToWorkspace: (workspaceId: string, folderPath: string) => Promise<WorkspaceFolder | null>;
      removeFolderFromWorkspace: (workspaceId: string, folderId: string) => Promise<boolean>;
      getDefaultClaudeMd: () => Promise<string>;
      loadConversation: (workspaceId: string, workspaceCwd: string) => Promise<{ messages: ClaudeMessage[]; sessionId: string | null }>;
      saveSessionId: (workspaceId: string, sessionId: string | null) => Promise<void>;
      getSessionId: (workspaceId: string) => Promise<string | null>;
      loadChatHistory: (workspaceId: string, workspaceCwd: string) => Promise<{ history: ChatHistoryData; chatMessages: Record<string, ClaudeMessage[]> }>;
      saveChatHistory: (workspaceId: string, data: ChatHistoryData) => Promise<void>;
      createChat: (workspaceId: string, name?: string) => Promise<Chat>;
      updateChat: (workspaceId: string, chatId: string, updates: Partial<Chat>) => Promise<Chat | null>;
      deleteChat: (workspaceId: string, chatId: string) => Promise<boolean>;
    };
  }
}
