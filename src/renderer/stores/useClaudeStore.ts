import { create } from 'zustand';
import type { StreamMessage, ToolCall } from '../../shared/types';
import { loggers } from '../../shared/logger';

const log = loggers.claude;

interface ClaudeMessage {
  role: 'user' | 'assistant' | 'tool';
  content: string;
  timestamp: number;
  toolCall?: ToolCall;
  thinking?: string;
}

interface ClaudeState {
  messages: ClaudeMessage[];
  isLoading: boolean;
  isInstalled: boolean | null;
  error: string | null;
  sessionId: string | null;

  // Track which chat initiated the current request
  requestChatId: string | null;

  // Streaming state
  currentThinking: string;
  currentToolCalls: ToolCall[];

  // Workspace sync methods
  getMessages: () => ClaudeMessage[];
  getIsLoading: () => boolean;
  getSessionId: () => string | null;
  setMessagesFromWorkspace: (messages: ClaudeMessage[], isLoading: boolean, sessionId: string | null) => void;

  addMessage: (message: ClaudeMessage) => void;
  clearMessages: () => void;
  setIsLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  setIsInstalled: (installed: boolean) => void;

  // Streaming actions
  handleStreamMessage: (message: StreamMessage) => void;
  resetStreamingState: () => void;
  updateToolCallStatus: (id: string, status: 'completed' | 'error', result?: string) => void;

  checkInstalled: () => Promise<void>;
  sendPrompt: (prompt: string, workingDir: string, workspaceId?: string) => Promise<void>;
  cancelRequest: () => Promise<void>;
}

