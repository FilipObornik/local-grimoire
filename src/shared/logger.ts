/**
 * Centralized logging utility for the application.
 * Provides consistent logging with module prefixes and log levels.
 */

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

interface LoggerOptions {
  /** Module name to prefix log messages with */
  module: string;
  /** Minimum log level to output (default: 'info' in production, 'debug' in development) */
  minLevel?: LogLevel;
}

const LOG_LEVELS: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

const isDev = typeof process !== 'undefined'
  ? process.env.NODE_ENV !== 'production'
  : true;

const DEFAULT_MIN_LEVEL: LogLevel = isDev ? 'debug' : 'info';

/**
 * Creates a logger instance with a module prefix.
 *
 * @example
 * const log = createLogger({ module: 'Workspace' });
 * log.info('Loading workspace', workspaceId);
 * log.error('Failed to load', error);
 */
export function createLogger(options: LoggerOptions) {
  const { module, minLevel = DEFAULT_MIN_LEVEL } = options;
  const prefix = `[${module}]`;
  const minLevelValue = LOG_LEVELS[minLevel];

  const shouldLog = (level: LogLevel): boolean => {
    return LOG_LEVELS[level] >= minLevelValue;
  };

  return {
    debug: (...args: unknown[]) => {
      if (shouldLog('debug')) {
        console.log(prefix, ...args);
      }
    },

    info: (...args: unknown[]) => {
      if (shouldLog('info')) {
        console.log(prefix, ...args);
      }
    },

    warn: (...args: unknown[]) => {
      if (shouldLog('warn')) {
        console.warn(prefix, ...args);
      }
    },

    error: (...args: unknown[]) => {
      if (shouldLog('error')) {
        console.error(prefix, ...args);
      }
    },
  };
}

/** Pre-configured loggers for common modules */
export const loggers = {
  fileSystem: createLogger({ module: 'FileSystem' }),
  claude: createLogger({ module: 'Claude' }),
  workspace: createLogger({ module: 'Workspace' }),
  settings: createLogger({ module: 'Settings' }),
  chatHistory: createLogger({ module: 'ChatHistory' }),
  conversation: createLogger({ module: 'Conversation' }),
  editor: createLogger({ module: 'Editor' }),
  project: createLogger({ module: 'Project' }),
};
