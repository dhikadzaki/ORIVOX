import type { RequirementsSession } from '../../core/requirements/index.js';

export interface RequirementsSessionRepository {
  load(): Promise<RequirementsSession | null>;
  save(session: RequirementsSession): Promise<void>;
  clear(): Promise<boolean>;
}
