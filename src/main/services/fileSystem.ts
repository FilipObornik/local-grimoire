import { IpcMain, Dialog, BrowserWindow } from 'electron';
import fs from 'fs';
import path from 'path';
import { loggers } from '../../shared/logger';

const log = loggers.fileSystem;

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
} as const;

// Track current project path for CLAUDE.md cleanup
let currentProjectPath: string | null = null;

const CLAUDE_MD_CONTENT = `# Claude Code Instructions

You are an AI assistant integrated into a markdown editor application. Your primary purpose is to help users work with markdown files in this project directory.

## Language

**IMPORTANT**: Always respond in the same language the user uses to ask their question. If they ask in Czech, respond in Czech. If they ask in English, respond in English. Match the user's language exactly.

## Your Goals

1. **Search and Reference**: When answering questions, always search through the markdown files in this directory first. Base your responses primarily on the content found in these files.

2. **Citation**: Always cite your sources using the exact formats below. Citations will become clickable links in the editor.

3. **Create and Edit**: Help users create new markdown files and edit existing ones. Follow the existing style and structure found in the project.

4. **Stay Focused**: Prioritize information from files in this directory over general knowledge. If the answer exists in a local file, cite it rather than providing generic information.

## Citation Format (IMPORTANT)

Use these EXACT formats for citations to make them clickable:

- **With line number**: \`[filename.md:42]\` or \`[path/to/file.md:42]\`
- **Line range**: \`[filename.md:10-20]\`
- **File only**: \`[filename.md]\`

Examples:
- Found in [notes.md:15]
- See [docs/guide.md:100-110] for details
- Refer to [README.md]

## Response Guidelines

- Be concise and direct
- Always verify information against local files when possible
- If you cannot find relevant information in local files, clearly state that
- Suggest relevant files the user might want to read or edit
- Always include citations when referencing file content
`;

// Create CLAUDE.md in the project directory
function createClaudeMd(projectPath: string): void {
  const claudeMdPath = path.join(projectPath, 'CLAUDE.md');
  try {
    fs.writeFileSync(claudeMdPath, CLAUDE_MD_CONTENT, 'utf-8');
    log.debug('Created CLAUDE.md at:', claudeMdPath);
  } catch (error) {
    log.error('Failed to create CLAUDE.md:', error);
  }
}

// Delete CLAUDE.md from the project directory
function deleteClaudeMd(projectPath: string): void {
  const claudeMdPath = path.join(projectPath, 'CLAUDE.md');
  try {
    if (fs.existsSync(claudeMdPath)) {
      fs.unlinkSync(claudeMdPath);
      log.debug('Deleted CLAUDE.md from:', claudeMdPath);
    }
  } catch (error) {
    log.error('Failed to delete CLAUDE.md:', error);
  }
}

// Cleanup function to be called on app quit
export function cleanupClaudeMd(): void {
  if (currentProjectPath) {
    deleteClaudeMd(currentProjectPath);
    currentProjectPath = null;
  }
}

// Types - keep in sync with src/shared/types.ts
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

const watchers: Map<string, fs.FSWatcher> = new Map();

function buildFileTree(dirPath: string, showHidden = false): FileNode[] {
  try {
    const entries = fs.readdirSync(dirPath, { withFileTypes: true });
    const nodes: FileNode[] = [];

    for (const entry of entries) {
      // Skip hidden files unless showHidden is true
      if (!showHidden && entry.name.startsWith('.')) continue;
      // Skip node_modules and common build directories
      if (['node_modules', 'dist', 'build', '.git'].includes(entry.name)) continue;

      const fullPath = path.join(dirPath, entry.name);

      // Handle symlinks - follow them to determine if directory
      let isDirectory = entry.isDirectory();
      if (entry.isSymbolicLink()) {
        try {
          const realPath = fs.realpathSync(fullPath);
          const realStats = fs.statSync(realPath);
          isDirectory = realStats.isDirectory();
        } catch (symlinkError) {
          // Broken symlink - skip it
          log.warn('Broken symlink:', fullPath, symlinkError);
          continue;
        }
      }

      const node: FileNode = {
        id: fullPath,
        name: entry.name,
        path: fullPath,
        isDirectory,
      };

      if (isDirectory) {
        node.children = buildFileTree(fullPath, showHidden);
      }

      nodes.push(node);
    }

    // Sort: directories first, then files, alphabetically
    return nodes.sort((a, b) => {
      if (a.isDirectory && !b.isDirectory) return -1;
      if (!a.isDirectory && b.isDirectory) return 1;
      return a.name.localeCompare(b.name);
    });
  } catch (error) {
    log.error('Error reading directory:', error);
    return [];
  }
}

// Recursively find a file by name in a directory
function findFileByName(dirPath: string, fileName: string): string | null {
  try {
    const entries = fs.readdirSync(dirPath, { withFileTypes: true });

    for (const entry of entries) {
      // Skip common directories to ignore
      if (['node_modules', '.git', 'dist', 'build', '.next', '__pycache__'].includes(entry.name)) {
        continue;
      }

      const fullPath = path.join(dirPath, entry.name);

      if (entry.isDirectory()) {
        // Recursively search subdirectories
        const found = findFileByName(fullPath, fileName);
        if (found) return found;
      } else if (entry.name === fileName || fullPath.endsWith(fileName)) {
        return fullPath;
      }
    }

    return null;
  } catch (error) {
    log.error('Error searching for file:', error);
    return null;
  }
}

