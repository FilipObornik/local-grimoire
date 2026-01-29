import { useEffect } from 'react';
import { useProjectStore } from './stores/useProjectStore';
import { useClaudeStore } from './stores/useClaudeStore';
import FileTree from './components/FileTree/FileTree';
import Editor from './components/Editor/Editor';
import ClaudePanel from './components/ClaudePanel/ClaudePanel';
import TabBar from './components/TabBar/TabBar';

function App() {
  const { rootPath, openFolder, refreshFileTree } = useProjectStore();
  const { checkInstalled } = useClaudeStore();

  useEffect(() => {
    // Check if Claude is installed on mount
    checkInstalled();

    // Set up file watcher listener
    const unsubscribe = window.electronAPI.onFileChanged((event, _filePath) => {
      if (event === 'change' || event === 'rename') {
        refreshFileTree();
      }
    });

    return () => unsubscribe();
  }, [checkInstalled, refreshFileTree]);

  return (
    <div className="flex flex-col h-full bg-background">
      {/* Titlebar */}
      <div className="titlebar-drag h-8 flex items-center px-20 bg-muted border-b border-border">
        <span className="text-sm text-muted-foreground">
          {rootPath ? rootPath.split('/').pop() : 'Claude Citator'}
        </span>
      </div>

      {/* Main content */}
      <div className="flex flex-1 overflow-hidden">
        {/* File tree panel */}
        <div className="w-64 flex-shrink-0 border-r border-border flex flex-col bg-muted/50">
          <div className="p-2 border-b border-border">
            <button
              onClick={openFolder}
              className="w-full px-3 py-1.5 text-sm bg-primary text-primary-foreground rounded hover:opacity-90 transition-opacity titlebar-no-drag"
            >
              Open Folder
            </button>
          </div>
          <div className="flex-1 overflow-auto">
            <FileTree />
          </div>
        </div>

        {/* Editor panel */}
        <div className="flex-1 flex flex-col min-w-0">
          <TabBar />
          <div className="flex-1 overflow-hidden">
            <Editor />
          </div>
        </div>

        {/* Claude panel */}
        <div className="w-96 flex-shrink-0 border-l border-border">
          <ClaudePanel />
        </div>
      </div>
    </div>
  );
}

export default App;
