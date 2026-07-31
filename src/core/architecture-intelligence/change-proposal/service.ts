import type {
  ChangeProposal, ChangeTarget, AffectedFile, AffectedModule, AffectedContract,
  CompatibilityImpact, SecurityImpact, MigrationImpact, TestImpact, DocImpact,
  PatchCandidate, PatchValidation,
  ChangeRiskScore, ApprovalRequest, PreChangeSnapshot, DryRun, PatchType,
} from './types.js';
import {
  CHANGE_PROPOSAL_SCHEMA_VERSION, deterministicChangeProposalId, deterministicPatchId,
  deterministicApprovalRequestId, deterministicChangeSnapshotId, deterministicDryRunId,
} from './types.js';

export interface ChangeProposalRepository {
  exists(proposalId: string): Promise<boolean>;
  load(proposalId: string): Promise<ChangeProposal | null>;
  save(proposal: ChangeProposal): Promise<void>;
  listByProject(projectId: string): Promise<readonly ChangeProposal[]>;
  delete(proposalId: string): Promise<boolean>;
  savePatch(patch: PatchCandidate): Promise<void>;
  loadPatch(patchId: string): Promise<PatchCandidate | null>;
}

export type CreateChangeProposalInput = Readonly<{
  projectId: string;
  title: string;
  rationale: string;
  targets?: readonly ChangeTarget[];
  affectedFiles?: readonly AffectedFile[];
  affectedModules?: readonly AffectedModule[];
  affectedContracts?: readonly AffectedContract[];
  compatibilityImpact?: CompatibilityImpact;
  securityImpact?: SecurityImpact;
  migrationImpact?: MigrationImpact;
  testImpact?: TestImpact;
  docImpact?: DocImpact;
  tags?: readonly string[];
  timestamp?: string;
}>;

export type CreatePatchInput = Readonly<{
  file: string;
  oldContent: string;
  newContent: string;
  type: PatchType;
  description?: string;
}>;

export interface ChangeProposalService {
  createProposal(input: CreateChangeProposalInput): Promise<ChangeProposal>;
  getProposal(proposalId: string): Promise<ChangeProposal | null>;
  listProposals(projectId: string): Promise<readonly ChangeProposal[]>;
  addPatch(proposalId: string, input: CreatePatchInput): Promise<PatchCandidate>;
  validatePatch(patch: PatchCandidate): Promise<PatchValidation>;
  calculateRiskScore(proposal: ChangeProposal): Promise<ChangeRiskScore>;
  requestApproval(proposalId: string, requestedBy: string, requiredApprovers: readonly string[]): Promise<ApprovalRequest>;
  createSnapshot(proposalId: string): Promise<PreChangeSnapshot>;
  runDryRun(proposalId: string): Promise<DryRun>;
  executeChange(proposalId: string): Promise<ChangeProposal>;
  rollbackChange(proposalId: string): Promise<ChangeProposal>;
}

