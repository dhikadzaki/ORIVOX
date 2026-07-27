import { emitKeypressEvents } from 'node:readline';

const RAW_COLORS = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  cyan: '\x1b[36m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  inverse: '\x1b[7m',
};

const colorEnabled =
  process.stdout.isTTY === true && process.env.NO_COLOR == null;
const clr = (name: keyof typeof RAW_COLORS): string =>
  colorEnabled ? RAW_COLORS[name] : '';

const HIDE_CURSOR = '\x1b[?25l';
const SHOW_CURSOR = '\x1b[?25h';
const CLEAR_LINE = '\x1b[K';

export interface MenuItem {
  command: string;
  label: string;
  description: string;
}

export interface MenuResult {
  selected: string;
}

const visibleItems = (
  items: MenuItem[],
  cursor: number,
  maxHeight: number
): { start: number; end: number } => {
  const half = Math.floor(maxHeight / 2);
  let start = Math.max(0, cursor - half);
  const end = Math.min(items.length, start + maxHeight);
  if (end - start < maxHeight && start > 0) {
    start = Math.max(0, end - maxHeight);
  }
  return { start, end };
};

export const showMenu = (
  items: MenuItem[],
  title: string
): Promise<MenuResult | null> => {
  return new Promise((resolve) => {
    if (items.length === 0) {
      resolve(null);
      return;
    }

    const originalMode = process.stdin.isRaw;
    let cursor = 0;
    let filterText = '';

    const filtered = (): MenuItem[] => {
      if (!filterText) return items;
      const lower = filterText.toLowerCase();
      return items.filter(
        (item) =>
          item.command.includes(lower) ||
          item.label.toLowerCase().includes(lower) ||
          item.description.toLowerCase().includes(lower)
      );
    };

    const render = () => {
      const list = filtered();
      const { start, end } = visibleItems(list, cursor, 8);
      const lines: string[] = [];

      lines.push(`\n  ${clr('bold')}${clr('cyan')}${title}${clr('reset')}`);

      if (filterText) {
        lines.push(`  ${clr('dim')}filter: ${filterText}${clr('reset')}`);
      }

      lines.push(`${clr('dim')}  ${'─'.repeat(48)}${clr('reset')}`);

      for (let i = start; i < end; i += 1) {
        const item = list[i];
        const isSelected = i === cursor;
        const prefix = isSelected ? `${clr('green')}→${clr('reset')} ` : '  ';
        const label = isSelected
          ? `${clr('inverse')} ${item.command} ${clr('reset')}`
          : item.command;
        const desc =
          item.description.length > 40
            ? `${item.description.slice(0, 38)}..`
            : item.description;
        lines.push(`  ${prefix}${clr('bold')}${label}${clr('reset')}  ${clr('dim')}${desc}${clr('reset')}`);
      }

      lines.push(`${clr('dim')}  ${'─'.repeat(48)}${clr('reset')}`);
      lines.push(
        `  ${clr('dim')}↑↓ navigate  Enter select  Esc cancel  type to filter${clr('reset')}`
      );

      const output = `\x1b[${lines.length}A${lines.map((l) => `${CLEAR_LINE}${l}`).join('\n')}`;
      process.stdout.write(output);
    };

    const cleanup = () => {
      process.stdin.setRawMode(originalMode);
      process.stdin.removeListener('keypress', onKey);
      process.stdout.write(SHOW_CURSOR);
    };

    const finish = (result: MenuItem | null) => {
      const list = filtered();
      const lines = list.length > 0 ? 8 + (filterText ? 1 : 0) + 1 : 3;
      process.stdout.write(`\x1b[${lines}A`);
      for (let i = 0; i < lines; i += 1) {
        process.stdout.write(`${CLEAR_LINE}\n`);
      }
      process.stdout.write(`\x1b[${lines}A`);
      cleanup();
      resolve(result ? { selected: result.command } : null);
    };

    const onKey = (_str: string, key: { name?: string; ctrl?: boolean }) => {
      const list = filtered();

      if (key.name === 'escape' || (key.ctrl && key.name === 'c')) {
        finish(null);
        return;
      }

      if (key.name === 'return' || key.name === 'enter') {
        if (list.length > 0) {
          finish(list[cursor]);
        }
        return;
      }

      if (key.name === 'up') {
        cursor = cursor > 0 ? cursor - 1 : list.length - 1;
        render();
        return;
      }

      if (key.name === 'down') {
        cursor = cursor < list.length - 1 ? cursor + 1 : 0;
        render();
        return;
      }

      if (key.name === 'backspace') {
        filterText = filterText.slice(0, -1);
        cursor = 0;
        render();
        return;
      }

      if (key.name === 'tab') {
        finish(list[cursor]);
        return;
      }

      if (key.name && key.name.length === 1 && !key.ctrl) {
        filterText += key.name;
        cursor = 0;
        render();
        return;
      }
    };

    process.stdin.setRawMode(true);
    process.stdin.resume();
    emitKeypressEvents(process.stdin);
    process.stdin.on('keypress', onKey);
    process.stdout.write(HIDE_CURSOR);
    process.stdout.write('\n');
    render();
  });
};
