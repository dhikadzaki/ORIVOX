import {
  createKnowledgeRegistry,
  KnowledgeSummary,
} from '../../core/architecture/index.js';
import { Knowledge } from '../../core/brain/index.js';

export interface CompleteKnowledgeSummary extends KnowledgeSummary {
  permanentRecords: number;
  permanentRelationships: number;
  installedPackages: number;
  coveredUnits: number;
  definedUnits: number;
  coveragePercentage: number;
}

export const getKnowledgeSummary = async (
  knowledge: Knowledge
): Promise<CompleteKnowledgeSummary> => {
  const legacy = createKnowledgeRegistry().getSummary();
  const permanent = knowledge.getSummary();
  const coverage = knowledge.getCoverage();
  return {
    ...legacy,
    permanentRecords: permanent.permanentRecords,
    permanentRelationships: permanent.permanentRelationships,
    installedPackages: permanent.installedPackages,
    coveredUnits: coverage.totalCoveredUnits,
    definedUnits: coverage.totalDefinedUnits,
    coveragePercentage: coverage.percentage,
  };
};
