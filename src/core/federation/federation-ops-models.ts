export const FEDERATION_OPS_SCHEMA_VERSION = '1.0';

/* 4.7D — Delegated Administration */
export type DelegatedRoleType = 'org_admin' | 'tenant_admin' | 'workspace_admin' | 'security_admin' | 'billing_admin' | 'audit_viewer';
export type DelegatedRole = Readonly<{
  roleId: string; organizationId: string; roleType: DelegatedRoleType;
  scope: string; assigneeId: string; expiresAt?: string;
  temporary: boolean; approvedBy?: string;
  createdAt: string; metadata: Record<string, string | number | boolean | null>;
}>;

/* 4.7E — Policy Federation */
export type PolicyBundleStatus = 'draft' | 'active' | 'superseded' | 'revoked';
export type PolicyBundle = Readonly<{
  bundleId: string; organizationId: string; version: number;
  status: PolicyBundleStatus; authorityOrgId: string;
  policyIds: readonly string[]; signatureRef?: string;
  precedence: number; createdAt: string; metadata: Record<string, string | number | boolean | null>;
}>;

/* 4.7F — Distributed Control Plane */
export type ControlPlaneNode = Readonly<{
  nodeId: string; organizationId: string; regionId: string;
  status: 'active' | 'suspected' | 'quarantined' | 'revoked';
  attestedAt?: string; lastHeartbeatAt?: string;
  capabilities: readonly string[]; version: number;
  createdAt: string; metadata: Record<string, string | number | boolean | null>;
}>;

/* 4.7G — Remote Capability Execution */
export type RemoteExecutionRequest = Readonly<{
  requestId: string; sourceNodeId: string; targetNodeId: string;
  capabilityId: string; scope: string; nonce: string;
  signatureRef?: string; signedAt: string; expiresAt: string;
  idempotencyKey?: string; metadata: Record<string, string | number | boolean | null>;
}>;
export type RemoteExecutionResult = Readonly<{
  requestId: string; status: 'success' | 'failure' | 'timeout' | 'cancelled';
  outputSummary: string; attestationRef?: string;
  completedAt: string; metadata: Record<string, string | number | boolean | null>;
}>;

/* 4.7H — Federated Agent */
export type FederatedAgent = Readonly<{
  agentId: string; homeOrgId: string; executionOrgId: string;
  currentNodeId?: string; status: 'idle' | 'busy' | 'unavailable';
  maxFederationDepth: number; createdAt: string;
  metadata: Record<string, string | number | boolean | null>;
}>;

/* 4.7I — Edge Runtime */
export type EdgeRuntime = Readonly<{
  runtimeId: string; organizationId: string; deviceId: string;
  runtimeClass: 'cloud' | 'edge' | 'local' | 'mobile';
  status: 'enrolled' | 'active' | 'suspected' | 'revoked';
  attestationRef?: string; lastSeenAt?: string;
  maxStorageMb: number; maxMemoryMb: number;
  createdAt: string; metadata: Record<string, string | number | boolean | null>;
}>;

/* 4.7J — Offline Operation */
export type OfflineOperation = Readonly<{
  operationId: string; runtimeId: string; deviceId: string;
  executedAt: string; syncedAt?: string;
  permissionSnapshotRef?: string; permissionExpiresAt: string;
  localSequence: number; action: string;
  status: 'pending_sync' | 'synced' | 'conflict' | 'rejected';
  metadata: Record<string, string | number | boolean | null>;
}>;
export type SynchronizationSession = Readonly<{
  sessionId: string; runtimeId: string; startedAt: string;
  completedAt?: string; eventsSynced: number; conflictsDetected: number;
  status: 'in_progress' | 'completed' | 'failed';
  metadata: Record<string, string | number | boolean | null>;
}>;

/* 4.7K — Data Sovereignty */
export type DataResidencyRule = Readonly<{
  ruleId: string; organizationId: string; dataCategory: string;
  allowedStorageRegions: readonly string[];
  allowedProcessingRegions: readonly string[];
  crossRegionTransferAllowed: boolean;
  requiresApproval: boolean; createdAt: string;
  metadata: Record<string, string | number | boolean | null>;
}>;

/* 4.7L — Cross-Org Collaboration */
export type CollaborationSpace = Readonly<{
  spaceId: string; ownerOrgId: string; name: string;
  memberOrgIds: readonly string[]; status: 'active' | 'archived';
  purpose: string; purposeLimited: boolean;
  createdAt: string; metadata: Record<string, string | number | boolean | null>;
}>;
export type SharedArtifact = Readonly<{
  artifactId: string; spaceId: string; ownerOrgId: string;
  artifactType: string; fieldRedactions: readonly string[];
  viewOrgIds: readonly string[]; editOrgIds: readonly string[];
  reshareProhibited: boolean; expiresAt?: string;
  createdAt: string; metadata: Record<string, string | number | boolean | null>;
}>;

/* 4.7M — Knowledge Exchange */
export type KnowledgeExchangePackage = Readonly<{
  packageId: string; publisherOrgId: string; consumerOrgId: string;
  knowledgeType: string; verificationStatus: 'pending' | 'verified' | 'quarantined' | 'revoked';
  signatureRef?: string; evidenceRefs: readonly string[];
  licenseRef: string; compatibleVersionRanges: readonly string[];
  publishedAt: string; metadata: Record<string, string | number | boolean | null>;
}>;

