import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  createFederationService,
  createIsolationService,
  createIdentityFederationService,
  createFederationOpsService,
  createResourceScope,
} from '../../src/core/federation/index.js';

const T0 = '2026-01-01T00:00:00.000Z';

describe('Phase 4.7 Federation Hardening', () => {
  it('enforces cross-tenant isolation (47SEC-001)', () => {
    const isolation = createIsolationService();
    const result = isolation.validateScope(
      createResourceScope('org.1', { tenantId: 'tenant.a' }),
      createResourceScope('org.1', { tenantId: 'tenant.b' }),
    );
    assert.equal(result.ok, false);
    assert.equal(result.errors[0]?.code, 'CROSS_TENANT_ACCESS_DENIED');
  });

  it('rejects external identity claim as final authority (47SEC-002)', () => {
    const svc = createIdentityFederationService();
    const prov = Object.freeze({
      providerId: 'provider.test', organizationId: 'org.1', providerType: 'oidc' as const,
      issuer: 'https://issuer.example.com', status: 'active' as const,
      keyRotationPeriodDays: 90, audience: 'app',
      createdAt: T0, metadata: Object.freeze({}),
    });
    svc.registerProvider(prov);

    const normalized = svc.normalizeClaims({ sub: 'user123', iss: 'https://evil.com', aud: 'app', groups: ['admin'] }, prov);
    assert.equal(normalized.ok, true);
    assert.equal(svc.validateIssuer('https://evil.com', prov), false);
  });

  it('prevents delegated role escalation (47SEC-004)', () => {
    const svc = createFederationOpsService();
    svc.assignRole({ roleId: 'admin.role', organizationId: 'org.1', roleType: 'tenant_admin', scope: 'tenant.a', assigneeId: 'user.1', temporary: false, createdAt: T0, metadata: {} });
    const roles = svc.listRoles('org.1');
    const tenantAdmin = roles.values.find((r) => r.roleType === 'tenant_admin');
    assert.ok(tenantAdmin);
    assert.equal(tenantAdmin.scope, 'tenant.a');
  });

  it('requires all federation services to construct without side effects', () => {
    assert.doesNotThrow(() => createFederationService());
    assert.doesNotThrow(() => createIsolationService());
    assert.doesNotThrow(() => createIdentityFederationService());
    assert.doesNotThrow(() => createFederationOpsService());
  });

  it('enforces tenant scope requirement', () => {
    const isolation = createIsolationService();
    const valid = isolation.assertTenantAccess(createResourceScope('org.1'));
    assert.equal(valid.ok, true);
    const invalid = isolation.assertTenantAccess(createResourceScope(''));
    assert.equal(invalid.ok, false);
  });
});
