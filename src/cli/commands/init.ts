import { CommandContext } from '../../application/commandContext.js';
import { initCommand } from '../../application/commands/initCommand.js';
import { WorkspaceError } from '../../core/knowledge/workspace.js';
import { c, print, section, printError } from '../output.js';

export const executeInit = async (
  args: string[],
  context: CommandContext
): Promise<number> => {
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
      printError(`${c('yellow')}⚠${c('reset')}  ${error.message}`);
      printError('Use a different directory or remove the existing workspace if you want to reinitialize.');
      return 1;
    }
    throw error;
  }
};
