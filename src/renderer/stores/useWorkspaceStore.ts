import { create } from 'zustand';
import type { FileNode, EditorTab, Workspace, WorkspaceSummary, WorkspaceFolder } from '../../shared/types';
import { useEditorStore } from './useEditorStore';
import { useClaudeStore } from './useClaudeStore';

// Claude message type for workspace state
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

// State saved per workspace
export interface WorkspaceSessionState {
  messages: ClaudeMessage[];
  tabs: EditorTab[];
  activeTabId: string | null;
  fileTree: FileNode[];
  isClaudeRunning: boolean;
  selectedFile: string | null;
  sessionId: string | null;
}

const createEmptySessionState = (): WorkspaceSessionState => ({
  messages: [],
  tabs: [],
  activeTabId: null,
  fileTree: [],
  isClaudeRunning: false,
  selectedFile: null,
  sessionId: null,
});

interface WorkspaceState {
  // Mode and current workspace
  isWorkspaceMode: boolean;
  currentWorkspaceId: string | null;
  currentWorkspace: Workspace | null;
  workspaces: WorkspaceSummary[];

  // State of all workspaces in memory (key = workspaceId)
  workspaceStates: Map<string, WorkspaceSessionState>;

  isLoading: boolean;

  // Actions
  loadWorkspaces: () => Promise<void>;
  createWorkspace: (name: string) => Promise<Workspace>;
  switchWorkspace: (id: string | null) => Promise<void>;
  deleteWorkspace: (id: string) => Promise<void>;
  addFolder: (folderPath: string) => Promise<WorkspaceFolder | null>;
  removeFolder: (folderId: string) => Promise<void>;
  exitWorkspaceMode: () => void;
  restoreLastWorkspace: () => Promise<void>;

  // Getters and setters for current workspace state
  getCurrentState: () => WorkspaceSessionState | null;
  updateCurrentState: (partial: Partial<WorkspaceSessionState>) => void;
  updateWorkspaceState: (workspaceId: string, partial: Partial<WorkspaceSessionState>) => void;

  // Message helpers
  addMessage: (message: ClaudeMessage) => void;
  clearMessages: () => void;
  setClaudeRunning: (running: boolean) => void;

  // Tab helpers
  setTabs: (tabs: EditorTab[]) => void;
  setActiveTabId: (tabId: string | null) => void;

