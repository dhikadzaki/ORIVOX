import { emitKeypressEvents } from 'node:readline';

import { c } from './output.js';
import {
  fitText,
  padVisible,
  renderRule,
  shouldUseAscii,
  terminalWidth,
  visibleLength,
} from './terminal-design.js';

const HIDE_CURSOR = '\x1b[?25l';
const SHOW_CURSOR = '\x1b[?25h';
const CLEAR_LINE = '\x1b[2K';
const MIN_MENU_WIDTH = 64;
const MAX_MENU_WIDTH = 160;

export interface MenuItem {
  command: string;
  label: string;
  description: string;
  group?: string;
  icon?: string;
  shortcut?: string;
}

export interface RenderedMenu {
  lines: string[];
  filteredItems: readonly MenuItem[];
  cursor: number;
}

export interface MenuRenderOptions {
  filter?: string;
  cursor?: number;
  width?: number;
  maximumItems?: number;
  prompt?: string;
  queryPrefix?: string;
}

const normalizeQuery = (filter: string): string =>
  filter.trim().replace(/^\//u, '').toLocaleLowerCase('en-US');

const acronym = (value: string): string =>
  value
    .split(/[^a-zA-Z0-9]+/u)
    .filter(Boolean)
    .map((word) => word[0] ?? '')
    .join('')
    .toLocaleLowerCase('en-US');

const isSubsequence = (query: string, value: string): boolean => {
  let index = 0;
  for (const char of value) {
    if (char === query[index]) index += 1;
    if (index === query.length) return true;
  }
  return query.length === 0;
};

const fuzzyScore = (item: MenuItem, query: string): number | null => {
  if (!query) return 0;
  const command = item.command.toLocaleLowerCase('en-US');
  const commandName = command.replace(/^\//u, '');
  const label = item.label.toLocaleLowerCase('en-US');
  const description = item.description.toLocaleLowerCase('en-US');
  const searchable = `${commandName} ${label}`;
  if (command === `/${query}` || commandName === query) return 1000;
  if (commandName.startsWith(query) || command.startsWith(query)) return 900;
  if (label.split(/\s+/u).some((word) => word.startsWith(query))) return 760;
  if (acronym(label).startsWith(query)) return 700;
  if (searchable.includes(query)) return 620;
  if (isSubsequence(query, searchable)) return 460;
  if (description.includes(query)) return 260;
  if (isSubsequence(query, description)) return 120;
  return null;
};

export const resolveMenuWidth = (width = terminalWidth()): number => {
  const terminal = Math.max(40, Math.floor(width));
  const desired = Math.floor(terminal * 0.85);
  return Math.min(terminal, Math.max(Math.min(MIN_MENU_WIDTH, terminal), Math.min(MAX_MENU_WIDTH, desired)));
};

export const filterMenuItems = (
  items: readonly MenuItem[],
  filter: string
): readonly MenuItem[] => {
  const query = normalizeQuery(filter);
  if (!query) return items;
  return items
    .map((item, index) => ({ item, index, score: fuzzyScore(item, query) }))
    .filter((result): result is { item: MenuItem; index: number; score: number } => result.score !== null)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((result) => result.item);
};

const visibleItems = (
  items: readonly MenuItem[],
  cursor: number,
  maximum: number
): { start: number; end: number } => {
  const half = Math.floor(maximum / 2);
  let start = Math.max(0, cursor - half);
  const end = Math.min(items.length, start + maximum);
  if (end - start < maximum) start = Math.max(0, end - maximum);
  return { start, end };
};

export const renderMenuFrame = (
  items: readonly MenuItem[],
  _title: string,
  options: MenuRenderOptions = {}
): RenderedMenu => {
  const filter = options.filter ?? '';
  const filteredItems = filterMenuItems(items, filter);
  const maximumItems = options.maximumItems ?? 8;
  const width = resolveMenuWidth(options.width ?? terminalWidth());
  const innerWidth = width;
  const cursor = filteredItems.length === 0
    ? 0
    : Math.max(0, Math.min(options.cursor ?? 0, filteredItems.length - 1));
  const { start, end } = visibleItems(filteredItems, cursor, maximumItems);
  const ascii = shouldUseAscii();
  const commandWidth = Math.min(22, Math.max(14, Math.floor(innerWidth * 0.2)));
  const shortcutWidth = innerWidth >= 96 ? 12 : 0;
  const descWidth = Math.max(18, innerWidth - commandWidth - shortcutWidth - 5);
  const lines: string[] = [renderRule(width, ascii)];

  if (filteredItems.length === 0) {
    lines.push(`${c('dim')}No matching commands. Try /requirements, /status, or /dashboard.${c('reset')}`);
  } else {
    if (start > 0) {
      lines.push(`${c('dim')}${ascii ? '^' : '↑'} ${start} more${c('reset')}`);
    }
    let currentGroup = '';
    for (let index = start; index < end; index += 1) {
      const item = filteredItems[index];
      if (!item) continue;
      const group = item.group ?? 'Commands';
      if (group !== currentGroup) {
        currentGroup = group;
        lines.push(`${c('dim')}${fitText(group.toLocaleUpperCase('en-US'), innerWidth)}${c('reset')}`);
      }
      const selected = index === cursor;
      const marker = selected ? `${c('green')}${ascii ? '>' : '›'}${c('reset')}` : ' ';
      const plainCommand = fitText(item.command, commandWidth);
      const plainDescription = fitText(item.description, descWidth);
      const command = selected
        ? `${c('bold')}${c('green')}${plainCommand}${c('reset')}`
        : `${c('bold')}${plainCommand}${c('reset')}`;
      const description = `${c('dim')}${plainDescription}${c('reset')}`;
      const shortcut = shortcutWidth > 0 ? `${c('dim')}${fitText(item.shortcut ?? '', shortcutWidth)}${c('reset')}` : '';
      const row = `${marker} ${padVisible(command, commandWidth)} ${padVisible(description, descWidth)}${shortcutWidth > 0 ? ` ${shortcut}` : ''}`;
      lines.push(fitText(row, innerWidth));
    }
    if (end < filteredItems.length) {
      lines.push(`${c('dim')}${ascii ? 'v' : '↓'} ${filteredItems.length - end} more${c('reset')}`);
    }
  }

  lines.push(renderRule(width, ascii));
  const query = `${options.queryPrefix ?? '/'}${normalizeQuery(filter)}`;
  const hint = `${ascii ? 'Up/Down' : '↑↓'} move  Enter run  Tab complete  Esc close`;
  const searchLabel = `Search ${query || '/'}`;
  lines.push(`${c('dim')}${fitText(`${searchLabel}${' '.repeat(Math.max(1, width - visibleLength(searchLabel) - visibleLength(hint)))}${hint}`, width)}${c('reset')}`);
  if (options.prompt !== undefined) lines.push(fitText(`${options.prompt}${query}`, width));
  return { lines, filteredItems, cursor };
};

const clearArea = (count: number): void => {
  if (count === 0) return;
  process.stdout.write('\r');
  for (let i = 0; i < count; i += 1) {
    process.stdout.write(CLEAR_LINE);
    if (i < count - 1) process.stdout.write('\x1b[1A');
  }
};

export const showMenu = async (
  items: readonly MenuItem[],
  title: string,
  options?: { clearOnFinish?: boolean; prompt?: string; queryPrefix?: string }
): Promise<MenuItem | null> => {
  if (
    items.length === 0 ||
    process.stdin.isTTY !== true ||
    process.stdout.isTTY !== true
  ) {
    return null;
  }

  return new Promise<MenuItem | null>((resolve) => {
    const originalRawMode = process.stdin.isRaw;
    let cursor = 0;
    let filter = '';
    let renderedLines = 0;
    const clearOnFinish = options?.clearOnFinish ?? false;

    const filteredItems = (): readonly MenuItem[] => filterMenuItems(items, filter);

    const render = (): void => {
      clearArea(renderedLines);
      const rendered = renderMenuFrame(items, title, {
        cursor,
        filter,
        prompt: options?.prompt,
        queryPrefix: options?.queryPrefix,
      });
      cursor = rendered.cursor;
      const lines = rendered.lines;
      process.stdout.write(lines.join('\n'));
      renderedLines = lines.length;
    };

    const cleanup = (): void => {
      process.stdin.removeListener('keypress', onKeypress);
      process.stdin.setRawMode(originalRawMode);
      process.stdout.write(SHOW_CURSOR);
      process.stdin.pause();
    };

    const finish = (selection: MenuItem | null): void => {
      if (clearOnFinish) clearArea(renderedLines);
      cleanup();
      process.stdout.write('\n');
      resolve(selection);
    };

    const onKeypress = (
      text: string | undefined,
      key: { name?: string; ctrl?: boolean }
    ): void => {
      const list = filteredItems();
      if (key.name === 'escape' || (key.ctrl === true && key.name === 'c')) {
        finish(null);
        return;
      }
      if (key.name === 'return' || key.name === 'enter') {
        finish(list[cursor] ?? null);
        return;
      }
      if (key.name === 'tab') {
        const selected = list[cursor];
        if (selected !== undefined) filter = selected.command.replace(/^\//u, '');
        render();
        return;
      }
      if (key.name === 'up') {
        if (list.length > 0) cursor = (cursor - 1 + list.length) % list.length;
      } else if (key.name === 'down') {
        if (list.length > 0) cursor = (cursor + 1) % list.length;
      } else if (key.name === 'pageup' || key.name === 'pagedown') {
        return;
      } else if (key.name === 'backspace') {
        filter = filter.slice(0, -1);
        cursor = 0;
      } else if ((text?.length ?? 0) === 1 && key.ctrl !== true) {
        filter += text ?? '';
        cursor = 0;
      } else {
        return;
      }
      render();
    };

    process.stdin.setRawMode(true);
    process.stdin.resume();
    emitKeypressEvents(process.stdin);
    process.stdin.on('keypress', onKeypress);
    process.stdout.write(HIDE_CURSOR);
    render();
  });
};
