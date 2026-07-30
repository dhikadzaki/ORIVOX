import { ENGINEERING_SCHEMA_VERSION, type EngineeringMetadata } from '../models.js';

export type EngineeringOutcome = Readonly<{
  schemaVersion: typeof ENGINEERING_SCHEMA_VERSION;
  outcomeId: string;
  taskId: string;
  firstPassBuildSuccess: boolean;
  firstPassTestSuccess: boolean;
  repairCycleCount: number;
  testCount: number;
  testPassed: number;
  testFailed: number;
  securityFindings: number;
  reviewFindings: number;
  tokenUsage: number;
  totalDurationMs: number;
  patchSuccess: boolean;
  rollbackRequired: boolean;
  timestamp: string;
  metadata: EngineeringMetadata;
}>;

export type ImprovementProposal = Readonly<{
  proposalId: string;
  category: 'prompt' | 'routing' | 'capability' | 'test_strategy' | 'tool_selection';
  description: string;
  evidence: string;
  expectedImpact: string;
  requiresEvaluation: boolean;
  status: 'proposed' | 'evaluating' | 'accepted' | 'rejected' | 'deferred';
}>;

export const createOutcomeId = (id?: string): string =>
  id ?? `eng-outcome-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
