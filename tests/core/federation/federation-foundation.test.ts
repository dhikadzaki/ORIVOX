import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createFederationService, createOrganizationId, createTenantId, createWorkspaceId } from '../../../src/core/federation/index.js';

const T0 = '2026-01-01T00:00:00.000Z';

describe('Federation Transition & Foundation (4.7A)', () => {
  it('creates organizations with lifecycle', () => {
    const svc = createFederationService();
    const org = svc.createOrganization('ACME Corp', 'admin@acme', T0);
    assert.equal(org.ok, true);
    assert.equal(org.value?.organizationId, createOrganizationId('ACME Corp'));
    assert.equal(org.value?.status, 'active');

    const dup = svc.createOrganization('ACME Corp', 'admin@acme', T0);
    assert.equal(dup.ok, false);

    const suspended = svc.updateOrganizationStatus(org.value!.organizationId, 'suspended');
    assert.equal(suspended.ok, true);
    assert.equal(suspended.value?.status, 'suspended');
  });

  it('creates tenants with organization scope', () => {
    const svc = createFederationService();
    svc.createOrganization('Org', 'owner', T0);
    const orgId = createOrganizationId('Org');

    const tenant = svc.createTenant(orgId, 'Production', 90, T0);
    assert.equal(tenant.ok, true);
    assert.equal(tenant.value?.tenantId, createTenantId(orgId, 'Production'));
    assert.equal(tenant.value?.retentionDays, 90);

    const noOrg = svc.createTenant('org.nonexistent', 'Test', 30, T0);
    assert.equal(noOrg.ok, false);

    const suspended = svc.suspendTenant(tenant.value!.tenantId);
    assert.equal(suspended.ok, true);
    assert.equal(suspended.value?.status, 'suspended');
  });

  it('creates workspaces under tenants', () => {
    const svc = createFederationService();
    svc.createOrganization('Org', 'owner', T0);
    const orgId = createOrganizationId('Org');
    svc.createTenant(orgId, 'Prod', 30, T0);
    const tenantId = createTenantId(orgId, 'Prod');

    const ws = svc.createWorkspace(tenantId, orgId, 'api-service', T0);
    assert.equal(ws.ok, true);
    assert.equal(ws.value?.workspaceId, createWorkspaceId(tenantId, 'api-service'));

    const workspaces = svc.listWorkspaces(tenantId);
    assert.equal(workspaces.values.length, 1);
  });

  it('creates trust domains and federations with members', () => {
    const svc = createFederationService();
    svc.createOrganization('Org A', 'owner.a', T0);
    svc.createOrganization('Org B', 'owner.b', T0);
    const orgA = createOrganizationId('Org A');
    const orgB = createOrganizationId('Org B');

    const td = svc.createTrustDomain(orgA, 'shared-trust', 'Ed25519', T0);
    assert.equal(td.ok, true);
    assert.equal(td.value?.signatureAlgorithm, 'Ed25519');

    const fed = svc.createFederation('cross-org-fed', td.value!.trustDomainId, 'bilateral');
    assert.equal(fed.ok, true);
    assert.equal(fed.value?.relationshipType, 'bilateral');

    svc.addFederationMember(fed.value!.federationId, orgA);
    svc.addFederationMember(fed.value!.federationId, orgB);

    const members = svc.listFederationMembers(fed.value!.federationId);
    assert.equal(members.values.length, 2);

    const revoked = svc.updateMemberStatus(members.values[0].memberId, 'revoked');
    assert.equal(revoked.value?.status, 'revoked');
  });
});
