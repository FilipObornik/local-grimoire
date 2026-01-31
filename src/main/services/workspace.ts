import { IpcMain, app } from 'electron';
import fs from 'fs';
import path from 'path';
import { loggers } from '../../shared/logger';

const log = loggers.workspace;

// Types - inlined to avoid import issues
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

// IPC channel names - inlined
const IPC_CHANNELS = {
  WORKSPACE_LIST: 'workspace:list',
  WORKSPACE_CREATE: 'workspace:create',
  WORKSPACE_OPEN: 'workspace:open',
  WORKSPACE_DELETE: 'workspace:delete',
  WORKSPACE_ADD_FOLDER: 'workspace:add-folder',
  WORKSPACE_REMOVE_FOLDER: 'workspace:remove-folder',
  WORKSPACE_GET_DEFAULT_CLAUDE_MD: 'workspace:get-default-claude-md',
} as const;

const DEFAULT_CLAUDE_MD = `# Workspace Instructions

This workspace contains multiple project folders connected via symlinks. All folders are accessible from the \`folders/\` directory.

## Workspace Structure

\`\`\`
workspace/
└── folders/           # Your working directory (cwd)
    ├── project-a/     # Symlink → /actual/path/to/project-a
    ├── project-b/     # Symlink → /actual/path/to/project-b
    └── ...
\`\`\`

## Searching Across Projects

Since all folders are symlinked into a single directory, you can:

1. **Search all projects at once**: Use glob patterns like \`**/src/**/*.ts\` to find files across all connected folders
2. **Read files directly**: Access any file via \`folders/project-name/path/to/file.ext\`
3. **Create/edit files**: Write to any connected folder - changes are saved to the original location

## Citation Format

Always use the folder name as prefix in citations:

- \`[project-a/src/file.ts:42]\` - specific line in project-a
- \`[project-b/docs/README.md:10-20]\` - line range in project-b
- \`[folder-name/file.md]\` - entire file reference

## Response Guidelines

1. **Search first**: Before answering, search across all connected folders for relevant code/files
2. **Cite sources**: Always include citations when referencing file content
3. **Match language**: Respond in the same language the user uses
4. **Be specific**: Include the folder name in all file references

## Per-Folder Instructions

Individual folders may have their own CLAUDE.md files with project-specific instructions. Check for these when working on a specific project.
`;

function getWorkspacesRoot(): string {
  const userDataPath = app.getPath('userData');
  return path.join(userDataPath, 'workspaces');
}

function ensureWorkspacesRoot(): void {
  const root = getWorkspacesRoot();
  if (!fs.existsSync(root)) {
    fs.mkdirSync(root, { recursive: true });
  }
}

