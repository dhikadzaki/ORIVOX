import { CommandContext } from '../../application/commandContext.js';
import { statusCommand } from '../../application/commands/statusCommand.js';
import { showBanner } from '../banner.js';
import { showAnimatedIntro } from '../animated-intro.js';
import { bullet, section, statusLine, printError, c } from '../output.js';

export const executeDefault = async (
  _args: string[],
  context: CommandContext
): Promise<number> => {
  try {
    const result = await statusCommand(context);

    await showAnimatedIntro();

    showBanner({
      version: result.version,
      status: result.ready ? 'Ready' : 'Workspace not initialized',
      ready: result.ready,
    });

    section('Readiness');
    statusLine('Workspace', result.workspace.initialized ? 'initialized' : 'not initialized', result.workspace.initialized);
    bullet('Path', result.cwd);
    bullet(
      'Provider',
      `${result.providerName} (${result.providerReady ? 'configured' : 'not configured'})`
    );
    return 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    printError(`${c('red')}✗${c('reset')}  ${message}`);
    return 1;
  }
};
