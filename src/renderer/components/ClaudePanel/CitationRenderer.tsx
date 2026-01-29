import { useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { parseCitations, resolveFilePath, formatCitationDisplay } from '../../utils/citationParser';
import { useProjectStore } from '../../stores/useProjectStore';
import { useEditorStore } from '../../stores/useEditorStore';
import { ParsedCitation } from '../../utils/citationParser';

interface CitationRendererProps {
  content: string;
}

function CitationLink({ citation }: { citation: ParsedCitation }) {
  const { rootPath } = useProjectStore();
  const { openFile, highlightLine } = useEditorStore();

  const handleClick = async () => {
    if (!rootPath) return;

    let fullPath = resolveFilePath(citation.filePath, rootPath);

    try {
      await openFile(fullPath);

      // Small delay to ensure file is loaded before highlighting
      setTimeout(() => {
        highlightLine(fullPath, citation.lineStart);
      }, 100);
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
          }, 100);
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
      className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-accent/20 text-accent hover:bg-accent/30 rounded text-xs font-mono transition-colors cursor-pointer"
      title={`Go to ${citation.filePath}${citation.lineStart ? `:${citation.lineStart}` : ''}`}
    >
      <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
        <path
          fillRule="evenodd"
          d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z"
          clipRule="evenodd"
        />
      </svg>
      {formatCitationDisplay(citation)}
    </button>
  );
}

export default function CitationRenderer({ content }: CitationRendererProps) {
  const citations = useMemo(() => parseCitations(content), [content]);

  // If no citations, render as plain markdown
  if (citations.length === 0) {
    return (
      <div className="prose prose-invert prose-sm max-w-none">
        <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
      </div>
    );
  }

  // Split content by citations and render with clickable links
  const parts: (string | ParsedCitation)[] = [];
  let lastIndex = 0;

  for (const citation of citations) {
    if (citation.startIndex > lastIndex) {
      parts.push(content.slice(lastIndex, citation.startIndex));
    }
    parts.push(citation);
    lastIndex = citation.endIndex;
  }

  if (lastIndex < content.length) {
    parts.push(content.slice(lastIndex));
  }

  return (
    <div className="prose prose-invert prose-sm max-w-none">
      {parts.map((part, index) => {
        if (typeof part === 'string') {
          // Render markdown for text parts
          return (
            <ReactMarkdown key={index} remarkPlugins={[remarkGfm]}>
              {part}
            </ReactMarkdown>
          );
        }
        // Render citation link
        return <CitationLink key={index} citation={part} />;
      })}
    </div>
  );
}
