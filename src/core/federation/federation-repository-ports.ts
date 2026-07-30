import type { Organization, Tenant, Workspace, TrustDomain, Federation, FederationMember, FederationResult } from './federation-models.js';

export type OrganizationRepository = Readonly<{
  findById(id: string): FederationResult<Organization>;
  save(org: Organization): FederationResult<Organization>;
  list(): FederationResult<Organization>;
  findByName(name: string): FederationResult<Organization | undefined>;
}>;

export type TenantRepository = Readonly<{
  findById(id: string): FederationResult<Tenant>;
  findByOrganizationId(orgId: string): FederationResult<Tenant>;
  save(tenant: Tenant): FederationResult<Tenant>;
  delete(id: string): FederationResult<void>;
}>;

export type WorkspaceRepository = Readonly<{
  findById(id: string): FederationResult<Workspace>;
  findByTenantId(tenantId: string): FederationResult<Workspace>;
  save(workspace: Workspace): FederationResult<Workspace>;
}>;

export type TrustDomainRepository = Readonly<{
  findById(id: string): FederationResult<TrustDomain>;
  findByOrganizationId(orgId: string): FederationResult<TrustDomain>;
  save(domain: TrustDomain): FederationResult<TrustDomain>;
}>;

export type FederationRepository = Readonly<{
  findById(id: string): FederationResult<Federation>;
  save(federation: Federation): FederationResult<Federation>;
  addMember(member: FederationMember): FederationResult<FederationMember>;
  listMembers(federationId: string): FederationResult<FederationMember>;
  updateMemberStatus(memberId: string, status: FederationMember['status']): FederationResult<FederationMember>;
}>;

export type FederationUnitOfWork = Readonly<{
  organizationRepository: OrganizationRepository;
  tenantRepository: TenantRepository;
  workspaceRepository: WorkspaceRepository;
  trustDomainRepository: TrustDomainRepository;
  federationRepository: FederationRepository;
}>;