function generateWorkspaceId(): string {
  return `ws-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
}

function sanitizeName(name: string): string {
  return name.replace(/[^a-zA-Z0-9-_]/g, '-').toLowerCase();
}

function resolveNameConflict(baseName: string, existingNames: string[]): string {
  if (!existingNames.includes(baseName)) {
    return baseName;
  }

  let counter = 2;
  let newName = `${baseName}-${counter}`;
  while (existingNames.includes(newName)) {
    counter++;
    newName = `${baseName}-${counter}`;
  }
  return newName;
}

export function listWorkspaces(): WorkspaceSummary[] {
  ensureWorkspacesRoot();
  const root = getWorkspacesRoot();
  const workspaces: WorkspaceSummary[] = [];

  try {
    const entries = fs.readdirSync(root, { withFileTypes: true });

    for (const entry of entries) {
      if (!entry.isDirectory()) continue;

      const workspacePath = path.join(root, entry.name);
      const metadataPath = path.join(workspacePath, 'workspace.json');

      if (!fs.existsSync(metadataPath)) continue;

      try {
        const metadata: WorkspaceMetadata = JSON.parse(
          fs.readFileSync(metadataPath, 'utf-8')
        );

        workspaces.push({
          id: metadata.id,
          name: metadata.name,
          path: workspacePath,
          folderCount: metadata.folders.length,
          lastOpenedAt: metadata.lastOpenedAt,
        });
      } catch (err) {
        log.error(`Error reading workspace metadata at ${metadataPath}:`, err);
      }
    }
  } catch (err) {
    log.error('Error listing workspaces:', err);
  }

  // Sort by last opened (most recent first)
  return workspaces.sort((a, b) => b.lastOpenedAt - a.lastOpenedAt);
}

export function createWorkspace(name: string): Workspace {
  ensureWorkspacesRoot();
  const root = getWorkspacesRoot();

  const id = generateWorkspaceId();
  const sanitizedName = sanitizeName(name);

  // Ensure unique folder name
  const existingDirs = fs.readdirSync(root);
  const folderName = resolveNameConflict(sanitizedName, existingDirs);

  const workspacePath = path.join(root, folderName);
  const foldersPath = path.join(workspacePath, 'folders');

  // Create workspace directory structure
  fs.mkdirSync(workspacePath, { recursive: true });
  fs.mkdirSync(foldersPath, { recursive: true });

  // Create CLAUDE.md
  fs.writeFileSync(
    path.join(workspacePath, 'CLAUDE.md'),
    DEFAULT_CLAUDE_MD,
    'utf-8'
  );

  // Create workspace.json
  const now = Date.now();
  const metadata: WorkspaceMetadata = {
    id,
    name,
    createdAt: now,
    lastOpenedAt: now,
    folders: [],
    version: 1,
  };

  fs.writeFileSync(
    path.join(workspacePath, 'workspace.json'),
    JSON.stringify(metadata, null, 2),
    'utf-8'
  );

  return {
    ...metadata,
    path: workspacePath,
    foldersPath,
  };
}

export function loadWorkspace(id: string): Workspace | null {
  const workspaces = listWorkspaces();
  const summary = workspaces.find((w) => w.id === id);

  if (!summary) {
    return null;
  }

  const metadataPath = path.join(summary.path, 'workspace.json');

  try {
    const metadata: WorkspaceMetadata = JSON.parse(
      fs.readFileSync(metadataPath, 'utf-8')
    );

    // Update last opened time
    metadata.lastOpenedAt = Date.now();
    fs.writeFileSync(metadataPath, JSON.stringify(metadata, null, 2), 'utf-8');

    return {
      ...metadata,
      path: summary.path,
      foldersPath: path.join(summary.path, 'folders'),
    };
  } catch (err) {
    log.error(`Error loading workspace ${id}:`, err);
    return null;
  }
}

export function deleteWorkspace(id: string): boolean {
  const workspaces = listWorkspaces();
  const summary = workspaces.find((w) => w.id === id);

  if (!summary) {
    return false;
  }

  try {
    // Remove symlinks first
    const foldersPath = path.join(summary.path, 'folders');
    if (fs.existsSync(foldersPath)) {
      const entries = fs.readdirSync(foldersPath);
      for (const entry of entries) {
        const entryPath = path.join(foldersPath, entry);
        fs.unlinkSync(entryPath);
      }
    }

    // Remove workspace directory
    fs.rmSync(summary.path, { recursive: true });
    return true;
  } catch (err) {
    log.error(`Error deleting workspace ${id}:`, err);
    return false;
  }
}

export function addFolderToWorkspace(
  workspaceId: string,
  folderPath: string
): WorkspaceFolder | null {
  const workspace = loadWorkspace(workspaceId);

  if (!workspace) {
    return null;
  }

  // Verify folder exists
  if (!fs.existsSync(folderPath) || !fs.statSync(folderPath).isDirectory()) {
    throw new Error(`Folder does not exist: ${folderPath}`);
  }

  // Get folder name and resolve conflicts
  const baseName = path.basename(folderPath);
  const existingNames = workspace.folders.map((f) => f.name);
  const symlinkName = resolveNameConflict(baseName, existingNames);

  const symlinkPath = path.join(workspace.foldersPath, symlinkName);

  // Create symlink
  try {
    fs.symlinkSync(folderPath, symlinkPath, 'dir');
  } catch (err) {
    log.error('Error creating symlink:', err);
    throw new Error(`Failed to create symlink: ${(err as Error).message}`);
  }

  // Update workspace metadata
  const folderId = `folder-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
  const newFolder: WorkspaceFolder = {
    id: folderId,
    name: symlinkName,
    originalPath: folderPath,
    addedAt: Date.now(),
  };

  workspace.folders.push(newFolder);

  const metadataPath = path.join(workspace.path, 'workspace.json');
  const metadata: WorkspaceMetadata = {
    id: workspace.id,
    name: workspace.name,
    createdAt: workspace.createdAt,
    lastOpenedAt: Date.now(),
    folders: workspace.folders,
    version: 1,
  };

  fs.writeFileSync(metadataPath, JSON.stringify(metadata, null, 2), 'utf-8');

  return newFolder;
}

export function removeFolderFromWorkspace(
  workspaceId: string,
  folderId: string
): boolean {
  const workspace = loadWorkspace(workspaceId);

  if (!workspace) {
    return false;
  }

  const folderIndex = workspace.folders.findIndex((f) => f.id === folderId);

  if (folderIndex === -1) {
    return false;
  }

  const folder = workspace.folders[folderIndex];
  const symlinkPath = path.join(workspace.foldersPath, folder.name);

  // Remove symlink
  try {
    if (fs.existsSync(symlinkPath)) {
      fs.unlinkSync(symlinkPath);
    }
  } catch (err) {
    log.error('Error removing symlink:', err);
    throw new Error(`Failed to remove symlink: ${(err as Error).message}`);
  }

  // Update workspace metadata
  workspace.folders.splice(folderIndex, 1);

  const metadataPath = path.join(workspace.path, 'workspace.json');
  const metadata: WorkspaceMetadata = {
    id: workspace.id,
    name: workspace.name,
    createdAt: workspace.createdAt,
    lastOpenedAt: Date.now(),
    folders: workspace.folders,
    version: 1,
  };

  fs.writeFileSync(metadataPath, JSON.stringify(metadata, null, 2), 'utf-8');

  return true;
}

export function setupWorkspaceHandlers(ipcMain: IpcMain) {
  ipcMain.handle(IPC_CHANNELS.WORKSPACE_LIST, async () => {
    return listWorkspaces();
  });

  ipcMain.handle(IPC_CHANNELS.WORKSPACE_CREATE, async (_event, name: string) => {
    return createWorkspace(name);
  });

  ipcMain.handle(IPC_CHANNELS.WORKSPACE_OPEN, async (_event, id: string) => {
    return loadWorkspace(id);
  });

  ipcMain.handle(IPC_CHANNELS.WORKSPACE_DELETE, async (_event, id: string) => {
    return deleteWorkspace(id);
  });

  ipcMain.handle(
    IPC_CHANNELS.WORKSPACE_ADD_FOLDER,
    async (_event, workspaceId: string, folderPath: string) => {
      return addFolderToWorkspace(workspaceId, folderPath);
    }
  );

  ipcMain.handle(
    IPC_CHANNELS.WORKSPACE_REMOVE_FOLDER,
    async (_event, workspaceId: string, folderId: string) => {
      return removeFolderFromWorkspace(workspaceId, folderId);
    }
  );

  ipcMain.handle(IPC_CHANNELS.WORKSPACE_GET_DEFAULT_CLAUDE_MD, async () => {
    return DEFAULT_CLAUDE_MD;
  });
}
