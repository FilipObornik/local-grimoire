import { IpcMain, app } from 'electron';
import fs from 'fs';
import path from 'path';
import os from 'os';

// IPC channel names
const IPC_CHANNELS = {
  CONVERSATION_LOAD: 'conversation:load',
  CONVERSATION_SAVE_SESSION_ID: 'conversation:save-session-id',
  CONVERSATION_GET_SESSION_ID: 'conversation:get-session-id',
} as const;

// Message type matching the renderer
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

interface ConversationData {
  messages: ClaudeMessage[];
  sessionId: string | null;
}

interface SessionMapping {
  [workspaceId: string]: string | null;
}

// Get the Claude projects directory
function getClaudeProjectsDir(): string {
  return path.join(os.homedir(), '.claude', 'projects');
}

// Convert a cwd path to Claude's project folder name
function cwdToProjectFolder(cwd: string): string {
  // Claude converts paths like /Users/filip/foo to -Users-filip-foo
  // Also replaces spaces with dashes
  return cwd.replace(/\//g, '-').replace(/ /g, '-');
}

// Get our session mapping file path
function getSessionMappingPath(): string {
  const userDataPath = app.getPath('userData');
  return path.join(userDataPath, 'session-mapping.json');
}

// Load session mapping
function loadSessionMapping(): SessionMapping {
  try {
    const filePath = getSessionMappingPath();
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    }
  } catch (error) {
    console.error('Error loading session mapping:', error);
  }
  return {};
}

// Save session mapping
function saveSessionMapping(mapping: SessionMapping): void {
  try {
    const userDataPath = app.getPath('userData');
    if (!fs.existsSync(userDataPath)) {
      fs.mkdirSync(userDataPath, { recursive: true });
    }
    fs.writeFileSync(getSessionMappingPath(), JSON.stringify(mapping, null, 2), 'utf-8');
  } catch (error) {
    console.error('Error saving session mapping:', error);
  }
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
          // User message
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
          // Assistant message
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
      } catch (parseError) {
        // Skip malformed lines
        console.error('Error parsing JSONL line:', parseError);
      }
    }
  } catch (error) {
    console.error('Error reading session file:', error);
  }

  return messages;
}

// Load conversation from Claude's session storage
function loadConversation(workspaceId: string, workspaceCwd: string): ConversationData {
  const mapping = loadSessionMapping();
  const sessionId = mapping[workspaceId] || null;

  console.log('[ConversationPersistence] Loading conversation for workspace:', workspaceId);
  console.log('[ConversationPersistence] Session mapping:', mapping);
  console.log('[ConversationPersistence] SessionId from mapping:', sessionId);

  if (!sessionId) {
    console.log('[ConversationPersistence] No sessionId found, returning empty');
    return { messages: [], sessionId: null };
  }

  // Find the session file in Claude's projects directory
  const projectFolder = cwdToProjectFolder(workspaceCwd);
  const projectDir = path.join(getClaudeProjectsDir(), projectFolder);
  const sessionPath = path.join(projectDir, `${sessionId}.jsonl`);

  console.log('[ConversationPersistence] Looking for session file at:', sessionPath);
  console.log('[ConversationPersistence] File exists:', fs.existsSync(sessionPath));

  if (!fs.existsSync(sessionPath)) {
    // Session file doesn't exist anymore, clear the mapping
    console.log('[ConversationPersistence] Session file not found, clearing mapping');
    mapping[workspaceId] = null;
    saveSessionMapping(mapping);
    return { messages: [], sessionId: null };
  }

  const messages = parseClaudeSession(sessionPath);
  console.log('[ConversationPersistence] Loaded', messages.length, 'messages');
  return { messages, sessionId };
}

interface ConversationDataWithDebug extends ConversationData {
  debug?: {
    mappingPath: string;
    mapping: Record<string, string | null>;
    sessionPath?: string;
    sessionFileExists?: boolean;
  };
}

export function setupConversationHandlers(ipcMain: IpcMain) {
  // Load conversation for a workspace
  ipcMain.handle(
    IPC_CHANNELS.CONVERSATION_LOAD,
    async (_event, workspaceId: string, workspaceCwd: string): Promise<ConversationDataWithDebug> => {
      const mapping = loadSessionMapping();
      const sessionId = mapping[workspaceId] || null;
      const mappingPath = getSessionMappingPath();

      if (!sessionId) {
        return {
          messages: [],
          sessionId: null,
          debug: { mappingPath, mapping }
        };
      }

      const projectFolder = cwdToProjectFolder(workspaceCwd);
      const projectDir = path.join(getClaudeProjectsDir(), projectFolder);
      const sessionPath = path.join(projectDir, `${sessionId}.jsonl`);
      const sessionFileExists = fs.existsSync(sessionPath);

      if (!sessionFileExists) {
        mapping[workspaceId] = null;
        saveSessionMapping(mapping);
        return {
          messages: [],
          sessionId: null,
          debug: { mappingPath, mapping, sessionPath, sessionFileExists }
        };
      }

      const messages = parseClaudeSession(sessionPath);
      return {
        messages,
        sessionId,
        debug: { mappingPath, mapping, sessionPath, sessionFileExists }
      };
    }
  );

  // Save session ID for a workspace
  ipcMain.handle(
    IPC_CHANNELS.CONVERSATION_SAVE_SESSION_ID,
    async (_event, workspaceId: string, sessionId: string | null): Promise<void> => {
      const mappingPath = getSessionMappingPath();
      console.log('[ConversationPersistence] === SAVE SESSION ID ===');
      console.log('[ConversationPersistence] workspaceId:', workspaceId);
      console.log('[ConversationPersistence] sessionId:', sessionId);
      console.log('[ConversationPersistence] mappingPath:', mappingPath);

      const mapping = loadSessionMapping();
      console.log('[ConversationPersistence] Current mapping:', JSON.stringify(mapping));

      mapping[workspaceId] = sessionId;
      console.log('[ConversationPersistence] New mapping:', JSON.stringify(mapping));

      saveSessionMapping(mapping);

      // Verify it was saved
      const verifyMapping = loadSessionMapping();
      console.log('[ConversationPersistence] Verified mapping:', JSON.stringify(verifyMapping));
    }
  );

  // Get session ID for a workspace
  ipcMain.handle(
    IPC_CHANNELS.CONVERSATION_GET_SESSION_ID,
    async (_event, workspaceId: string): Promise<string | null> => {
      const mapping = loadSessionMapping();
      return mapping[workspaceId] || null;
    }
  );
}
