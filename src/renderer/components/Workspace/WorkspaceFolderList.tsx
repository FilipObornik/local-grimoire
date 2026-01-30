import { useState } from 'react';
import { Folder, Plus, Trash2, ExternalLink } from 'lucide-react';
import { useWorkspaceStore } from '../../stores/useWorkspaceStore';
import type { WorkspaceFolder } from '../../../shared/types';

export default function WorkspaceFolderList() {
  const [isAdding, setIsAdding] = useState(false);
  const [folderToDelete, setFolderToDelete] = useState<WorkspaceFolder | null>(null);

  const { currentWorkspace, addFolder, removeFolder } = useWorkspaceStore();

  if (!currentWorkspace) {
    return null;
  }

  const handleAddFolder = async () => {
    setIsAdding(true);
    try {
      // Skip CLAUDE.md creation - workspace has its own CLAUDE.md
      const folderPath = await window.electronAPI.openFolderDialog(true);
      if (folderPath) {
        await addFolder(folderPath);
      }
    } catch (error) {
      console.error('Error adding folder:', error);
    } finally {
      setIsAdding(false);
    }
  };

  const handleRemoveFolder = async (folder: WorkspaceFolder) => {
    try {
      await removeFolder(folder.id);
      setFolderToDelete(null);
    } catch (error) {
      console.error('Error removing folder:', error);
    }
  };

  return (
    <div className="p-2">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
          Folders
        </span>
        <button
          onClick={handleAddFolder}
          disabled={isAdding}
          className="p-1 rounded hover:bg-muted transition-colors"
          title="Add folder to workspace"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      {currentWorkspace.folders.length === 0 ? (
        <div className="text-sm text-muted-foreground py-4 text-center">
          <p>No folders in this workspace.</p>
          <button
            onClick={handleAddFolder}
            disabled={isAdding}
            className="mt-2 text-primary hover:underline"
          >
            Add a folder
          </button>
        </div>
      ) : (
        <div className="space-y-1">
          {currentWorkspace.folders.map((folder) => (
            <div
              key={folder.id}
              className="group flex items-center justify-between px-2 py-1.5 rounded hover:bg-muted transition-colors"
            >
              <div className="flex items-center gap-2 min-w-0">
                <Folder className="w-4 h-4 flex-shrink-0 text-muted-foreground" />
                <span className="text-sm truncate" title={folder.originalPath}>
                  {folder.name}
                </span>
              </div>
              <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <button
                  onClick={() => {
                    // Open folder in file explorer (could be implemented)
                    console.log('Open:', folder.originalPath);
                  }}
                  className="p-1 rounded hover:bg-muted-foreground/20"
                  title="Open in file explorer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setFolderToDelete(folder)}
                  className="p-1 rounded hover:bg-destructive/20 text-muted-foreground hover:text-destructive"
                  title="Remove from workspace"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Delete confirmation modal */}
      {folderToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70">
          <div className="bg-[#252526] border border-border rounded-lg shadow-xl p-4 w-80 max-w-[90vw]">
            <h3 className="font-semibold mb-2">Remove Folder</h3>
            <p className="text-sm text-muted-foreground mb-4">
              Remove <strong>{folderToDelete.name}</strong> from this workspace? The original folder will not be deleted.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setFolderToDelete(null)}
                className="px-3 py-1.5 text-sm rounded hover:bg-muted transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => handleRemoveFolder(folderToDelete)}
                className="px-3 py-1.5 text-sm bg-destructive text-destructive-foreground rounded hover:opacity-90 transition-opacity"
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
