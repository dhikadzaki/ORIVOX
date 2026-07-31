import { ENGINEERING_SCHEMA_VERSION, type EngineeringMetadata } from '../models.js';

export type FailureCategory = 'compiler' | 'test' | 'runtime' | 'dependency' | 'configuration' | 'environment' | 'timeout' | 'flaky';

export type RootCauseHypothesis = Readonly<{
  description: string;
  evidence: readonly string[];
  confidence: number;
  fixStrategy: string;
}>;

export type DiagnosticAction = Readonly<{
  action: string;
  reproductionSteps: readonly string[];
  expectedOutcome: string;
  risk: 'low' | 'medium' | 'high';
}>;

export type DebuggingSession = Readonly<{
  schemaVersion: typeof ENGINEERING_SCHEMA_VERSION;
  debuggingId: string;
  failureCategory: FailureCategory;
  failureMessage: string;
  hypotheses: readonly RootCauseHypothesis[];
  selectedHypothesis?: RootCauseHypothesis;
  diagnosticActions: readonly DiagnosticAction[];
  maxAttempts: number;
  attemptsUsed: number;
  resolved: boolean;
  resolution?: string;
  createdAt: string;
  updatedAt: string;
  metadata: EngineeringMetadata;
}>;

export const createDebuggingId = (id?: string): string =>
  id ?? `eng-debug-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
