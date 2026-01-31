import { IpcMain, app } from 'electron';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { loggers } from '../../shared/logger';

const log = loggers.chatHistory;

// Types - inlined to avoid import issues
interface Chat {
  id: string;
  sessionId: string | null;
  createdAt: number;
  lastActiveAt: number;
  name?: string;
}

interface ChatHistoryData {
  chats: Chat[];
  openChatIds: string[];
  activeChatId?: string | null;
}

interface ClaudeMessage {
  role: 'user' | 'assistant' | 'tool';
  content: string;
  timestamp: number;
  toolCall?: {
    id: string;
    name: string;
    input: Record<string, unknown>;
    status: 'running' | 'completed' | 'error';
    result?: string;
  };
  thinking?: string;
}

// IPC channel names
const IPC_CHANNELS = {
  CHAT_HISTORY_LOAD: 'chat-history:load',
  CHAT_HISTORY_SAVE: 'chat-history:save',
  CHAT_HISTORY_CREATE_CHAT: 'chat-history:create-chat',
  CHAT_HISTORY_UPDATE_CHAT: 'chat-history:update-chat',
  CHAT_HISTORY_DELETE_CHAT: 'chat-history:delete-chat',
} as const;

const MAX_CHATS = 1000;

// Get workspace path from ID
function getWorkspacePath(workspaceId: string): string | null {
  const userDataPath = app.getPath('userData');
  const workspacesRoot = path.join(userDataPath, 'workspaces');

  try {
    const entries = fs.readdirSync(workspacesRoot, { withFileTypes: true });

    for (const entry of entries) {
      if (!entry.isDirectory()) continue;

      const workspacePath = path.join(workspacesRoot, entry.name);
      const metadataPath = path.join(workspacePath, 'workspace.json');

      if (!fs.existsSync(metadataPath)) continue;

      try {
        const metadata = JSON.parse(fs.readFileSync(metadataPath, 'utf-8'));
        if (metadata.id === workspaceId) {
          return workspacePath;
        }
      } catch {
        continue;
      }
    }
  } catch {
    return null;
  }

  return null;
}

// Get chat history file path for a workspace
function getChatHistoryPath(workspaceId: string): string | null {
  const workspacePath = getWorkspacePath(workspaceId);
  if (!workspacePath) return null;
  return path.join(workspacePath, 'chat-history.json');
}

// Get the Claude projects directory
function getClaudeProjectsDir(): string {
  return path.join(os.homedir(), '.claude', 'projects');
}

