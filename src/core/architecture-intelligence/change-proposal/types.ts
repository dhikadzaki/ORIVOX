export const CHANGE_PROPOSAL_SCHEMA_VERSION = '1.0';

export type ChangeProposalStatus = 'draft' | 'review' | 'approved' | 'rejected' | 'in_progress' | 'completed' | 'rolled_back';

export const CHANGE_PROPOSAL_STATUSES = Object.freeze([
  'draft', 'review', 'approved', 'rejected', 'in_progress', 'completed', 'rolled_back',
] as const satisfies readonly ChangeProposalStatus[]);

export type PatchType = 'create' | 'update' | 'delete' | 'refactor' | 'security_fix' | 'bug_fix';

export type ScopeType = 'file' | 'module' | 'contract' | 'configuration' | 'infrastructure' | 'data';

export type ChangeTarget = Readonly<{
  type: ScopeType;
  path: string;
  description: string;
}>;

export type AffectedFile = Readonly<{
  filePath: string;
  changeType: 'create' | 'modify' | 'delete' | 'rename';
  impact: 'high' | 'medium' | 'low';
  riskScore: number;
  backupRequired: boolean;
}>;

export type AffectedModule = Readonly<{
  moduleId: string;
  moduleName: string;
  impact: 'high' | 'medium' | 'low';
  riskScore: number;
  dependenciesImpacted: readonly string[];
}>;

export type AffectedContract = Readonly<{
  contractId: string;
  name: string;
  type: 'api' | 'event' | 'data' | 'interface';
  changeType: 'backward_compatible' | 'breaking' | 'deprecation' | 'addition';
  migrationRequired: boolean;
}>;

export type CompatibilityImpact = Readonly<{
  backwardCompatible: boolean;
  breakingChanges: readonly string[];
  migrationPeriod: string;
  coexistenceRequired: boolean;
  compatibilityStrategy?: string;
}>;

export type SecurityImpact = Readonly<{
  severity: 'none' | 'low' | 'medium' | 'high' | 'critical';
  vulnerabilities: readonly string[];
  mitigationSteps: readonly string[];
  requiresAudit: boolean;
}>;

export type MigrationImpact = Readonly<{
  requiresMigration: boolean;
  affectedEntities: readonly string[];
  migrationStrategy: string;
  estimatedEffort: string;
  rollbackProcedure?: string;
}>;

export type TestImpact = Readonly<{
  requiresRegression: boolean;
  affectedTestSuites: readonly string[];
  newTestsRequired: readonly string[];
  estimatedTestEffort: string;
}>;

export type DocImpact = Readonly<{
  requiresUpdate: boolean;
  affectedDocuments: readonly string[];
  newDocumentationRequired: readonly string[];
}>;

export type ChangeDependency = Readonly<{
  dependencyId: string;
  changeProposalId: string;
  dependsOn: string;
  type: 'blocks' | 'requires' | 'informs' | 'triggers';
  description: string;
}>;

export type ImplementationSequence = Readonly<{
  steps: readonly string[];
  parallelPaths: readonly (readonly string[])[];
  criticalPath: readonly string[];
  estimatedDuration: string;
  coordinationPoints: readonly string[];
}>;

export type PatchCandidate = Readonly<{
  patchId: string;
  file: string;
  oldContent: string;
  newContent: string;
  type: PatchType;
  description?: string;
}>;

export type PatchValidation = Readonly<{
  valid: boolean;
  errors: readonly string[];
  warnings: readonly string[];
  lintResults?: string;
  testResults?: string;
}>;

export type ScopeValidation = Readonly<{
  scopeDefined: boolean;
  scopeCreep: readonly string[];
  impactedAreas: readonly ScopeType[];
  missingAreas: readonly ScopeType[];
  recommendations: readonly string[];
}>;

export type PublicContractDiff = Readonly<{
  contractId: string;
  name: string;
  oldSignature: string;
  newSignature: string;
  changes: readonly string[];
  backwardCompatible: boolean;
}>;

export type SchemaDiff = Readonly<{
  schemaId: string;
  oldSchema: string;
  newSchema: string;
  changes: readonly string[];
  migrationScript?: string;
}>;