export function setupFileSystemHandlers(ipcMain: IpcMain, dialog: Dialog) {
  // Open folder dialog
  // skipClaudeMd parameter is used when adding folders to a workspace (workspace has its own CLAUDE.md)
  ipcMain.handle(IPC_CHANNELS.OPEN_FOLDER_DIALOG, async (_event, skipClaudeMd?: boolean) => {
    const result = await dialog.showOpenDialog({
      properties: ['openDirectory'],
      title: 'Open Project Folder',
    });

    if (result.canceled || result.filePaths.length === 0) {
      return null;
    }

    const newProjectPath = result.filePaths[0];

    // Skip CLAUDE.md creation when adding to workspace
    if (!skipClaudeMd) {
      // Clean up CLAUDE.md from previous project if any
      if (currentProjectPath && currentProjectPath !== newProjectPath) {
        deleteClaudeMd(currentProjectPath);
      }

      // Create CLAUDE.md in the new project
      currentProjectPath = newProjectPath;
      createClaudeMd(newProjectPath);
    }

    return newProjectPath;
  });

  // Read directory
  ipcMain.handle(IPC_CHANNELS.READ_DIRECTORY, async (_event, dirPath: string) => {
    return buildFileTree(dirPath);
  });

  // Read file
  ipcMain.handle(IPC_CHANNELS.READ_FILE, async (_event, filePath: string): Promise<FileContent> => {
    try {
      const content = fs.readFileSync(filePath, 'utf-8');
      const stats = fs.statSync(filePath);
      return {
        path: filePath,
        content,
        lastModified: stats.mtimeMs,
      };
    } catch (error) {
      throw new Error(`Failed to read file: ${(error as Error).message}`);
    }
  });

  // Write file
  ipcMain.handle(
    IPC_CHANNELS.WRITE_FILE,
    async (_event, filePath: string, content: string): Promise<void> => {
      try {
        fs.writeFileSync(filePath, content, 'utf-8');
      } catch (error) {
        throw new Error(`Failed to write file: ${(error as Error).message}`);
      }
    }
  );

  // Watch directory
  ipcMain.handle(IPC_CHANNELS.WATCH_DIRECTORY, async (_event, dirPath: string) => {
    // Don't watch the same directory twice
    if (watchers.has(dirPath)) return;

    const watcher = fs.watch(dirPath, { recursive: true }, (eventType, filename) => {
      if (filename) {
        const fullPath = path.join(dirPath, filename);
        const windows = BrowserWindow.getAllWindows();
        windows.forEach((win) => {
          win.webContents.send(IPC_CHANNELS.FILE_CHANGED, eventType, fullPath);
        });
      }
    });

    watchers.set(dirPath, watcher);
  });

  // Unwatch directory
  ipcMain.handle(IPC_CHANNELS.UNWATCH_DIRECTORY, async (_event, dirPath: string) => {
    const watcher = watchers.get(dirPath);
    if (watcher) {
      watcher.close();
      watchers.delete(dirPath);
    }
  });

  // Find file by name in project
  ipcMain.handle(
    IPC_CHANNELS.FIND_FILE,
    async (_event, rootPath: string, fileName: string): Promise<string | null> => {
      return findFileByName(rootPath, fileName);
    }
  );

  // Rename file or directory
  ipcMain.handle(
    IPC_CHANNELS.RENAME_FILE,
    async (_event, oldPath: string, newName: string): Promise<string> => {
      try {
        const dir = path.dirname(oldPath);
        const newPath = path.join(dir, newName);

        // Check if target already exists
        if (fs.existsSync(newPath)) {
          throw new Error('A file or folder with that name already exists');
        }

        fs.renameSync(oldPath, newPath);
        return newPath;
      } catch (error) {
        throw new Error(`Failed to rename: ${(error as Error).message}`);
      }
    }
  );

  // Delete file or directory
  ipcMain.handle(
    IPC_CHANNELS.DELETE_FILE,
    async (_event, filePath: string): Promise<void> => {
      try {
        const stats = fs.statSync(filePath);
        if (stats.isDirectory()) {
          fs.rmSync(filePath, { recursive: true, force: true });
        } else {
          fs.unlinkSync(filePath);
        }
      } catch (error) {
        throw new Error(`Failed to delete: ${(error as Error).message}`);
      }
    }
  );

  // Move file or directory
  ipcMain.handle(
    IPC_CHANNELS.MOVE_FILE,
    async (_event, sourcePath: string, targetDir: string): Promise<string> => {
      try {
        const fileName = path.basename(sourcePath);
        const targetPath = path.join(targetDir, fileName);

        // Check if target already exists
        if (fs.existsSync(targetPath)) {
          throw new Error('A file or folder with that name already exists in the destination');
        }

        fs.renameSync(sourcePath, targetPath);
        return targetPath;
      } catch (error) {
        throw new Error(`Failed to move: ${(error as Error).message}`);
      }
    }
  );

  // Create new folder
  ipcMain.handle(
    IPC_CHANNELS.CREATE_FOLDER,
    async (_event, parentDir: string, folderName: string): Promise<string> => {
      try {
        const newPath = path.join(parentDir, folderName);

        // Check if already exists
        if (fs.existsSync(newPath)) {
          throw new Error('A folder with that name already exists');
        }

        fs.mkdirSync(newPath, { recursive: true });
        return newPath;
      } catch (error) {
        throw new Error(`Failed to create folder: ${(error as Error).message}`);
      }
    }
  );
}
