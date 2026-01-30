import { create } from 'zustand';

const MIN_FILE_TREE_WIDTH = 150;
const MAX_FILE_TREE_WIDTH = 500;
const MIN_CLAUDE_PANEL_WIDTH = 250;
const MAX_CLAUDE_PANEL_WIDTH = 800;

const DEFAULT_FILE_TREE_WIDTH = 256;
const DEFAULT_CLAUDE_PANEL_WIDTH = 384;

interface LayoutState {
  fileTreeWidth: number;
  claudePanelWidth: number;

  setFileTreeWidth: (width: number) => void;
  setClaudePanelWidth: (width: number) => void;
  adjustFileTreeWidth: (delta: number) => void;
  adjustClaudePanelWidth: (delta: number) => void;
  loadSavedLayout: () => void;
}

export const useLayoutStore = create<LayoutState>((set, get) => ({
  fileTreeWidth: DEFAULT_FILE_TREE_WIDTH,
  claudePanelWidth: DEFAULT_CLAUDE_PANEL_WIDTH,

  setFileTreeWidth: (width: number) => {
    const clampedWidth = Math.max(MIN_FILE_TREE_WIDTH, Math.min(MAX_FILE_TREE_WIDTH, width));
    set({ fileTreeWidth: clampedWidth });
    localStorage.setItem('fileTreeWidth', String(clampedWidth));
  },

  setClaudePanelWidth: (width: number) => {
    const clampedWidth = Math.max(MIN_CLAUDE_PANEL_WIDTH, Math.min(MAX_CLAUDE_PANEL_WIDTH, width));
    set({ claudePanelWidth: clampedWidth });
    localStorage.setItem('claudePanelWidth', String(clampedWidth));
  },

  adjustFileTreeWidth: (delta: number) => {
    const { fileTreeWidth } = get();
    const newWidth = Math.max(MIN_FILE_TREE_WIDTH, Math.min(MAX_FILE_TREE_WIDTH, fileTreeWidth + delta));
    set({ fileTreeWidth: newWidth });
    localStorage.setItem('fileTreeWidth', String(newWidth));
  },

  adjustClaudePanelWidth: (delta: number) => {
    const { claudePanelWidth } = get();
    const newWidth = Math.max(
      MIN_CLAUDE_PANEL_WIDTH,
      Math.min(MAX_CLAUDE_PANEL_WIDTH, claudePanelWidth + delta)
    );
    set({ claudePanelWidth: newWidth });
    localStorage.setItem('claudePanelWidth', String(newWidth));
  },

  loadSavedLayout: () => {
    const savedFileTreeWidth = localStorage.getItem('fileTreeWidth');
    const savedClaudePanelWidth = localStorage.getItem('claudePanelWidth');

    set({
      fileTreeWidth: savedFileTreeWidth ? parseInt(savedFileTreeWidth, 10) : DEFAULT_FILE_TREE_WIDTH,
      claudePanelWidth: savedClaudePanelWidth
        ? parseInt(savedClaudePanelWidth, 10)
        : DEFAULT_CLAUDE_PANEL_WIDTH,
    });
  },
}));

export { MIN_FILE_TREE_WIDTH, MAX_FILE_TREE_WIDTH, MIN_CLAUDE_PANEL_WIDTH, MAX_CLAUDE_PANEL_WIDTH };
