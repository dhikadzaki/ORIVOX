import { helpCommand } from '../../application/commands/helpCommand.js';
import { c, print, section, printError } from '../output.js';

export const executeHelp = async (): Promise<number> => {
  try {
    const { commands } = await helpCommand();

    section('Available commands');
    for (const command of commands) {
      const usage = command.usage ? ` ${command.usage}` : '';
      print(`${c('bold')}${command.name}${usage}${c('reset')}`);
      print(`  ${command.description}`);
    }
    print();
    return 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    printError(`${c('red')}✗${c('reset')}  Failed to retrieve help: ${message}`);
    return 1;
  }
};
