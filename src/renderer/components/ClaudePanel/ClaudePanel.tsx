import { useState, useRef, useEffect } from 'react';
import { useClaudeStore } from '../../stores/useClaudeStore';
import { useProjectStore } from '../../stores/useProjectStore';
import MessageItem from './MessageItem';

export default function ClaudePanel() {
  const [input, setInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const { messages, isLoading, isInstalled, error, sendPrompt, cancelRequest, checkInstalled } =
    useClaudeStore();
  const { rootPath } = useProjectStore();

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    checkInstalled();
  }, [checkInstalled]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading || !rootPath) return;

    sendPrompt(input.trim(), rootPath);
    setInput('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 120)}px`;
    }
  }, [input]);

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="p-3 border-b border-border bg-muted/50">
        <div className="flex items-center gap-2">
          <div
            className={`w-2 h-2 rounded-full ${
              isInstalled === true
                ? 'bg-green-500'
                : isInstalled === false
                  ? 'bg-red-500'
                  : 'bg-yellow-500'
            }`}
          />
          <h2 className="text-sm font-medium">Claude Code</h2>
        </div>
        {isInstalled === false && (
          <p className="text-xs text-red-400 mt-1">Claude CLI not found</p>
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-auto p-3 space-y-4">
        {messages.length === 0 && (
          <div className="text-center text-muted-foreground text-sm py-8">
            <p>Ask Claude about your project.</p>
            <p className="mt-2 text-xs">
              Open a folder first, then ask questions about your code.
            </p>
          </div>
        )}
        {messages.map((message, index) => (
          <MessageItem key={index} message={message} />
        ))}
        {isLoading && (
          <div className="flex items-center gap-2 text-muted-foreground text-sm">
            <div className="animate-spin w-4 h-4 border-2 border-primary border-t-transparent rounded-full" />
            <span>Thinking...</span>
            <button
              onClick={cancelRequest}
              className="ml-auto text-xs text-red-400 hover:text-red-300"
            >
              Cancel
            </button>
          </div>
        )}
        {error && (
          <div className="p-2 bg-red-500/10 border border-red-500/30 rounded text-red-400 text-sm">
            {error}
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input area */}
      <form onSubmit={handleSubmit} className="p-3 border-t border-border">
        <div className="flex gap-2">
          <textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={rootPath ? 'Ask Claude about your code...' : 'Open a folder first...'}
            disabled={!rootPath || isLoading || isInstalled === false}
            rows={1}
            className="flex-1 px-3 py-2 bg-muted border border-border rounded text-sm resize-none focus:outline-none focus:border-primary disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={!input.trim() || isLoading || !rootPath || isInstalled === false}
            className="px-4 py-2 bg-primary text-primary-foreground rounded text-sm font-medium hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity"
          >
            Send
          </button>
        </div>
      </form>
    </div>
  );
}
