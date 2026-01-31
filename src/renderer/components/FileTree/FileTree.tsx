import { useState, useCallback } from 'react';
import { Tree, NodeRendererProps, NodeApi } from 'react-arborist';
import { useProjectStore } from '../../stores/useProjectStore';
import { useEditorStore } from '../../stores/useEditorStore';
import { FileNode } from '../../../shared/types';
import FileContextMenu from './FileContextMenu';

interface ContextMenuState {
  x: number;
  y: number;
  node: FileNode;
}

function FileIcon({ isDirectory, name }: { isDirectory: boolean; name: string }) {
  if (isDirectory) {
    return (
      <svg className="w-4 h-4 text-primary" fill="currentColor" viewBox="0 0 20 20">
        <path d="M2 6a2 2 0 012-2h5l2 2h5a2 2 0 012 2v6a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" />
      </svg>
    );
  }

  // Markdown files
  if (name.endsWith('.md') || name.endsWith('.mdx')) {
    return (
      <svg className="w-4 h-4 text-accent" fill="currentColor" viewBox="0 0 20 20">
        <path
          fillRule="evenodd"
          d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z"
          clipRule="evenodd"
        />
      </svg>
    );
  }

  // Default file icon
  return (
    <svg className="w-4 h-4 text-muted-foreground" fill="currentColor" viewBox="0 0 20 20">
      <path
        fillRule="evenodd"
        d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z"
        clipRule="evenodd"
      />
    </svg>
  );
}

function Node({
  node,
  style,
  dragHandle,
  onContextMenu,
}: NodeRendererProps<FileNode> & { onContextMenu: (e: React.MouseEvent, node: FileNode) => void }) {
  const { openFile } = useEditorStore();
  const { setSelectedFile } = useProjectStore();

  const handleClick = () => {
    if (node.data.isDirectory) {
      node.toggle();
    } else {
      setSelectedFile(node.data.path);
      openFile(node.data.path);
    }
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onContextMenu(e, node.data);
  };

  return (
    <div
      ref={dragHandle}
      style={style}
      className={`flex items-center gap-2 px-2 py-1 cursor-pointer hover:bg-muted rounded ${
        node.isSelected ? 'bg-border' : ''
      }`}
      onClick={handleClick}
      onContextMenu={handleContextMenu}
    >
      {node.data.isDirectory && (
        <span className="text-muted-foreground text-xs">
          {node.isOpen ? '▼' : '▶'}
        </span>
      )}
      {!node.data.isDirectory && <span className="w-3" />}
      <FileIcon isDirectory={node.data.isDirectory} name={node.data.name} />
      <span className="truncate text-sm">{node.data.name}</span>
    </div>
  );
}

export default function FileTree() {
  const { getEffectiveFileTree, getEffectiveSelectedFile, refreshFileTree } = useProjectStore();
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);

  const fileTree = getEffectiveFileTree();
  const selectedFile = getEffectiveSelectedFile();

  const handleContextMenu = useCallback((e: React.MouseEvent, node: FileNode) => {
    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      node,
    });
  }, []);

  const handleCloseContextMenu = useCallback(() => {
    setContextMenu(null);
  }, []);

  const handleRename = useCallback(async (oldPath: string, newName: string) => {
    try {
      await window.electronAPI.renameFile(oldPath, newName);
      await refreshFileTree();
    } catch (error) {
      console.error('Rename failed:', error);
      throw error;
    }
  }, [refreshFileTree]);

  const handleDelete = useCallback(async (path: string) => {
    try {
      await window.electronAPI.deleteFile(path);
      await refreshFileTree();
    } catch (error) {
      console.error('Delete failed:', error);
      throw error;
    }
  }, [refreshFileTree]);

  const handleCreateFolder = useCallback(async (parentDir: string, folderName: string) => {
    try {
      await window.electronAPI.createFolder(parentDir, folderName);
      await refreshFileTree();
    } catch (error) {
      console.error('Create folder failed:', error);
      throw error;
    }
  }, [refreshFileTree]);

  const handleMove = useCallback(async (args: {
    dragIds: string[];
    parentId: string | null;
    index: number;
    dragNodes: NodeApi<FileNode>[];
    parentNode: NodeApi<FileNode> | null;
  }) => {
    const { dragNodes, parentNode } = args;

    // Can't move to root in our case
    if (!parentNode) return;

    // Only allow dropping on directories
    if (!parentNode.data.isDirectory) return;

    const targetDir = parentNode.data.path;

    for (const dragNode of dragNodes) {
      const sourcePath = dragNode.data.path;

      // Don't move to same directory
      const sourceDir = sourcePath.substring(0, sourcePath.lastIndexOf('/'));
      if (sourceDir === targetDir) continue;

      try {
        await window.electronAPI.moveFile(sourcePath, targetDir);
      } catch (error) {
        console.error('Move failed:', error);
      }
    }

    await refreshFileTree();
  }, [refreshFileTree]);

  if (fileTree.length === 0) {
    return (
      <div className="p-4 text-center text-muted-foreground text-sm">
        Open a folder to see files
      </div>
    );
  }

  return (
    <div className="h-full p-2">
      <Tree
        data={fileTree}
        openByDefault={false}
        width="100%"
        height={800}
        indent={16}
        rowHeight={28}
        selection={selectedFile || undefined}
        onMove={handleMove}
      >
        {(props) => <Node {...props} onContextMenu={handleContextMenu} />}
      </Tree>

      {contextMenu && (
        <FileContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          isDirectory={contextMenu.node.isDirectory}
          filePath={contextMenu.node.path}
          fileName={contextMenu.node.name}
          onClose={handleCloseContextMenu}
          onRename={handleRename}
          onDelete={handleDelete}
          onCreateFolder={handleCreateFolder}
        />
      )}
    </div>
  );
}
