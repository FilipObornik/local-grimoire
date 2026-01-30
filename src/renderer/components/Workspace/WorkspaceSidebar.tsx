import { useState } from 'react';
import { Settings, Trash2 } from 'lucide-react';
import { useWorkspaceStore } from '../../stores/useWorkspaceStore';
import WorkspaceFolderList from './WorkspaceFolderList';

export default function WorkspaceSidebar() {
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const { currentWorkspace, deleteWorkspace } = useWorkspaceStore();

  if (!currentWorkspace) {
    return null;
  }

  const handleDelete = async () => {
    try {
      await deleteWorkspace(currentWorkspace.id);
      setShowDeleteConfirm(false);
    } catch (error) {
      console.error('Error deleting workspace:', error);
    }
  };

  return (
    <div className="border-b border-border">
      {/* Workspace header */}
      <div className="flex items-center justify-between px-3 py-2 bg-muted/30">
        <div className="min-w-0">
          <h3 className="text-sm font-medium truncate" title={currentWorkspace.name}>
            {currentWorkspace.name}
          </h3>
          <p className="text-xs text-muted-foreground">
            {currentWorkspace.folders.length} {currentWorkspace.folders.length === 1 ? 'folder' : 'folders'}
          </p>
        </div>
        <div className="flex items-center gap-1 flex-shrink-0">
          <button
            onClick={() => {
              // Could open workspace settings
              console.log('Workspace settings');
            }}
            className="p-1.5 rounded hover:bg-muted transition-colors"
            title="Workspace settings"
          >
            <Settings className="w-4 h-4 text-muted-foreground" />
          </button>
          <button
            onClick={() => setShowDeleteConfirm(true)}
            className="p-1.5 rounded hover:bg-destructive/20 text-muted-foreground hover:text-destructive transition-colors"
            title="Delete workspace"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Folder list */}
      <WorkspaceFolderList />

      {/* Delete confirmation modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70">
          <div className="bg-[#252526] border border-border rounded-lg shadow-xl p-4 w-80 max-w-[90vw]">
            <h3 className="font-semibold mb-2">Delete Workspace</h3>
            <p className="text-sm text-muted-foreground mb-4">
              Delete <strong>{currentWorkspace.name}</strong>? This will remove the workspace configuration but not the original project folders.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowDeleteConfirm(false)}
                className="px-3 py-1.5 text-sm rounded hover:bg-muted transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                className="px-3 py-1.5 text-sm bg-destructive text-destructive-foreground rounded hover:opacity-90 transition-opacity"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
