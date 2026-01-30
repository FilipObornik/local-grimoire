import { useState, useRef, useEffect } from 'react';
import { useWorkspaceStore } from '../../stores/useWorkspaceStore';
import { ChevronDown, Plus, Folder } from 'lucide-react';

interface WorkspaceSelectorProps {
  onCreateNew: () => void;
}

export default function WorkspaceSelector({ onCreateNew }: WorkspaceSelectorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const {
    currentWorkspace,
    workspaces,
    switchWorkspace,
    loadWorkspaces,
  } = useWorkspaceStore();

  useEffect(() => {
    loadWorkspaces();
  }, [loadWorkspaces]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelect = async (id: string) => {
    setIsOpen(false);
    await switchWorkspace(id);
  };

  const handleCreateNew = () => {
    setIsOpen(false);
    onCreateNew();
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-1.5 px-2 py-1 text-sm rounded hover:bg-muted/80 transition-colors titlebar-no-drag"
      >
        <Folder className="w-4 h-4 text-muted-foreground" />
        <span className="max-w-[150px] truncate">
          {currentWorkspace ? currentWorkspace.name : 'Loading...'}
        </span>
        <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div className="absolute top-full left-0 mt-1 w-64 bg-[#1e1e1e] border border-border rounded-lg shadow-lg z-50 overflow-hidden">
          <div className="p-2 border-b border-border bg-[#1e1e1e]">
            <button
              onClick={handleCreateNew}
              className="w-full flex items-center gap-2 px-3 py-2 text-sm rounded hover:bg-muted transition-colors"
            >
              <Plus className="w-4 h-4" />
              Create New Workspace
            </button>
          </div>

          <div className="max-h-64 overflow-y-auto">
            {workspaces.length === 0 ? (
              <div className="p-4 text-sm text-muted-foreground text-center">
                No workspaces yet
              </div>
            ) : (
              <div className="py-1">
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
                      {ws.folderCount} {ws.folderCount === 1 ? 'folder' : 'folders'}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

        </div>
      )}
    </div>
  );
}
