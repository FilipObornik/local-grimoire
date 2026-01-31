import { useEffect, useRef, useState } from 'react';

interface FileContextMenuProps {
  x: number;
  y: number;
  isDirectory: boolean;
  filePath: string;
  fileName: string;
  onClose: () => void;
  onRename: (oldPath: string, newName: string) => Promise<void>;
  onDelete: (path: string) => Promise<void>;
  onCreateFolder: (parentDir: string, folderName: string) => Promise<void>;
}

type MenuMode = 'menu' | 'rename' | 'delete' | 'newFolder';

export default function FileContextMenu({
  x,
  y,
  isDirectory,
  filePath,
  fileName,
  onClose,
  onRename,
  onDelete,
  onCreateFolder,
}: FileContextMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<MenuMode>('menu');
  const [inputValue, setInputValue] = useState(fileName);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (mode !== 'menu') {
          setMode('menu');
          setInputValue(fileName);
        } else {
          onClose();
        }
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [onClose, mode, fileName]);

  useEffect(() => {
    if (mode === 'rename' && inputRef.current) {
      inputRef.current.focus();
      // Select filename without extension for files
      if (!isDirectory) {
        const lastDot = fileName.lastIndexOf('.');
        if (lastDot > 0) {
          inputRef.current.setSelectionRange(0, lastDot);
        } else {
          inputRef.current.select();
        }
      } else {
        inputRef.current.select();
      }
    } else if (mode === 'newFolder' && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [mode, isDirectory, fileName]);

  const handleRename = async () => {
    if (inputValue && inputValue !== fileName) {
      try {
        await onRename(filePath, inputValue);
      } catch (error) {
        console.error('Rename failed:', error);
      }
    }
    onClose();
  };

  const handleDelete = async () => {
    try {
      await onDelete(filePath);
    } catch (error) {
      console.error('Delete failed:', error);
    }
    onClose();
  };

  const handleCreateFolder = async () => {
    if (inputValue && inputValue.trim()) {
      try {
        await onCreateFolder(filePath, inputValue.trim());
      } catch (error) {
        console.error('Create folder failed:', error);
      }
    }
    onClose();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      if (mode === 'rename') {
        handleRename();
      } else if (mode === 'newFolder') {
        handleCreateFolder();
      }
    } else if (e.key === 'Escape') {
      setMode('menu');
      setInputValue(fileName);
    }
  };

  // Adjust position to keep menu in viewport
  const adjustedX = Math.min(x, window.innerWidth - 200);
  const adjustedY = Math.min(y, window.innerHeight - 200);

  const menuStyle = {
    left: adjustedX,
    top: adjustedY,
    backgroundColor: 'var(--color-muted)',
  };

  if (mode === 'rename') {
    return (
      <div
        ref={menuRef}
        className="fixed z-50 border border-border rounded-md shadow-xl p-2"
        style={menuStyle}
      >
        <input
          ref={inputRef}
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onKeyDown={handleKeyDown}
          className="w-48 px-2 py-1 text-sm border border-border rounded focus:outline-none focus:ring-1 focus:ring-primary"
          style={{ backgroundColor: 'var(--color-background)' }}
        />
        <div className="flex gap-2 mt-2">
          <button
            onClick={handleRename}
            className="px-2 py-1 text-xs bg-primary text-primary-foreground rounded hover:bg-primary/90"
          >
            Rename
          </button>
          <button
            onClick={() => {
              setMode('menu');
              setInputValue(fileName);
            }}
            className="px-2 py-1 text-xs hover:bg-border rounded"
            style={{ backgroundColor: 'var(--color-background)' }}
          >
            Cancel
          </button>
        </div>
      </div>
    );
  }

  if (mode === 'newFolder') {
    return (
      <div
        ref={menuRef}
        className="fixed z-50 border border-border rounded-md shadow-xl p-2"
        style={menuStyle}
      >
        <p className="text-xs text-muted-foreground mb-1">New folder name:</p>
        <input
          ref={inputRef}
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onKeyDown={handleKeyDown}
          className="w-48 px-2 py-1 text-sm border border-border rounded focus:outline-none focus:ring-1 focus:ring-primary"
          style={{ backgroundColor: 'var(--color-background)' }}
        />
        <div className="flex gap-2 mt-2">
          <button
            onClick={handleCreateFolder}
            className="px-2 py-1 text-xs bg-primary text-primary-foreground rounded hover:bg-primary/90"
          >
            Create
          </button>
          <button
            onClick={() => {
              setMode('menu');
              setInputValue(fileName);
            }}
            className="px-2 py-1 text-xs hover:bg-border rounded"
            style={{ backgroundColor: 'var(--color-background)' }}
          >
            Cancel
          </button>
        </div>
      </div>
    );
  }

  if (mode === 'delete') {
    return (
      <div
        ref={menuRef}
        className="fixed z-50 border border-border rounded-md shadow-xl p-3"
        style={menuStyle}
      >
        <p className="text-sm mb-3">
          Delete {isDirectory ? 'folder' : 'file'} "{fileName}"?
        </p>
        <div className="flex gap-2">
          <button
            onClick={handleDelete}
            className="px-2 py-1 text-xs bg-destructive text-destructive-foreground rounded hover:bg-destructive/90"
          >
            Delete
          </button>
          <button
            onClick={() => setMode('menu')}
            className="px-2 py-1 text-xs hover:bg-border rounded"
            style={{ backgroundColor: 'var(--color-background)' }}
          >
            Cancel
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={menuRef}
      className="fixed z-50 border border-border rounded-md shadow-xl py-1 min-w-[160px]"
      style={menuStyle}
    >
      {isDirectory && (
        <button
          onClick={() => {
            setInputValue('New Folder');
            setMode('newFolder');
          }}
          className="w-full px-3 py-1.5 text-sm text-left hover:bg-border flex items-center gap-2"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 13h6m-3-3v6m-9 1V7a2 2 0 012-2h6l2 2h6a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
          </svg>
          New Folder
        </button>
      )}
      <button
        onClick={() => setMode('rename')}
        className="w-full px-3 py-1.5 text-sm text-left hover:bg-border flex items-center gap-2"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
        </svg>
        Rename
      </button>
      <button
        onClick={() => setMode('delete')}
        className="w-full px-3 py-1.5 text-sm text-left hover:bg-border text-destructive flex items-center gap-2"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
        </svg>
        Delete
      </button>
    </div>
  );
}
