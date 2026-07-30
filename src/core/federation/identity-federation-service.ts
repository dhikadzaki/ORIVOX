import { createFederationError, type FederationResult } from './federation-models.js';

export type IdentityProviderType = 'oidc' | 'saml' | 'ldap' | 'custom';
export type IdentityProviderStatus = 'active' | 'rotating' | 'outage' | 'revoked';
export type AssuranceLevel = 'low' | 'medium' | 'high' | 'highest';
export type IdentityStatus = 'active' | 'suspended' | 'revoked';

export type IdentityProvider = Readonly<{
  providerId: string;
  organizationId: string;
  providerType: IdentityProviderType;
  issuer: string;
  status: IdentityProviderStatus;
  jwksUri?: string;
  keyRotationPeriodDays: number;
  lastKeyRotatedAt?: string;
  audience: string;
  createdAt: string;
  metadata: Record<string, string | number | boolean | null>;
}>;

export type FederatedIdentity = Readonly<{
  identityId: string;
  organizationId: string;
  tenantId?: string;
  providerId: string;
  externalSubject: string;
  localUserId: string;
  status: IdentityStatus;
  assuranceLevel: AssuranceLevel;
  lastAuthenticatedAt?: string;
  linkedAt: string;
  metadata: Record<string, string | number | boolean | null>;
}>;

export type NormalizedClaims = Readonly<{
  subject: string;
  issuer: string;
  audience: string;
  email?: string;
  name?: string;
  groups: readonly string[];
  expiration: string;
  authenticatedAt: string;
}>;

const ok = <T>(value: T): FederationResult<T> => Object.freeze({
  ok: true, value: structuredClone(value) as T,
  values: Object.freeze([]), errors: Object.freeze([]), metadata: Object.freeze({}),
});

const okList = <T>(values: readonly T[]): FederationResult<T> => Object.freeze({
  ok: true, values: Object.freeze(values.map((v) => structuredClone(v) as T)),
  errors: Object.freeze([]), metadata: Object.freeze({}),
});

const fail = (code: string, msg: string): FederationResult<never> => Object.freeze({
  ok: false, values: Object.freeze([]),
  errors: Object.freeze([createFederationError(code, msg)]),
  metadata: Object.freeze({}),
});

export type IdentityFederationService = Readonly<{
  registerProvider(provider: IdentityProvider): FederationResult<IdentityProvider>;
  getProvider(providerId: string): FederationResult<IdentityProvider>;

  linkIdentity(orgId: string, providerId: string, externalSubject: string, localUserId: string, assuranceLevel: AssuranceLevel): FederationResult<FederatedIdentity>;
  unlinkIdentity(identityId: string): FederationResult<void>;
  getIdentity(identityId: string): FederationResult<FederatedIdentity>;

  normalizeClaims(claims: Record<string, unknown>, provider: IdentityProvider): FederationResult<NormalizedClaims>;
  validateIssuer(issuer: string, provider: IdentityProvider): boolean;
  validateAudience(audience: string, provider: IdentityProvider): boolean;
  validateFreshness(expiration: string, maxAgeMs: number): boolean;

  listProviders(orgId: string): FederationResult<IdentityProvider>;
  listIdentities(localUserId: string): FederationResult<FederatedIdentity>;
}>;

const sanitizeId = (s: string): string => s.trim().toLowerCase().replace(/[^a-z0-9]+/gu, '.');

export const createIdentityFederationService = (): IdentityFederationService => {
  let providers = Object.freeze([] as IdentityProvider[]);
  let identities = Object.freeze([] as FederatedIdentity[]);

  const service: IdentityFederationService = Object.freeze({
    registerProvider: (provider): FederationResult<IdentityProvider> => {
      if (providers.some((p) => p.providerId === provider.providerId)) return fail('IDENTITY_PROVIDER_DUPLICATE', 'Provider already registered.');
      providers = Object.freeze([...providers, structuredClone(provider) as IdentityProvider].sort((a, b) => a.providerId.localeCompare(b.providerId)));
      return ok(provider);
    },
    getProvider: (providerId): FederationResult<IdentityProvider> => {
      const p = providers.find((x) => x.providerId === providerId);
      if (p === undefined) return fail('IDENTITY_PROVIDER_NOT_FOUND', 'Provider not found.');
      return ok(p);
    },
    linkIdentity: (orgId, providerId, externalSubject, localUserId, assuranceLevel): FederationResult<FederatedIdentity> => {
      if (!providers.some((p) => p.providerId === providerId)) return fail('IDENTITY_PROVIDER_NOT_FOUND', 'Provider not found.');
      const identityId = `fedid.${sanitizeId(orgId)}.${sanitizeId(providerId)}.${sanitizeId(externalSubject)}`;
      if (identities.some((i) => i.identityId === identityId)) return fail('FEDERATED_IDENTITY_DUPLICATE', 'Identity already linked.');
      const identity: FederatedIdentity = Object.freeze({
        identityId, organizationId: orgId, providerId, externalSubject, localUserId,
        status: 'active', assuranceLevel, linkedAt: new Date().toISOString(), metadata: Object.freeze({}),
      });
      identities = Object.freeze([...identities, structuredClone(identity) as FederatedIdentity].sort((a, b) => a.identityId.localeCompare(b.identityId)));
      return ok(identity);
    },
    unlinkIdentity: (identityId): FederationResult<void> => {
      const idx = identities.findIndex((i) => i.identityId === identityId);
      if (idx === -1) return fail('FEDERATED_IDENTITY_NOT_FOUND', 'Identity not found.');
      identities = Object.freeze(identities.filter((i) => i.identityId !== identityId));
      return ok(void 0);
    },
    getIdentity: (identityId): FederationResult<FederatedIdentity> => {
      const i = identities.find((x) => x.identityId === identityId);
      if (i === undefined) return fail('FEDERATED_IDENTITY_NOT_FOUND', 'Identity not found.');
      return ok(i);
    },
    normalizeClaims: (claims, provider): FederationResult<NormalizedClaims> => {
      const sub = String(claims.sub ?? claims.name_id ?? '');
      if (sub.trim().length === 0) return fail('CLAIM_SUBJECT_MISSING', 'Subject claim is required.');
      const normalized: NormalizedClaims = Object.freeze({
        subject: sub,
        issuer: String(claims.iss ?? claims.issuer ?? provider.issuer),
        audience: String(claims.aud ?? claims.audience ?? provider.audience),
        email: claims.email ? String(claims.email) : undefined,
        name: claims.name ? String(claims.name) : undefined,
        groups: Object.freeze(Array.isArray(claims.groups) ? claims.groups.map(String) : []),
        expiration: String(claims.exp ?? claims.expiration ?? ''),
        authenticatedAt: new Date().toISOString(),
      });
      return ok(normalized);
    },
    validateIssuer: (issuer, provider): boolean => issuer === provider.issuer,
    validateAudience: (audience, provider): boolean => audience === provider.audience,
    validateFreshness: (expiration, maxAgeMs): boolean => {
      const exp = Date.parse(expiration);
      if (!Number.isFinite(exp)) return false;
      return Date.now() - exp < maxAgeMs;
    },
    listProviders: (orgId): FederationResult<IdentityProvider> => okList(providers.filter((p) => p.organizationId === orgId)),
    listIdentities: (localUserId): FederationResult<FederatedIdentity> => okList(identities.filter((i) => i.localUserId === localUserId)),
  });

  return service;
};