export const useClaudeStore = create<ClaudeState>((set, get) => ({
  messages: [],
  isLoading: false,
  isInstalled: null,
  error: null,
  sessionId: null,

  // Track which chat initiated the current request
  requestChatId: null,

  // Streaming state
  currentThinking: '',
  currentToolCalls: [],

  // Workspace sync methods
  getMessages: () => get().messages,
  getIsLoading: () => get().isLoading,
  getSessionId: () => get().sessionId,
  setMessagesFromWorkspace: (messages, isLoading, sessionId) => {
    set({ messages, isLoading, sessionId, currentThinking: '', currentToolCalls: [] });
  },

  addMessage: (message) => {
    const { requestChatId } = get();

    // Route to workspace store for the specific chat
    import('./useWorkspaceStore').then(({ useWorkspaceStore }) => {
      const workspaceStore = useWorkspaceStore.getState();
      const currentState = workspaceStore.currentWorkspaceId
        ? workspaceStore.workspaceStates.get(workspaceStore.currentWorkspaceId)
        : null;

      if (requestChatId && currentState) {
        // Add message to the specific chat that initiated the request
        workspaceStore.addMessageToChat(requestChatId, message);

        // Only update ClaudeStore.messages (UI) if the request chat is still active
        if (currentState.activeChatId === requestChatId) {
          set((state) => ({
            messages: [...state.messages, message],
          }));
        }
      } else {
        // Fallback: no requestChatId, add to current messages
        set((state) => ({
          messages: [...state.messages, message],
        }));
      }
    });
  },

  clearMessages: () => set({ messages: [], sessionId: null }),

  setIsLoading: (loading) => set({ isLoading: loading }),

  setError: (error) => set({ error }),

  setIsInstalled: (installed) => set({ isInstalled: installed }),

  resetStreamingState: () =>
    set({
      currentThinking: '',
      currentToolCalls: [],
    }),

  updateToolCallStatus: (id, status, result) =>
    set((state) => ({
      currentToolCalls: state.currentToolCalls.map((tc) =>
        tc.id === id ? { ...tc, status, result } : tc
      ),
    })),

  handleStreamMessage: (message: StreamMessage) => {
    const state = get();

    switch (message.type) {
      case 'system':
        // System init message - capture session_id for conversation continuity
        if (message.subtype === 'init' && message.session_id) {
          const { requestChatId } = get();
          set({ sessionId: message.session_id });
          // Persist sessionId to disk for the current workspace and update the request chat
          import('./useWorkspaceStore').then(({ useWorkspaceStore }) => {
            const workspaceStore = useWorkspaceStore.getState();
            const workspaceId = workspaceStore.currentWorkspaceId;
            if (workspaceId && requestChatId) {
              // Update the specific chat that initiated the request with new sessionId
              workspaceStore.updateChatSessionId(requestChatId, message.session_id);
              // Also persist via old method for backward compatibility
              window.electronAPI.saveSessionId(workspaceId, message.session_id);
            }
          });
        }
        break;

      case 'assistant':
        // Assistant message with content blocks - add each as separate entry
        if (message.message?.content) {
          for (const block of message.message.content) {
            if (block.type === 'text' && block.text) {
              // Add text as a separate message immediately
              get().addMessage({
                role: 'assistant',
                content: block.text,
                timestamp: Date.now(),
              });
            } else if (block.type === 'thinking' && block.thinking) {
              set({ currentThinking: state.currentThinking + block.thinking });
            } else if (block.type === 'tool_use' && block.name && block.id) {
              // Add tool call as a message and to current list for tracking
              const newToolCall: ToolCall = {
                id: block.id,
                name: block.name,
                input: block.input || {},
                status: 'running',
              };
              get().addMessage({
                role: 'tool',
                content: '',
                timestamp: Date.now(),
                toolCall: newToolCall,
              });
              set({ currentToolCalls: [...get().currentToolCalls, newToolCall] });
            }
          }
        }
        break;

      case 'user':
        // User message (tool results are sent as user messages)
        if (message.message?.content) {
          for (const block of message.message.content) {
            if (block.type === 'tool_result' && block.tool_use_id) {
              const resultText = typeof block.content === 'string'
                ? block.content
                : Array.isArray(block.content)
                  ? block.content.map(c => c.text || '').join('\n')
                  : '';

              const { requestChatId } = get();

              // Update tool call in currentToolCalls
              set({
                currentToolCalls: get().currentToolCalls.map((tc) =>
                  tc.id === block.tool_use_id
                    ? { ...tc, status: 'completed', result: resultText.substring(0, 500) }
                    : tc
                ),
              });

              // Update tool call in workspace store's specific chat
              import('./useWorkspaceStore').then(({ useWorkspaceStore }) => {
                const workspaceStore = useWorkspaceStore.getState();
                const currentState = workspaceStore.currentWorkspaceId
                  ? workspaceStore.workspaceStates.get(workspaceStore.currentWorkspaceId)
                  : null;

                if (requestChatId && currentState && workspaceStore.currentWorkspaceId) {
                  // Update in the specific chat that initiated the request
                  const chat = currentState.openChats.get(requestChatId);
                  if (chat) {
                    const updatedMessages = chat.messages.map((msg) =>
                      msg.toolCall?.id === block.tool_use_id
                        ? {
                            ...msg,
                            toolCall: {
                              ...msg.toolCall,
                              status: 'completed' as const,
                              result: resultText.substring(0, 500),
                            },
                          }
                        : msg
                    );

                    const newOpenChats = new Map(currentState.openChats);
                    newOpenChats.set(requestChatId, { ...chat, messages: updatedMessages });

                    const newStates = new Map(workspaceStore.workspaceStates);
                    newStates.set(workspaceStore.currentWorkspaceId, {
                      ...currentState,
                      openChats: newOpenChats,
                      // Only update legacy messages if this is the active chat
                      messages: requestChatId === currentState.activeChatId ? updatedMessages : currentState.messages,
                    });

                    // Use internal set from zustand
                    useWorkspaceStore.setState({ workspaceStates: newStates });

                    // Only update ClaudeStore.messages if request chat is still active
                    if (currentState.activeChatId === requestChatId) {
                      set({
                        messages: get().messages.map((msg) =>
                          msg.toolCall?.id === block.tool_use_id
                            ? {
                                ...msg,
                                toolCall: {
                                  ...msg.toolCall,
                                  status: 'completed' as const,
                                  result: resultText.substring(0, 500),
                                },
                              }
                            : msg
                        ),
                      });
                    }
                  }
                }
              });
            }
          }
        }
        break;

      case 'result':
        // Final result - complete the response
        if (message.subtype === 'success') {
          get().resetStreamingState();
          set({ isLoading: false, requestChatId: null });
        } else if (message.subtype === 'error') {
          set({
            error: message.result || 'Unknown error occurred',
            isLoading: false,
            requestChatId: null
          });
          get().resetStreamingState();
        }
        break;
    }
  },

  checkInstalled: async () => {
    try {
      const result = await window.electronAPI.checkClaudeInstalled();
      set({ isInstalled: result.installed, error: result.error || null });
    } catch (error) {
      set({ isInstalled: false, error: (error as Error).message });
    }
  },

  sendPrompt: async (prompt: string, workingDir: string, workspaceId?: string) => {
    const { addMessage, resetStreamingState, handleStreamMessage, sessionId } = get();

    // Capture which chat initiated this request - MUST be set before addMessage
    const { useWorkspaceStore } = await import('./useWorkspaceStore');
    const workspaceStore = useWorkspaceStore.getState();
    const requestChatId = workspaceStore.currentWorkspaceId
      ? workspaceStore.workspaceStates.get(workspaceStore.currentWorkspaceId)?.activeChatId || null
      : null;

    // Set requestChatId BEFORE adding user message so it routes correctly
    set({ isLoading: true, error: null, requestChatId });
    resetStreamingState();

    // Add user message (now requestChatId is set, so it routes to correct chat)
    addMessage({
      role: 'user',
      content: prompt,
      timestamp: Date.now(),
    });

    // Set up stream listener with workspace filtering
    const unsubscribe = window.electronAPI.onClaudeStream(async (data: unknown) => {
      const streamMsg = data as StreamMessage & { workspaceId?: string | null };

      // Get CURRENT workspace ID (not from closure) to handle workspace switches during streaming
      const { useWorkspaceStore } = await import('./useWorkspaceStore');
      const currentWorkspaceId = useWorkspaceStore.getState().currentWorkspaceId;
      const isFromDifferentWorkspace = streamMsg.workspaceId && currentWorkspaceId && streamMsg.workspaceId !== currentWorkspaceId;

      // Handle result messages for other workspaces - update their loading state
      if (isFromDifferentWorkspace && streamMsg.type === 'result' && streamMsg.workspaceId) {
        log.debug('Result message for different workspace:', streamMsg.workspaceId, '- updating its loading state');
        useWorkspaceStore.getState().updateWorkspaceState(streamMsg.workspaceId, { isClaudeRunning: false });
        return;
      }

      // Filter out other messages from different workspaces
      if (isFromDifferentWorkspace) {
        log.debug('Ignoring message from different workspace:', streamMsg.workspaceId, 'current:', currentWorkspaceId);
        return;
      }

      log.debug('Stream message:', streamMsg.type, streamMsg);
      handleStreamMessage(streamMsg);

      // Persist sessionId when we receive it from system init message
      if (streamMsg.type === 'system' && 'subtype' in streamMsg && streamMsg.subtype === 'init' && 'session_id' in streamMsg && streamMsg.session_id && workspaceId) {
        log.debug('Saving sessionId:', streamMsg.session_id, 'for workspace:', workspaceId);
        window.electronAPI.saveSessionId(workspaceId, streamMsg.session_id)
          .then(() => log.debug('SessionId saved successfully'))
          .catch((err: unknown) => log.error('Failed to save sessionId:', err));
      }
    });

    try {
      // Pass sessionId to continue conversation if we have one, and workspaceId for routing
      const result = await window.electronAPI.executeClaudeCommand(prompt, workingDir, sessionId, workspaceId);

      if (!result.success) {
        set({ error: result.error || 'Unknown error occurred' });
      }
    } catch (error) {
      set({ error: (error as Error).message });
    } finally {
      unsubscribe();
      // isLoading will be set to false when result message is received
      // But set it here as fallback in case no result message comes
      setTimeout(() => {
        const state = get();
        if (state.isLoading) {
          set({ isLoading: false });
        }
      }, 1000);
    }
  },

  cancelRequest: async () => {
    try {
      await window.electronAPI.cancelClaudeCommand();
      get().resetStreamingState();
      set({ isLoading: false, requestChatId: null });
    } catch (error) {
      log.error('Error canceling request:', error);
    }
  },
}));
