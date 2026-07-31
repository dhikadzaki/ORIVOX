import type { DomainRequirementsAnalysis } from '../../core/requirements/domain.types.js';

export interface DomainAnalysisRepository {
  load(): Promise<DomainRequirementsAnalysis | null>;
  save(analysis: DomainRequirementsAnalysis): Promise<void>;
  clear(): Promise<boolean>;
}
