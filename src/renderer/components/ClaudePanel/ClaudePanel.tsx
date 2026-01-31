import { useState, useRef, useEffect } from 'react';
import { useClaudeStore } from '../../stores/useClaudeStore';
import { useProjectStore } from '../../stores/useProjectStore';
import { useWorkspaceStore } from '../../stores/useWorkspaceStore';
import MessageItem from './MessageItem';
import ChatTabs from '../ChatTabs/ChatTabs';

function LoadingDots() {
  return (
    <div className="flex items-center gap-1 px-3 py-2">
      <div className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce [animation-delay:-0.3s]" />
      <div className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce [animation-delay:-0.15s]" />
      <div className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" />
    </div>
  );
}

function ThinkingBlock({ thinking }: { thinking: string }) {
  const [isExpanded, setIsExpanded] = useState(false);

  if (!thinking) return null;

  return (
    <div className="rounded border border-purple-500/30 bg-purple-500/5 overflow-hidden">
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-purple-500/10 transition-colors"
      >
        <svg
          className="w-4 h-4 text-purple-400"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"
          />
        </svg>
        <span className="text-xs text-purple-400 font-medium">Thinking...</span>
        <svg
          className={`w-4 h-4 text-muted-foreground ml-auto transition-transform ${
            isExpanded ? 'rotate-180' : ''
          }`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>
      {isExpanded && (
        <div className="px-3 py-2 border-t border-purple-500/20 text-xs text-muted-foreground whitespace-pre-wrap max-h-60 overflow-y-auto">
          {thinking}
        </div>
      )}
    </div>
  );
}


export default function ClaudePanel() {
  const [input, setInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const {
    messages,
    isLoading,
    isInstalled,
    error,
    sendPrompt,
    cancelRequest,
    checkInstalled,
    currentThinking,
  } = useClaudeStore();
  const { getEffectiveRootPath } = useProjectStore();
  const { currentWorkspaceId, workspaceStates, createNewChat } = useWorkspaceStore();

  // Get effective root path (from workspace or regular folder)
  const rootPath = getEffectiveRootPath();

  // Get current state for active chat
  const currentState = currentWorkspaceId ? workspaceStates.get(currentWorkspaceId) : null;
  const hasActiveChat = !!currentState?.activeChatId;
  const openChatsCount = currentState?.openChats.size || 0;

  const hasStreamingContent = !!currentThinking || messages.length > 0;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    checkInstalled();
  }, [checkInstalled]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading || !rootPath) return;

    sendPrompt(input.trim(), rootPath, currentWorkspaceId || undefined);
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

      {/* Chat Tabs */}
      {currentWorkspaceId && <ChatTabs />}

      {/* Messages */}
      <div className="flex-1 overflow-auto p-3 space-y-4">
        {/* Empty state when no chat is active */}
        {currentWorkspaceId && !hasActiveChat && openChatsCount === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-center text-muted-foreground">
            <svg
              className="w-12 h-12 mb-4 text-muted-foreground/50"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
              />
            </svg>
            <p className="text-sm mb-4">No chat is open</p>
            <button
              onClick={() => createNewChat()}
              className="px-4 py-2 bg-primary text-primary-foreground rounded text-sm font-medium hover:opacity-90 transition-opacity"
            >
              Start new chat
            </button>
          </div>
        )}

        {/* Default empty state */}
        {(!currentWorkspaceId || hasActiveChat) && messages.length === 0 && !hasStreamingContent && (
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

        {/* Thinking block during streaming */}
        {isLoading && currentThinking && <ThinkingBlock thinking={currentThinking} />}

        {/* Loading dots while Claude is working */}
        {isLoading && <LoadingDots />}

        {/* Cancel button */}
        {isLoading && (
          <div className="flex justify-end">
            <button
              onClick={cancelRequest}
              className="text-xs text-red-400 hover:text-red-300 px-2 py-1 rounded border border-red-400/30 hover:border-red-400/50 transition-colors"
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

      {/* Input area - only show when there's an active chat */}
      {(!currentWorkspaceId || hasActiveChat) && (
        <form onSubmit={handleSubmit} className="p-3 border-t border-border">
          <div className="flex gap-2">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={rootPath ? 'Unleash Claude to your grimoire...' : 'Open a folder first...'}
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
      )}
    </div>
  );
}
