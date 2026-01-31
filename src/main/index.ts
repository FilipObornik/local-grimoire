import { app, BrowserWindow, ipcMain, dialog } from 'electron';
import path from 'path';
import { setupFileSystemHandlers, cleanupClaudeMd } from './services/fileSystem';
import { setupClaudeHandlers } from './services/claudeCode';
import { setupSettingsHandlers } from './services/settings';
import { setupWorkspaceHandlers } from './services/workspace';
import { setupConversationHandlers } from './services/conversationPersistence';
import { setupChatHistoryHandlers } from './services/chatHistory';

let mainWindow: BrowserWindow | null = null;

const isDev = process.env.NODE_ENV !== 'production' && !app.isPackaged;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    // titleBarStyle: 'hiddenInset',  // Disabled for debugging
    backgroundColor: '#1a1a1a',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    mainWindow.loadFile(path.join(__dirname, '../../renderer/index.html'));
  }

  // Open dev tools only in dev mode
  if (isDev) {
    // mainWindow.webContents.openDevTools();
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  createWindow();

  // Setup IPC handlers
  setupFileSystemHandlers(ipcMain, dialog);
  setupClaudeHandlers(ipcMain);
  setupSettingsHandlers(ipcMain);
  setupWorkspaceHandlers(ipcMain);
  setupConversationHandlers(ipcMain);
  setupChatHistoryHandlers(ipcMain);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// Clean up CLAUDE.md when app is quitting
app.on('before-quit', () => {
  cleanupClaudeMd();
});
