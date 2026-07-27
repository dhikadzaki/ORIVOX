import { CommandContext } from '../../application/commandContext.js';
import { statusCommand } from '../../application/commands/statusCommand.js';
import { bullet, print, section, statusLine, printError, c } from '../output.js';

export const executeStatus = async (
  _args: string[],
  context: CommandContext
): Promise<number> => {
  try {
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
    if (result.providerModel) bullet('Provider model', result.providerModel);
    if (result.providerSource) bullet('Provider source', result.providerSource);
    if (result.providerConnectivity) {
      bullet('Provider connectivity', result.providerConnectivity);
    }
    statusLine('Provider ready', result.providerReady ? 'yes' : 'no', result.providerReady);
    statusLine('System ready', result.ready ? 'yes' : 'no', result.ready);
    print();
    return 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    printError(`${c('red')}✗${c('reset')}  Failed to retrieve status: ${message}`);
    return 1;
  }
};
