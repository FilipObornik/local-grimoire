import { useState, useRef } from 'react';
import { useWorkspaceStore, type OpenChatState } from '../../stores/useWorkspaceStore';
import type { Chat } from '../../../shared/types';
import ChatHistoryModal from './ChatHistoryModal';

export default function ChatTabs() {
  const [showHistory, setShowHistory] = useState(false);
  const tabsContainerRef = useRef<HTMLDivElement>(null);

  const {
    currentWorkspaceId,
    workspaceStates,
    createNewChat,
    closeChat,
    setActiveChat,
  } = useWorkspaceStore();

  if (!currentWorkspaceId) return null;

  const currentState = workspaceStates.get(currentWorkspaceId);
  if (!currentState) return null;

  const { openChats, activeChatId, chatHistory } = currentState;
  const openChatsList = Array.from(openChats.entries());

  console.log('[ChatTabs] render', { openChatsList: openChatsList.map(([id, c]) => ({ id, hasUnread: c.hasUnread })) });

  const handleWheel = (e: React.WheelEvent) => {
    if (tabsContainerRef.current && e.deltaY !== 0) {
      e.preventDefault();
      tabsContainerRef.current.scrollLeft += e.deltaY;
    }
  };

  const handleNewChat = async () => {
    await createNewChat();
  };

  const handleCloseChat = (e: React.MouseEvent, chatId: string) => {
    e.stopPropagation();
    closeChat(chatId);
  };

  const getChatName = (chatId: string): string => {
    const chat = chatHistory.find(c => c.id === chatId);
    if (chat?.name) return chat.name;

    // Get from open chat messages
    const openChat = openChats.get(chatId);
    if (openChat && openChat.messages.length > 0) {
      const firstUserMessage = openChat.messages.find(m => m.role === 'user');
      if (firstUserMessage) {
        const content = firstUserMessage.content;
        return content.length > 30 ? content.substring(0, 27) + '...' : content;
      }
    }

    return 'New Chat';
  };

  return (
    <>
      <div className="flex items-center bg-muted/50 border-b border-border">
        {/* Chat tabs - horizontally scrollable */}
        <div
          ref={tabsContainerRef}
          onWheel={handleWheel}
          className="flex-1 flex overflow-x-auto scrollbar-thin scrollbar-thumb-border scrollbar-track-transparent"
        >
          {openChatsList.map(([chatId, chat]) => (
            <div
              key={chatId}
              onClick={() => setActiveChat(chatId)}
              className={`flex items-center gap-2 px-3 py-1.5 text-xs cursor-pointer border-r border-border min-w-[120px] max-w-[200px] flex-shrink-0 ${
                activeChatId === chatId
                  ? 'bg-background text-foreground'
                  : 'text-muted-foreground hover:bg-background/50'
              }`}
            >
              <div className="relative flex-shrink-0">
                <svg
                  className="w-3 h-3"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
                  />
                </svg>
                {chat.hasUnread && (
                  <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-orange-500 rounded-full" />
                )}
              </div>
              <span className="truncate flex-1">{getChatName(chatId)}</span>
              <button
                onClick={(e) => handleCloseChat(e, chatId)}
                className="p-0.5 hover:bg-border rounded flex-shrink-0"
                title="Close chat"
              >
                <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                  <path
                    fillRule="evenodd"
                    d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                    clipRule="evenodd"
                  />
                </svg>
              </button>
            </div>
          ))}
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-1 px-2">
          {/* New chat button */}
          <button
            onClick={handleNewChat}
            className="p-1.5 hover:bg-background rounded text-muted-foreground hover:text-foreground transition-colors"
            title="New chat"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
          </button>

          {/* History button */}
          <button
            onClick={() => setShowHistory(true)}
            className="p-1.5 hover:bg-background rounded text-muted-foreground hover:text-foreground transition-colors"
            title="Chat history"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
          </button>
        </div>
      </div>

      {/* History modal */}
      {showHistory && (
        <ChatHistoryModal onClose={() => setShowHistory(false)} />
      )}
    </>
  );
}
