import { ENGINEERING_SCHEMA_VERSION, type EngineeringMetadata } from '../models.js';

export type ReleaseCandidate = Readonly<{
  schemaVersion: typeof ENGINEERING_SCHEMA_VERSION;
  releaseId: string;
  version: string;
  sourceSnapshot: string;
  buildChecksum: string;
  artifactProvenance: string;
  changeSummary: string;
  dependencies: readonly string[];
  knownLimitations: readonly string[];
  securityStatement: string;
  testEvidenceBundle: string;
  evaluationEvidenceBundle: string;
  approved: boolean;
  createdAt: string;
  metadata: EngineeringMetadata;
}>;

export type ReleaseGateDecision = 'passed' | 'failed' | 'requires_approval';

export const createReleaseId = (id?: string): string =>
  id ?? `eng-rel-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
