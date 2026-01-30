import { useState, useRef, useEffect } from 'react';
import { ChevronDown, Plus, Folder, Settings, FolderPlus } from 'lucide-react';
import { useWorkspaceStore } from '../../stores/useWorkspaceStore';

interface WorkspaceHeaderProps {
  onCreateNew: () => void;
  onOpenSettings: () => void;
  onAddFolder: () => void;
}

export default function WorkspaceHeader({ onCreateNew, onOpenSettings, onAddFolder }: WorkspaceHeaderProps) {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const { currentWorkspace, workspaces, switchWorkspace, loadWorkspaces } = useWorkspaceStore();

  useEffect(() => {
    loadWorkspaces();
  }, [loadWorkspaces]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelect = async (id: string) => {
    setIsDropdownOpen(false);
    await switchWorkspace(id);
  };

  const handleCreateNew = () => {
    setIsDropdownOpen(false);
    onCreateNew();
  };

  const folderCount = currentWorkspace?.folders.length || 0;

  return (
    <div className="border-b border-border">
      {/* Workspace selector row */}
      <div className="relative" ref={dropdownRef}>
        <button
          onClick={() => setIsDropdownOpen(!isDropdownOpen)}
          className="w-full flex items-center justify-between px-3 py-2 hover:bg-muted/50 transition-colors"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Folder className="w-4 h-4 text-primary flex-shrink-0" />
            <div className="min-w-0 text-left">
              <div className="text-sm font-medium truncate">
                {currentWorkspace?.name || 'Loading...'}
              </div>
              <div className="text-xs text-muted-foreground">
                {folderCount} {folderCount === 1 ? 'folder' : 'folders'}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={(e) => {
                e.stopPropagation();
                onOpenSettings();
              }}
              className="p-1.5 rounded hover:bg-muted transition-colors"
              title="Workspace settings"
            >
              <Settings className="w-4 h-4 text-muted-foreground" />
            </button>
            <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform ${isDropdownOpen ? 'rotate-180' : ''}`} />
          </div>
        </button>

        {/* Dropdown */}
        {isDropdownOpen && (
          <div className="absolute top-full left-0 right-0 mt-1 mx-2 bg-[#252526] border border-border rounded-lg shadow-lg z-50 overflow-hidden">
            <div className="p-2 border-b border-border">
              <button
                onClick={handleCreateNew}
                className="w-full flex items-center gap-2 px-3 py-2 text-sm rounded hover:bg-muted transition-colors"
              >
                <Plus className="w-4 h-4" />
                Create New Workspace
              </button>
            </div>

            <div className="max-h-48 overflow-y-auto py-1">
              {workspaces.map((ws) => (
                <button
                  key={ws.id}
                  onClick={() => handleSelect(ws.id)}
                  className={`w-full flex items-center justify-between px-3 py-2 text-sm hover:bg-muted transition-colors ${
                    currentWorkspace?.id === ws.id ? 'bg-muted' : ''
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Folder className="w-4 h-4 flex-shrink-0 text-muted-foreground" />
                    <span className="truncate">{ws.name}</span>
                  </div>
                  <span className="text-xs text-muted-foreground flex-shrink-0 ml-2">
                    {ws.folderCount}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Quick add folder button */}
      <div className="px-2 py-1.5 border-t border-border">
        <button
          onClick={onAddFolder}
          className="w-full flex items-center gap-2 px-2 py-1.5 text-xs text-muted-foreground rounded hover:bg-muted hover:text-foreground transition-colors"
        >
          <FolderPlus className="w-3.5 h-3.5" />
          Add Folder
        </button>
      </div>
    </div>
  );
}
