import {
  validateRequirementsAnalysis,
  type RequirementsAnalysis,
} from '../../core/requirements/index.js';
import type { RequirementsAnalysisRepository } from '../../application/ports/requirements-analysis-repository.js';
import { getRequirementsAnalysisFilePath } from '../config/requirementsAnalysisConfig.js';
import { createAtomicJsonFileRepository } from './atomicJsonFileRepository.js';

export type { RequirementsAnalysisRepository } from '../../application/ports/requirements-analysis-repository.js';

export const createFileRequirementsAnalysisRepository = (
  cwd: string
): RequirementsAnalysisRepository => {
  return createAtomicJsonFileRepository<RequirementsAnalysis>({
    filePath: getRequirementsAnalysisFilePath(cwd),
    label: 'requirements analysis',
    validate: validateRequirementsAnalysis,
    maximumBytes: 8 * 1024 * 1024,
  });
};
