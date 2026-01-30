import { contextBridge, ipcRenderer } from 'electron';

// IPC channel names - inlined to avoid import issues in sandboxed preload
const IPC_CHANNELS = {
  OPEN_FOLDER_DIALOG: 'fs:open-folder-dialog',
  READ_DIRECTORY: 'fs:read-directory',
  READ_FILE: 'fs:read-file',
  WRITE_FILE: 'fs:write-file',
  WATCH_DIRECTORY: 'fs:watch-directory',
  UNWATCH_DIRECTORY: 'fs:unwatch-directory',
  FILE_CHANGED: 'fs:file-changed',
  FIND_FILE: 'fs:find-file',
  CLAUDE_EXECUTE: 'claude:execute',
  CLAUDE_STREAM: 'claude:stream',
  CLAUDE_CANCEL: 'claude:cancel',
  CLAUDE_CHECK: 'claude:check',
  GET_SETTINGS: 'settings:get',
  SET_SETTINGS: 'settings:set',
} as const;

// Type definitions for the renderer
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
}

// Expose protected methods to the renderer process
contextBridge.exposeInMainWorld('electronAPI', {
  // File system
  openFolderDialog: (): Promise<string | null> =>
    ipcRenderer.invoke(IPC_CHANNELS.OPEN_FOLDER_DIALOG),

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
    workingDir: string
  ): Promise<{ success: boolean; output: string; error?: string }> =>
    ipcRenderer.invoke(IPC_CHANNELS.CLAUDE_EXECUTE, prompt, workingDir),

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
});

// Type declaration for the renderer
declare global {
  interface Window {
    electronAPI: {
      openFolderDialog: () => Promise<string | null>;
      readDirectory: (dirPath: string) => Promise<FileNode[]>;
      readFile: (filePath: string) => Promise<FileContent>;
      writeFile: (filePath: string, content: string) => Promise<void>;
      watchDirectory: (dirPath: string) => Promise<void>;
      unwatchDirectory: (dirPath: string) => Promise<void>;
      findFile: (rootPath: string, fileName: string) => Promise<string | null>;
      onFileChanged: (callback: (event: string, filePath: string) => void) => () => void;
      executeClaudeCommand: (
        prompt: string,
        workingDir: string
      ) => Promise<{ success: boolean; output: string; error?: string }>;
      onClaudeStream: (callback: (data: unknown) => void) => () => void;
      cancelClaudeCommand: () => Promise<void>;
      checkClaudeInstalled: () => Promise<{ installed: boolean; path?: string; error?: string }>;
      getSettings: () => Promise<Settings>;
      setSettings: (settings: Partial<Settings>) => Promise<void>;
    };
  }
}
