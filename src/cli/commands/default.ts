import { CommandContext } from '../../application/commandContext.js';
import { statusCommand } from '../../application/commands/statusCommand.js';
import { showBanner } from '../banner.js';
import { bullet, section, statusLine } from '../output.js';

export const executeDefault = async (
  _args: string[],
  context: CommandContext
): Promise<void> => {
  const result = await statusCommand(context);

  showBanner({
    version: result.version,
    status: result.ready ? 'Ready' : 'Workspace not initialized',
    ready: result.ready,
  });

  section('Readiness');
  statusLine('Workspace', result.workspace.initialized ? 'initialized' : 'not initialized', result.workspace.initialized);
  bullet('Path', result.cwd);
  bullet('Provider', `${result.providerName} (${result.providerReady ? 'available' : 'not configured'})`);
};
