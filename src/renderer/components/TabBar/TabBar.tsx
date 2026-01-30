import { useState, useRef, useEffect } from 'react';
import { useEditorStore } from '../../stores/useEditorStore';

interface ContextMenuState {
  visible: boolean;
  x: number;
  y: number;
  tabId: string | null;
}

export default function TabBar() {
  const { tabs, activeTabId, setActiveTab, closeTab, saveTab, closeAllTabs, closeOtherTabs } =
    useEditorStore();
  const [contextMenu, setContextMenu] = useState<ContextMenuState>({
    visible: false,
    x: 0,
    y: 0,
    tabId: null,
  });
  const contextMenuRef = useRef<HTMLDivElement>(null);

  // Close context menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (contextMenuRef.current && !contextMenuRef.current.contains(e.target as Node)) {
        setContextMenu((prev) => ({ ...prev, visible: false }));
      }
    };

    if (contextMenu.visible) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [contextMenu.visible]);

  if (tabs.length === 0) {
    return null;
  }

  const handleClose = (e: React.MouseEvent, tabId: string) => {
    e.stopPropagation();
    const tab = tabs.find((t) => t.id === tabId);
    if (tab?.isDirty) {
      saveTab(tabId).then(() => closeTab(tabId));
    } else {
      closeTab(tabId);
    }
  };

  const handleContextMenu = (e: React.MouseEvent, tabId: string) => {
    e.preventDefault();
    e.stopPropagation();
    setContextMenu({
      visible: true,
      x: e.clientX,
      y: e.clientY,
      tabId,
    });
  };

  const handleCloseAll = () => {
    closeAllTabs();
    setContextMenu((prev) => ({ ...prev, visible: false }));
  };

  const handleCloseOthers = () => {
    if (contextMenu.tabId) {
      closeOtherTabs(contextMenu.tabId);
    }
    setContextMenu((prev) => ({ ...prev, visible: false }));
  };

  const handleCloseThis = () => {
    if (contextMenu.tabId) {
      const tab = tabs.find((t) => t.id === contextMenu.tabId);
      if (tab?.isDirty) {
        saveTab(contextMenu.tabId).then(() => closeTab(contextMenu.tabId!));
      } else {
        closeTab(contextMenu.tabId);
      }
    }
    setContextMenu((prev) => ({ ...prev, visible: false }));
  };

  return (
    <>
      <div className="flex bg-muted border-b border-border overflow-x-auto">
        {tabs.map((tab) => (
          <div
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            onContextMenu={(e) => handleContextMenu(e, tab.id)}
            className={`flex items-center gap-2 px-3 py-2 text-sm cursor-pointer border-r border-border min-w-0 max-w-48 ${
              activeTabId === tab.id
                ? 'bg-background text-foreground'
                : 'text-muted-foreground hover:bg-background/50'
            }`}
          >
            <span className="truncate flex-1">{tab.name}</span>
            {tab.isDirty && (
              <span className="w-2 h-2 rounded-full bg-primary flex-shrink-0" title="Unsaved changes" />
            )}
            <button
              onClick={(e) => handleClose(e, tab.id)}
              className="p-0.5 hover:bg-border rounded flex-shrink-0"
              title="Close tab"
            >
              <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                <path
                  fillRule="evenodd"
                  d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                  clipRule="evenodd"
                />
              </svg>
            </button>
          </div>
        ))}
      </div>

      {/* Context Menu */}
      {contextMenu.visible && (
        <div
          ref={contextMenuRef}
          className="fixed bg-muted border border-border rounded shadow-lg py-1 z-50 min-w-40"
          style={{ left: contextMenu.x, top: contextMenu.y }}
        >
          <button
            onClick={handleCloseThis}
            className="w-full px-3 py-1.5 text-sm text-left hover:bg-background/50 text-foreground"
          >
            Zavřít
          </button>
          <button
            onClick={handleCloseOthers}
            className="w-full px-3 py-1.5 text-sm text-left hover:bg-background/50 text-foreground"
            disabled={tabs.length <= 1}
          >
            Zavřít ostatní
          </button>
          <button
            onClick={handleCloseAll}
            className="w-full px-3 py-1.5 text-sm text-left hover:bg-background/50 text-foreground"
          >
            Zavřít vše
          </button>
        </div>
      )}
    </>
  );
}