  // File tree helpers
  setFileTree: (tree: FileNode[]) => void;
  setSelectedFile: (path: string | null) => void;
  refreshFileTree: () => Promise<void>;
}

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  isWorkspaceMode: false,
  currentWorkspaceId: null,
  currentWorkspace: null,
  workspaces: [],
  workspaceStates: new Map(),
  isLoading: false,

  loadWorkspaces: async () => {
    set({ isLoading: true });
    try {
      const workspaces = await window.electronAPI.listWorkspaces();
      set({ workspaces });
    } catch (error) {
      console.error('Error loading workspaces:', error);
    } finally {
      set({ isLoading: false });
    }
  },

  createWorkspace: async (name: string) => {
    set({ isLoading: true });
    try {
      const { currentWorkspaceId, workspaceStates, currentWorkspace } = get();

      // Save current workspace state before creating new one
      if (currentWorkspaceId) {
        const editorStore = useEditorStore.getState();
        const claudeStore = useClaudeStore.getState();

        const currentState = workspaceStates.get(currentWorkspaceId) || createEmptySessionState();
        currentState.tabs = editorStore.getTabs();
        currentState.activeTabId = editorStore.getActiveTabId();
        currentState.messages = claudeStore.getMessages();
        currentState.isClaudeRunning = claudeStore.getIsLoading();
        currentState.sessionId = claudeStore.getSessionId();

        const saveStates = new Map(workspaceStates);
        saveStates.set(currentWorkspaceId, currentState);
        set({ workspaceStates: saveStates });
      }

      // Stop watching previous workspace
      if (currentWorkspace) {
        await window.electronAPI.unwatchDirectory(currentWorkspace.foldersPath);
      }

      const workspace = await window.electronAPI.createWorkspace(name);

      // Initialize empty state for new workspace
      const newStates = new Map(get().workspaceStates);
      newStates.set(workspace.id, createEmptySessionState());

      // Refresh workspace list
      const workspaces = await window.electronAPI.listWorkspaces();

      set({
        workspaces,
        workspaceStates: newStates,
        currentWorkspaceId: workspace.id,
        currentWorkspace: workspace,
        isWorkspaceMode: true,
      });

      // Clear tabs and messages for new workspace
      const editorStore = useEditorStore.getState();
      const claudeStore = useClaudeStore.getState();
      editorStore.setTabsFromWorkspace([], null);
      claudeStore.setMessagesFromWorkspace([], false, null);

      // Save last workspace id
      await window.electronAPI.setSettings({ lastWorkspaceId: workspace.id });

      // Start watching workspace folders directory
      await window.electronAPI.watchDirectory(workspace.foldersPath);

      return workspace;
    } catch (error) {
      console.error('Error creating workspace:', error);
      throw error;
    } finally {
      set({ isLoading: false });
    }
  },

  switchWorkspace: async (id: string | null) => {
    if (id === null) {
      get().exitWorkspaceMode();
      return;
    }

    const { currentWorkspaceId, workspaceStates, currentWorkspace } = get();

    // If same workspace, do nothing
    if (currentWorkspaceId === id) return;

    set({ isLoading: true });

    try {
      // Save current workspace state before switching
      if (currentWorkspaceId) {
        const editorStore = useEditorStore.getState();
        const claudeStore = useClaudeStore.getState();

        const currentState = workspaceStates.get(currentWorkspaceId) || createEmptySessionState();
        currentState.tabs = editorStore.getTabs();
        currentState.activeTabId = editorStore.getActiveTabId();
        currentState.messages = claudeStore.getMessages();
        currentState.isClaudeRunning = claudeStore.getIsLoading();
        currentState.sessionId = claudeStore.getSessionId();

        const newStates = new Map(workspaceStates);
        newStates.set(currentWorkspaceId, currentState);
        set({ workspaceStates: newStates });

        // Persist sessionId to disk
        if (currentState.sessionId) {
          window.electronAPI.saveSessionId(currentWorkspaceId, currentState.sessionId);
        }
      }

      // Stop watching previous workspace
      if (currentWorkspace) {
        await window.electronAPI.unwatchDirectory(currentWorkspace.foldersPath);
      }

      // Load workspace
      const workspace = await window.electronAPI.openWorkspace(id);
      if (!workspace) {
        throw new Error('Workspace not found');
      }

      // Always load conversation from disk on workspace switch (handles app refresh)
      const updatedStates = new Map(get().workspaceStates);
      console.log('[Workspace] Loading conversation for workspace:', id, 'cwd:', workspace.foldersPath);
      const conversationData = await window.electronAPI.loadConversation(id, workspace.foldersPath);
      console.log('[Workspace] Loaded conversation:', conversationData);

      const existingState = updatedStates.get(id);
      const initialState = existingState || createEmptySessionState();

      // Always load conversation from disk - Claude CLI persists messages there
      // This ensures we get the latest messages even if streaming happened while in another workspace
      initialState.messages = conversationData.messages;
      initialState.sessionId = conversationData.sessionId;
      updatedStates.set(id, initialState);

      // Load file tree for workspace
      const fileTree = await window.electronAPI.readDirectory(workspace.foldersPath);
      const newState = updatedStates.get(id)!;
      newState.fileTree = fileTree;
      updatedStates.set(id, newState);

      set({
        currentWorkspaceId: id,
        currentWorkspace: workspace,
        isWorkspaceMode: true,
        workspaceStates: updatedStates,
      });

      // Restore tabs and messages for new workspace
      const editorStore = useEditorStore.getState();
      const claudeStore = useClaudeStore.getState();
      editorStore.setTabsFromWorkspace(newState.tabs, newState.activeTabId);
      claudeStore.setMessagesFromWorkspace(newState.messages, newState.isClaudeRunning, newState.sessionId);

      // Save last workspace id
      await window.electronAPI.setSettings({ lastWorkspaceId: id });

      // Start watching workspace folders directory
      await window.electronAPI.watchDirectory(workspace.foldersPath);

      // Refresh workspace list to update lastOpenedAt
      const workspaces = await window.electronAPI.listWorkspaces();
      set({ workspaces });
    } catch (error) {
      console.error('Error switching workspace:', error);
    } finally {
      set({ isLoading: false });
    }
  },

  deleteWorkspace: async (id: string) => {
    const { currentWorkspaceId, workspaceStates, currentWorkspace } = get();

    try {
      // Stop watching if deleting current workspace
      if (currentWorkspaceId === id && currentWorkspace) {
        await window.electronAPI.unwatchDirectory(currentWorkspace.foldersPath);
      }

      const success = await window.electronAPI.deleteWorkspace(id);
      if (!success) {
        throw new Error('Failed to delete workspace');
      }

      // Remove state from memory
      const newStates = new Map(workspaceStates);
      newStates.delete(id);

      // Refresh workspace list
      const workspaces = await window.electronAPI.listWorkspaces();

      // If we deleted the current workspace, exit workspace mode
      if (currentWorkspaceId === id) {
        set({
          workspaces,
          workspaceStates: newStates,
          currentWorkspaceId: null,
          currentWorkspace: null,
          isWorkspaceMode: false,
        });
        await window.electronAPI.setSettings({ lastWorkspaceId: undefined });
      } else {
        set({ workspaces, workspaceStates: newStates });
      }
    } catch (error) {
      console.error('Error deleting workspace:', error);
      throw error;
    }
  },

  addFolder: async (folderPath: string) => {
    const { currentWorkspaceId, currentWorkspace } = get();
    if (!currentWorkspaceId || !currentWorkspace) {
      throw new Error('No workspace selected');
    }

    const folder = await window.electronAPI.addFolderToWorkspace(
      currentWorkspaceId,
      folderPath
    );

    if (folder) {
      // Reload workspace to get updated folder list
      const workspace = await window.electronAPI.openWorkspace(currentWorkspaceId);
      if (workspace) {
        set({ currentWorkspace: workspace });
      }

      // Refresh file tree
      await get().refreshFileTree();

      // Refresh workspace list
      const workspaces = await window.electronAPI.listWorkspaces();
      set({ workspaces });
    }

    return folder;
  },

  removeFolder: async (folderId: string) => {
    const { currentWorkspaceId, currentWorkspace } = get();
    if (!currentWorkspaceId || !currentWorkspace) {
      throw new Error('No workspace selected');
    }

    const success = await window.electronAPI.removeFolderFromWorkspace(
      currentWorkspaceId,
      folderId
    );

    if (success) {
      // Reload workspace to get updated folder list
      const workspace = await window.electronAPI.openWorkspace(currentWorkspaceId);
      if (workspace) {
        set({ currentWorkspace: workspace });
      }

      // Refresh file tree
      await get().refreshFileTree();

      // Refresh workspace list
      const workspaces = await window.electronAPI.listWorkspaces();
      set({ workspaces });
    }
  },

  exitWorkspaceMode: () => {
    const { currentWorkspace } = get();

    // Stop watching workspace
    if (currentWorkspace) {
      window.electronAPI.unwatchDirectory(currentWorkspace.foldersPath);
    }

    set({
      isWorkspaceMode: false,
      currentWorkspaceId: null,
      currentWorkspace: null,
    });

    // Clear last workspace setting
    window.electronAPI.setSettings({ lastWorkspaceId: undefined });
  },

  restoreLastWorkspace: async () => {
    try {
      // Load workspaces first
      const workspaces = await window.electronAPI.listWorkspaces();
      set({ workspaces });

      // If no workspaces exist, create a default one
      if (workspaces.length === 0) {
        console.log('No workspaces found, creating Default Workspace...');
        await get().createWorkspace('Default Workspace');
        return;
      }

      // Try to restore last workspace
      const settings = await window.electronAPI.getSettings();
      if (settings.lastWorkspaceId) {
        // Check if the workspace still exists
        const exists = workspaces.some(ws => ws.id === settings.lastWorkspaceId);
        if (exists) {
          await get().switchWorkspace(settings.lastWorkspaceId);
          return;
        }
      }

      // If no last workspace or it doesn't exist, switch to the first one
      if (workspaces.length > 0) {
        await get().switchWorkspace(workspaces[0].id);
      }
    } catch (error) {
      console.error('Error restoring last workspace:', error);
    }
  },

  getCurrentState: () => {
    const { currentWorkspaceId, workspaceStates } = get();
    if (!currentWorkspaceId) return null;
    return workspaceStates.get(currentWorkspaceId) || null;
  },

  updateCurrentState: (partial: Partial<WorkspaceSessionState>) => {
    const { currentWorkspaceId, workspaceStates } = get();
    if (!currentWorkspaceId) return;

    const currentState = workspaceStates.get(currentWorkspaceId);
    if (!currentState) return;

    const newStates = new Map(workspaceStates);
    newStates.set(currentWorkspaceId, { ...currentState, ...partial });
    set({ workspaceStates: newStates });
  },

  updateWorkspaceState: (workspaceId: string, partial: Partial<WorkspaceSessionState>) => {
    const { workspaceStates } = get();
    const state = workspaceStates.get(workspaceId);
    if (!state) return;

    const newStates = new Map(workspaceStates);
    newStates.set(workspaceId, { ...state, ...partial });
    set({ workspaceStates: newStates });
  },

  addMessage: (message: ClaudeMessage) => {
    const { currentWorkspaceId, workspaceStates } = get();
    if (!currentWorkspaceId) return;

    const currentState = workspaceStates.get(currentWorkspaceId);
    if (!currentState) return;

    const newStates = new Map(workspaceStates);
    newStates.set(currentWorkspaceId, {
      ...currentState,
      messages: [...currentState.messages, message],
    });
    set({ workspaceStates: newStates });
  },

  clearMessages: () => {
    get().updateCurrentState({ messages: [] });
  },

  setClaudeRunning: (running: boolean) => {
    get().updateCurrentState({ isClaudeRunning: running });
  },

  setTabs: (tabs: EditorTab[]) => {
    get().updateCurrentState({ tabs });
  },

  setActiveTabId: (tabId: string | null) => {
    get().updateCurrentState({ activeTabId: tabId });
  },

  setFileTree: (tree: FileNode[]) => {
    get().updateCurrentState({ fileTree: tree });
  },

  setSelectedFile: (path: string | null) => {
    get().updateCurrentState({ selectedFile: path });
  },

  refreshFileTree: async () => {
    const { currentWorkspace } = get();
    if (!currentWorkspace) return;

    try {
      const tree = await window.electronAPI.readDirectory(currentWorkspace.foldersPath);
      get().setFileTree(tree);
    } catch (error) {
      console.error('Error refreshing file tree:', error);
    }
  },
}));
