import { createInterface } from 'node:readline';
import { CommandContext } from '../application/commandContext.js';
import { statusCommand } from '../application/commands/statusCommand.js';
import { commandCatalog } from '../application/commands/helpCommand.js';
import { showBanner } from './banner.js';
import { run } from './commands/index.js';
import { showMenu, MenuItem } from './menu.js';
import { c, print, line } from './output.js';

const SESSION_COMMANDS = new Set(['exit', 'quit']);

const isSessionCommand = (input: string): boolean =>
  SESSION_COMMANDS.has(input.trim().toLowerCase());

const helpMenuItems: MenuItem[] = commandCatalog
  .filter((entry) => entry.command)
  .map((entry) => ({
    command: entry.command as string,
    label: entry.name,
    description: entry.description,
  }));

const architectSubMenu: MenuItem[] = [
  {
    command: 'architect recommend',
    label: 'architect recommend [flags]',
    description: 'Recommend an architecture style using deterministic rules',
  },
];

const showPrompt = (rl: ReturnType<typeof createInterface>): void => {
  if (!process.stdout.isTTY) print();
  rl.prompt();
};

export const startRepl = async (context: CommandContext): Promise<number> => {
  const status = await statusCommand(context);
  showBanner({
    version: status.version,
    status: status.ready ? 'Ready' : 'Workspace not initialized',
    ready: status.ready,
  });

  print(line(52));
  print(`${c('bold')}  ${c('cyan')}ORIVOX Interactive Shell${c('reset')}`);
  print();
  print(`  Type ${c('bold')}help${c('reset')} for interactive menu`);
  print(`  Type ${c('bold')}exit${c('reset')} or press ${c('bold')}Ctrl+C${c('reset')} to quit`);
  print(line(52));
  print();

  const rl = createInterface({
    input: process.stdin,
    output: process.stdout,
    prompt: `${c('cyan')}orivox>${c('reset')} `,
    terminal: process.stdout.isTTY,
  });

  showPrompt(rl);

  return new Promise<number>((resolve) => {
    const handleLine = async (input: string) => {
      const trimmed = input.trim();

      if (!trimmed) {
        showPrompt(rl);
        return;
      }

      if (isSessionCommand(trimmed)) {
        rl.close();
        resolve(0);
        return;
      }

      if (trimmed === 'help' && process.stdin.isTTY) {
        rl.pause();
        const result = await showMenu(helpMenuItems, 'ORIVOX Commands');
        if (result) {
          const cmd = result.selected;
          print();
          print(`${c('dim')}${'─'.repeat(52)}${c('reset')}`);
          print();

          if (cmd === 'architect') {
            const sub = await showMenu(architectSubMenu, 'Architect');
            if (sub) {
              await run(sub.selected.split(/\s+/), context);
            }
          } else {
            await run([cmd], context);
          }

          print();
          print(`${c('dim')}${'─'.repeat(52)}${c('reset')}`);
        }
        rl.resume();
        showPrompt(rl);
        return;
      }

      const argv = trimmed.split(/\s+/);
      await run(argv, context);
      showPrompt(rl);
    };

    rl.on('line', handleLine);

    rl.on('close', () => {
      resolve(0);
    });

    rl.on('SIGINT', () => {
      print();
      rl.close();
    });
  });
};