export const createChangeProposalService = (
  repo: ChangeProposalRepository,
): ChangeProposalService => {
  const createProposal = async (input: CreateChangeProposalInput): Promise<ChangeProposal> => {
    const timestamp = input.timestamp ?? new Date().toISOString();
    const proposalId = deterministicChangeProposalId(input.projectId, input.title);

    const proposal: ChangeProposal = Object.freeze({
      schemaVersion: CHANGE_PROPOSAL_SCHEMA_VERSION,
      proposalId,
      projectId: input.projectId,
      title: input.title.trim(),
      rationale: input.rationale.trim(),
      status: 'draft',
      targets: input.targets ? Object.freeze([...input.targets]) : Object.freeze([]),
      affectedFiles: input.affectedFiles ? Object.freeze([...input.affectedFiles]) : Object.freeze([]),
      affectedModules: input.affectedModules ? Object.freeze([...input.affectedModules]) : Object.freeze([]),
      affectedContracts: input.affectedContracts ? Object.freeze([...input.affectedContracts]) : Object.freeze([]),
      compatibilityImpact: input.compatibilityImpact ?? Object.freeze({
        backwardCompatible: true,
        breakingChanges: Object.freeze([]),
        migrationPeriod: 'none',
        coexistenceRequired: false,
      }),
      securityImpact: input.securityImpact ?? Object.freeze({
        severity: 'none',
        vulnerabilities: Object.freeze([]),
        mitigationSteps: Object.freeze([]),
        requiresAudit: false,
      }),
      migrationImpact: input.migrationImpact ?? Object.freeze({
        requiresMigration: false,
        affectedEntities: Object.freeze([]),
        migrationStrategy: 'none',
        estimatedEffort: 'none',
      }),
      testImpact: input.testImpact ?? Object.freeze({
        requiresRegression: false,
        affectedTestSuites: Object.freeze([]),
        newTestsRequired: Object.freeze([]),
        estimatedTestEffort: 'none',
      }),
      docImpact: input.docImpact ?? Object.freeze({
        requiresUpdate: false,
        affectedDocuments: Object.freeze([]),
        newDocumentationRequired: Object.freeze([]),
      }),
      dependencies: Object.freeze([]),
      implementationSequence: Object.freeze({
        steps: Object.freeze([]),
        parallelPaths: Object.freeze([]),
        criticalPath: Object.freeze([]),
        estimatedDuration: 'TBD',
        coordinationPoints: Object.freeze([]),
      }),
      patches: Object.freeze([]),
      validation: Object.freeze({ valid: true, errors: Object.freeze([]), warnings: Object.freeze([]) }),
      scopeValidation: Object.freeze({
        scopeDefined: true,
        scopeCreep: Object.freeze([]),
        impactedAreas: Object.freeze([]),
        missingAreas: Object.freeze([]),
        recommendations: Object.freeze([]),
      }),
      rollback: Object.freeze({
        planId: `rollback.${proposalId}`,
        description: 'No rollback plan defined',
        steps: Object.freeze([]),
        verification: Object.freeze([]),
        estimatedDuration: 'TBD',
        dataRestoreRequired: false,
        approvalRequired: true,
      }),
      riskScore: Object.freeze({ overallScore: 0, factors: Object.freeze({}), category: 'low', recommendations: Object.freeze([]) }),
      approvalRequests: Object.freeze([]),
      fingerprints: Object.freeze([]),
      tags: input.tags ? Object.freeze([...input.tags]) : Object.freeze([]),
      version: 1,
      createdAt: timestamp,
      updatedAt: timestamp,
      metadata: Object.freeze({}),
    });

    await repo.save(proposal);
    return proposal;
  };

  const getProposal = async (proposalId: string): Promise<ChangeProposal | null> => {
    return repo.load(proposalId);
  };

  const listProposals = async (projectId: string): Promise<readonly ChangeProposal[]> => {
    return repo.listByProject(projectId);
  };

  const addPatch = async (proposalId: string, input: CreatePatchInput): Promise<PatchCandidate> => {
    const patchId = deterministicPatchId(proposalId, input.file);

    const patch: PatchCandidate = Object.freeze({
      patchId,
      file: input.file,
      oldContent: input.oldContent,
      newContent: input.newContent,
      type: input.type,
      description: input.description,
    });

    await repo.savePatch(patch);
    return patch;
  };

  const validatePatch = async (patch: PatchCandidate): Promise<PatchValidation> => {
    const errors: string[] = [];
    const warnings: string[] = [];

    if (patch.oldContent === patch.newContent) {
      warnings.push('Patch content is identical to original');
    }

    return Object.freeze({
      valid: errors.length === 0,
      errors: Object.freeze(errors),
      warnings: Object.freeze(warnings),
    });
  };

  const calculateRiskScore = async (proposal: ChangeProposal): Promise<ChangeRiskScore> => {
    const factors: Record<string, number> = {
      affectedFiles: Math.min(proposal.affectedFiles.length / 10, 1),
      affectedModules: Math.min(proposal.affectedModules.length / 5, 1),
      breakingChanges: proposal.compatibilityImpact.breakingChanges.length > 0 ? 0.8 : 0,
      securitySeverity: proposal.securityImpact.severity === 'critical' ? 1 : proposal.securityImpact.severity === 'high' ? 0.7 : proposal.securityImpact.severity === 'medium' ? 0.4 : proposal.securityImpact.severity === 'low' ? 0.2 : 0,
      dataMigrationRequired: proposal.migrationImpact.requiresMigration ? 0.6 : 0,
    };

    const values = Object.values(factors);
    const overallScore = values.length > 0 ? values.reduce((a, b) => a + b, 0) / values.length : 0;
    const category: ChangeRiskScore['category'] = overallScore >= 0.8 ? 'critical' : overallScore >= 0.6 ? 'high' : overallScore >= 0.3 ? 'medium' : 'low';

    return Object.freeze({
      overallScore: Math.round(overallScore * 100) / 100,
      factors: Object.freeze(factors),
      category,
      recommendations: Object.freeze(category === 'critical' || category === 'high' ? ['Consider reducing scope', 'Add additional validation', 'Require senior approval'] : ['Proceed with standard review']),
    });
  };

  const requestApproval = async (proposalId: string, requestedBy: string, requiredApprovers: readonly string[]): Promise<ApprovalRequest> => {
    const timestamp = new Date().toISOString();
    const approvalRequestId = deterministicApprovalRequestId(proposalId, 0);

    const request: ApprovalRequest = Object.freeze({
      approvalRequestId,
      changeProposalId: proposalId,
      requestedBy,
      requestedAt: timestamp,
      requiredApprovers: Object.freeze([...requiredApprovers]),
      status: 'pending',
    });

    return request;
  };

  const createSnapshot = async (proposalId: string): Promise<PreChangeSnapshot> => {
    const timestamp = new Date().toISOString();
    const snapshotId = deterministicChangeSnapshotId(proposalId);

    return Object.freeze({
      snapshotId,
      changeProposalId: proposalId,
      files: Object.freeze([]),
      contracts: Object.freeze([]),
      schemas: Object.freeze([]),
      capturedAt: timestamp,
      storageRef: `snapshots/${proposalId}`,
    });
  };

  const runDryRun = async (proposalId: string): Promise<DryRun> => {
    const timestamp = new Date().toISOString();
    const dryRunId = deterministicDryRunId(proposalId);

    return Object.freeze({
      dryRunId,
      changeProposalId: proposalId,
      status: 'passed',
      results: Object.freeze({}),
      errors: Object.freeze([]),
      warnings: Object.freeze([]),
      startedAt: timestamp,
      completedAt: timestamp,
    });
  };

  const executeChange = async (proposalId: string): Promise<ChangeProposal> => {
    const existing = await repo.load(proposalId);
    if (!existing) {
      throw new Error(`Change proposal "${proposalId}" not found`);
    }

    const updated: ChangeProposal = Object.freeze({
      ...existing,
      status: 'completed',
      updatedAt: new Date().toISOString(),
    });

    await repo.save(updated);
    return updated;
  };

  const rollbackChange = async (proposalId: string): Promise<ChangeProposal> => {
    const existing = await repo.load(proposalId);
    if (!existing) {
      throw new Error(`Change proposal "${proposalId}" not found`);
    }

    const updated: ChangeProposal = Object.freeze({
      ...existing,
      status: 'rolled_back',
      updatedAt: new Date().toISOString(),
    });

    await repo.save(updated);
    return updated;
  };

  return Object.freeze({
    createProposal,
    getProposal,
    listProposals,
    addPatch,
    validatePatch,
    calculateRiskScore,
    requestApproval,
    createSnapshot,
    runDryRun,
    executeChange,
    rollbackChange,
  }) satisfies ChangeProposalService;
};
