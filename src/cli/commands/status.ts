import { CommandContext } from '../../application/commandContext.js';
import { statusCommand } from '../../application/commands/statusCommand.js';
import { bullet, print, section, statusLine } from '../output.js';

export const executeStatus = async (
  _args: string[],
  context: CommandContext
): Promise<void> => {
  const result = await statusCommand(context);

  section('Status');
  bullet('Version', result.version);
  bullet('Workspace path', result.cwd);
  statusLine(
    'Workspace initialized',
    result.workspace.initialized ? (result.workspace.name ?? 'yes') : 'no',
    result.workspace.initialized
  );
  bullet('Provider', result.providerName);
  statusLine('Provider ready', result.providerReady ? 'yes' : 'no', result.providerReady);
  statusLine('System ready', result.ready ? 'yes' : 'no', result.ready);
  print();
};
