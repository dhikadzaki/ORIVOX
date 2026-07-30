import { ReasoningProvider } from '../core/reasoning/engine.js';
import { BrainRegistry } from '../core/brain/index.js';
import { WorkspaceRepository } from './ports/workspace-repository.js';
import { SystemPatrol } from './health/system-patrol.js';
import { ProviderConfiguration } from '../infrastructure/config/providerConfig.js';
import { ProviderRegistry } from '../infrastructure/providers/providerRegistry.js';
import { RequirementsAnalysisRepository } from './ports/requirements-analysis-repository.js';
import { RequirementsSessionRepository } from './ports/requirements-session-repository.js';

export interface CommandContext {
  version: string;
  cwd: string;
  workspaceRepository: WorkspaceRepository;
  provider: ReasoningProvider;
  providerConfiguration?: ProviderConfiguration;
  providerRegistry?: ProviderRegistry;
  patrol?: SystemPatrol;
  getBrain?: () => BrainRegistry;
  requirementsAnalysisRepository?: RequirementsAnalysisRepository;
  requirementsSessionRepository?: RequirementsSessionRepository;
}

export const createCommandContext = (
  options: CommandContext
): CommandContext => {
  return { ...options };
};
