import { IpcMain, BrowserWindow } from 'electron';
import { spawn, ChildProcess, execSync } from 'child_process';
import type { StreamMessage } from '../../shared/types';

// IPC channel names - inlined to avoid import issues
const IPC_CHANNELS = {
  CLAUDE_EXECUTE: 'claude:execute',
  CLAUDE_STREAM: 'claude:stream',
  CLAUDE_CANCEL: 'claude:cancel',
  CLAUDE_CHECK: 'claude:check',
} as const;

function parseStreamLine(line: string): StreamMessage | null {
  if (!line.trim()) return null;
  try {
    return JSON.parse(line) as StreamMessage;
  } catch {
    return null;
  }
}

let currentProcess: ChildProcess | null = null;
let currentWorkspaceId: string | null = null;

function findClaudePath(): string | null {
  try {
    // Try common locations
    const paths = [
      '/usr/local/bin/claude',
      '/opt/homebrew/bin/claude',
      `${process.env.HOME}/.local/bin/claude`,
      `${process.env.HOME}/.claude/local/claude`,
    ];

    for (const p of paths) {
      try {
        execSync(`test -x "${p}"`, { stdio: 'ignore' });
        return p;
      } catch {
        // Path doesn't exist or isn't executable
      }
    }

    // Try using 'which' command
    const whichResult = execSync('which claude', { encoding: 'utf-8' }).trim();
    if (whichResult) return whichResult;

    return null;
  } catch {
    return null;
  }
}

export function setupClaudeHandlers(ipcMain: IpcMain) {
  // Check if Claude is installed
  ipcMain.handle(IPC_CHANNELS.CLAUDE_CHECK, async () => {
    const claudePath = findClaudePath();
    if (claudePath) {
      return { installed: true, path: claudePath };
    }
    return {
      installed: false,
      error: 'Claude CLI not found. Please install it from https://claude.ai/download',
    };
  });

  // Execute Claude command
  ipcMain.handle(
    IPC_CHANNELS.CLAUDE_EXECUTE,
    async (_event, prompt: string, workingDir: string, sessionId?: string | null, workspaceId?: string | null) => {
      // Track which workspace initiated this request
      currentWorkspaceId = workspaceId || null;
      const claudePath = findClaudePath();
      if (!claudePath) {
        return {
          success: false,
          output: '',
          error: 'Claude CLI not found',
        };
      }

      return new Promise((resolve) => {
        let output = '';
        let errorOutput = '';
        let lineBuffer = '';

        // Build arguments - use --resume if we have a session ID for conversation continuity
        const args = ['-p', prompt, '--output-format', 'stream-json', '--verbose'];
        if (sessionId) {
          args.push('--resume', sessionId);
        }

        // Use --print flag for non-interactive output with stream-json format (requires --verbose)
        currentProcess = spawn(claudePath, args, {
          cwd: workingDir,
          env: {
            ...process.env,
            PATH: `${process.env.PATH}:/usr/local/bin:/opt/homebrew/bin:${process.env.HOME}/.local/bin`,
          },
          stdio: ['pipe', 'pipe', 'pipe'],
        });

        // Close stdin immediately to signal no more input
        currentProcess.stdin?.end();

        currentProcess.stdout?.on('data', (data: Buffer) => {
          const chunk = data.toString();
          output += chunk;
          lineBuffer += chunk;

          // Process complete lines (JSONL format)
          const lines = lineBuffer.split('\n');
          lineBuffer = lines.pop() || ''; // Keep incomplete line in buffer

          for (const line of lines) {
            const parsed = parseStreamLine(line);
            if (parsed) {
              // Send structured streaming updates with workspaceId for routing
              const windows = BrowserWindow.getAllWindows();
              windows.forEach((win) => {
                win.webContents.send(IPC_CHANNELS.CLAUDE_STREAM, { ...parsed, workspaceId: currentWorkspaceId });
              });
            }
          }
        });

        currentProcess.stderr?.on('data', (data: Buffer) => {
          errorOutput += data.toString();
        });

        currentProcess.on('close', (code) => {
          // Process any remaining data in buffer
          if (lineBuffer.trim()) {
            const parsed = parseStreamLine(lineBuffer);
            if (parsed) {
              const windows = BrowserWindow.getAllWindows();
              windows.forEach((win) => {
                win.webContents.send(IPC_CHANNELS.CLAUDE_STREAM, { ...parsed, workspaceId: currentWorkspaceId });
              });
            }
          }

          currentProcess = null;
          currentWorkspaceId = null;
          if (code === 0) {
            resolve({ success: true, output });
          } else {
            resolve({
              success: false,
              output,
              error: errorOutput || `Process exited with code ${code}`,
            });
          }
        });

        currentProcess.on('error', (error) => {
          currentProcess = null;
          resolve({
            success: false,
            output: '',
            error: error.message,
          });
        });
      });
    }
  );

  // Cancel Claude command
  ipcMain.handle(IPC_CHANNELS.CLAUDE_CANCEL, async () => {
    if (currentProcess) {
      currentProcess.kill('SIGTERM');
      currentProcess = null;
    }
  });
}
