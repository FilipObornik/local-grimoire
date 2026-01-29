"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.IPC_CHANNELS = void 0;
// IPC channel names
exports.IPC_CHANNELS = {
    // File system
    OPEN_FOLDER_DIALOG: 'fs:open-folder-dialog',
    READ_DIRECTORY: 'fs:read-directory',
    READ_FILE: 'fs:read-file',
    WRITE_FILE: 'fs:write-file',
    WATCH_DIRECTORY: 'fs:watch-directory',
    UNWATCH_DIRECTORY: 'fs:unwatch-directory',
    FILE_CHANGED: 'fs:file-changed',
    // Claude
    CLAUDE_EXECUTE: 'claude:execute',
    CLAUDE_STREAM: 'claude:stream',
    CLAUDE_CANCEL: 'claude:cancel',
    CLAUDE_CHECK: 'claude:check',
    // Settings
    GET_SETTINGS: 'settings:get',
    SET_SETTINGS: 'settings:set',
    // Window
    MINIMIZE: 'window:minimize',
    MAXIMIZE: 'window:maximize',
    CLOSE: 'window:close',
};
