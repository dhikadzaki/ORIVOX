import { ENGINEERING_SCHEMA_VERSION, type EngineeringMetadata } from '../models.js';

export type RuntimeCheck = Readonly<{
  checkId: string;
  type: 'smoke' | 'health' | 'readiness' | 'synthetic';
  name: string;
  passed: boolean;
  durationMs: number;
  details?: string;
}>;

export type RuntimeVerificationReport = Readonly<{
  schemaVersion: typeof ENGINEERING_SCHEMA_VERSION;
  reportId: string;
  releaseId: string;
  environment: string;
  checks: readonly RuntimeCheck[];
  allPassed: boolean;
  canaryDecision?: 'continue' | 'rollback' | 'investigate';
  timestamp: string;
  metadata: EngineeringMetadata;
}>;

export const createRuntimeReportId = (id?: string): string =>
  id ?? `eng-runtime-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
