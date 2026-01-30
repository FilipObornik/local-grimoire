import { create } from 'zustand';
import { EditorTab } from '../../shared/types';

interface EditorState {
  tabs: EditorTab[];
  activeTabId: string | null;
  highlightedLine: { path: string; line: number } | null;

  // Workspace sync methods
  getTabs: () => EditorTab[];
  getActiveTabId: () => string | null;
  setTabsFromWorkspace: (tabs: EditorTab[], activeTabId: string | null) => void;

  openFile: (path: string) => Promise<void>;
  closeTab: (tabId: string) => void;
  closeAllTabs: () => Promise<void>;
  closeOtherTabs: (tabId: string) => Promise<void>;
  setActiveTab: (tabId: string) => void;
  updateTabContent: (tabId: string, content: string) => void;
  saveTab: (tabId: string) => Promise<void>;
  saveAllTabs: () => Promise<void>;
  highlightLine: (path: string, line: number) => void;
  clearHighlight: () => void;
}

export const useEditorStore = create<EditorState>((set, get) => ({
  tabs: [],
  activeTabId: null,
  highlightedLine: null,

  // Methods for workspace sync
  getTabs: () => get().tabs,
  getActiveTabId: () => get().activeTabId,
  setTabsFromWorkspace: (tabs: EditorTab[], activeTabId: string | null) => {
    set({ tabs, activeTabId });
  },

  openFile: async (path: string) => {
    const { tabs } = get();

    // Check if file is already open
    const existingTab = tabs.find((t) => t.path === path);
    if (existingTab) {
      set({ activeTabId: existingTab.id });
      return;
    }

    // Let errors propagate so callers can handle them
    const fileContent = await window.electronAPI.readFile(path);
    const fileName = path.split('/').pop() || path;

    const newTab: EditorTab = {
      id: `tab-${Date.now()}`,
      path,
      name: fileName,
      content: fileContent.content,
      isDirty: false,
      lastSaved: fileContent.lastModified,
    };

    set((state) => ({
      tabs: [...state.tabs, newTab],
      activeTabId: newTab.id,
    }));
  },

  closeTab: (tabId: string) => {
    const { tabs, activeTabId } = get();
    const tabIndex = tabs.findIndex((t) => t.id === tabId);
    const newTabs = tabs.filter((t) => t.id !== tabId);

    let newActiveTabId = activeTabId;
    if (activeTabId === tabId) {
      // Select adjacent tab
      if (newTabs.length > 0) {
        const newIndex = Math.min(tabIndex, newTabs.length - 1);
        newActiveTabId = newTabs[newIndex].id;
      } else {
        newActiveTabId = null;
      }
    }

    set({ tabs: newTabs, activeTabId: newActiveTabId });
  },

  closeAllTabs: async () => {
    const { tabs, saveTab } = get();
    // Save all dirty tabs first
    const dirtyTabs = tabs.filter((t) => t.isDirty);
    await Promise.all(dirtyTabs.map((t) => saveTab(t.id)));
    set({ tabs: [], activeTabId: null });
  },

  closeOtherTabs: async (tabId: string) => {
    const { tabs, saveTab } = get();
    // Save all dirty tabs except the one we're keeping
    const dirtyTabs = tabs.filter((t) => t.isDirty && t.id !== tabId);
    await Promise.all(dirtyTabs.map((t) => saveTab(t.id)));
    const tabToKeep = tabs.find((t) => t.id === tabId);
    if (tabToKeep) {
      set({ tabs: [tabToKeep], activeTabId: tabId });
    }
  },

  setActiveTab: (tabId: string) => {
    set({ activeTabId: tabId });
  },

  updateTabContent: (tabId: string, content: string) => {
    set((state) => ({
      tabs: state.tabs.map((t) => (t.id === tabId ? { ...t, content, isDirty: true } : t)),
    }));
  },

  saveTab: async (tabId: string) => {
    const { tabs } = get();
    const tab = tabs.find((t) => t.id === tabId);
    if (!tab) return;

    try {
      await window.electronAPI.writeFile(tab.path, tab.content);
      set((state) => ({
        tabs: state.tabs.map((t) =>
          t.id === tabId ? { ...t, isDirty: false, lastSaved: Date.now() } : t
        ),
      }));
    } catch (error) {
      console.error('Error saving file:', error);
    }
  },

  saveAllTabs: async () => {
    const { tabs, saveTab } = get();
    const dirtyTabs = tabs.filter((t) => t.isDirty);
    await Promise.all(dirtyTabs.map((t) => saveTab(t.id)));
  },

  highlightLine: (path: string, line: number) => {
    set({ highlightedLine: { path, line } });
    // Clear highlight after animation
    setTimeout(() => {
      set((state) => {
        if (state.highlightedLine?.path === path && state.highlightedLine?.line === line) {
          return { highlightedLine: null };
        }
        return state;
      });
    }, 2000);
  },

  clearHighlight: () => {
    set({ highlightedLine: null });
  },
}));
