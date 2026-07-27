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
  providerSource?: string;
  providerModel?: string;
  providerConnectivity?: 'not-tested' | 'reachable' | 'unreachable';
  ready: boolean;
}

export const statusCommand = async (
  context: CommandContext
): Promise<StatusResult> => {
  const summary = await context.workspaceRepository.summarize();
  const providerReady =
    context.providerConfiguration?.configured ?? context.provider.isAvailable();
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
    ...(context.providerConfiguration
      ? {
          providerSource: context.providerConfiguration.source,
          providerModel: context.providerConfiguration.model,
          providerConnectivity: 'not-tested' as const,
        }
      : {}),
    ready,
  };
};
