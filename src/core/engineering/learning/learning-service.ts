import { ENGINEERING_SCHEMA_VERSION, createEngineeringMetadata } from '../models.js';
import { type EngineeringOutcome, type ImprovementProposal, createOutcomeId } from './learning-models.js';
import type { EngineeringResult } from '../errors.js';
import { createEngineeringResult } from '../errors.js';

export type LearningService = Readonly<{
  recordOutcome(outcome: Omit<EngineeringOutcome, 'schemaVersion' | 'outcomeId' | 'timestamp' | 'metadata'>): EngineeringResult<EngineeringOutcome>;
  createProposal(category: ImprovementProposal['category'], description: string, evidence: string): EngineeringResult<ImprovementProposal>;
  evaluateProposal(proposal: ImprovementProposal): EngineeringResult<ImprovementProposal>;
}>;

export const createLearningService = (): LearningService => {
  const recordOutcome = (outcome: Omit<EngineeringOutcome, 'schemaVersion' | 'outcomeId' | 'timestamp' | 'metadata'>): EngineeringResult<EngineeringOutcome> => {
    const recorded: EngineeringOutcome = Object.freeze({
      schemaVersion: ENGINEERING_SCHEMA_VERSION,
      outcomeId: createOutcomeId(),
      ...outcome,
      timestamp: new Date().toISOString(),
      metadata: createEngineeringMetadata(),
    });
    return createEngineeringResult(recorded);
  };

  const createProposal = (category: ImprovementProposal['category'], description: string, evidence: string): EngineeringResult<ImprovementProposal> => {
    const proposal: ImprovementProposal = Object.freeze({
      proposalId: `eng-learn-${Date.now()}`,
      category,
      description,
      evidence,
      expectedImpact: 'pending evaluation',
      requiresEvaluation: true,
      status: 'proposed',
    });
    return createEngineeringResult(proposal);
  };

  const evaluateProposal = (proposal: ImprovementProposal): EngineeringResult<ImprovementProposal> => {
    return createEngineeringResult(Object.freeze({ ...proposal, status: 'accepted' }));
  };

  return Object.freeze({ recordOutcome, createProposal, evaluateProposal });
};
