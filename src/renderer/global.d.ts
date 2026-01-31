// Type declarations for window.electronAPI exposed from preload.ts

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

interface ClaudeMessagePreload {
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

declare global {
  interface Window {
    electronAPI: {
      // File system
      openFolderDialog: (skipClaudeMd?: boolean) => Promise<string | null>;
      readDirectory: (dirPath: string) => Promise<FileNode[]>;
      readFile: (filePath: string) => Promise<FileContent>;
      writeFile: (filePath: string, content: string) => Promise<void>;
      watchDirectory: (dirPath: string) => Promise<void>;
      unwatchDirectory: (dirPath: string) => Promise<void>;
      findFile: (rootPath: string, fileName: string) => Promise<string | null>;
      onFileChanged: (callback: (event: string, filePath: string) => void) => () => void;

      // Claude
      executeClaudeCommand: (
        prompt: string,
        workingDir: string,
        sessionId?: string | null,
        workspaceId?: string | null
      ) => Promise<{ success: boolean; output: string; error?: string }>;
      onClaudeStream: (callback: (data: unknown) => void) => () => void;
      cancelClaudeCommand: () => Promise<void>;
      checkClaudeInstalled: () => Promise<{ installed: boolean; path?: string; error?: string }>;

      // Settings
      getSettings: () => Promise<Settings>;
      setSettings: (settings: Partial<Settings>) => Promise<void>;

      // Workspace
      listWorkspaces: () => Promise<WorkspaceSummary[]>;
      createWorkspace: (name: string) => Promise<Workspace>;
      openWorkspace: (id: string) => Promise<Workspace | null>;
      deleteWorkspace: (id: string) => Promise<boolean>;
      addFolderToWorkspace: (workspaceId: string, folderPath: string) => Promise<WorkspaceFolder | null>;
      removeFolderFromWorkspace: (workspaceId: string, folderId: string) => Promise<boolean>;
      getDefaultClaudeMd: () => Promise<string>;

      // Conversation persistence
      loadConversation: (workspaceId: string, workspaceCwd: string) => Promise<{ messages: ClaudeMessagePreload[]; sessionId: string | null }>;
      saveSessionId: (workspaceId: string, sessionId: string | null) => Promise<void>;
      getSessionId: (workspaceId: string) => Promise<string | null>;

      // Chat history
      loadChatHistory: (workspaceId: string, workspaceCwd: string) => Promise<{ history: ChatHistoryData; chatMessages: Record<string, ClaudeMessagePreload[]> }>;
      saveChatHistory: (workspaceId: string, data: ChatHistoryData) => Promise<void>;
      createChat: (workspaceId: string, name?: string) => Promise<Chat>;
      updateChat: (workspaceId: string, chatId: string, updates: Partial<Chat>) => Promise<Chat | null>;
      deleteChat: (workspaceId: string, chatId: string) => Promise<boolean>;
    };
  }
}

export {};
