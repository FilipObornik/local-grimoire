import { useEditorStore } from '../../stores/useEditorStore';

export default function TabBar() {
  const { tabs, activeTabId, setActiveTab, closeTab, saveTab } = useEditorStore();

  if (tabs.length === 0) {
    return null;
  }

  const handleClose = (e: React.MouseEvent, tabId: string) => {
    e.stopPropagation();
    const tab = tabs.find((t) => t.id === tabId);
    if (tab?.isDirty) {
      // TODO: Show confirmation dialog
      saveTab(tabId).then(() => closeTab(tabId));
    } else {
      closeTab(tabId);
    }
  };

  return (
    <div className="flex bg-muted border-b border-border overflow-x-auto">
      {tabs.map((tab) => (
        <div
          key={tab.id}
          onClick={() => setActiveTab(tab.id)}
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
  );
}
