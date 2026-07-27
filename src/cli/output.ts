import process from 'node:process';

const RAW_COLORS = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  cyan: '\x1b[36m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  white: '\x1b[37m',
} as const;

const isColorEnabled =
  process.stdout.isTTY === true && process.env.NO_COLOR == null;

export const colors = Object.freeze(
  Object.fromEntries(
    Object.entries(RAW_COLORS).map(([key, code]) => [
      key,
      isColorEnabled ? code : '',
    ])
  )
) as Readonly<Record<keyof typeof RAW_COLORS, string>>;

export const c = (name: keyof typeof RAW_COLORS): string => colors[name];

export const print = (message = ''): void => {
  process.stdout.write(message + '\n');
};

export const printError = (message: string): void => {
  process.stderr.write(message + '\n');
};

export const line = (width = 80): string => '─'.repeat(width);

export const center = (text: string, width = 80): string => {
  const padding = Math.max(0, width - text.length);
  const left = Math.floor(padding / 2);
  return ' '.repeat(left) + text + ' '.repeat(padding - left);
};

export const section = (title: string): void => {
  print();
  print(`${c('bold')}${c('cyan')}${title}${c('reset')}`);
  print(line());
};

export const bullet = (label: string, value: string): void => {
  print(`${c('bold')}${label}:${c('reset')} ${value}`);
};

export const listItem = (value: string): void => {
  print(`  • ${value}`);
};

export const statusLine = (
  label: string,
  value: string,
  ready = true
): void => {
  const icon = ready ? `${c('green')}✓${c('reset')}` : `${c('red')}✗${c('reset')}`;
  print(`${icon} ${c('bold')}${label}:${c('reset')} ${value}`);
};

export const info = (label: string, value: string): void => {
  print(`${c('dim')}${label}:${c('reset')} ${value}`);
};

export const terminalWidth = 80;
