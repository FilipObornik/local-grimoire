import { useCallback, useEffect, useRef, useState } from 'react';
import CodeMirror, { ReactCodeMirrorRef } from '@uiw/react-codemirror';
import { markdown, markdownLanguage } from '@codemirror/lang-markdown';
import { html } from '@codemirror/lang-html';
import { languages } from '@codemirror/language-data';
import { EditorView, lineNumbers, highlightActiveLine, Decoration, DecorationSet } from '@codemirror/view';
import { StateField, StateEffect } from '@codemirror/state';
import { useEditorStore } from '../../stores/useEditorStore';
import MarkdownPreview from './MarkdownPreview';
import HtmlPreview from './HtmlPreview';

// Effect to trigger line highlight flash
const flashLineEffect = StateEffect.define<{ from: number; to: number }>();
const clearFlashEffect = StateEffect.define<null>();

// Decoration for the flash highlight
const flashHighlightMark = Decoration.line({ class: 'cm-flash-highlight' });

// State field to manage flash decorations
const flashHighlightField = StateField.define<DecorationSet>({
  create() {
    return Decoration.none;
  },
  update(decorations, tr) {
    for (const effect of tr.effects) {
      if (effect.is(flashLineEffect)) {
        return Decoration.set([flashHighlightMark.range(effect.value.from)]);
      }
      if (effect.is(clearFlashEffect)) {
        return Decoration.none;
      }
    }
    return decorations;
  },
  provide: (f) => EditorView.decorations.from(f),
});

// Dark theme extension
const darkTheme = EditorView.theme(
  {
    '&': {
      backgroundColor: 'var(--color-background)',
      color: 'var(--color-foreground)',
    },
    '.cm-content': {
      caretColor: 'var(--color-primary)',
    },
    '.cm-cursor, .cm-dropCursor': {
      borderLeftColor: 'var(--color-primary)',
    },
    '.cm-selectionBackground, .cm-content ::selection': {
      backgroundColor: 'rgba(59, 130, 246, 0.3)',
    },
    '.cm-activeLine': {
      backgroundColor: 'rgba(255, 255, 255, 0.05)',
    },
    '.cm-gutters': {
      backgroundColor: 'var(--color-muted)',
      color: 'var(--color-muted-foreground)',
      border: 'none',
    },
    '.cm-activeLineGutter': {
      backgroundColor: 'rgba(255, 255, 255, 0.1)',
    },
    '.cm-lineNumbers .cm-gutterElement': {
      padding: '0 8px 0 16px',
    },
    '.cm-flash-highlight': {
      backgroundColor: 'rgba(250, 204, 21, 0.4)',
      animation: 'flash-fade 1.5s ease-out forwards',
    },
    '@keyframes flash-fade': {
      '0%': { backgroundColor: 'rgba(250, 204, 21, 0.6)' },
      '30%': { backgroundColor: 'rgba(250, 204, 21, 0.4)' },
      '100%': { backgroundColor: 'transparent' },
    },
  },
  { dark: true }
);

export default function Editor() {
  const { tabs, activeTabId, updateTabContent, saveTab, highlightedLine } = useEditorStore();
  const [isPreviewMode, setIsPreviewMode] = useState(true);
  const editorRef = useRef<ReactCodeMirrorRef>(null);

  const activeTab = tabs.find((t) => t.id === activeTabId);

  // Handle keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 's') {
        e.preventDefault();
        if (activeTabId) {
          saveTab(activeTabId);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeTabId, saveTab]);

  // Scroll to highlighted line and flash it (for Edit mode - CodeMirror)
  useEffect(() => {
    if (highlightedLine && activeTab && highlightedLine.path === activeTab.path && !isPreviewMode) {
      // Small delay to ensure CodeMirror is mounted after switching from preview mode
      const timer = setTimeout(() => {
        const view = editorRef.current?.view;
        if (view) {
          const lineNum = Math.max(1, Math.min(highlightedLine.line, view.state.doc.lines));
          const line = view.state.doc.line(lineNum);

          // Clear any existing flash first
          view.dispatch({
            effects: clearFlashEffect.of(null),
          });

          // Scroll to line and apply flash effect
          view.dispatch({
            selection: { anchor: line.from },
            scrollIntoView: true,
            effects: [
              EditorView.scrollIntoView(line.from, { y: 'center' }),
              flashLineEffect.of({ from: line.from, to: line.to }),
            ],
          });

          // Clear flash decoration after animation completes
          setTimeout(() => {
            const currentView = editorRef.current?.view;
            if (currentView) {
              currentView.dispatch({
                effects: clearFlashEffect.of(null),
              });
            }
          }, 1500);
        }
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [highlightedLine, activeTab, isPreviewMode]);

  const handleChange = useCallback(
    (value: string) => {
      if (activeTabId) {
        updateTabContent(activeTabId, value);
      }
    },
    [activeTabId, updateTabContent]
  );

  if (!activeTab) {
    return (
      <div className="h-full flex items-center justify-center text-muted-foreground">
        <div className="text-center">
          <svg
            className="w-16 h-16 mx-auto mb-4 opacity-50"
            fill="currentColor"
            viewBox="0 0 20 20"
          >
            <path
              fillRule="evenodd"
              d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z"
              clipRule="evenodd"
            />
          </svg>
          <p>Select a file to edit</p>
        </div>
      </div>
    );
  }

  const isMarkdown = activeTab.name.endsWith('.md') || activeTab.name.endsWith('.mdx');
  const isHtml = activeTab.name.endsWith('.html') || activeTab.name.endsWith('.htm');
  const hasPreview = isMarkdown || isHtml;

  return (
    <div className="h-full flex flex-col">
      {/* Editor toolbar */}
      {hasPreview && (
        <div className="flex items-center justify-end gap-2 px-2 py-1 border-b border-border bg-muted/50">
          <button
            onClick={() => setIsPreviewMode(false)}
            className={`px-2 py-1 text-xs rounded ${
              !isPreviewMode
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-border'
            }`}
          >
            Edit
          </button>
          <button
            onClick={() => setIsPreviewMode(true)}
            className={`px-2 py-1 text-xs rounded ${
              isPreviewMode
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-border'
            }`}
          >
            Preview
          </button>
        </div>
      )}

      {/* Editor content */}
      <div className="flex-1 min-h-0 overflow-auto">
        {isPreviewMode && isMarkdown ? (
          <MarkdownPreview
            content={activeTab.content}
            highlightedLine={highlightedLine?.path === activeTab.path ? highlightedLine.line : null}
          />
        ) : isPreviewMode && isHtml ? (
          <HtmlPreview
            content={activeTab.content}
            highlightedLine={highlightedLine?.path === activeTab.path ? highlightedLine.line : null}
          />
        ) : (
          <CodeMirror
            ref={editorRef}
            value={activeTab.content}
            height="100%"
            theme="dark"
            className="h-full overflow-auto"
            extensions={[
              isHtml
                ? html()
                : markdown({ base: markdownLanguage, codeLanguages: languages }),
              lineNumbers(),
              highlightActiveLine(),
              darkTheme,
              EditorView.lineWrapping,
              flashHighlightField,
            ]}
            onChange={handleChange}
            basicSetup={{
              foldGutter: true,
              dropCursor: true,
              allowMultipleSelections: true,
              indentOnInput: true,
              bracketMatching: true,
              closeBrackets: true,
              autocompletion: true,
              rectangularSelection: true,
              crosshairCursor: true,
              highlightSelectionMatches: true,
              searchKeymap: true,
            }}
          />
        )}
      </div>
    </div>
  );
}
