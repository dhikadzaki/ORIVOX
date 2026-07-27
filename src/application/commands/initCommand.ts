import path from 'node:path';

import { CommandContext } from '../commandContext.js';
import { Workspace } from '../../core/knowledge/workspace.js';

export interface InitResult {
  workspace: Workspace;
  created: boolean;
}

export const initCommand = async (
  context: CommandContext,
  name?: string
): Promise<InitResult> => {
  const workspaceName = name?.trim() || path.basename(context.cwd);
  const workspace = await context.workspaceRepository.initialize(workspaceName);
  return {
    workspace,
    created: true,
  };
};