export type MigrationRequirement = Readonly<{
  requirementId: string;
  description: string;
  sourceVersion: string;
  targetVersion: string;
  steps: readonly string[];
  verificationCriteria: readonly string[];
  rollbackSteps?: readonly string[];
}>;

export type ChangeRiskScore = Readonly<{
  overallScore: number;
  factors: Readonly<Record<string, number>>;
  category: 'low' | 'medium' | 'high' | 'critical';
  recommendations: readonly string[];
}>;

export type ApprovalRequest = Readonly<{
  approvalRequestId: string;
  changeProposalId: string;
  requestedBy: string;
  requestedAt: string;
  requiredApprovers: readonly string[];
  approvedBy?: readonly string[];
  status: 'pending' | 'approved' | 'rejected' | 'changes_requested';
  comments?: readonly string[];
  decidedAt?: string;
}>;

export type ActionFingerprint = Readonly<{
  fingerprint: string;
  timestamp: string;
  action: string;
  actor: string;
  target: string;
  hash: string;
}>;

export type PreChangeSnapshot = Readonly<{
  snapshotId: string;
  changeProposalId: string;
  files: readonly string[];
  contracts: readonly PublicContractDiff[];
  schemas: readonly SchemaDiff[];
  capturedAt: string;
  storageRef: string;
}>;

export type DryRun = Readonly<{
  dryRunId: string;
  changeProposalId: string;
  status: 'pending' | 'running' | 'passed' | 'failed';
  results: Readonly<Record<string, string | number | boolean>>;
  errors: readonly string[];
  warnings: readonly string[];
  startedAt: string;
  completedAt?: string;
}>;

export type ChangeProposal = Readonly<{
  schemaVersion: typeof CHANGE_PROPOSAL_SCHEMA_VERSION;
  proposalId: string;
  projectId: string;
  title: string;
  rationale: string;
  status: ChangeProposalStatus;
  targets: readonly ChangeTarget[];
  affectedFiles: readonly AffectedFile[];
  affectedModules: readonly AffectedModule[];
  affectedContracts: readonly AffectedContract[];
  compatibilityImpact: CompatibilityImpact;
  securityImpact: SecurityImpact;
  migrationImpact: MigrationImpact;
  testImpact: TestImpact;
  docImpact: DocImpact;
  dependencies: readonly ChangeDependency[];
  implementationSequence: ImplementationSequence;
  patches: readonly PatchCandidate[];
  validation: PatchValidation;
  scopeValidation: ScopeValidation;
  rollback: RollbackPlan;
  riskScore: ChangeRiskScore;
  approvalRequests: readonly ApprovalRequest[];
  fingerprints: readonly ActionFingerprint[];
  preChangeSnapshot?: PreChangeSnapshot;
  dryRun?: DryRun;
  tags: readonly string[];
  version: number;
  createdAt: string;
  updatedAt: string;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

export type RollbackPlan = Readonly<{
  planId: string;
  description: string;
  steps: readonly string[];
  verification: readonly string[];
  estimatedDuration: string;
  dataRestoreRequired: boolean;
  approvalRequired: boolean;
}>;

const sanitizeSegment = (value: string): string => {
  const normalized = value.trim().toLowerCase().replace(/[^a-z0-9]+/gu, '.').replace(/^\.+|\.+$/gu, '');
  return normalized.length > 0 ? normalized : 'ref';
};

export const deterministicChangeProposalId = (projectId: string, title: string): string =>
  `change.proposal.${sanitizeSegment(projectId)}.${sanitizeSegment(title)}`;

export const deterministicPatchId = (proposalId: string, file: string): string =>
  `change.patch.${sanitizeSegment(proposalId)}.${sanitizeSegment(file)}`;

export const deterministicApprovalRequestId = (proposalId: string, index: number): string =>
  `change.approval.${sanitizeSegment(proposalId)}.${index.toString().padStart(3, '0')}`;

export const deterministicChangeSnapshotId = (proposalId: string): string =>
  `change.snapshot.${sanitizeSegment(proposalId)}`;

export const deterministicDryRunId = (proposalId: string): string =>
  `change.dryrun.${sanitizeSegment(proposalId)}`;