// Convert a cwd path to Claude's project folder name
function cwdToProjectFolder(cwd: string): string {
  return cwd.replace(/\//g, '-').replace(/ /g, '-');
}

// Generate a unique chat ID
function generateChatId(): string {
  return `chat-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
}

// Load chat history for a workspace
export function loadChatHistory(workspaceId: string): ChatHistoryData {
  const filePath = getChatHistoryPath(workspaceId);

  if (!filePath || !fs.existsSync(filePath)) {
    return { chats: [], openChatIds: [] };
  }

  try {
    const content = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(content) as ChatHistoryData;
  } catch (error) {
    log.error('Error loading chat history:', error);
    return { chats: [], openChatIds: [] };
  }
}

// Save chat history for a workspace
export function saveChatHistory(workspaceId: string, data: ChatHistoryData): void {
  const filePath = getChatHistoryPath(workspaceId);

  if (!filePath) {
    log.error('Cannot save chat history: workspace not found');
    return;
  }

  // Enforce the MAX_CHATS limit by removing oldest chats
  if (data.chats.length > MAX_CHATS) {
    // Sort by lastActiveAt descending
    const sortedChats = [...data.chats].sort((a, b) => b.lastActiveAt - a.lastActiveAt);
    // Keep only the most recent MAX_CHATS
    data.chats = sortedChats.slice(0, MAX_CHATS);
    // Also remove any open chat IDs that no longer exist
    const chatIds = new Set(data.chats.map(c => c.id));
    data.openChatIds = data.openChatIds.filter(id => chatIds.has(id));
  }

  try {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
  } catch (error) {
    log.error('Error saving chat history:', error);
  }
}

// Create a new chat
export function createChat(workspaceId: string, name?: string): Chat {
  const history = loadChatHistory(workspaceId);

  const newChat: Chat = {
    id: generateChatId(),
    sessionId: null,
    createdAt: Date.now(),
    lastActiveAt: Date.now(),
    name,
  };

  history.chats.push(newChat);
  history.openChatIds.push(newChat.id);

  saveChatHistory(workspaceId, history);

  return newChat;
}

// Update an existing chat
export function updateChat(workspaceId: string, chatId: string, updates: Partial<Chat>): Chat | null {
  const history = loadChatHistory(workspaceId);

  const chatIndex = history.chats.findIndex(c => c.id === chatId);
  if (chatIndex === -1) return null;

  // Don't allow changing id
  const { id, ...allowedUpdates } = updates;

  history.chats[chatIndex] = {
    ...history.chats[chatIndex],
    ...allowedUpdates,
  };

  saveChatHistory(workspaceId, history);

  return history.chats[chatIndex];
}

// Delete a chat
export function deleteChat(workspaceId: string, chatId: string): boolean {
  const history = loadChatHistory(workspaceId);

  const chatIndex = history.chats.findIndex(c => c.id === chatId);
  if (chatIndex === -1) return false;

  // Remove from chats
  history.chats.splice(chatIndex, 1);

  // Remove from openChatIds if present
  const openIndex = history.openChatIds.indexOf(chatId);
  if (openIndex !== -1) {
    history.openChatIds.splice(openIndex, 1);
  }

  saveChatHistory(workspaceId, history);

  return true;
}

// Parse a Claude JSONL session file
function parseClaudeSession(sessionPath: string): ClaudeMessage[] {
  const messages: ClaudeMessage[] = [];

  try {
    const content = fs.readFileSync(sessionPath, 'utf-8');
    const lines = content.trim().split('\n');

    for (const line of lines) {
      if (!line.trim()) continue;

      try {
        const entry = JSON.parse(line);
        const timestamp = new Date(entry.timestamp).getTime();

        if (entry.type === 'user' && entry.message?.content) {
          const content = Array.isArray(entry.message.content)
            ? entry.message.content.map((c: { type: string; text?: string }) => c.text || '').join('')
            : entry.message.content;

          if (content) {
            messages.push({
              role: 'user',
              content,
              timestamp,
            });
          }
        } else if (entry.type === 'assistant' && entry.message?.content) {
          for (const block of entry.message.content) {
            if (block.type === 'text' && block.text) {
              messages.push({
                role: 'assistant',
                content: block.text,
                timestamp,
              });
            } else if (block.type === 'tool_use') {
              messages.push({
                role: 'tool',
                content: '',
                timestamp,
                toolCall: {
                  id: block.id,
                  name: block.name,
                  input: block.input || {},
                  status: 'completed',
                },
              });
            }
          }
        }
      } catch {
        // Skip malformed lines
      }
    }
  } catch (error) {
    log.error('Error reading session file:', error);
  }

  return messages;
}

// Load messages for a specific chat
export function loadChatMessages(workspaceId: string, chatId: string, workspaceCwd: string): ClaudeMessage[] {
  const history = loadChatHistory(workspaceId);
  const chat = history.chats.find(c => c.id === chatId);

  if (!chat || !chat.sessionId) {
    return [];
  }

  const projectFolder = cwdToProjectFolder(workspaceCwd);
  const projectDir = path.join(getClaudeProjectsDir(), projectFolder);
  const sessionPath = path.join(projectDir, `${chat.sessionId}.jsonl`);

  if (!fs.existsSync(sessionPath)) {
    return [];
  }

  return parseClaudeSession(sessionPath);
}

// Get chat name from first user message
export function getChatNameFromMessages(messages: ClaudeMessage[]): string {
  const firstUserMessage = messages.find(m => m.role === 'user');
  if (!firstUserMessage) return 'New Chat';

  // Truncate to ~50 characters
  const content = firstUserMessage.content.trim();
  if (content.length <= 50) return content;

  return content.substring(0, 47) + '...';
}

export function setupChatHistoryHandlers(ipcMain: IpcMain) {
  // Load chat history for a workspace
  ipcMain.handle(
    IPC_CHANNELS.CHAT_HISTORY_LOAD,
    async (_event, workspaceId: string, workspaceCwd: string): Promise<{ history: ChatHistoryData; chatMessages: Record<string, ClaudeMessage[]> }> => {
      const history = loadChatHistory(workspaceId);

      // Load messages for all open chats
      const chatMessages: Record<string, ClaudeMessage[]> = {};
      for (const chatId of history.openChatIds) {
        chatMessages[chatId] = loadChatMessages(workspaceId, chatId, workspaceCwd);
      }

      return { history, chatMessages };
    }
  );

  // Save chat history
  ipcMain.handle(
    IPC_CHANNELS.CHAT_HISTORY_SAVE,
    async (_event, workspaceId: string, data: ChatHistoryData): Promise<void> => {
      saveChatHistory(workspaceId, data);
    }
  );

  // Create a new chat
  ipcMain.handle(
    IPC_CHANNELS.CHAT_HISTORY_CREATE_CHAT,
    async (_event, workspaceId: string, name?: string): Promise<Chat> => {
      return createChat(workspaceId, name);
    }
  );

  // Update a chat
  ipcMain.handle(
    IPC_CHANNELS.CHAT_HISTORY_UPDATE_CHAT,
    async (_event, workspaceId: string, chatId: string, updates: Partial<Chat>): Promise<Chat | null> => {
      return updateChat(workspaceId, chatId, updates);
    }
  );

  // Delete a chat
  ipcMain.handle(
    IPC_CHANNELS.CHAT_HISTORY_DELETE_CHAT,
    async (_event, workspaceId: string, chatId: string): Promise<boolean> => {
      return deleteChat(workspaceId, chatId);
    }
  );
}