/* 4.7N — Provider Federation */
export type FederatedProvider = Readonly<{
  providerId: string; organizationId: string; providerType: string;
  trustLevel: 'local' | 'organization' | 'federated' | 'external';
  modelLocality: 'local' | 'regional' | 'global';
  dataResidency: string; usageAccountingRef?: string;
  quotaLimit?: number; status: 'active' | 'suspended' | 'revoked';
  createdAt: string; metadata: Record<string, string | number | boolean | null>;
}>;

/* 4.7O — Marketplace Package */
export type MarketplacePackageType = 'extension' | 'workflow' | 'capability_adapter' | 'provider_adapter' | 'knowledge_package' | 'evaluation_dataset' | 'policy_template' | 'architecture_template';
export type MarketplacePackage = Readonly<{
  packageId: string; publisherOrgId: string; packageType: MarketplacePackageType;
  name: string; version: string; dependencies: readonly string[];
  permissions: readonly string[]; riskLevel: 'low' | 'medium' | 'high';
  signatureRef?: string; scanStatus: 'pending' | 'passed' | 'quarantined';
  installed: boolean; createdAt: string;
  metadata: Record<string, string | number | boolean | null>;
}>;

/* 4.7P — Package Attestation */
export type PackageAttestation = Readonly<{
  attestationId: string; packageId: string; publisherOrgId: string;
  attestationType: 'source' | 'build' | 'provenance';
  checksum: string; signatureRef: string; sbomRef?: string;
  expiresAt?: string; status: 'valid' | 'expired' | 'revoked';
  createdAt: string; metadata: Record<string, string | number | boolean | null>;
}>;

/* 4.7Q — Entitlement */
export type Entitlement = Readonly<{
  entitlementId: string; organizationId: string; type: string;
  featureRef: string; capabilityRef: string;
  status: 'active' | 'expired' | 'revoked';
  expiresAt?: string; createdAt: string;
  metadata: Record<string, string | number | boolean | null>;
}>;
export type Quota = Readonly<{
  quotaId: string; organizationId: string; resourceType: string;
  hardLimit: number; softLimit: number; currentUsage: number;
  periodStart: string; periodEnd: string;
  metadata: Record<string, string | number | boolean | null>;
}>;

/* 4.7R — Federated Event */
export type FederatedEvent = Readonly<{
  eventId: string; originNodeId: string; originSequence: number;
  eventType: string; scope: string; signatureRef?: string;
  targetNodes: readonly string[]; payloadSummary: string;
  createdAt: string; metadata: Record<string, string | number | boolean | null>;
}>;
export type ReplicationCursor = Readonly<{
  cursorId: string; sourceNodeId: string; targetNodeId: string;
  lastSequence: number; lastEventId: string; lag: number;
  updatedAt: string; metadata: Record<string, string | number | boolean | null>;
}>;

/* 4.7S — Distributed Conflict */
export type ConflictRecord = Readonly<{
  conflictId: string; resourceType: string; resourceId: string;
  versionA: number; versionB: number; originNodeIdA: string; originNodeIdB: string;
  conflictType: 'concurrent_update' | 'delete_update' | 'policy' | 'permission';
  status: 'open' | 'resolved_auto' | 'resolved_manual';
  resolutionMethod?: 'deterministic_merge' | 'manual' | 'authority_based' | 'policy_based';
  resolvedAt?: string; metadata: Record<string, string | number | boolean | null>;
}>;

/* 4.7T — Regional Resilience */
export type RegionalControlPlane = Readonly<{
  regionId: string; organizationId: string; status: 'active' | 'degraded' | 'partitioned' | 'down';
  failoverEligible: boolean; failoverTargetRegionId?: string;
  recoveryObjectiveSeconds: number; partitionMode?: 'read_only' | 'local_execution' | 'queue_buffering';
  lastHealthCheckAt?: string; metadata: Record<string, string | number | boolean | null>;
}>;

/* 4.7U — Global Observability */
export type GlobalOperationalView = Readonly<{
  viewId: string; generatedAt: string; regionCount: number;
  nodeCount: number; organizationCount: number;
  healthSummary: Record<string, number>;
  federationLagDetected: boolean; openConflicts: number;
  metadata: Record<string, string | number | boolean | null>;
}>;

/* 4.7W — Compliance Evidence */
export type ComplianceEvidencePackage = Readonly<{
  evidenceId: string; organizationId: string; controlRef: string;
  evidenceType: string; status: 'available' | 'expired' | 'revoked';
  provenanceRef: string; signatureRef: string;
  redactedFields: readonly string[];
  validUntil?: string; metadata: Record<string, string | number | boolean | null>;
}>;

/* Error and Result */
export type FedOpsError = Readonly<{ code: string; message: string }>;
export type FedOpsResult<T = unknown> = Readonly<{
  ok: boolean; value?: T; values: readonly T[]; errors: readonly FedOpsError[];
}>;

export const createFedOpsError = (code: string, message: string): FedOpsError =>
  Object.freeze({ code, message });
