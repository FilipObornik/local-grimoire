import { useEffect, useState } from 'react';
import { Settings as SettingsType } from '../../../shared/types';

interface SettingsProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function Settings({ isOpen, onClose }: SettingsProps) {
  const [settings, setSettings] = useState<SettingsType | null>(null);

  useEffect(() => {
    if (isOpen) {
      window.electronAPI.getSettings().then(setSettings);
    }
  }, [isOpen]);

  const handleChange = async (key: keyof SettingsType, value: SettingsType[keyof SettingsType]) => {
    if (!settings) return;

    const newSettings = { ...settings, [key]: value };
    setSettings(newSettings);
    await window.electronAPI.setSettings({ [key]: value });
  };

  if (!isOpen || !settings) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-background border border-border rounded-lg w-96 max-h-[80vh] overflow-auto">
        <div className="flex items-center justify-between p-4 border-b border-border">
          <h2 className="text-lg font-semibold">Settings</h2>
          <button
            onClick={onClose}
            className="p-1 hover:bg-muted rounded"
          >
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
              <path
                fillRule="evenodd"
                d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                clipRule="evenodd"
              />
            </svg>
          </button>
        </div>

        <div className="p-4 space-y-4">
          {/* Theme */}
          <div>
            <label className="block text-sm font-medium mb-2">Theme</label>
            <select
              value={settings.theme}
              onChange={(e) => handleChange('theme', e.target.value as 'dark' | 'light')}
              className="w-full px-3 py-2 bg-muted border border-border rounded text-sm"
            >
              <option value="dark">Dark</option>
              <option value="light">Light</option>
            </select>
          </div>

          {/* Font size */}
          <div>
            <label className="block text-sm font-medium mb-2">
              Font Size: {settings.fontSize}px
            </label>
            <input
              type="range"
              min="10"
              max="24"
              value={settings.fontSize}
              onChange={(e) => handleChange('fontSize', parseInt(e.target.value))}
              className="w-full"
            />
          </div>

          {/* Auto save */}
          <div className="flex items-center justify-between">
            <label className="text-sm font-medium">Auto Save</label>
            <input
              type="checkbox"
              checked={settings.autoSave}
              onChange={(e) => handleChange('autoSave', e.target.checked)}
              className="w-4 h-4"
            />
          </div>

          {/* Show hidden files */}
          <div className="flex items-center justify-between">
            <label className="text-sm font-medium">Show Hidden Files</label>
            <input
              type="checkbox"
              checked={settings.showHiddenFiles}
              onChange={(e) => handleChange('showHiddenFiles', e.target.checked)}
              className="w-4 h-4"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
