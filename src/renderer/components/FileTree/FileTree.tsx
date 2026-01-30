import { Tree, NodeRendererProps } from 'react-arborist';
import { useProjectStore } from '../../stores/useProjectStore';
import { useEditorStore } from '../../stores/useEditorStore';
import { FileNode } from '../../../shared/types';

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

function Node({ node, style, dragHandle }: NodeRendererProps<FileNode>) {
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

  return (
    <div
      ref={dragHandle}
      style={style}
      className={`flex items-center gap-2 px-2 py-1 cursor-pointer hover:bg-muted rounded ${
        node.isSelected ? 'bg-border' : ''
      }`}
      onClick={handleClick}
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
  const { getEffectiveFileTree, getEffectiveSelectedFile } = useProjectStore();

  const fileTree = getEffectiveFileTree();
  const selectedFile = getEffectiveSelectedFile();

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
        disableDrag
        disableDrop
      >
        {Node}
      </Tree>
    </div>
  );
}
