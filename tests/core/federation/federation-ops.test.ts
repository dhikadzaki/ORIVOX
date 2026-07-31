import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createFederationOpsService } from '../../../src/core/federation/index.js';

const T0 = '2026-01-01T00:00:00.000Z';

describe('Federation Operations (4.7D-4.7W)', () => {
  it('registers and manages federated providers (4.7N)', () => {
    const svc = createFederationOpsService();
    const provider = svc.registerFederatedProvider({
      providerId: 'fp.1', organizationId: 'org.1', providerType: 'openai',
      modelLocality: 'regional' as const, dataResidency: 'us-east',
      trustLevel: 'organization' as const, status: 'active' as const,
      usageAccountingRef: 'acct.1',
      createdAt: T0, metadata: {},
    });
    assert.ok(provider.ok);
    assert.equal(provider.value?.providerId, 'fp.1');
  });


  it('manages delegated roles (4.7D)', () => {
    const svc = createFederationOpsService();
    svc.assignRole({ roleId: 'role.1', organizationId: 'org.1', roleType: 'org_admin', scope: 'org.1', assigneeId: 'user.1', temporary: false, createdAt: T0, metadata: {} });
    svc.assignRole({ roleId: 'role.2', organizationId: 'org.1', roleType: 'tenant_admin', scope: 'tenant.a', assigneeId: 'user.2', temporary: false, createdAt: T0, metadata: {} });
    assert.equal(svc.listRoles('org.1').values.length, 2);
    svc.revokeRole('role.1');
    assert.equal(svc.listRoles('org.1').values.length, 1);
  });

  it('manages policy bundles (4.7E)', () => {
    const svc = createFederationOpsService();
    svc.publishPolicyBundle({ bundleId: 'bundle.1', organizationId: 'org.1', version: 1, status: 'draft', authorityOrgId: 'org.1', policyIds: ['policy.1'], precedence: 10, createdAt: T0, signatureRef: 'sig.1', metadata: {} });
    const activated = svc.activatePolicyBundle('bundle.1');
    assert.equal(activated.ok, true);
    assert.equal(activated.value?.status, 'active');
  });

  it('manages control plane nodes (4.7F)', () => {
    const svc = createFederationOpsService();
    svc.registerNode({ nodeId: 'node.1', organizationId: 'org.1', regionId: 'us-east', status: 'active', capabilities: ['durable-execution'], version: 1, createdAt: T0, metadata: {} });
    const heartbeated = svc.heartbeatNode('node.1', T0);
    assert.equal(heartbeated.ok, true);
    assert.equal(heartbeated.value?.status, 'active');
  });

  it('manages remote execution (4.7G)', () => {
    const svc = createFederationOpsService();
    svc.requestRemoteExecution({ requestId: 'req.1', sourceNodeId: 'node.a', targetNodeId: 'node.b', capabilityId: 'deploy', scope: 'org.1', nonce: 'n1', signatureRef: 'sig.req.1', signedAt: T0, expiresAt: '2126-01-01T00:00:00.000Z', metadata: {} });
    svc.recordRemoteResult({ requestId: 'req.1', status: 'success', outputSummary: 'OK', completedAt: T0, metadata: {} });
  });

  it('manages federated agents (4.7H)', () => {
    const svc = createFederationOpsService();
    svc.registerFederatedAgent({ agentId: 'agent.1', homeOrgId: 'org.1', executionOrgId: 'org.2', status: 'idle', maxFederationDepth: 3, createdAt: T0, metadata: {} });
    const updated = svc.updateAgentStatus('agent.1', 'busy');
    assert.equal(updated.value?.status, 'busy');
  });

  it('manages edge runtimes and offline ops (4.7I-4.7J)', () => {
    const svc = createFederationOpsService();
    svc.enrollEdgeRuntime({ runtimeId: 'edge.1', organizationId: 'org.1', deviceId: 'dev.1', runtimeClass: 'edge', status: 'enrolled', maxStorageMb: 1000, maxMemoryMb: 512, createdAt: T0, metadata: {} });
    svc.revokeEdgeRuntime('edge.1');
    svc.recordOfflineOperation({ operationId: 'off.1', runtimeId: 'edge.1', deviceId: 'dev.1', executedAt: T0, permissionExpiresAt: T0, localSequence: 1, action: 'read', status: 'pending_sync', metadata: {} });
    svc.startSyncSession({ sessionId: 'sync.1', runtimeId: 'edge.1', startedAt: T0, eventsSynced: 0, conflictsDetected: 0, status: 'in_progress', metadata: {} });
  });

  it('manages data residency, collaboration, knowledge (4.7K-4.7M)', () => {
    const svc = createFederationOpsService();
    svc.defineResidencyRule({ ruleId: 'rule.1', organizationId: 'org.1', dataCategory: 'pii', allowedStorageRegions: ['us-east'], allowedProcessingRegions: ['us-east'], crossRegionTransferAllowed: false, requiresApproval: true, createdAt: T0, metadata: {} });
    const valid = svc.validateDataResidency('rule.1', 'us-east');
    assert.equal(valid.ok, true);
    assert.equal(valid.value, true);
    svc.createCollaborationSpace({ spaceId: 'space.1', ownerOrgId: 'org.1', name: 'Joint Project', memberOrgIds: ['org.2'], status: 'active', purpose: 'Joint development', purposeLimited: true, createdAt: T0, metadata: {} });
    svc.shareArtifact({ artifactId: 'art.1', spaceId: 'space.1', ownerOrgId: 'org.1', artifactType: 'blueprint', fieldRedactions: ['secret'], viewOrgIds: ['org.2'], editOrgIds: [], reshareProhibited: true, createdAt: T0, metadata: {} });
    svc.publishKnowledgePackage({ packageId: 'kp.1', publisherOrgId: 'org.1', consumerOrgId: 'org.2', knowledgeType: 'architecture', verificationStatus: 'pending', evidenceRefs: [], licenseRef: 'MIT', compatibleVersionRanges: ['1.x'], publishedAt: T0, metadata: {} });
  });

  it('manages marketplace and attestations (4.7O-4.7P)', () => {
    const svc = createFederationOpsService();
    svc.publishMarketplacePackage({ packageId: 'pkg.1', publisherOrgId: 'org.1', packageType: 'extension', name: 'my-ext', version: '1.0.0', dependencies: [], permissions: ['fs.read'], riskLevel: 'low', scanStatus: 'pending', installed: false, createdAt: T0, metadata: {} });
    svc.installMarketplacePackage('pkg.1');
    svc.recordAttestation({ attestationId: 'att.1', packageId: 'pkg.1', publisherOrgId: 'org.1', attestationType: 'source', checksum: 'abc123', signatureRef: 'sig.1', status: 'valid', createdAt: T0, metadata: {} });
    svc.revokeAttestation('att.1');
  });

  it('manages entitlements and quotas (4.7Q)', () => {
    const svc = createFederationOpsService();
    svc.assignEntitlement({ entitlementId: 'ent.1', organizationId: 'org.1', type: 'feature', featureRef: 'advanced-analytics', capabilityRef: 'analytics.run', status: 'active', createdAt: T0, metadata: {} });
    svc.setQuota({ quotaId: 'q.1', organizationId: 'org.1', resourceType: 'execution', hardLimit: 1000, softLimit: 800, currentUsage: 0, periodStart: T0, periodEnd: T0, metadata: {} });
    const consumed = svc.consumeQuota('q.1', 50);
    assert.equal(consumed.value?.currentUsage, 50);
  });

  it('manages events, conflicts, regions (4.7R-4.7T)', () => {
    const svc = createFederationOpsService();
    svc.publishFederatedEvent({ eventId: 'evt.1', originNodeId: 'node.1', originSequence: 1, eventType: 'deployment', scope: 'org.1', targetNodes: ['node.2'], payloadSummary: 'deploy', createdAt: T0, metadata: {} });
    svc.updateReplicationCursor({ cursorId: 'cur.1', sourceNodeId: 'node.1', targetNodeId: 'node.2', lastSequence: 1, lastEventId: 'evt.1', lag: 0, updatedAt: T0, metadata: {} });
    svc.recordConflict({ conflictId: 'conf.1', resourceType: 'policy', resourceId: 'policy.1', versionA: 1, versionB: 2, originNodeIdA: 'node.a', originNodeIdB: 'node.b', conflictType: 'concurrent_update', status: 'open', metadata: {} });
    svc.resolveConflict('conf.1', 'deterministic_merge');
    svc.registerRegion({ regionId: 'us-east', organizationId: 'org.1', status: 'active', failoverEligible: true, recoveryObjectiveSeconds: 300, metadata: {} });
    svc.failoverRegion('us-east', 'us-west');
  });

  it('generates global view and compliance evidence (4.7U-4.7W)', () => {
    const svc = createFederationOpsService();
    svc.generateGlobalView({ viewId: 'gv.1', generatedAt: T0, regionCount: 2, nodeCount: 5, organizationCount: 3, healthSummary: { healthy: 4, degraded: 1 }, federationLagDetected: false, openConflicts: 0, metadata: {} });
    svc.recordComplianceEvidence({ evidenceId: 'ce.1', organizationId: 'org.1', controlRef: 'SOC2-CC1', evidenceType: 'audit_log', status: 'available', provenanceRef: 'prov.1', signatureRef: 'sig.1', redactedFields: ['user.email'], metadata: {} });
  });
});
