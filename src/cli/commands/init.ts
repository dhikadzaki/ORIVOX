import { CommandContext } from '../../application/commandContext.js';
import { initCommand } from '../../application/commands/initCommand.js';
import { WorkspaceError } from '../../core/knowledge/workspace.js';
import { c, print, section, printError } from '../output.js';
import { formatUserError } from '../user-error.js';

export const executeInit = async (
  args: string[],
  context: CommandContext
): Promise<number> => {
  if (args.includes('--help') || args.includes('-h')) {
    print(`${c('bold')}Usage:${c('reset')} orivox init [workspace-name]`);
    print('  Initialize an ORIVOX workspace in the current directory.');
    print();
    print('If no name is provided, the current directory name is used.');
    return 0;
  }

  if (args.length > 1 || args[0]?.startsWith('-')) {
    printError('Usage: orivox init [workspace-name]');
    return 2;
  }

  const name = args[0]?.trim();

  try {
    const result = await initCommand(context, name);
    section('Workspace initialized');
    print(`Name: ${c('bold')}${result.workspace.name}${c('reset')}`);
    print(`Path: ${result.workspace.path}`);
    print(`Configuration: ${result.workspace.path}/.orivox/workspace.json`);
    print();
    return 0;
  } catch (error) {
    if (error instanceof WorkspaceError && error.code === 'ALREADY_INITIALIZED') {
      const ue = formatUserError({
        problem: 'ORIVOX workspace already exists.',
        cause: error.message,
        solution: 'Use a different directory or remove the existing .orivox directory to reinitialize.',
        reference: 'docs/system-health.md',
      });
      printError(`${c('yellow')}⚠${c('reset')}\n${ue}`);
      return 1;
    }
    throw error;
  }
};
