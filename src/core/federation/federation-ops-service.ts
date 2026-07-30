import type {
  DelegatedRole, PolicyBundle, ControlPlaneNode, RemoteExecutionRequest,
  RemoteExecutionResult, FederatedAgent, EdgeRuntime, OfflineOperation,
  SynchronizationSession, DataResidencyRule, CollaborationSpace, SharedArtifact,
  KnowledgeExchangePackage, FederatedProvider, MarketplacePackage, PackageAttestation,
  Entitlement, Quota, FederatedEvent, ReplicationCursor, ConflictRecord,
  RegionalControlPlane, GlobalOperationalView, ComplianceEvidencePackage,
} from './federation-ops-models.js';

import type { FedOpsResult } from './federation-ops-models.js';
import { createRolesService } from './ops/ops-roles.js';
import { createExecutionService } from './ops/ops-execution.js';
import { createCollaborationService } from './ops/ops-collaboration.js';
import { createGovernanceService } from './ops/ops-governance.js';
import { createInfraService } from './ops/ops-infra.js';



export type FederationOpsService = Readonly<{
  assignRole(role: DelegatedRole): FedOpsResult<DelegatedRole>;
  revokeRole(roleId: string): FedOpsResult<void>;
  listRoles(orgId: string): FedOpsResult<DelegatedRole>;
  publishPolicyBundle(bundle: PolicyBundle): FedOpsResult<PolicyBundle>;
  activatePolicyBundle(bundleId: string): FedOpsResult<PolicyBundle>;
  registerNode(node: ControlPlaneNode): FedOpsResult<ControlPlaneNode>;
  heartbeatNode(nodeId: string, timestamp: string): FedOpsResult<ControlPlaneNode>;
  requestRemoteExecution(req: RemoteExecutionRequest): FedOpsResult<RemoteExecutionRequest>;
  recordRemoteResult(result: RemoteExecutionResult): FedOpsResult<RemoteExecutionResult>;
  registerFederatedAgent(agent: FederatedAgent): FedOpsResult<FederatedAgent>;
  updateAgentStatus(agentId: string, status: FederatedAgent['status']): FedOpsResult<FederatedAgent>;
  enrollEdgeRuntime(runtime: EdgeRuntime): FedOpsResult<EdgeRuntime>;
  revokeEdgeRuntime(runtimeId: string): FedOpsResult<EdgeRuntime>;
  recordOfflineOperation(op: OfflineOperation): FedOpsResult<OfflineOperation>;
  startSyncSession(session: SynchronizationSession): FedOpsResult<SynchronizationSession>;
  defineResidencyRule(rule: DataResidencyRule): FedOpsResult<DataResidencyRule>;
  validateDataResidency(ruleId: string, targetRegion: string): FedOpsResult<boolean>;
  createCollaborationSpace(space: CollaborationSpace): FedOpsResult<CollaborationSpace>;
  shareArtifact(artifact: SharedArtifact): FedOpsResult<SharedArtifact>;
  publishKnowledgePackage(pkg: KnowledgeExchangePackage): FedOpsResult<KnowledgeExchangePackage>;
  registerFederatedProvider(provider: FederatedProvider): FedOpsResult<FederatedProvider>;
  publishMarketplacePackage(pkg: MarketplacePackage): FedOpsResult<MarketplacePackage>;
  installMarketplacePackage(packageId: string): FedOpsResult<MarketplacePackage>;
  recordAttestation(attestation: PackageAttestation): FedOpsResult<PackageAttestation>;
  revokeAttestation(attestationId: string): FedOpsResult<PackageAttestation>;
  assignEntitlement(entitlement: Entitlement): FedOpsResult<Entitlement>;
  setQuota(quota: Quota): FedOpsResult<Quota>;
  consumeQuota(quotaId: string, amount: number): FedOpsResult<Quota>;
  publishFederatedEvent(event: FederatedEvent): FedOpsResult<FederatedEvent>;
  updateReplicationCursor(cursor: ReplicationCursor): FedOpsResult<ReplicationCursor>;
  recordConflict(conflict: ConflictRecord): FedOpsResult<ConflictRecord>;
  resolveConflict(conflictId: string, method: ConflictRecord['resolutionMethod']): FedOpsResult<ConflictRecord>;
  registerRegion(region: RegionalControlPlane): FedOpsResult<RegionalControlPlane>;
  failoverRegion(regionId: string, targetRegionId: string): FedOpsResult<RegionalControlPlane>;
  generateGlobalView(view: GlobalOperationalView): FedOpsResult<GlobalOperationalView>;
  recordComplianceEvidence(evidence: ComplianceEvidencePackage): FedOpsResult<ComplianceEvidencePackage>;
}>;

