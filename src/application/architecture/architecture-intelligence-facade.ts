import {
  createConstraintEvidenceService,
  createStakeholderGoalService,
  createRequirementDiscoveryService,
} from '../../core/architecture-intelligence/index.js';
import { createFileConstraintEvidenceRepository } from '../../infrastructure/architecture/file-constraint-evidence-repository.js';
import { createFileGoalRepository } from '../../infrastructure/architecture/file-goal-repository.js';
import { createFileStakeholderRepository } from '../../infrastructure/architecture/file-stakeholder-repository.js';
import { createFileRequirementCandidateRepository } from '../../infrastructure/architecture/file-requirement-candidate-repository.js';

export interface ArchitectureIntelligenceFacade {
  constraintEvidence: ReturnType<typeof createConstraintEvidenceService>;
  stakeholderGoal: ReturnType<typeof createStakeholderGoalService>;
  requirementDiscovery: ReturnType<typeof createRequirementDiscoveryService>;
}

export const createArchitectureIntelligenceFacade = (cwd: string): ArchitectureIntelligenceFacade => ({
  constraintEvidence: createConstraintEvidenceService(createFileConstraintEvidenceRepository(cwd)),
  stakeholderGoal: createStakeholderGoalService(createFileStakeholderRepository(cwd), createFileGoalRepository(cwd)),
  requirementDiscovery: createRequirementDiscoveryService(createFileRequirementCandidateRepository(cwd)),
});
