import process from 'node:process';
import {
  redactSensitive,
  redactText,
} from '../infrastructure/security/redaction.js';

export type LogLevel = 'TRACE' | 'DEBUG' | 'INFO' | 'WARN' | 'ERROR';

const LEVEL_ORDER: Record<LogLevel, number> = {
  TRACE: 0,
  DEBUG: 1,
  INFO: 2,
  WARN: 3,
  ERROR: 4,
};

const LOG_COLORS: Record<LogLevel, string> = {
  TRACE: '\x1b[90m',
  DEBUG: '\x1b[36m',
  INFO: '\x1b[32m',
  WARN: '\x1b[33m',
  ERROR: '\x1b[31m',
};

const RESET = '\x1b[0m';
const BOLD = '\x1b[1m';
const DIM = '\x1b[2m';

let currentLevel: LogLevel = 'INFO';

const colorEnabled =
  process.stdout.isTTY === true && process.env.NO_COLOR == null;

const shouldLog = (level: LogLevel): boolean =>
  LEVEL_ORDER[level] >= LEVEL_ORDER[currentLevel];

const formatTimestamp = (): string =>
  new Date().toISOString();

export const setLogLevel = (level: LogLevel): void => {
  currentLevel = level;
};

export const parseLogFlags = (args: string[]): string[] => {
  const remaining: string[] = [];
  for (const arg of args) {
    if (arg === '--verbose') {
      if (LEVEL_ORDER[currentLevel] > LEVEL_ORDER['DEBUG']) {
        currentLevel = 'DEBUG';
      }
    } else if (arg === '--debug') {
      currentLevel = 'TRACE';
    } else {
      remaining.push(arg);
    }
  }
  return remaining;
};

const formatLog = (
  level: LogLevel,
  message: string,
  context?: Record<string, unknown>
): string => {
  if (!shouldLog(level)) return '';

  const color = colorEnabled ? LOG_COLORS[level] : '';
  const reset = colorEnabled ? RESET : '';
  const bold = colorEnabled ? BOLD : '';
  const dim = colorEnabled ? DIM : '';

  const timestamp = formatTimestamp();
  const contextStr =
    context && Object.keys(context).length > 0
      ? ` ${JSON.stringify(redactSensitive(context))}`
      : '';

  return `${dim}${timestamp}${reset} ${color}${bold}${level.padEnd(5)}${reset} ${redactText(message)}${contextStr}`;
};

export const trace = (message: string, context?: Record<string, unknown>): void => {
  const line = formatLog('TRACE', message, context);
  if (line) process.stderr.write(line + '\n');
};

export const debug = (message: string, context?: Record<string, unknown>): void => {
  const line = formatLog('DEBUG', message, context);
  if (line) process.stderr.write(line + '\n');
};

export const info = (message: string, context?: Record<string, unknown>): void => {
  const line = formatLog('INFO', message, context);
  if (line) process.stderr.write(line + '\n');
};

export const warn = (message: string, context?: Record<string, unknown>): void => {
  const line = formatLog('WARN', message, context);
  if (line) process.stderr.write(line + '\n');
};

export const error = (message: string, context?: Record<string, unknown>): void => {
  const line = formatLog('ERROR', message, context);
  if (line) process.stderr.write(line + '\n');
};
