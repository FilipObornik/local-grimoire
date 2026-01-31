import { create } from 'zustand';
import type { FileNode, EditorTab, Workspace, WorkspaceSummary, WorkspaceFolder, Chat, ChatHistoryData } from '../../shared/types';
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

// Open chat state
export interface OpenChatState {
  chatId: string;
  messages: ClaudeMessage[];
  sessionId: string | null;
  hasUnread: boolean;  // New message arrived while chat was not active
}

// State saved per workspace
export interface WorkspaceSessionState {
  // Chat management
  openChats: Map<string, OpenChatState>;
  activeChatId: string | null;
  chatHistory: Chat[];

  // Legacy single-chat fields (for backward compatibility during migration)
  messages: ClaudeMessage[];
  sessionId: string | null;

  // Other workspace state
  tabs: EditorTab[];
  activeTabId: string | null;
  fileTree: FileNode[];
  isClaudeRunning: boolean;
  selectedFile: string | null;
}

const createEmptySessionState = (): WorkspaceSessionState => ({
  openChats: new Map(),
  activeChatId: null,
  chatHistory: [],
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

  // Chat helpers
  createNewChat: (name?: string) => Promise<Chat | null>;
  openChat: (chatId: string) => Promise<void>;
  closeChat: (chatId: string) => void;
  setActiveChat: (chatId: string) => void;
  deleteChat: (chatId: string) => Promise<void>;
  getActiveChat: () => OpenChatState | null;
  updateActiveChatSessionId: (sessionId: string) => void;
  updateChatSessionId: (chatId: string, sessionId: string) => void;
  updateActiveChatName: (name: string) => void;
  loadChatHistory: () => Promise<void>;

  // Message helpers (now work with active chat)
  addMessage: (message: ClaudeMessage) => void;
  addMessageToChat: (chatId: string, message: ClaudeMessage) => void;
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

      // Load chat history for workspace
      const updatedStates = new Map(get().workspaceStates);
      console.log('[Workspace] Loading chat history for workspace:', id);

      const existingState = updatedStates.get(id);
      const initialState = existingState || createEmptySessionState();

      // Try to load chat history first
      try {
        const { history, chatMessages } = await window.electronAPI.loadChatHistory(id, workspace.foldersPath);
        console.log('[Workspace] Loaded chat history:', history);

        // Build open chats map
        const newOpenChats = new Map<string, OpenChatState>();
        for (const chatId of history.openChatIds) {
          const chat = history.chats.find(c => c.id === chatId);
          if (chat) {
            newOpenChats.set(chatId, {
              chatId,
              messages: chatMessages[chatId] || [],
              sessionId: chat.sessionId,
              hasUnread: false,
            });
          }
        }

        initialState.openChats = newOpenChats;
        initialState.chatHistory = history.chats;

        // Restore last active chat, or fallback to first open chat
        const savedActiveChatId = history.activeChatId;
        if (savedActiveChatId && newOpenChats.has(savedActiveChatId)) {
          initialState.activeChatId = savedActiveChatId;
        } else {
          initialState.activeChatId = history.openChatIds.length > 0 ? history.openChatIds[0] : null;
        }

        // Set messages from active chat
        if (initialState.activeChatId) {
          const activeChat = newOpenChats.get(initialState.activeChatId);
          if (activeChat) {
            initialState.messages = activeChat.messages;
            initialState.sessionId = activeChat.sessionId;
          }
        }
      } catch (error) {
        console.log('[Workspace] No chat history found, trying legacy conversation loading');
        // Fallback to legacy conversation loading for migration
        const conversationData = await window.electronAPI.loadConversation(id, workspace.foldersPath);
        initialState.messages = conversationData.messages;
        initialState.sessionId = conversationData.sessionId;

        // If we have legacy data, create a chat for it
        if (conversationData.sessionId && conversationData.messages.length > 0) {
          const legacyChat: Chat = {
            id: `chat-legacy-${Date.now()}`,
            sessionId: conversationData.sessionId,
            createdAt: conversationData.messages[0]?.timestamp || Date.now(),
            lastActiveAt: conversationData.messages[conversationData.messages.length - 1]?.timestamp || Date.now(),
            name: conversationData.messages.find(m => m.role === 'user')?.content.substring(0, 50),
          };

          initialState.chatHistory = [legacyChat];
          initialState.openChats = new Map([[legacyChat.id, {
            chatId: legacyChat.id,
            messages: conversationData.messages,
            sessionId: conversationData.sessionId,
            hasUnread: false,
          }]]);
          initialState.activeChatId = legacyChat.id;

          // Save migrated chat history
          await window.electronAPI.saveChatHistory(id, {
            chats: [legacyChat],
            openChatIds: [legacyChat.id],
          });
        }
      }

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

  // Chat helpers
  createNewChat: async (name?: string) => {
    const { currentWorkspaceId, workspaceStates, currentWorkspace } = get();
    if (!currentWorkspaceId || !currentWorkspace) return null;

    try {
      const chat = await window.electronAPI.createChat(currentWorkspaceId, name);

      const currentState = workspaceStates.get(currentWorkspaceId);
      if (!currentState) return null;

      // Add to open chats
      const newOpenChats = new Map(currentState.openChats);
      newOpenChats.set(chat.id, {
        chatId: chat.id,
        messages: [],
        sessionId: null,
        hasUnread: false,
      });

      // Update chat history
      const newChatHistory = [...currentState.chatHistory, chat];

      const newStates = new Map(workspaceStates);
      newStates.set(currentWorkspaceId, {
        ...currentState,
        openChats: newOpenChats,
        activeChatId: chat.id,
        chatHistory: newChatHistory,
        // Also update legacy fields for compatibility
        messages: [],
        sessionId: null,
      });
      set({ workspaceStates: newStates });

      // Update Claude store with empty state
      const claudeStore = useClaudeStore.getState();
      claudeStore.setMessagesFromWorkspace([], false, null);

      return chat;
    } catch (error) {
      console.error('Error creating new chat:', error);
      return null;
    }
  },

  openChat: async (chatId: string) => {
    const { currentWorkspaceId, workspaceStates, currentWorkspace } = get();
    if (!currentWorkspaceId || !currentWorkspace) return;

    const currentState = workspaceStates.get(currentWorkspaceId);
    if (!currentState) return;

    // Check if chat is already open
    if (currentState.openChats.has(chatId)) {
      get().setActiveChat(chatId);
      return;
    }

    // Find chat in history
    const chat = currentState.chatHistory.find(c => c.id === chatId);
    if (!chat) return;

    // Load messages for this chat from Claude's session
    let messages: ClaudeMessage[] = [];
    if (chat.sessionId) {
      try {
        const result = await window.electronAPI.loadConversation(currentWorkspaceId, currentWorkspace.foldersPath);
        // Note: loadConversation returns messages for the session, we need to make sure it's the right session
        // For now, we'll use the fact that sessionId is stored in the chat
        messages = result.sessionId === chat.sessionId ? result.messages : [];
      } catch (error) {
        console.error('Error loading chat messages:', error);
      }
    }

    // Add to open chats
    const newOpenChats = new Map(currentState.openChats);
    newOpenChats.set(chatId, {
      chatId,
      messages,
      sessionId: chat.sessionId,
      hasUnread: false,
    });

    // Save open chat IDs and active chat to disk
    const openChatIds = Array.from(newOpenChats.keys());
    await window.electronAPI.saveChatHistory(currentWorkspaceId, {
      chats: currentState.chatHistory,
      openChatIds,
      activeChatId: chatId,
    });

    const newStates = new Map(workspaceStates);
    newStates.set(currentWorkspaceId, {
      ...currentState,
      openChats: newOpenChats,
      activeChatId: chatId,
      messages,
      sessionId: chat.sessionId,
    });
    set({ workspaceStates: newStates });

    // Update Claude store
    const claudeStore = useClaudeStore.getState();
    claudeStore.setMessagesFromWorkspace(messages, false, chat.sessionId);
  },

  closeChat: (chatId: string) => {
    const { currentWorkspaceId, workspaceStates } = get();
    if (!currentWorkspaceId) return;

    const currentState = workspaceStates.get(currentWorkspaceId);
    if (!currentState) return;

    // Remove from open chats
    const newOpenChats = new Map(currentState.openChats);
    newOpenChats.delete(chatId);

    // If closing active chat, switch to another or set to null
    let newActiveChatId = currentState.activeChatId;
    if (newActiveChatId === chatId) {
      const remainingIds = Array.from(newOpenChats.keys());
      newActiveChatId = remainingIds.length > 0 ? remainingIds[remainingIds.length - 1] : null;
    }

    // Get messages and sessionId for new active chat
    let messages: ClaudeMessage[] = [];
    let sessionId: string | null = null;
    if (newActiveChatId) {
      const activeChat = newOpenChats.get(newActiveChatId);
      if (activeChat) {
        messages = activeChat.messages;
        sessionId = activeChat.sessionId;
      }
    }

    const newStates = new Map(workspaceStates);
    newStates.set(currentWorkspaceId, {
      ...currentState,
      openChats: newOpenChats,
      activeChatId: newActiveChatId,
      messages,
      sessionId,
    });
    set({ workspaceStates: newStates });

    // Update Claude store
    const claudeStore = useClaudeStore.getState();
    claudeStore.setMessagesFromWorkspace(messages, false, sessionId);

    // Save open chat IDs and active chat to disk
    const openChatIds = Array.from(newOpenChats.keys());
    window.electronAPI.saveChatHistory(currentWorkspaceId, {
      chats: currentState.chatHistory,
      openChatIds,
      activeChatId: newActiveChatId,
    });
  },

  setActiveChat: (chatId: string) => {
    const { currentWorkspaceId, workspaceStates } = get();
    if (!currentWorkspaceId) return;

    const currentState = workspaceStates.get(currentWorkspaceId);
    if (!currentState) return;

    const chat = currentState.openChats.get(chatId);
    if (!chat) return;

    // Clear unread flag for the activated chat
    const newOpenChats = new Map(currentState.openChats);
    newOpenChats.set(chatId, { ...chat, hasUnread: false });

    const newStates = new Map(workspaceStates);
    newStates.set(currentWorkspaceId, {
      ...currentState,
      openChats: newOpenChats,
      activeChatId: chatId,
      messages: chat.messages,
      sessionId: chat.sessionId,
    });
    set({ workspaceStates: newStates });

    // Update Claude store
    const claudeStore = useClaudeStore.getState();
    claudeStore.setMessagesFromWorkspace(chat.messages, false, chat.sessionId);

    // Save active chat to disk
    const openChatIds = Array.from(currentState.openChats.keys());
    window.electronAPI.saveChatHistory(currentWorkspaceId, {
      chats: currentState.chatHistory,
      openChatIds,
      activeChatId: chatId,
    });
  },

  deleteChat: async (chatId: string) => {
    const { currentWorkspaceId, workspaceStates } = get();
    if (!currentWorkspaceId) return;

    try {
      await window.electronAPI.deleteChat(currentWorkspaceId, chatId);

      const currentState = workspaceStates.get(currentWorkspaceId);
      if (!currentState) return;

      // Remove from history
      const newChatHistory = currentState.chatHistory.filter(c => c.id !== chatId);

      // Remove from open chats if present
      const newOpenChats = new Map(currentState.openChats);
      newOpenChats.delete(chatId);

      // If deleting active chat, switch to another
      let newActiveChatId = currentState.activeChatId;
      if (newActiveChatId === chatId) {
        const remainingIds = Array.from(newOpenChats.keys());
        newActiveChatId = remainingIds.length > 0 ? remainingIds[remainingIds.length - 1] : null;
      }

      // Get messages for new active chat
      let messages: ClaudeMessage[] = [];
      let sessionId: string | null = null;
      if (newActiveChatId) {
        const activeChat = newOpenChats.get(newActiveChatId);
        if (activeChat) {
          messages = activeChat.messages;
          sessionId = activeChat.sessionId;
        }
      }

      const newStates = new Map(workspaceStates);
      newStates.set(currentWorkspaceId, {
        ...currentState,
        openChats: newOpenChats,
        activeChatId: newActiveChatId,
        chatHistory: newChatHistory,
        messages,
        sessionId,
      });
      set({ workspaceStates: newStates });

      // Update Claude store
      const claudeStore = useClaudeStore.getState();
      claudeStore.setMessagesFromWorkspace(messages, false, sessionId);
    } catch (error) {
      console.error('Error deleting chat:', error);
    }
  },

  getActiveChat: () => {
    const { currentWorkspaceId, workspaceStates } = get();
    if (!currentWorkspaceId) return null;

    const currentState = workspaceStates.get(currentWorkspaceId);
    if (!currentState || !currentState.activeChatId) return null;

    return currentState.openChats.get(currentState.activeChatId) || null;
  },

  updateActiveChatSessionId: (sessionId: string) => {
    const { currentWorkspaceId, workspaceStates } = get();
    if (!currentWorkspaceId) return;

    const currentState = workspaceStates.get(currentWorkspaceId);
    if (!currentState || !currentState.activeChatId) return;

    // Delegate to updateChatSessionId
    get().updateChatSessionId(currentState.activeChatId, sessionId);
  },

  updateChatSessionId: (chatId: string, sessionId: string) => {
    const { currentWorkspaceId, workspaceStates } = get();
    if (!currentWorkspaceId) return;

    const currentState = workspaceStates.get(currentWorkspaceId);
    if (!currentState) return;

    // Update in openChats
    const newOpenChats = new Map(currentState.openChats);
    const chat = newOpenChats.get(chatId);
    if (chat) {
      newOpenChats.set(chatId, { ...chat, sessionId });
    }

    // Update in chatHistory
    const newChatHistory = currentState.chatHistory.map(c =>
      c.id === chatId ? { ...c, sessionId, lastActiveAt: Date.now() } : c
    );

    const newStates = new Map(workspaceStates);
    newStates.set(currentWorkspaceId, {
      ...currentState,
      openChats: newOpenChats,
      chatHistory: newChatHistory,
      // Only update legacy sessionId if this is the active chat
      sessionId: chatId === currentState.activeChatId ? sessionId : currentState.sessionId,
    });
    set({ workspaceStates: newStates });

    // Persist to disk
    window.electronAPI.updateChat(currentWorkspaceId, chatId, { sessionId, lastActiveAt: Date.now() });
  },

  updateActiveChatName: (name: string) => {
    const { currentWorkspaceId, workspaceStates } = get();
    if (!currentWorkspaceId) return;

    const currentState = workspaceStates.get(currentWorkspaceId);
    if (!currentState || !currentState.activeChatId) return;

    // Update in chatHistory
    const newChatHistory = currentState.chatHistory.map(c =>
      c.id === currentState.activeChatId ? { ...c, name, lastActiveAt: Date.now() } : c
    );

    const newStates = new Map(workspaceStates);
    newStates.set(currentWorkspaceId, {
      ...currentState,
      chatHistory: newChatHistory,
    });
    set({ workspaceStates: newStates });

    // Persist to disk
    window.electronAPI.updateChat(currentWorkspaceId, currentState.activeChatId, { name, lastActiveAt: Date.now() });
  },

  loadChatHistory: async () => {
    const { currentWorkspaceId, workspaceStates, currentWorkspace } = get();
    if (!currentWorkspaceId || !currentWorkspace) return;

    try {
      const { history, chatMessages } = await window.electronAPI.loadChatHistory(currentWorkspaceId, currentWorkspace.foldersPath);

      const currentState = workspaceStates.get(currentWorkspaceId) || createEmptySessionState();

      // Build open chats map
      const newOpenChats = new Map<string, OpenChatState>();
      for (const chatId of history.openChatIds) {
        const chat = history.chats.find(c => c.id === chatId);
        if (chat) {
          newOpenChats.set(chatId, {
            chatId,
            messages: chatMessages[chatId] || [],
            sessionId: chat.sessionId,
            hasUnread: false,
          });
        }
      }

      // Determine active chat
      let activeChatId = history.openChatIds.length > 0 ? history.openChatIds[0] : null;

      // Get messages for active chat
      let messages: ClaudeMessage[] = [];
      let sessionId: string | null = null;
      if (activeChatId) {
        const activeChat = newOpenChats.get(activeChatId);
        if (activeChat) {
          messages = activeChat.messages;
          sessionId = activeChat.sessionId;
        }
      }

      const newStates = new Map(workspaceStates);
      newStates.set(currentWorkspaceId, {
        ...currentState,
        openChats: newOpenChats,
        activeChatId,
        chatHistory: history.chats,
        messages,
        sessionId,
      });
      set({ workspaceStates: newStates });

      // Update Claude store
      const claudeStore = useClaudeStore.getState();
      claudeStore.setMessagesFromWorkspace(messages, false, sessionId);
    } catch (error) {
      console.error('Error loading chat history:', error);
    }
  },

  addMessage: (message: ClaudeMessage) => {
    const { currentWorkspaceId, workspaceStates } = get();
    if (!currentWorkspaceId) return;

    const currentState = workspaceStates.get(currentWorkspaceId);
    if (!currentState || !currentState.activeChatId) return;

    // Delegate to addMessageToChat for the active chat
    get().addMessageToChat(currentState.activeChatId, message);
  },

  addMessageToChat: (chatId: string, message: ClaudeMessage) => {
    const { currentWorkspaceId, workspaceStates } = get();
    if (!currentWorkspaceId) return;

    const currentState = workspaceStates.get(currentWorkspaceId);
    if (!currentState) return;

    // Find the chat to add message to
    const targetChat = currentState.openChats.get(chatId);
    if (!targetChat) return;

    // Update messages for the specific chat
    const newChatMessages = [...targetChat.messages, message];
    const isInactiveChat = chatId !== currentState.activeChatId;
    // Mark as unread if any non-user message arrives to inactive chat (assistant text or tool calls)
    const hasUnread = targetChat.hasUnread || (isInactiveChat && message.role !== 'user');

    console.log('[addMessageToChat]', { chatId, activeChatId: currentState.activeChatId, isInactiveChat, role: message.role, hasUnread });

    const newOpenChats = new Map(currentState.openChats);
    newOpenChats.set(chatId, {
      ...targetChat,
      messages: newChatMessages,
      hasUnread,
    });

    // Update chat name if this is the first user message
    if (message.role === 'user') {
      const chatInHistory = currentState.chatHistory.find(c => c.id === chatId);
      if (chatInHistory && !chatInHistory.name) {
        // Auto-generate name from first message
        const name = message.content.substring(0, 50) + (message.content.length > 50 ? '...' : '');
        // Update in chatHistory
        const newChatHistory = currentState.chatHistory.map(c =>
          c.id === chatId ? { ...c, name, lastActiveAt: Date.now() } : c
        );
        const newStates = new Map(workspaceStates);
        newStates.set(currentWorkspaceId, {
          ...currentState,
          openChats: newOpenChats,
          chatHistory: newChatHistory,
          // Only update legacy messages if this is the active chat
          messages: chatId === currentState.activeChatId ? newChatMessages : currentState.messages,
        });
        set({ workspaceStates: newStates });
        // Persist name to disk
        window.electronAPI.updateChat(currentWorkspaceId, chatId, { name, lastActiveAt: Date.now() });
        return;
      }
    }

    const newStates = new Map(workspaceStates);
    newStates.set(currentWorkspaceId, {
      ...currentState,
      openChats: newOpenChats,
      // Only update legacy messages if this is the active chat
      messages: chatId === currentState.activeChatId ? newChatMessages : currentState.messages,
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
