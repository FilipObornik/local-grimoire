import { IpcMain, app } from 'electron';
import fs from 'fs';
import path from 'path';
import { loggers } from '../../shared/logger';

const log = loggers.settings;

// IPC channel names - inlined to avoid import issues
const IPC_CHANNELS = {
  GET_SETTINGS: 'settings:get',
  SET_SETTINGS: 'settings:set',
} as const;

// Types - inlined
interface Settings {
  theme: 'dark' | 'light';
  fontSize: number;
  autoSave: boolean;
  autoSaveDelay: number;
  showHiddenFiles: boolean;
  claudePath?: string;
  lastOpenedFolder?: string;
  lastWorkspaceId?: string;
}

const defaultSettings: Settings = {
  theme: 'dark',
  fontSize: 14,
  autoSave: true,
  autoSaveDelay: 1000,
  showHiddenFiles: false,
};

function getSettingsPath(): string {
  const userDataPath = app.getPath('userData');
  return path.join(userDataPath, 'settings.json');
}

function loadSettings(): Settings {
  try {
    const settingsPath = getSettingsPath();
    if (fs.existsSync(settingsPath)) {
      const content = fs.readFileSync(settingsPath, 'utf-8');
      return { ...defaultSettings, ...JSON.parse(content) };
    }
  } catch (error) {
    log.error('Error loading settings:', error);
  }
  return defaultSettings;
}

function saveSettings(settings: Settings): void {
  try {
    const settingsPath = getSettingsPath();
    const dir = path.dirname(settingsPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(settingsPath, JSON.stringify(settings, null, 2), 'utf-8');
  } catch (error) {
    log.error('Error saving settings:', error);
  }
}

export function setupSettingsHandlers(ipcMain: IpcMain) {
  let currentSettings = loadSettings();

  ipcMain.handle(IPC_CHANNELS.GET_SETTINGS, async () => {
    return currentSettings;
  });

  ipcMain.handle(IPC_CHANNELS.SET_SETTINGS, async (_event, newSettings: Partial<Settings>) => {
    currentSettings = { ...currentSettings, ...newSettings };
    saveSettings(currentSettings);
  });
}
