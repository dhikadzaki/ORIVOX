import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createIsolationService, createResourceScope } from '../../../src/core/federation/index.js';

describe('Organization, Tenant & Workspace Isolation (4.7B)', () => {
  it('denies cross-tenant access by default', () => {
    const svc = createIsolationService();
    const scopeA = createResourceScope('org.1', { tenantId: 'tenant.a' });
    const scopeB = createResourceScope('org.1', { tenantId: 'tenant.b' });

    const result = svc.validateScope(scopeA, scopeB);
    assert.equal(result.ok, false);
    assert.equal(result.errors[0]?.code, 'CROSS_TENANT_ACCESS_DENIED');
  });

  it('denies cross-organization access by default', () => {
    const svc = createIsolationService();
    const scopeA = createResourceScope('org.1');
    const scopeB = createResourceScope('org.2');

    const result = svc.validateScope(scopeA, scopeB);
    assert.equal(result.ok, false);
    assert.equal(result.errors[0]?.code, 'CROSS_ORGANIZATION_ACCESS_DENIED');
  });

  it('allows same-org same-tenant access', () => {
    const svc = createIsolationService();
    const scope = createResourceScope('org.1', { tenantId: 'tenant.a' });
    const result = svc.validateScope(scope, scope);
    assert.equal(result.ok, true);
  });

  it('validates encryption scope stays within organization', () => {
    const svc = createIsolationService();
    assert.equal(svc.hasValidEncryptionScope('org.1', 'org.1'), true);
    assert.equal(svc.hasValidEncryptionScope('org.1', 'org.2'), false);
  });

  it('detects cross-tenant requirement', () => {
    const svc = createIsolationService();
    assert.equal(svc.requiresCrossTenant(createResourceScope('')), true);
    assert.equal(svc.requiresCrossTenant(createResourceScope('org.1')), false);
  });

  it('rejects empty organization scope', () => {
    const svc = createIsolationService();
    const result = svc.assertTenantAccess(createResourceScope(''));
    assert.equal(result.ok, false);
    assert.equal(result.errors[0]?.code, 'SCOPE_MISSING_ORGANIZATION');
  });
});
