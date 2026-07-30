import { createFedOpsError, type FedOpsResult, type PolicyBundleStatus } from './federation-ops-models.js';
import type {
  CollaborationSpace, ComplianceEvidencePackage, ConflictRecord, ControlPlaneNode,
  DataResidencyRule, DelegatedRole, EdgeRuntime, Entitlement,
  FederatedAgent, FederatedEvent, FederatedProvider, GlobalOperationalView,
  KnowledgeExchangePackage, MarketplacePackage, OfflineOperation, PackageAttestation,
  PolicyBundle, Quota, RegionalControlPlane, RemoteExecutionRequest,
  RemoteExecutionResult, ReplicationCursor, SharedArtifact, SynchronizationSession,
} from './federation-ops-models.js';

const ok = <T>(value: T): FedOpsResult<T> => Object.freeze({
  ok: true, value: structuredClone(value) as T,
  values: Object.freeze([]), errors: Object.freeze([]),
});
const okList = <T>(values: readonly T[]): FedOpsResult<T> => Object.freeze({
  ok: true, values: Object.freeze(values.map((v) => structuredClone(v) as T)),
  errors: Object.freeze([]),
});
const fail = (code: string, msg: string): FedOpsResult<never> => Object.freeze({
  ok: false, values: Object.freeze([]),
  errors: Object.freeze([createFedOpsError(code, msg)]),
});
const clone = <T>(v: T): T => structuredClone(v) as T;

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
  let roles: DelegatedRole[] = [];
  let bundles: PolicyBundle[] = [];
  let nodes: ControlPlaneNode[] = [];
  let execReqs: RemoteExecutionRequest[] = [];
  let execResults: RemoteExecutionResult[] = [];
  let agents: FederatedAgent[] = [];
  let runtimes: EdgeRuntime[] = [];
  let offlineOps: OfflineOperation[] = [];
  let syncSessions: SynchronizationSession[] = [];
  let residencyRules: DataResidencyRule[] = [];
  let collabSpaces: CollaborationSpace[] = [];
  let sharedArtifacts: SharedArtifact[] = [];
  let knowledgePackages: KnowledgeExchangePackage[] = [];
  let fedProviders: FederatedProvider[] = [];
  let mktPackages: MarketplacePackage[] = [];
  let attestations: PackageAttestation[] = [];
  let entitlements: Entitlement[] = [];
  let quotas: Quota[] = [];
  let fedEvents: FederatedEvent[] = [];
  let cursors: ReplicationCursor[] = [];
  let conflicts: ConflictRecord[] = [];
  let regions: RegionalControlPlane[] = [];
  let globalViews: GlobalOperationalView[] = [];
  let complianceEvidence: ComplianceEvidencePackage[] = [];

  const service: FederationOpsService = Object.freeze({
    assignRole: (role): FedOpsResult<DelegatedRole> => {
      if (roles.some((r) => r.roleId === role.roleId)) return fail('DUPLICATE_ROLE', `Role '${role.roleId}' already exists.`);
      roles = [...roles, clone(role)];
      return ok(role);
    },
    revokeRole: (roleId): FedOpsResult<void> => {
      roles = roles.filter((r) => r.roleId !== roleId);
      return ok(void 0);
    },
    listRoles: (orgId): FedOpsResult<DelegatedRole> => okList(roles.filter((r) => r.organizationId === orgId)),

    publishPolicyBundle: (bundle): FedOpsResult<PolicyBundle> => {
      if (bundles.some((b) => b.bundleId === bundle.bundleId)) return fail('DUPLICATE_BUNDLE', `Bundle '${bundle.bundleId}' already exists.`);
      if (!bundle.signatureRef || bundle.signatureRef.length === 0) return fail('MISSING_SIGNATURE', 'Policy bundle must have a signature reference.');
      bundles = [...bundles, clone(bundle)];
      return ok(bundle);
    },
    activatePolicyBundle: (bundleId): FedOpsResult<PolicyBundle> => {
      const idx = bundles.findIndex((b) => b.bundleId === bundleId);
      if (idx === -1) return fail('POLICY_BUNDLE_NOT_FOUND', 'Bundle not found.');
      bundles[idx] = { ...bundles[idx], status: 'active' as PolicyBundleStatus };
      return ok(bundles[idx]);
    },

    registerNode: (node): FedOpsResult<ControlPlaneNode> => {
      nodes = [...nodes, clone(node)];
      return ok(node);
    },
    heartbeatNode: (nodeId, timestamp): FedOpsResult<ControlPlaneNode> => {
      const idx = nodes.findIndex((n) => n.nodeId === nodeId);
      if (idx === -1) return fail('CONTROL_PLANE_NODE_NOT_FOUND', 'Node not found.');
      nodes[idx] = { ...nodes[idx], lastHeartbeatAt: timestamp, status: 'active', version: nodes[idx].version + 1 };
      return ok(nodes[idx]);
    },

    requestRemoteExecution: (req): FedOpsResult<RemoteExecutionRequest> => {
      if (!req.signatureRef || req.signatureRef.length === 0) return fail('MISSING_SIGNATURE', 'Remote execution request must have a signature.');
      if (!req.nonce || req.nonce.length === 0) return fail('MISSING_NONCE', 'Remote execution request must have a nonce for replay protection.');
      if (execReqs.some((existing) => existing.nonce === req.nonce)) return fail('DUPLICATE_NONCE', 'Nonce already used; possible replay attack.');
      if (req.expiresAt && req.expiresAt < new Date().toISOString()) return fail('EXPIRED_REQUEST', 'Remote execution request has expired.');
      execReqs = [...execReqs, clone(req)];
      return ok(req);
    },
    recordRemoteResult: (result): FedOpsResult<RemoteExecutionResult> => {
      execResults = [...execResults, clone(result)];
      return ok(result);
    },

    registerFederatedAgent: (agent): FedOpsResult<FederatedAgent> => {
      agents = [...agents, clone(agent)];
      return ok(agent);
    },
    updateAgentStatus: (agentId, status): FedOpsResult<FederatedAgent> => {
      const idx = agents.findIndex((a) => a.agentId === agentId);
      if (idx === -1) return fail('FEDERATED_AGENT_NOT_FOUND', 'Agent not found.');
      agents[idx] = { ...agents[idx], status };
      return ok(agents[idx]);
    },

    enrollEdgeRuntime: (runtime): FedOpsResult<EdgeRuntime> => {
      runtimes = [...runtimes, clone(runtime)];
      return ok(runtime);
    },
    revokeEdgeRuntime: (runtimeId): FedOpsResult<EdgeRuntime> => {
      const idx = runtimes.findIndex((r) => r.runtimeId === runtimeId);
      if (idx === -1) return fail('EDGE_RUNTIME_NOT_FOUND', 'Runtime not found.');
      runtimes[idx] = { ...runtimes[idx], status: 'revoked' };
      return ok(runtimes[idx]);
    },

    recordOfflineOperation: (op): FedOpsResult<OfflineOperation> => {
      offlineOps = [...offlineOps, clone(op)];
      return ok(op);
    },
    startSyncSession: (session): FedOpsResult<SynchronizationSession> => {
      syncSessions = [...syncSessions, clone(session)];
      return ok(session);
    },

    defineResidencyRule: (rule): FedOpsResult<DataResidencyRule> => {
      residencyRules = [...residencyRules, clone(rule)];
      return ok(rule);
    },
    validateDataResidency: (ruleId, targetRegion): FedOpsResult<boolean> => {
      const rule = residencyRules.find((r) => r.ruleId === ruleId);
      if (!rule) return fail('DATA_RESIDENCY_RULE_NOT_FOUND', 'Rule not found.');
      return ok(rule.allowedStorageRegions.includes(targetRegion));
    },

    createCollaborationSpace: (space): FedOpsResult<CollaborationSpace> => {
      collabSpaces = [...collabSpaces, clone(space)];
      return ok(space);
    },
    shareArtifact: (artifact): FedOpsResult<SharedArtifact> => {
      sharedArtifacts = [...sharedArtifacts, clone(artifact)];
      return ok(artifact);
    },

    publishKnowledgePackage: (pkg): FedOpsResult<KnowledgeExchangePackage> => {
      knowledgePackages = [...knowledgePackages, clone(pkg)];
      return ok(pkg);
    },

    registerFederatedProvider: (provider): FedOpsResult<FederatedProvider> => {
      fedProviders = [...fedProviders, clone(provider)];
      return ok(provider);
    },

    publishMarketplacePackage: (pkg): FedOpsResult<MarketplacePackage> => {
      mktPackages = [...mktPackages, clone(pkg)];
      return ok(pkg);
    },
    installMarketplacePackage: (packageId): FedOpsResult<MarketplacePackage> => {
      const idx = mktPackages.findIndex((p) => p.packageId === packageId);
      if (idx === -1) return fail('MARKETPLACE_PACKAGE_NOT_FOUND', 'Package not found.');
      mktPackages[idx] = { ...mktPackages[idx], installed: true };
      return ok(mktPackages[idx]);
    },

    recordAttestation: (attestation): FedOpsResult<PackageAttestation> => {
      attestations = [...attestations, clone(attestation)];
      return ok(attestation);
    },
    revokeAttestation: (attestationId): FedOpsResult<PackageAttestation> => {
      const idx = attestations.findIndex((a) => a.attestationId === attestationId);
      if (idx === -1) return fail('ATTESTATION_NOT_FOUND', 'Attestation not found.');
      attestations[idx] = { ...attestations[idx], status: 'revoked' };
      return ok(attestations[idx]);
    },

    assignEntitlement: (entitlement): FedOpsResult<Entitlement> => {
      entitlements = [...entitlements, clone(entitlement)];
      return ok(entitlement);
    },
    setQuota: (quota): FedOpsResult<Quota> => {
      quotas = [...quotas, clone(quota)];
      return ok(quota);
    },
    consumeQuota: (quotaId, amount): FedOpsResult<Quota> => {
      const idx = quotas.findIndex((q) => q.quotaId === quotaId);
      if (idx === -1) return fail('QUOTA_NOT_FOUND', 'Quota not found.');
      quotas[idx] = { ...quotas[idx], currentUsage: quotas[idx].currentUsage + amount };
      return ok(quotas[idx]);
    },

    publishFederatedEvent: (event): FedOpsResult<FederatedEvent> => {
      fedEvents = [...fedEvents, clone(event)];
      return ok(event);
    },
    updateReplicationCursor: (cursor): FedOpsResult<ReplicationCursor> => {
      const idx = cursors.findIndex((c) => c.cursorId === cursor.cursorId);
      if (idx >= 0) cursors[idx] = clone(cursor);
      else cursors = [...cursors, clone(cursor)];
      return ok(cursor);
    },

    recordConflict: (conflict): FedOpsResult<ConflictRecord> => {
      conflicts = [...conflicts, clone(conflict)];
      return ok(conflict);
    },
    resolveConflict: (conflictId, method): FedOpsResult<ConflictRecord> => {
      const idx = conflicts.findIndex((c) => c.conflictId === conflictId);
      if (idx === -1) return fail('CONFLICT_NOT_FOUND', 'Conflict not found.');
      conflicts[idx] = {
        ...conflicts[idx],
        status: method === 'deterministic_merge' ? 'resolved_auto' : 'resolved_manual',
        resolutionMethod: method,
        resolvedAt: new Date().toISOString(),
      };
      return ok(conflicts[idx]);
    },

    registerRegion: (region): FedOpsResult<RegionalControlPlane> => {
      regions = [...regions, clone(region)];
      return ok(region);
    },
    failoverRegion: (regionId, targetRegionId): FedOpsResult<RegionalControlPlane> => {
      const idx = regions.findIndex((r) => r.regionId === regionId);
      if (idx === -1) return fail('REGION_NOT_FOUND', 'Region not found.');
      regions[idx] = { ...regions[idx], status: 'degraded', failoverTargetRegionId: targetRegionId };
      return ok(regions[idx]);
    },

    generateGlobalView: (view): FedOpsResult<GlobalOperationalView> => {
      globalViews = [...globalViews, clone(view)];
      return ok(view);
    },

    recordComplianceEvidence: (evidence): FedOpsResult<ComplianceEvidencePackage> => {
      complianceEvidence = [...complianceEvidence, clone(evidence)];
      return ok(evidence);
    },
  });

  return service;
};