export const createFederationOpsService = (): FederationOpsService => {
  const rolesSvc = createRolesService();
  const execSvc = createExecutionService();
  const collabSvc = createCollaborationService();
  const govSvc = createGovernanceService();
  const infraSvc = createInfraService();

  return Object.freeze({
    // Roles & Policy (4.7D-4.7E)
    assignRole: (r) => rolesSvc.assignRole(r),
    revokeRole: (id) => rolesSvc.revokeRole(id),
    listRoles: (org) => rolesSvc.listRoles(org),
    publishPolicyBundle: (b) => rolesSvc.publishPolicyBundle(b),
    activatePolicyBundle: (id) => rolesSvc.activatePolicyBundle(id),

    // Execution (4.7F-4.7I)
    registerNode: (n) => execSvc.registerNode(n),
    heartbeatNode: (id, ts) => execSvc.heartbeatNode(id, ts),
    requestRemoteExecution: (r) => execSvc.requestRemoteExecution(r),
    recordRemoteResult: (r) => execSvc.recordRemoteResult(r),
    registerFederatedAgent: (a) => execSvc.registerFederatedAgent(a),
    updateAgentStatus: (id, s) => execSvc.updateAgentStatus(id, s),
    enrollEdgeRuntime: (r) => execSvc.enrollEdgeRuntime(r),
    revokeEdgeRuntime: (id) => execSvc.revokeEdgeRuntime(id),

    // Collaboration & Marketplace (4.7L-4.7P)
    createCollaborationSpace: (s) => collabSvc.createCollaborationSpace(s),
    shareArtifact: (a) => collabSvc.shareArtifact(a),
    publishKnowledgePackage: (p) => collabSvc.publishKnowledgePackage(p),
    registerFederatedProvider: (p) => collabSvc.registerFederatedProvider(p),
    publishMarketplacePackage: (p) => collabSvc.publishMarketplacePackage(p),
    installMarketplacePackage: (id) => collabSvc.installMarketplacePackage(id),
    recordAttestation: (a) => collabSvc.recordAttestation(a),
    revokeAttestation: (id) => collabSvc.revokeAttestation(id),

    // Governance (4.7J-4.7K, 4.7Q, 4.7U-4.7W)
    recordOfflineOperation: (o) => govSvc.recordOfflineOperation(o),
    startSyncSession: (s) => govSvc.startSyncSession(s),
    defineResidencyRule: (r) => govSvc.defineResidencyRule(r),
    validateDataResidency: (id, reg) => govSvc.validateDataResidency(id, reg),
    assignEntitlement: (e) => govSvc.assignEntitlement(e),
    setQuota: (q) => govSvc.setQuota(q),
    consumeQuota: (id, amt) => govSvc.consumeQuota(id, amt),
    generateGlobalView: (v) => govSvc.generateGlobalView(v),
    recordComplianceEvidence: (e) => govSvc.recordComplianceEvidence(e),

    // Infrastructure (4.7R-4.7T)
    publishFederatedEvent: (e) => infraSvc.publishFederatedEvent(e),
    updateReplicationCursor: (c) => infraSvc.updateReplicationCursor(c),
    recordConflict: (c) => infraSvc.recordConflict(c),
    resolveConflict: (id, m) => infraSvc.resolveConflict(id, m),
    registerRegion: (r) => infraSvc.registerRegion(r),
    failoverRegion: (id, target) => infraSvc.failoverRegion(id, target),
  });
};
