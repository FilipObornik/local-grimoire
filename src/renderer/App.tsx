import { useEffect, useState } from 'react';
import { useProjectStore } from './stores/useProjectStore';
import { useClaudeStore } from './stores/useClaudeStore';
import { useLayoutStore } from './stores/useLayoutStore';
import { useWorkspaceStore } from './stores/useWorkspaceStore';
import FileTree from './components/FileTree/FileTree';
import Editor from './components/Editor/Editor';
import ClaudePanel from './components/ClaudePanel/ClaudePanel';
import TabBar from './components/TabBar/TabBar';
import ResizeHandle from './components/ResizeHandle/ResizeHandle';
import { CreateWorkspaceModal, WorkspaceHeader, WorkspaceSettings } from './components/Workspace';

function App() {
  const [showCreateWorkspace, setShowCreateWorkspace] = useState(false);
  const [showWorkspaceSettings, setShowWorkspaceSettings] = useState(false);

  const { refreshFileTree, restoreLastFolder } = useProjectStore();
  const { checkInstalled } = useClaudeStore();
  const { fileTreeWidth, claudePanelWidth, adjustFileTreeWidth, adjustClaudePanelWidth, loadSavedLayout } =
    useLayoutStore();
  const { addFolder } = useWorkspaceStore();

  useEffect(() => {
    // Check if Claude is installed on mount
    checkInstalled();

    // Load saved layout
    loadSavedLayout();

    // Restore last workspace (creates default if none exists)
    restoreLastFolder();

    // Set up file watcher listener
    const unsubscribe = window.electronAPI.onFileChanged((event, _filePath) => {
      if (event === 'change' || event === 'rename') {
        refreshFileTree();
      }
    });

    return () => unsubscribe();
  }, [checkInstalled, refreshFileTree, restoreLastFolder, loadSavedLayout]);

  const handleAddFolder = async () => {
    try {
      // Skip CLAUDE.md creation - workspace has its own CLAUDE.md
      const folderPath = await window.electronAPI.openFolderDialog(true);
      if (folderPath) {
        await addFolder(folderPath);
      }
    } catch (error) {
      console.error('Error adding folder:', error);
    }
  };

  return (
    <div className="flex flex-col h-full bg-background">
      {/* Titlebar */}
      <div className="titlebar-drag h-8 flex items-center justify-center px-4 bg-muted border-b border-border">
        <span className="text-sm text-muted-foreground">
          Claude Citator
        </span>
      </div>

      {/* Main content */}
      <div className="flex flex-1 overflow-hidden">
        {/* File tree panel */}
        <div
          className="flex-shrink-0 border-r border-border flex flex-col bg-muted/50"
          style={{ width: fileTreeWidth }}
        >
          {/* Workspace header with dropdown */}
          <WorkspaceHeader
            onCreateNew={() => setShowCreateWorkspace(true)}
            onOpenSettings={() => setShowWorkspaceSettings(true)}
            onAddFolder={handleAddFolder}
          />

          <div className="flex-1 overflow-auto">
            <FileTree />
          </div>
        </div>

        {/* Resize handle for file tree */}
        <ResizeHandle onResize={adjustFileTreeWidth} direction="left" />

        {/* Editor panel */}
        <div className="flex-1 flex flex-col min-w-0">
          <TabBar />
          <div className="flex-1 overflow-hidden">
            <Editor />
          </div>
        </div>

        {/* Resize handle for Claude panel */}
        <ResizeHandle onResize={adjustClaudePanelWidth} direction="right" />

        {/* Claude panel */}
        <div
          className="flex-shrink-0 border-l border-border"
          style={{ width: claudePanelWidth }}
        >
          <ClaudePanel />
        </div>
      </div>

      {/* Modals */}
      <CreateWorkspaceModal
        isOpen={showCreateWorkspace}
        onClose={() => setShowCreateWorkspace(false)}
      />
      <WorkspaceSettings
        isOpen={showWorkspaceSettings}
        onClose={() => setShowWorkspaceSettings(false)}
      />
    </div>
  );
}

export default App;
