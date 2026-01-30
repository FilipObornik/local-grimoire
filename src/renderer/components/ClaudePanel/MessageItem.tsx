import { useState } from 'react';
import CitationRenderer from './CitationRenderer';
import type { ToolCall } from '../../../shared/types';

interface ClaudeMessage {
  role: 'user' | 'assistant' | 'tool';
  content: string;
  timestamp: number;
  toolCall?: ToolCall;
  thinking?: string;
}

interface MessageItemProps {
  message: ClaudeMessage;
}

function ToolCallMessage({ toolCall }: { toolCall: ToolCall }) {
  const [isExpanded, setIsExpanded] = useState(false);

  const getStatusIcon = () => {
    switch (toolCall.status) {
      case 'running':
        return (
          <div className="animate-spin w-3 h-3 border-2 border-blue-400 border-t-transparent rounded-full" />
        );
      case 'completed':
        return (
          <svg className="w-3 h-3 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        );
      case 'error':
        return (
          <svg className="w-3 h-3 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        );
    }
  };

  const getInputSummary = (input: Record<string, unknown>) => {
    if ('file_path' in input) {
      return String(input.file_path);
    }
    if ('command' in input) {
      const cmd = String(input.command);
      return cmd.length > 50 ? cmd.substring(0, 50) + '...' : cmd;
    }
    if ('pattern' in input) {
      return `pattern: ${input.pattern}`;
    }
    if ('query' in input) {
      return String(input.query);
    }
    return '';
  };

  return (
    <div className="rounded border border-blue-500/20 bg-blue-500/5 overflow-hidden">
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full flex items-center gap-2 px-3 py-1.5 text-left hover:bg-blue-500/10 transition-colors"
      >
        {getStatusIcon()}
        <span className="font-mono text-xs text-blue-400">{toolCall.name}</span>
        <span className="text-xs text-muted-foreground truncate flex-1">
          {getInputSummary(toolCall.input)}
        </span>
        <svg
          className={`w-3 h-3 text-muted-foreground transition-transform ${isExpanded ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isExpanded && (
        <div className="px-3 py-2 border-t border-blue-500/20 bg-blue-500/5">
          <div className="text-xs">
            <div className="text-muted-foreground mb-1">Input:</div>
            <pre className="bg-muted/50 p-2 rounded overflow-x-auto text-xs max-h-32 overflow-y-auto">
              {JSON.stringify(toolCall.input, null, 2)}
            </pre>
          </div>
          {toolCall.result && (
            <div className="text-xs mt-2">
              <div className="text-muted-foreground mb-1">Result:</div>
              <pre className="bg-muted/50 p-2 rounded overflow-x-auto text-xs max-h-32 overflow-y-auto">
                {toolCall.result}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function MessageItem({ message }: MessageItemProps) {
  const isUser = message.role === 'user';
  const isTool = message.role === 'tool';

  if (isTool && message.toolCall) {
    return <ToolCallMessage toolCall={message.toolCall} />;
  }

  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[85%] rounded-lg px-3 py-2 ${
          isUser
            ? 'bg-primary text-primary-foreground'
            : 'bg-muted border border-border'
        }`}
      >
        {isUser ? (
          <p className="text-sm whitespace-pre-wrap">{message.content}</p>
        ) : (
          <div className="text-sm">
            {message.content && <CitationRenderer content={message.content} />}
          </div>
        )}
        <p className="text-xs opacity-50 mt-1">
          {new Date(message.timestamp).toLocaleTimeString()}
        </p>
      </div>
    </div>
  );
}
