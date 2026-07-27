import { helpCommand } from '../../application/commands/helpCommand.js';
import { c, print, section } from '../output.js';

export const executeHelp = async (): Promise<void> => {
  const { commands } = await helpCommand();

  section('Available commands');
  for (const command of commands) {
    const usage = command.usage ? ` ${command.usage}` : '';
    print(`${c('bold')}${command.name}${usage}${c('reset')}`);
    print(`  ${command.description}`);
  }
  print();
};
