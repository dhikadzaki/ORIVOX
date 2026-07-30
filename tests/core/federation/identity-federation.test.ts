import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createIdentityFederationService } from '../../../src/core/federation/index.js';

const provider = (id: string, issuer: string, audience: string) => Object.freeze({
  providerId: id, organizationId: 'org.1', providerType: 'oidc' as const,
  issuer, status: 'active' as const,
  keyRotationPeriodDays: 90, audience,
  createdAt: new Date().toISOString(), metadata: Object.freeze({}),
});

describe('Identity Federation & Trusted Authentication (4.7C)', () => {
  it('registers and retrieves identity providers', () => {
    const svc = createIdentityFederationService();
    const reg = svc.registerProvider(provider('provider.okta', 'https://okta.example.com', 'orivox-app'));
    assert.equal(reg.ok, true);

    const dup = svc.registerProvider(provider('provider.okta', 'https://okta.example.com', 'orivox-app'));
    assert.equal(dup.ok, false);

    const read = svc.getProvider('provider.okta');
    assert.equal(read.ok, true);
    assert.equal(read.value?.issuer, 'https://okta.example.com');
  });

  it('links and unlinks federated identities', () => {
    const svc = createIdentityFederationService();
    svc.registerProvider(provider('provider.google', 'https://accounts.google.com', 'orivox'));

    const linked = svc.linkIdentity('org.1', 'provider.google', 'user@example.com', 'local-user-1', 'high');
    assert.equal(linked.ok, true);
    assert.equal(linked.value?.externalSubject, 'user@example.com');

    const dup = svc.linkIdentity('org.1', 'provider.google', 'user@example.com', 'local-user-2', 'high');
    assert.equal(dup.ok, false);

    const identities = svc.listIdentities('local-user-1');
    assert.equal(identities.values.length, 1);

    svc.unlinkIdentity(linked.value!.identityId);
    assert.equal(svc.listIdentities('local-user-1').values.length, 0);
  });

  it('normalizes and validates claims', () => {
    const svc = createIdentityFederationService();
    const prov = provider('provider.test', 'https://test.issuer', 'my-app');
    svc.registerProvider(prov);

    const normalized = svc.normalizeClaims({
      sub: 'user123', iss: 'https://test.issuer', aud: 'my-app',
      email: 'user@test.com', groups: ['admin', 'dev'],
    }, prov);
    assert.equal(normalized.ok, true);
    assert.equal(normalized.value?.subject, 'user123');
    assert.equal(normalized.value?.groups.length, 2);

    assert.equal(svc.validateIssuer('https://test.issuer', prov), true);
    assert.equal(svc.validateIssuer('https://evil.issuer', prov), false);
    assert.equal(svc.validateAudience('my-app', prov), true);
    assert.equal(svc.validateAudience('other-app', prov), false);

    const future = new Date(Date.now() + 3600000).toISOString();
    assert.equal(svc.validateFreshness(future, 7200000), true);
  });
});
