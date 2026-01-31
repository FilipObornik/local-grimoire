import { useState, useMemo } from 'react';
import { X, Search, MessageSquare, Trash2, ExternalLink } from 'lucide-react';
import { useWorkspaceStore } from '../../stores/useWorkspaceStore';
import type { Chat } from '../../../shared/types';

interface ChatHistoryModalProps {
  onClose: () => void;
}

export default function ChatHistoryModal({ onClose }: ChatHistoryModalProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const {
    currentWorkspaceId,
    workspaceStates,
    openChat,
    deleteChat,
  } = useWorkspaceStore();

  if (!currentWorkspaceId) return null;

  const currentState = workspaceStates.get(currentWorkspaceId);
  if (!currentState) return null;

  const { chatHistory, openChats } = currentState;

  // Sort by lastActiveAt descending
  const sortedChats = useMemo(() => {
    return [...chatHistory].sort((a, b) => b.lastActiveAt - a.lastActiveAt);
  }, [chatHistory]);

  // Filter by search query
  const filteredChats = useMemo(() => {
    if (!searchQuery.trim()) return sortedChats;

    const query = searchQuery.toLowerCase();
    return sortedChats.filter(chat => {
      const name = chat.name || 'New Chat';
      return name.toLowerCase().includes(query);
    });
  }, [sortedChats, searchQuery]);

  const handleOpenChat = async (chatId: string) => {
    await openChat(chatId);
    onClose();
  };

  const handleDeleteChat = async (e: React.MouseEvent, chatId: string) => {
    e.stopPropagation();
    if (confirm('Are you sure you want to delete this chat?')) {
      await deleteChat(chatId);
    }
  };

  const formatDate = (timestamp: number) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));

    if (diffDays === 0) {
      return `Today ${date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}`;
    } else if (diffDays === 1) {
      return `Yesterday ${date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}`;
    } else if (diffDays < 7) {
      return date.toLocaleDateString('en-US', { weekday: 'long', hour: '2-digit', minute: '2-digit' });
    } else {
      return date.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
    }
  };

  const isOpen = (chatId: string) => openChats.has(chatId);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70">
      <div className="bg-[#252526] border border-border rounded-lg shadow-xl w-[500px] max-w-[90vw] max-h-[80vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-border">
          <h2 className="text-lg font-semibold">Chat History</h2>
          <button
            onClick={onClose}
            className="p-1 rounded hover:bg-muted transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search */}
        <div className="p-4 border-b border-border">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search chats..."
              className="w-full pl-10 pr-4 py-2 bg-muted border border-border rounded focus:outline-none focus:ring-2 focus:ring-primary text-sm"
              autoFocus
            />
          </div>
        </div>

        {/* Chat list */}
        <div className="flex-1 overflow-y-auto">
          {filteredChats.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">
              {searchQuery ? 'No results found' : 'No chat history'}
            </div>
          ) : (
            <div className="divide-y divide-border">
              {filteredChats.map((chat) => (
                <div
                  key={chat.id}
                  onClick={() => handleOpenChat(chat.id)}
                  className="flex items-center gap-3 p-3 hover:bg-muted/50 cursor-pointer group"
                >
                  <div className="flex-shrink-0">
                    <MessageSquare className="w-5 h-5 text-muted-foreground" />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium truncate">
                        {chat.name || 'New Chat'}
                      </span>
                      {isOpen(chat.id) && (
                        <span className="text-xs px-1.5 py-0.5 bg-primary/20 text-primary rounded">
                          Open
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground mt-0.5">
                      {formatDate(chat.lastActiveAt)}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={(e) => handleDeleteChat(e, chat.id)}
                      className="p-1.5 rounded hover:bg-destructive/20 text-muted-foreground hover:text-destructive transition-colors"
                      title="Delete chat"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenChat(chat.id);
                      }}
                      className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                      title="Open chat"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-border text-xs text-muted-foreground text-center">
          {chatHistory.length} chats total (max 1000)
        </div>
      </div>
    </div>
  );
}
