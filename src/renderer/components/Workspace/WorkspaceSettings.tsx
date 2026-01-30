import { useState, useEffect } from 'react';
import { X, Folder, Trash2, Save, FileText, Plus, ArrowLeft, RotateCcw } from 'lucide-react';
import { useWorkspaceStore } from '../../stores/useWorkspaceStore';

interface WorkspaceSettingsProps {
  isOpen: boolean;
  onClose: () => void;
}

interface FolderClaudeMdState {
  folderId: string;
  folderName: string;
  originalPath: string;
  content: string;
  exists: boolean;
  isDirty: boolean;
}

export default function WorkspaceSettings({ isOpen, onClose }: WorkspaceSettingsProps) {
  const [activeTab, setActiveTab] = useState<'folders' | 'claude'>('folders');
  const [claudeMd, setClaudeMd] = useState('');
  const [isLoadingClaudeMd, setIsLoadingClaudeMd] = useState(false);
  const [isSavingClaudeMd, setIsSavingClaudeMd] = useState(false);
  const [claudeMdDirty, setClaudeMdDirty] = useState(false);
  const [folderToDelete, setFolderToDelete] = useState<string | null>(null);

  // Per-folder CLAUDE.md editing state
  const [editingFolderClaudeMd, setEditingFolderClaudeMd] = useState<FolderClaudeMdState | null>(null);
  const [isSavingFolderClaudeMd, setIsSavingFolderClaudeMd] = useState(false);

  const { currentWorkspace, removeFolder, deleteWorkspace } = useWorkspaceStore();

  // Load CLAUDE.md when opening settings
  useEffect(() => {
    if (isOpen && currentWorkspace) {
      loadClaudeMd();
    }
  }, [isOpen, currentWorkspace?.id]);

  const loadClaudeMd = async () => {
    if (!currentWorkspace) return;

    setIsLoadingClaudeMd(true);
    try {
      const claudeMdPath = `${currentWorkspace.path}/CLAUDE.md`;
      const content = await window.electronAPI.readFile(claudeMdPath);
      setClaudeMd(content.content);
      setClaudeMdDirty(false);
    } catch (error) {
      console.error('Error loading CLAUDE.md:', error);
      setClaudeMd('# Workspace Instructions\n\nAdd your instructions here...');
    } finally {
      setIsLoadingClaudeMd(false);
    }
  };

  const saveClaudeMd = async () => {
    if (!currentWorkspace) return;

    setIsSavingClaudeMd(true);
    try {
      const claudeMdPath = `${currentWorkspace.path}/CLAUDE.md`;
      await window.electronAPI.writeFile(claudeMdPath, claudeMd);
      setClaudeMdDirty(false);
    } catch (error) {
      console.error('Error saving CLAUDE.md:', error);
    } finally {
      setIsSavingClaudeMd(false);
    }
  };

  const resetClaudeMdToDefault = async () => {
    if (!confirm('Reset CLAUDE.md to default content? Your current content will be lost.')) {
      return;
    }

    try {
      const defaultContent = await window.electronAPI.getDefaultClaudeMd();
      setClaudeMd(defaultContent);
      setClaudeMdDirty(true);
    } catch (error) {
      console.error('Error getting default CLAUDE.md:', error);
    }
  };

  const handleRemoveFolder = async (folderId: string) => {
    try {
      await removeFolder(folderId);
      setFolderToDelete(null);
    } catch (error) {
      console.error('Error removing folder:', error);
    }
  };

  const handleDeleteWorkspace = async () => {
    if (!currentWorkspace) return;

    try {
      await deleteWorkspace(currentWorkspace.id);
      onClose();
    } catch (error) {
      console.error('Error deleting workspace:', error);
    }
  };

  const handleClose = () => {
    if (claudeMdDirty || editingFolderClaudeMd?.isDirty) {
      if (confirm('You have unsaved changes to CLAUDE.md. Discard them?')) {
        setEditingFolderClaudeMd(null);
        onClose();
      }
    } else {
      setEditingFolderClaudeMd(null);
      onClose();
    }
  };

  // Per-folder CLAUDE.md functions
  const loadFolderClaudeMd = async (folderId: string, folderName: string, originalPath: string) => {
    const claudeMdPath = `${originalPath}/CLAUDE.md`;
    try {
      const content = await window.electronAPI.readFile(claudeMdPath);
      setEditingFolderClaudeMd({
        folderId,
        folderName,
        originalPath,
        content: content.content,
        exists: true,
        isDirty: false,
      });
    } catch {
      // File doesn't exist
      setEditingFolderClaudeMd({
        folderId,
        folderName,
        originalPath,
        content: `# ${folderName} Instructions\n\nAdd folder-specific instructions for Claude here...\n`,
        exists: false,
        isDirty: false,
      });
    }
  };

  const saveFolderClaudeMd = async () => {
    if (!editingFolderClaudeMd) return;

    setIsSavingFolderClaudeMd(true);
    try {
      const claudeMdPath = `${editingFolderClaudeMd.originalPath}/CLAUDE.md`;
      await window.electronAPI.writeFile(claudeMdPath, editingFolderClaudeMd.content);
      setEditingFolderClaudeMd({
        ...editingFolderClaudeMd,
        exists: true,
        isDirty: false,
      });
    } catch (error) {
      console.error('Error saving folder CLAUDE.md:', error);
    } finally {
      setIsSavingFolderClaudeMd(false);
    }
  };

  const handleFolderClaudeMdChange = (content: string) => {
    if (!editingFolderClaudeMd) return;
    setEditingFolderClaudeMd({
      ...editingFolderClaudeMd,
      content,
      isDirty: true,
    });
  };

  if (!isOpen || !currentWorkspace) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70">
      <div className="bg-[#252526] border border-border rounded-lg shadow-xl w-[600px] max-w-[90vw] max-h-[80vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-border">
          <h2 className="text-lg font-semibold">{currentWorkspace.name} - Settings</h2>
          <button
            onClick={handleClose}
            className="p-1 rounded hover:bg-muted transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-border">
          <button
            onClick={() => setActiveTab('folders')}
            className={`px-4 py-2 text-sm font-medium transition-colors ${
              activeTab === 'folders'
                ? 'text-primary border-b-2 border-primary'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Folders
          </button>
          <button
            onClick={() => setActiveTab('claude')}
            className={`px-4 py-2 text-sm font-medium transition-colors ${
              activeTab === 'claude'
                ? 'text-primary border-b-2 border-primary'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            CLAUDE.md {claudeMdDirty && '*'}
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-auto p-4">
          {activeTab === 'folders' && !editingFolderClaudeMd && (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-medium mb-2">Connected Folders</h3>
                {currentWorkspace.folders.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No folders connected to this workspace.</p>
                ) : (
                  <div className="space-y-2">
                    {currentWorkspace.folders.map((folder) => (
                      <div
                        key={folder.id}
                        className="flex items-center justify-between p-3 bg-muted/30 rounded-lg"
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <Folder className="w-5 h-5 text-muted-foreground flex-shrink-0" />
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-medium truncate">{folder.name}</div>
                            <div className="text-xs text-muted-foreground truncate">{folder.originalPath}</div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => loadFolderClaudeMd(folder.id, folder.name, folder.originalPath)}
                            className="p-2 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                            title="Edit folder CLAUDE.md"
                          >
                            <FileText className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setFolderToDelete(folder.id)}
                            className="p-2 rounded hover:bg-destructive/20 text-muted-foreground hover:text-destructive transition-colors"
                            title="Remove from workspace"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Danger zone */}
              <div className="pt-4 border-t border-border">
                <h3 className="text-sm font-medium text-destructive mb-2">Danger Zone</h3>
                <button
                  onClick={() => {
                    if (confirm(`Delete workspace "${currentWorkspace.name}"? This cannot be undone.`)) {
                      handleDeleteWorkspace();
                    }
                  }}
                  className="px-4 py-2 text-sm bg-destructive/10 text-destructive border border-destructive/30 rounded hover:bg-destructive/20 transition-colors"
                >
                  Delete Workspace
                </button>
              </div>
            </div>
          )}

          {/* Folder CLAUDE.md editor */}
          {activeTab === 'folders' && editingFolderClaudeMd && (
            <div className="h-full flex flex-col">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      if (editingFolderClaudeMd.isDirty) {
                        if (confirm('You have unsaved changes. Discard them?')) {
                          setEditingFolderClaudeMd(null);
                        }
                      } else {
                        setEditingFolderClaudeMd(null);
                      }
                    }}
                    className="p-1 rounded hover:bg-muted transition-colors"
                    title="Back to folders"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div>
                    <h3 className="text-sm font-medium">{editingFolderClaudeMd.folderName}/CLAUDE.md</h3>
                    <p className="text-xs text-muted-foreground">
                      {editingFolderClaudeMd.exists ? 'Edit folder-specific instructions' : 'Create folder-specific instructions'}
                    </p>
                  </div>
                </div>
                <button
                  onClick={saveFolderClaudeMd}
                  disabled={!editingFolderClaudeMd.isDirty || isSavingFolderClaudeMd}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs bg-primary text-primary-foreground rounded hover:opacity-90 disabled:opacity-50 transition-opacity"
                >
                  {editingFolderClaudeMd.exists ? <Save className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                  {isSavingFolderClaudeMd ? 'Saving...' : editingFolderClaudeMd.exists ? 'Save' : 'Create'}
                </button>
              </div>
              <textarea
                value={editingFolderClaudeMd.content}
                onChange={(e) => handleFolderClaudeMdChange(e.target.value)}
                className="flex-1 min-h-[300px] p-3 bg-[#1e1e1e] border border-border rounded font-mono text-sm resize-none focus:outline-none focus:ring-1 focus:ring-primary"
                placeholder="# Folder Instructions..."
              />
            </div>
          )}

          {activeTab === 'claude' && (
            <div className="h-full flex flex-col">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs text-muted-foreground">
                  Instructions for Claude when working in this workspace
                </p>
                <div className="flex items-center gap-2">
                  <button
                    onClick={resetClaudeMdToDefault}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs border border-border rounded hover:bg-muted transition-colors"
                    title="Reset to default content"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset
                  </button>
                  <button
                    onClick={saveClaudeMd}
                    disabled={!claudeMdDirty || isSavingClaudeMd}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs bg-primary text-primary-foreground rounded hover:opacity-90 disabled:opacity-50 transition-opacity"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {isSavingClaudeMd ? 'Saving...' : 'Save'}
                  </button>
                </div>
              </div>
              {isLoadingClaudeMd ? (
                <div className="flex-1 flex items-center justify-center text-muted-foreground">
                  Loading...
                </div>
              ) : (
                <textarea
                  value={claudeMd}
                  onChange={(e) => {
                    setClaudeMd(e.target.value);
                    setClaudeMdDirty(true);
                  }}
                  className="flex-1 min-h-[300px] p-3 bg-[#1e1e1e] border border-border rounded font-mono text-sm resize-none focus:outline-none focus:ring-1 focus:ring-primary"
                  placeholder="# Workspace Instructions..."
                />
              )}
            </div>
          )}
        </div>

        {/* Delete folder confirmation */}
        {folderToDelete && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/50 rounded-lg">
            <div className="bg-[#252526] border border-border rounded-lg shadow-xl p-4 w-80">
              <h3 className="font-semibold mb-2">Remove Folder</h3>
              <p className="text-sm text-muted-foreground mb-4">
                Remove this folder from the workspace? The original folder will not be deleted.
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
    </div>
  );
}
