import { CommandContext } from '../commandContext.js';

export interface WorkspaceStatusLine {
  initialized: boolean;
  name: string | null;
  path: string;
}

export interface StatusResult {
  version: string;
  cwd: string;
  workspace: WorkspaceStatusLine;
  providerName: string;
  providerReady: boolean;
  ready: boolean;
}

export const statusCommand = async (
  context: CommandContext
): Promise<StatusResult> => {
  const summary = await context.workspaceRepository.summarize();
  const providerReady = context.provider.isAvailable();
  const ready = summary.initialized;

  return {
    version: context.version,
    cwd: context.cwd,
    workspace: {
      initialized: summary.initialized,
      name: summary.name,
      path: summary.path,
    },
    providerName: context.provider.name,
    providerReady,
    ready,
  };
};
