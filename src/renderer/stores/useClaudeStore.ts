import { create } from 'zustand';

interface ClaudeMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
}

interface ClaudeState {
  messages: ClaudeMessage[];
  isLoading: boolean;
  isInstalled: boolean | null;
  error: string | null;

  addMessage: (message: ClaudeMessage) => void;
  clearMessages: () => void;
  setIsLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  setIsInstalled: (installed: boolean) => void;

  checkInstalled: () => Promise<void>;
  sendPrompt: (prompt: string, workingDir: string) => Promise<void>;
  cancelRequest: () => Promise<void>;
}

export const useClaudeStore = create<ClaudeState>((set, get) => ({
  messages: [],
  isLoading: false,
  isInstalled: null,
  error: null,

  addMessage: (message) =>
    set((state) => ({
      messages: [...state.messages, message],
    })),

  clearMessages: () => set({ messages: [] }),

  setIsLoading: (loading) => set({ isLoading: loading }),

  setError: (error) => set({ error }),

  setIsInstalled: (installed) => set({ isInstalled: installed }),

  checkInstalled: async () => {
    try {
      const result = await window.electronAPI.checkClaudeInstalled();
      set({ isInstalled: result.installed, error: result.error || null });
    } catch (error) {
      set({ isInstalled: false, error: (error as Error).message });
    }
  },

  sendPrompt: async (prompt: string, workingDir: string) => {
    const { addMessage } = get();

    // Add user message
    addMessage({
      role: 'user',
      content: prompt,
      timestamp: Date.now(),
    });

    set({ isLoading: true, error: null });

    try {
      const result = await window.electronAPI.executeClaudeCommand(prompt, workingDir);

      if (result.success) {
        // Use text output directly
        addMessage({
          role: 'assistant',
          content: result.output.trim(),
          timestamp: Date.now(),
        });
      } else {
        set({ error: result.error || 'Unknown error occurred' });
      }
    } catch (error) {
      set({ error: (error as Error).message });
    } finally {
      set({ isLoading: false });
    }
  },

  cancelRequest: async () => {
    try {
      await window.electronAPI.cancelClaudeCommand();
      set({ isLoading: false });
    } catch (error) {
      console.error('Error canceling request:', error);
    }
  },
}));
