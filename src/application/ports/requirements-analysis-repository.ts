import type { RequirementsAnalysis } from '../../core/requirements/index.js';

export interface RequirementsAnalysisRepository {
  load(): Promise<RequirementsAnalysis | null>;
  save(analysis: RequirementsAnalysis): Promise<void>;
  clear(): Promise<boolean>;
}
