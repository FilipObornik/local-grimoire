import { useEffect, useRef } from 'react';

interface HtmlPreviewProps {
  content: string;
  highlightedLine?: number | null;
}

export default function HtmlPreview({ content, highlightedLine }: HtmlPreviewProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);

  // Update iframe content when content changes - inject dark mode styles
  useEffect(() => {
    if (iframeRef.current) {
      const doc = iframeRef.current.contentDocument;
      if (doc) {
        doc.open();
        // Inject dark mode styles and highlight styles before the content
        const injectedStyles = `
          <style>
            :root {
              color-scheme: dark;
            }
            html, body {
              background-color: #1a1a1a !important;
              color: #e0e0e0 !important;
              font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif !important;
              font-size: 16px !important;
              line-height: 1.6 !important;
              padding: 20px !important;
              max-width: 900px;
              margin: 0 auto;
            }
            h1, h2, h3, h4, h5, h6 {
              line-height: 1.3;
              margin-top: 1.5em;
              margin-bottom: 0.5em;
              font-weight: 600;
            }
            h1 { font-size: 2em; }
            h2 { font-size: 1.5em; }
            h3 { font-size: 1.25em; }
            p {
              margin: 1em 0;
            }
            a {
              color: #6db3f2 !important;
              text-decoration: underline;
            }
            a:hover {
              color: #9dcbf7 !important;
            }
            img {
              opacity: 0.9;
              max-width: 100%;
              height: auto;
            }
            ul, ol {
              padding-left: 1.5em;
              margin: 1em 0;
            }
            li {
              margin: 0.5em 0;
            }
            code {
              font-family: 'SF Mono', Monaco, 'Cascadia Code', 'Roboto Mono', Consolas, monospace;
              background-color: #2d2d2d;
              padding: 0.2em 0.4em;
              border-radius: 4px;
              font-size: 0.9em;
            }
            pre {
              background-color: #2d2d2d;
              padding: 1em;
              border-radius: 6px;
              overflow-x: auto;
            }
            pre code {
              background: none;
              padding: 0;
            }
            blockquote {
              border-left: 4px solid #444;
              margin: 1em 0;
              padding-left: 1em;
              color: #aaa;
              font-style: italic;
            }
            hr {
              border: none;
              border-top: 1px solid #444;
              margin: 2em 0;
            }
            table {
              border-collapse: collapse;
              border: 1px solid #444 !important;
              width: 100%;
              margin: 1em 0;
            }
            th, td {
              border: 1px solid #444 !important;
              padding: 12px;
              text-align: left;
            }
            th {
              background-color: #2a2a2a !important;
              font-weight: 600;
            }
            tr:nth-child(even) {
              background-color: #222 !important;
            }
            .citation-highlight {
              background-color: rgba(250, 204, 21, 0.4) !important;
              outline: 2px solid rgba(250, 204, 21, 0.6);
              animation: flash-fade 2s ease-out forwards;
            }
            @keyframes flash-fade {
              0% { background-color: rgba(250, 204, 21, 0.6); }
              50% { background-color: rgba(250, 204, 21, 0.4); }
              100% { background-color: transparent; outline: none; }
            }
          </style>
        `;
        doc.write(injectedStyles + content);
        doc.close();
      }
    }
  }, [content]);

  // Highlight cited content when highlightedLine changes
  useEffect(() => {
    if (highlightedLine && iframeRef.current) {
      const doc = iframeRef.current.contentDocument;
      if (doc) {
        // Remove previous highlights
        doc.querySelectorAll('.citation-highlight').forEach(el => {
          el.classList.remove('citation-highlight');
        });

        // Get the text content from the source line
        const lines = content.split('\n');
        const lineContent = lines[highlightedLine - 1];

        if (lineContent) {
          // Extract visible text from the HTML line (strip tags)
          const tempDiv = document.createElement('div');
          tempDiv.innerHTML = lineContent;
          const textToFind = tempDiv.textContent?.trim();

          if (textToFind && textToFind.length > 0) {
            // Try to find and highlight the element containing this text
            const walker = doc.createTreeWalker(
              doc.body,
              NodeFilter.SHOW_TEXT,
              null
            );

            let node;
            let found = false;
            while ((node = walker.nextNode()) && !found) {
              if (node.textContent?.includes(textToFind)) {
                const parent = node.parentElement;
                if (parent && parent.tagName !== 'SCRIPT' && parent.tagName !== 'STYLE') {
                  parent.classList.add('citation-highlight');
                  parent.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  found = true;
                }
              }
            }

            // If not found by exact text, try to find by tag from the line
            if (!found) {
              const tagMatch = lineContent.match(/<(\w+)[^>]*id=["']([^"']+)["']/);
              if (tagMatch) {
                const element = doc.getElementById(tagMatch[2]);
                if (element) {
                  element.classList.add('citation-highlight');
                  element.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  found = true;
                }
              }
            }

            // Try to find by class
            if (!found) {
              const classMatch = lineContent.match(/<(\w+)[^>]*class=["']([^"']+)["']/);
              if (classMatch) {
                const element = doc.querySelector('.' + classMatch[2].split(' ')[0]);
                if (element) {
                  element.classList.add('citation-highlight');
                  element.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
              }
            }
          }
        }
      }
    }
  }, [highlightedLine, content]);

  return (
    <iframe
      ref={iframeRef}
      className="w-full h-full bg-[#1a1a1a] border-none"
      title="HTML Preview"
      sandbox="allow-scripts allow-same-origin"
    />
  );
}
