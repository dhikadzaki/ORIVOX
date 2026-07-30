import { c } from './output.js';

const ANSI_PATTERN = /\x1b\[[0-9;?]*[ -/]*[@-~]/gu;

export type TerminalLayoutKind = 'compact' | 'standard' | 'wide';

export interface TerminalTheme {
  readonly name: string;
  readonly brand: string;
  readonly accent: string;
  readonly muted: string;
  readonly success: string;
  readonly warning: string;
  readonly error: string;
  readonly reset: string;
  readonly bold: string;
}

export interface TerminalFrameOptions {
  title?: string;
  width?: number;
  ascii?: boolean;
  mutedBorder?: boolean;
}

export interface StatusBarItem {
  label: string;
  value: string;
}

export interface ProgressWidgetOptions {
  title: string;
  currentStep: string;
  percent?: number;
  width?: number;
  ascii?: boolean;
}

export const ARCHITECT_THEME: TerminalTheme = Object.freeze({
  name: 'Architect Dark',
  brand: c('cyan'),
  accent: c('green'),
  muted: c('dim'),
  success: c('green'),
  warning: c('yellow'),
  error: c('red'),
  reset: c('reset'),
  bold: c('bold'),
});

export const visibleLength = (value: string): number =>
  value.replace(ANSI_PATTERN, '').length;

export const fitText = (value: string, width: number): string => {
  if (width <= 0) return '';
  if (visibleLength(value) <= width) return value;
  const suffix = width === 1 ? '' : shouldUseAscii() ? '~' : '…';
  return `${value.replace(ANSI_PATTERN, '').slice(0, Math.max(1, width) - suffix.length)}${suffix}`;
};

export const padVisible = (value: string, width: number): string =>
  value + ' '.repeat(Math.max(0, width - visibleLength(value)));

export const shouldUseAscii = (ascii?: boolean): boolean =>
  ascii ?? (process.env.ORIVOX_ASCII_UI === '1' || process.env.TERM === 'dumb');

export const resolveTerminalLayout = (width: number): TerminalLayoutKind => {
  if (width < 70) return 'compact';
  if (width >= 120) return 'wide';
  return 'standard';
};

export const terminalWidth = (fallback = 80): number =>
  typeof process.stdout.columns === 'number' && process.stdout.columns >= 40
    ? process.stdout.columns
    : fallback;

export const renderRule = (width = terminalWidth(), ascii = shouldUseAscii()): string =>
  `${ARCHITECT_THEME.muted}${(ascii ? '-' : '─').repeat(Math.max(20, Math.floor(width)))}${ARCHITECT_THEME.reset}`;

const clampFrameWidth = (width: number): number =>
  Math.max(40, Math.min(100, Math.floor(width)));

const borderChars = (ascii: boolean) => ascii
  ? { tl: '+', tr: '+', bl: '+', br: '+', h: '-', v: '|', sepL: '+', sepR: '+' }
  : { tl: '╭', tr: '╮', bl: '╰', br: '╯', h: '─', v: '│', sepL: '├', sepR: '┤' };

const titleBorder = (title: string | undefined, innerWidth: number, ascii: boolean): string => {
  const b = borderChars(ascii);
  if (title === undefined || title.length === 0) return `${b.tl}${b.h.repeat(innerWidth)}${b.tr}`;
  const label = ` ${fitText(title, Math.max(0, innerWidth - 2))} `;
  const remaining = Math.max(0, innerWidth - visibleLength(label));
  const left = Math.floor(remaining / 2);
  return `${b.tl}${b.h.repeat(left)}${label}${b.h.repeat(remaining - left)}${b.tr}`;
};

export const renderFrame = (
  content: readonly string[],
  options: TerminalFrameOptions = {}
): string[] => {
  const ascii = shouldUseAscii(options.ascii);
  const width = clampFrameWidth(options.width ?? terminalWidth());
  const innerWidth = width - 2;
  const b = borderChars(ascii);
  const borderColor = options.mutedBorder === false ? '' : ARCHITECT_THEME.muted;
  const reset = options.mutedBorder === false ? '' : ARCHITECT_THEME.reset;
  const lines = [`${borderColor}${titleBorder(options.title, innerWidth, ascii)}${reset}`];

  for (const line of content) {
    const fitted = fitText(line, innerWidth - 2);
    lines.push(`${borderColor}${b.v}${reset} ${padVisible(fitted, innerWidth - 2)} ${borderColor}${b.v}${reset}`);
  }

  lines.push(`${borderColor}${b.bl}${b.h.repeat(innerWidth)}${b.br}${reset}`);
  return lines;
};

export const renderStatusBar = (
  items: readonly StatusBarItem[],
  options: { width?: number; product?: string } = {}
): string => {
  const width = Math.max(40, options.width ?? terminalWidth());
  const parts = [
    ...(options.product ? [options.product] : []),
    ...items
      .filter((item) => item.value.trim().length > 0 && item.value !== 'n/a')
      .map((item) => `${item.label} ${item.value}`),
  ];
  return `${ARCHITECT_THEME.muted}${fitText(parts.join(' | '), width)}${ARCHITECT_THEME.reset}`;
};

export const renderProgressWidget = (options: ProgressWidgetOptions): string[] => {
  const width = options.width ?? 56;
  const ascii = shouldUseAscii(options.ascii);
  const percent = options.percent === undefined
    ? undefined
    : Math.max(0, Math.min(100, Math.round(options.percent)));
  const barWidth = 18;
  const filled = percent === undefined ? 0 : Math.round((percent / 100) * barWidth);
  const fillChar = ascii ? '#' : '█';
  const emptyChar = ascii ? '-' : '░';
  const bar = percent === undefined
    ? ''
    : `${fillChar.repeat(filled)}${emptyChar.repeat(barWidth - filled)}`;
  const detail = percent === undefined
    ? `${options.title}: ${options.currentStep}...`
    : `${options.title}  [${bar}] ${percent}%  ${options.currentStep}`;
  return [fitText(detail, width)];
};
