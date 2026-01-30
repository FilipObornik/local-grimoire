import { create } from 'zustand';
import { FileNode } from '../../shared/types';
import { useWorkspaceStore } from './useWorkspaceStore';

interface ProjectState {
  // Non-workspace mode state
  rootPath: string | null;
  fileTree: FileNode[];
  selectedFile: string | null;
  isLoading: boolean;

  setRootPath: (path: string | null) => void;
  setFileTree: (tree: FileNode[]) => void;
  setSelectedFile: (path: string | null) => void;
  setIsLoading: (loading: boolean) => void;

  openFolder: () => Promise<void>;
  openFolderPath: (path: string) => Promise<void>;
  refreshFileTree: () => Promise<void>;
  restoreLastFolder: () => Promise<void>;

  // Computed getters that respect workspace mode
  getEffectiveRootPath: () => string | null;
  getEffectiveFileTree: () => FileNode[];
  getEffectiveSelectedFile: () => string | null;
}

export const useProjectStore = create<ProjectState>((set, get) => ({
  rootPath: null,
  fileTree: [],
  selectedFile: null,
  isLoading: false,

  setRootPath: (path) => set({ rootPath: path }),
  setFileTree: (tree) => set({ fileTree: tree }),
  setSelectedFile: (path) => {
    const workspaceStore = useWorkspaceStore.getState();
    if (workspaceStore.isWorkspaceMode) {
      workspaceStore.setSelectedFile(path);
    } else {
      set({ selectedFile: path });
    }
  },
  setIsLoading: (loading) => set({ isLoading: loading }),

  openFolder: async () => {
    set({ isLoading: true });
    try {
      const path = await window.electronAPI.openFolderDialog();
      if (path) {
        const tree = await window.electronAPI.readDirectory(path);
        set({ rootPath: path, fileTree: tree });

        // Save last opened folder to settings
        await window.electronAPI.setSettings({ lastOpenedFolder: path });

        // Start watching the directory
        await window.electronAPI.watchDirectory(path);
      }
    } catch (error) {
      console.error('Error opening folder:', error);
    } finally {
      set({ isLoading: false });
    }
  },

  openFolderPath: async (path: string) => {
    set({ isLoading: true });
    try {
      const tree = await window.electronAPI.readDirectory(path);
      set({ rootPath: path, fileTree: tree });

      // Save last opened folder to settings
      await window.electronAPI.setSettings({ lastOpenedFolder: path });

      // Start watching the directory
      await window.electronAPI.watchDirectory(path);
    } catch (error) {
      console.error('Error opening folder:', error);
    } finally {
      set({ isLoading: false });
    }
  },

  refreshFileTree: async () => {
    const workspaceStore = useWorkspaceStore.getState();

    if (workspaceStore.isWorkspaceMode) {
      await workspaceStore.refreshFileTree();
      return;
    }

    const { rootPath } = get();
    if (!rootPath) return;

    try {
      const tree = await window.electronAPI.readDirectory(rootPath);
      set({ fileTree: tree });
    } catch (error) {
      console.error('Error refreshing file tree:', error);
    }
  },

  restoreLastFolder: async () => {
    try {
      // Always restore workspace (creates default if none exists)
      const workspaceStore = useWorkspaceStore.getState();
      await workspaceStore.restoreLastWorkspace();
    } catch (error) {
      console.error('Error restoring workspace:', error);
    }
  },

  // Computed getters
  getEffectiveRootPath: () => {
    const workspaceStore = useWorkspaceStore.getState();
    if (workspaceStore.isWorkspaceMode && workspaceStore.currentWorkspace) {
      return workspaceStore.currentWorkspace.foldersPath;
    }
    return get().rootPath;
  },

  getEffectiveFileTree: () => {
    const workspaceStore = useWorkspaceStore.getState();
    if (workspaceStore.isWorkspaceMode) {
      const state = workspaceStore.getCurrentState();
      return state?.fileTree || [];
    }
    return get().fileTree;
  },

  getEffectiveSelectedFile: () => {
    const workspaceStore = useWorkspaceStore.getState();
    if (workspaceStore.isWorkspaceMode) {
      const state = workspaceStore.getCurrentState();
      return state?.selectedFile || null;
    }
    return get().selectedFile;
  },
}));
