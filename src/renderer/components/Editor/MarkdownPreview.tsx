import { useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface MarkdownPreviewProps {
  content: string;
  highlightedLine?: number | null;
}

export default function MarkdownPreview({ content, highlightedLine }: MarkdownPreviewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const lines = content.split('\n');

  // Scroll to and flash highlighted line
  useEffect(() => {
    if (highlightedLine && containerRef.current) {
      // Small delay to ensure DOM is fully rendered
      const timer = setTimeout(() => {
        const lineElement = containerRef.current?.querySelector(`[data-line="${highlightedLine}"]`);
        if (lineElement) {
          // Remove any existing highlights first
          containerRef.current?.querySelectorAll('.flash-highlight').forEach((el) => {
            el.classList.remove('flash-highlight');
          });

          lineElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
          lineElement.classList.add('flash-highlight');
          setTimeout(() => {
            lineElement.classList.remove('flash-highlight');
          }, 1500);
        }
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [highlightedLine]);

  return (
    <div ref={containerRef} className="h-full overflow-auto font-mono text-sm">
      {lines.map((line, index) => {
        const lineNumber = index + 1;
        const isHighlighted = highlightedLine === lineNumber;

        return (
          <div
            key={lineNumber}
            data-line={lineNumber}
            className={`flex hover:bg-white/5 transition-colors ${isHighlighted ? 'flash-highlight' : ''}`}
          >
            {/* Line number */}
            <div className="w-12 flex-shrink-0 text-right pr-4 py-0.5 text-muted-foreground select-none border-r border-border bg-muted/30">
              {lineNumber}
            </div>
            {/* Line content */}
            <div className="flex-1 pl-4 py-0.5 min-h-[1.5em] prose prose-invert prose-sm max-w-none">
              {line.trim() ? (
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  components={{
                    // Remove wrapper p tags for inline rendering
                    p: ({ children }) => <span>{children}</span>,
                    // Style code
                    code({ className, children, ...props }) {
                      const isInline = !className;
                      if (isInline) {
                        return (
                          <code
                            className="bg-muted px-1.5 py-0.5 rounded text-xs font-mono"
                            {...props}
                          >
                            {children}
                          </code>
                        );
                      }
                      return (
                        <code className={className} {...props}>
                          {children}
                        </code>
                      );
                    },
                    // Style links
                    a({ children, href, ...props }) {
                      return (
                        <a
                          href={href}
                          className="text-accent hover:underline"
                          target="_blank"
                          rel="noopener noreferrer"
                          {...props}
                        >
                          {children}
                        </a>
                      );
                    },
                  }}
                >
                  {line}
                </ReactMarkdown>
              ) : (
                <span>&nbsp;</span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
