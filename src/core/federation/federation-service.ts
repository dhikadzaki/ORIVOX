import {
  FEDERATION_SCHEMA_VERSION,
  createOrganizationId,
  createTenantId,
  createWorkspaceId,
  createTrustDomainId,
  createFederationId,
  createFederationMemberId,
  createFederationError,
  type Federation,
  type FederationMember,
  type FederationMemberStatus,
  type FederationResult,
  type Organization,
  type OrganizationStatus,
  type Tenant,
  type TrustDomain,
  type Workspace,
} from './federation-models.js';

const ok = <T>(value: T): FederationResult<T> => Object.freeze({
  ok: true, value: structuredClone(value) as T,
  values: Object.freeze([]), errors: Object.freeze([]),
  metadata: Object.freeze({}),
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

const clone = <T>(v: T): T => structuredClone(v) as T;

export type FederationService = Readonly<{
  createOrganization(name: string, ownerId: string, timestamp: string): FederationResult<Organization>;
  updateOrganizationStatus(orgId: string, status: OrganizationStatus): FederationResult<Organization>;
  getOrganization(orgId: string): FederationResult<Organization>;
  listOrganizations(): FederationResult<Organization>;

  createTenant(orgId: string, name: string, retentionDays: number, timestamp: string): FederationResult<Tenant>;
  suspendTenant(tenantId: string): FederationResult<Tenant>;
  deleteTenant(tenantId: string): FederationResult<void>;
  listTenants(orgId: string): FederationResult<Tenant>;

  createWorkspace(tenantId: string, orgId: string, name: string, timestamp: string): FederationResult<Workspace>;
  listWorkspaces(tenantId: string): FederationResult<Workspace>;

  createTrustDomain(orgId: string, name: string, signatureAlgorithm: string, timestamp: string): FederationResult<TrustDomain>;
  listTrustDomains(orgId: string): FederationResult<TrustDomain>;

  createFederation(name: string, trustDomainId: string, relationshipType: Federation['relationshipType']): FederationResult<Federation>;
  addFederationMember(federationId: string, orgId: string): FederationResult<FederationMember>;
  updateMemberStatus(memberId: string, status: FederationMemberStatus): FederationResult<FederationMember>;
  listFederationMembers(federationId: string): FederationResult<FederationMember>;
}>;

export const createFederationService = (): FederationService => {
  let organizations = Object.freeze([] as Organization[]);
  let tenants = Object.freeze([] as Tenant[]);
  let workspaces = Object.freeze([] as Workspace[]);
  let trustDomains = Object.freeze([] as TrustDomain[]);
  let federations = Object.freeze([] as Federation[]);
  let members = Object.freeze([] as FederationMember[]);

  const storeOrgs = (o: Organization): void => {
    organizations = Object.freeze([...organizations.filter((x) => x.organizationId !== o.organizationId), clone(o)].sort((a, b) => a.organizationId.localeCompare(b.organizationId)));
  };
  const storeTenants = (t: Tenant): void => {
    tenants = Object.freeze([...tenants.filter((x) => x.tenantId !== t.tenantId), clone(t)].sort((a, b) => a.tenantId.localeCompare(b.tenantId)));
  };

  const service: FederationService = Object.freeze({
    createOrganization: (name, ownerId, timestamp): FederationResult<Organization> => {
      const orgId = createOrganizationId(name);
      if (organizations.some((o) => o.organizationId === orgId)) return fail('ORGANIZATION_DUPLICATE', 'Organization already exists.');
      const org: Organization = Object.freeze({
        schemaVersion: FEDERATION_SCHEMA_VERSION, organizationId: orgId, name, status: 'active',
        version: 1, tenantIds: Object.freeze([]), trustDomainIds: Object.freeze([]),
        ownerId, createdAt: timestamp, updatedAt: timestamp, metadata: Object.freeze({}),
      });
      storeOrgs(org);
      return ok(org);
    },
    updateOrganizationStatus: (orgId, status): FederationResult<Organization> => {
      const idx = organizations.findIndex((o) => o.organizationId === orgId);
      if (idx === -1) return fail('ORGANIZATION_NOT_FOUND', 'Organization not found.');
      const updated: Organization = Object.freeze({ ...organizations[idx], status, version: organizations[idx].version + 1, updatedAt: new Date().toISOString(), metadata: Object.freeze({}) });
      storeOrgs(updated);
      return ok(updated);
    },
    getOrganization: (orgId): FederationResult<Organization> => {
      const org = organizations.find((o) => o.organizationId === orgId);
      if (org === undefined) return fail('ORGANIZATION_NOT_FOUND', 'Organization not found.');
      return ok(org);
    },
    listOrganizations: (): FederationResult<Organization> => okList(organizations),

    createTenant: (orgId, name, retentionDays, timestamp): FederationResult<Tenant> => {
      if (!organizations.some((o) => o.organizationId === orgId)) return fail('ORGANIZATION_NOT_FOUND', 'Organization not found.');
      const tenantId = createTenantId(orgId, name);
      if (tenants.some((t) => t.tenantId === tenantId)) return fail('TENANT_DUPLICATE', 'Tenant already exists.');
      const tenant: Tenant = Object.freeze({
        schemaVersion: FEDERATION_SCHEMA_VERSION, tenantId, organizationId: orgId, name,
        status: 'active', version: 1, workspaceIds: Object.freeze([]),
        retentionDays, createdAt: timestamp, updatedAt: timestamp, metadata: Object.freeze({}),
      });
      storeTenants(tenant);
      const org = organizations.find((o) => o.organizationId === orgId)!;
      storeOrgs(Object.freeze({ ...org, tenantIds: Object.freeze([...org.tenantIds, tenantId]) }));
      return ok(tenant);
    },
    suspendTenant: (tenantId): FederationResult<Tenant> => {
      const idx = tenants.findIndex((t) => t.tenantId === tenantId);
      if (idx === -1) return fail('TENANT_NOT_FOUND', 'Tenant not found.');
      const updated: Tenant = Object.freeze({ ...tenants[idx], status: 'suspended', version: tenants[idx].version + 1, updatedAt: new Date().toISOString(), metadata: Object.freeze({}) });
      storeTenants(updated);
      return ok(updated);
    },
    deleteTenant: (tenantId): FederationResult<void> => {
      const idx = tenants.findIndex((t) => t.tenantId === tenantId);
      if (idx === -1) return fail('TENANT_NOT_FOUND', 'Tenant not found.');
      const deleted: Tenant = Object.freeze({ ...tenants[idx], status: 'deleting', updatedAt: new Date().toISOString(), metadata: Object.freeze({}) });
      storeTenants(deleted);
      return ok(void 0);
    },
    listTenants: (orgId): FederationResult<Tenant> => okList(tenants.filter((t) => t.organizationId === orgId)),

    createWorkspace: (tenantId, orgId, name, timestamp): FederationResult<Workspace> => {
      if (!tenants.some((t) => t.tenantId === tenantId)) return fail('TENANT_NOT_FOUND', 'Tenant not found.');
      const workspaceId = createWorkspaceId(tenantId, name);
      const ws: Workspace = Object.freeze({
        schemaVersion: FEDERATION_SCHEMA_VERSION, workspaceId, tenantId, organizationId: orgId, name,
        status: 'active', version: 1, createdAt: timestamp, updatedAt: timestamp, metadata: Object.freeze({}),
      });
      workspaces = Object.freeze([...workspaces, clone(ws)].sort((a, b) => a.workspaceId.localeCompare(b.workspaceId)));
      return ok(ws);
    },
    listWorkspaces: (tenantId): FederationResult<Workspace> => okList(workspaces.filter((w) => w.tenantId === tenantId)),

    createTrustDomain: (orgId, name, signatureAlgorithm, timestamp): FederationResult<TrustDomain> => {
      const trustDomainId = createTrustDomainId(orgId, name);
      if (trustDomains.some((d) => d.trustDomainId === trustDomainId)) return fail('TRUST_DOMAIN_DUPLICATE', 'Trust domain already exists.');
      const domain: TrustDomain = Object.freeze({
        schemaVersion: FEDERATION_SCHEMA_VERSION, trustDomainId, organizationId: orgId, name,
        status: 'active', version: 1, memberOrganizationIds: Object.freeze([]),
        policyBundleIds: Object.freeze([]), signatureAlgorithm,
        createdAt: timestamp, updatedAt: timestamp, metadata: Object.freeze({}),
      });
      trustDomains = Object.freeze([...trustDomains, clone(domain)].sort((a, b) => a.trustDomainId.localeCompare(b.trustDomainId)));
      return ok(domain);
    },
    listTrustDomains: (orgId): FederationResult<TrustDomain> => okList(trustDomains.filter((d) => d.organizationId === orgId)),

    createFederation: (name, trustDomainId, relationshipType): FederationResult<Federation> => {
      const federationId = createFederationId(name);
      const fed: Federation = Object.freeze({
        schemaVersion: FEDERATION_SCHEMA_VERSION, federationId, name, relationshipType,
        status: 'active', version: 1, trustDomainId,
        memberOrganizations: Object.freeze([]), nodeIds: Object.freeze([]),
        createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), metadata: Object.freeze({}),
      });
      federations = Object.freeze([...federations, clone(fed)].sort((a, b) => a.federationId.localeCompare(b.federationId)));
      return ok(fed);
    },
    addFederationMember: (federationId, orgId): FederationResult<FederationMember> => {
      const memberId = createFederationMemberId(federationId, orgId);
      const now = new Date().toISOString();
      const member: FederationMember = Object.freeze({
        memberId, federationId, organizationId: orgId, status: 'active', joinedAt: now, metadata: Object.freeze({}),
      });
      members = Object.freeze([...members, clone(member)].sort((a, b) => a.memberId.localeCompare(b.memberId)));
      return ok(member);
    },
    updateMemberStatus: (memberId, status): FederationResult<FederationMember> => {
      const idx = members.findIndex((m) => m.memberId === memberId);
      if (idx === -1) return fail('FEDERATION_MEMBER_NOT_FOUND', 'Member not found.');
      const updated: FederationMember = Object.freeze({ ...members[idx], status, metadata: Object.freeze({}) });
      members = Object.freeze(members.map((m, i) => i === idx ? updated : m));
      return ok(updated);
    },
    listFederationMembers: (federationId): FederationResult<FederationMember> =>
      okList(members.filter((m) => m.federationId === federationId)),
  });

  return service;
};
