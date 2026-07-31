import type { Constraint, Assumption, Evidence, ConstraintType, EvidenceStrength, AssumptionExpiration } from './types.js';
import { CONSTRAINT_EVIDENCE_SCHEMA_VERSION, deterministicConstraintId, deterministicAssumptionId, deterministicEvidenceId } from './types.js';

export interface ConstraintEvidenceRepository {
  saveConstraint(constraint: Constraint): Promise<void>;
  loadConstraint(constraintId: string): Promise<Constraint | null>;
  listConstraints(projectId: string): Promise<readonly Constraint[]>;
  saveAssumption(assumption: Assumption): Promise<void>;
  loadAssumption(assumptionId: string): Promise<Assumption | null>;
  listAssumptions(projectId: string): Promise<readonly Assumption[]>;
  saveEvidence(evidence: Evidence): Promise<void>;
  loadEvidence(evidenceId: string): Promise<Evidence | null>;
  listEvidence(projectId: string): Promise<readonly Evidence[]>;
}

export type CreateConstraintInput = Readonly<{
  projectId: string;
  type: ConstraintType;
  description: string;
  source: string;
  impact: string;
  relatedRequirementIds?: readonly string[];
  tags?: readonly string[];
  timestamp?: string;
}>;

export type CreateAssumptionInput = Readonly<{
  projectId: string;
  description: string;
  hypothesis: string;
  expirationType?: AssumptionExpiration;
  expiresAt?: string;
  evidenceIds?: readonly string[];
  tags?: readonly string[];
  timestamp?: string;
}>;

export type CreateEvidenceInput = Readonly<{
  projectId: string;
  description: string;
  sourceType: string;
  sourceRef?: string;
  strength?: EvidenceStrength;
  tags?: readonly string[];
  timestamp?: string;
}>;

export interface ConstraintEvidenceService {
  createConstraint(input: CreateConstraintInput): Promise<Constraint>;
  createAssumption(input: CreateAssumptionInput): Promise<Assumption>;
  createEvidence(input: CreateEvidenceInput): Promise<Evidence>;
  listByProject(projectId: string): Promise<{ constraints: readonly Constraint[]; assumptions: readonly Assumption[]; evidence: readonly Evidence[] }>;
}

export const createConstraintEvidenceService = (
  repo: ConstraintEvidenceRepository,
): ConstraintEvidenceService => {
  const createConstraint = async (input: CreateConstraintInput): Promise<Constraint> => {
    const timestamp = input.timestamp ?? new Date().toISOString();
    const all = await repo.listConstraints(input.projectId);
    const constraintId = deterministicConstraintId(input.projectId, input.type, all.length + 1);
    const constraint: Constraint = Object.freeze({
      schemaVersion: CONSTRAINT_EVIDENCE_SCHEMA_VERSION,
      constraintId,
      projectId: input.projectId,
      type: input.type,
      description: input.description.trim(),
      source: input.source.trim(),
      impact: input.impact.trim(),
      verificationStatus: 'unverified',
      relatedRequirementIds: input.relatedRequirementIds ? Object.freeze([...input.relatedRequirementIds]) : Object.freeze([]),
      tags: input.tags ? Object.freeze([...input.tags]) : Object.freeze([]),
      version: 1,
      createdAt: timestamp,
      updatedAt: timestamp,
      metadata: Object.freeze({}),
    });
    await repo.saveConstraint(constraint);
    return constraint;
  };

  const createAssumption = async (input: CreateAssumptionInput): Promise<Assumption> => {
    const timestamp = input.timestamp ?? new Date().toISOString();
    const all = await repo.listAssumptions(input.projectId);
    const assumptionId = deterministicAssumptionId(input.projectId, all.length + 1);
    const assumption: Assumption = Object.freeze({
      schemaVersion: CONSTRAINT_EVIDENCE_SCHEMA_VERSION,
      assumptionId,
      projectId: input.projectId,
      description: input.description.trim(),
      hypothesis: input.hypothesis.trim(),
      expirationType: input.expirationType ?? 'permanent',
      expiresAt: input.expiresAt,
      verificationStatus: 'unverified',
      evidenceIds: input.evidenceIds ? Object.freeze([...input.evidenceIds]) : Object.freeze([]),
      decisionIds: Object.freeze([]),
      tags: input.tags ? Object.freeze([...input.tags]) : Object.freeze([]),
      version: 1,
      createdAt: timestamp,
      updatedAt: timestamp,
      metadata: Object.freeze({}),
    });
    await repo.saveAssumption(assumption);
    return assumption;
  };

  const createEvidence = async (input: CreateEvidenceInput): Promise<Evidence> => {
    const timestamp = input.timestamp ?? new Date().toISOString();
    const all = await repo.listEvidence(input.projectId);
    const evidenceId = deterministicEvidenceId(input.projectId, all.length + 1);
    const evidence: Evidence = Object.freeze({
      schemaVersion: CONSTRAINT_EVIDENCE_SCHEMA_VERSION,
      evidenceId,
      projectId: input.projectId,
      description: input.description.trim(),
      sourceType: input.sourceType.trim(),
      sourceRef: input.sourceRef,
      strength: input.strength ?? 'moderate',
      verificationStatus: 'unverified',
      tags: input.tags ? Object.freeze([...input.tags]) : Object.freeze([]),
      version: 1,
      createdAt: timestamp,
      updatedAt: timestamp,
      metadata: Object.freeze({}),
    });
    await repo.saveEvidence(evidence);
    return evidence;
  };

  const listByProject = async (projectId: string): Promise<{ constraints: readonly Constraint[]; assumptions: readonly Assumption[]; evidence: readonly Evidence[] }> => {
    const [constraints, assumptions, evidence] = await Promise.all([
      repo.listConstraints(projectId),
      repo.listAssumptions(projectId),
      repo.listEvidence(projectId),
    ]);
    return { constraints, assumptions, evidence };
  };

  return Object.freeze({ createConstraint, createAssumption, createEvidence, listByProject }) satisfies ConstraintEvidenceService;
};
