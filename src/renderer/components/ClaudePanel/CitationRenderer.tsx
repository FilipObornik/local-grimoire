import { useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { parseCitations, resolveFilePath, formatCitationDisplay } from '../../utils/citationParser';
import { useProjectStore } from '../../stores/useProjectStore';
import { useEditorStore } from '../../stores/useEditorStore';
import { useWorkspaceStore } from '../../stores/useWorkspaceStore';
import { ParsedCitation } from '../../utils/citationParser';

interface CitationRendererProps {
  content: string;
}

function CitationLink({ citation }: { citation: ParsedCitation }) {
  const { getEffectiveRootPath } = useProjectStore();
  const { isWorkspaceMode } = useWorkspaceStore();
  const { openFile, highlightLine, clearHighlight } = useEditorStore();

  const handleClick = async () => {
    const rootPath = getEffectiveRootPath();
    if (!rootPath) {
      console.warn('No project root path available for citation:', citation.filePath);
      return;
    }

    let fullPath = resolveFilePath(citation.filePath, rootPath, isWorkspaceMode);

    // Clear any existing highlight first to ensure re-highlighting works
    clearHighlight();

    try {
      await openFile(fullPath);

      // Longer delay to ensure file is loaded and rendered before highlighting
      setTimeout(() => {
        highlightLine(fullPath, citation.lineStart);
      }, 200);
    } catch (error) {
      // File not found at direct path, try searching for it
      console.log('Direct path failed, searching for file:', citation.filePath);

      const fileName = citation.filePath.split('/').pop() || citation.filePath;
      const foundPath = await window.electronAPI.findFile(rootPath, fileName);

      if (foundPath) {
        try {
          await openFile(foundPath);
          setTimeout(() => {
            highlightLine(foundPath, citation.lineStart);
          }, 200);
          return;
        } catch (searchError) {
          console.error('Error opening found file:', searchError);
        }
      }

      console.error('File not found:', citation.filePath);
    }
  };

  return (
    <button
      onClick={handleClick}
      className="text-accent hover:underline font-mono text-xs cursor-pointer"
      title={`Go to ${citation.filePath}${citation.lineStart ? `:${citation.lineStart}` : ''}`}
    >
      {formatCitationDisplay(citation)}
    </button>
  );
}

// Render text with inline citations
function TextWithCitations({ text }: { text: string }) {
  const citations = useMemo(() => parseCitations(text), [text]);

  if (citations.length === 0) {
    return <>{text}</>;
  }

  const parts: (string | ParsedCitation)[] = [];
  let lastIndex = 0;

  for (const citation of citations) {
    if (citation.startIndex > lastIndex) {
      parts.push(text.slice(lastIndex, citation.startIndex));
    }
    parts.push(citation);
    lastIndex = citation.endIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return (
    <>
      {parts.map((part, index) => {
        if (typeof part === 'string') {
          return <span key={index}>{part}</span>;
        }
        return <CitationLink key={index} citation={part} />;
      })}
    </>
  );
}

export default function CitationRenderer({ content }: CitationRendererProps) {
  // Custom components for ReactMarkdown that handle citations in text
  const components = useMemo(
    () => ({
      // Handle text nodes to inject citations
      p: ({ children }: { children: React.ReactNode }) => (
        <p>
          {Array.isArray(children)
            ? children.map((child, i) =>
                typeof child === 'string' ? <TextWithCitations key={i} text={child} /> : child
              )
            : typeof children === 'string'
              ? <TextWithCitations text={children} />
              : children}
        </p>
      ),
      li: ({ children }: { children: React.ReactNode }) => (
        <li>
          {Array.isArray(children)
            ? children.map((child, i) =>
                typeof child === 'string' ? <TextWithCitations key={i} text={child} /> : child
              )
            : typeof children === 'string'
              ? <TextWithCitations text={children} />
              : children}
        </li>
      ),
      code: ({ children, className }: { children: React.ReactNode; className?: string }) => {
        // Inline code vs code blocks
        if (className) {
          return <code className={className}>{children}</code>;
        }
        return (
          <code className="bg-muted px-1 py-0.5 rounded text-sm">
            {typeof children === 'string' ? <TextWithCitations text={children} /> : children}
          </code>
        );
      },
    }),
    []
  );

  return (
    <div className="prose prose-invert prose-sm max-w-none">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {content}
      </ReactMarkdown>
    </div>
  );
}
