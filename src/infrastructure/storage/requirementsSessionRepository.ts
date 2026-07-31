import {
  validateRequirementsSession,
  type RequirementsSession,
} from '../../core/requirements/index.js';
import type { RequirementsSessionRepository } from '../../application/ports/requirements-session-repository.js';
import { getRequirementsSessionFilePath } from '../config/requirementsSessionConfig.js';
import { createAtomicJsonFileRepository } from './atomicJsonFileRepository.js';

export type { RequirementsSessionRepository } from '../../application/ports/requirements-session-repository.js';

export const createFileRequirementsSessionRepository = (
  cwd: string
): RequirementsSessionRepository => {
  return createAtomicJsonFileRepository<RequirementsSession>({
    filePath: getRequirementsSessionFilePath(cwd),
    label: 'requirements session',
    validate: validateRequirementsSession,
    maximumBytes: 16 * 1024 * 1024,
  });
};
