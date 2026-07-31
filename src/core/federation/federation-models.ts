export const FEDERATION_SCHEMA_VERSION = '1.0';

export type OrganizationStatus = 'active' | 'suspended' | 'archived';
export type TenantStatus = 'active' | 'suspended' | 'archived' | 'deleting';
export type WorkspaceStatus = 'active' | 'archived';
export type TrustDomainStatus = 'active' | 'suspended' | 'revoked';
export type FederationMemberStatus = 'pending' | 'active' | 'suspended' | 'revoked';
export type FederationRelationshipType = 'bilateral' | 'hub_spoke' | 'mesh';

export const ORGANIZATION_STATUSES = Object.freeze(['active', 'suspended', 'archived'] as const);
export const TENANT_STATUSES = Object.freeze(['active', 'suspended', 'archived', 'deleting'] as const);
export const WORKSPACE_STATUSES = Object.freeze(['active', 'archived'] as const);
export const TRUST_DOMAIN_STATUSES = Object.freeze(['active', 'suspended', 'revoked'] as const);
export const FEDERATION_MEMBER_STATUSES = Object.freeze(['pending', 'active', 'suspended', 'revoked'] as const);

export type ResourceScope = Readonly<{
  organizationId: string;
  tenantId?: string;
  workspaceId?: string;
  environmentId?: string;
  regionId?: string;
}>;

export type Organization = Readonly<{
  schemaVersion: typeof FEDERATION_SCHEMA_VERSION;
  organizationId: string;
  name: string;
  status: OrganizationStatus;
  version: number;
  tenantIds: readonly string[];
  trustDomainIds: readonly string[];
  ownerId: string;
  createdAt: string;
  updatedAt: string;
  metadata: Record<string, string | number | boolean | null>;
}>;

export type Tenant = Readonly<{
  schemaVersion: typeof FEDERATION_SCHEMA_VERSION;
  tenantId: string;
  organizationId: string;
  name: string;
  status: TenantStatus;
  version: number;
  workspaceIds: readonly string[];
  encryptionKeyRef?: string;
  retentionDays: number;
  createdAt: string;
  updatedAt: string;
  metadata: Record<string, string | number | boolean | null>;
}>;

export type Workspace = Readonly<{
  schemaVersion: typeof FEDERATION_SCHEMA_VERSION;
  workspaceId: string;
  tenantId: string;
  organizationId: string;
  name: string;
  status: WorkspaceStatus;
  version: number;
  environmentId?: string;
  regionId?: string;
  createdAt: string;
  updatedAt: string;
  metadata: Record<string, string | number | boolean | null>;
}>;

export type TrustDomain = Readonly<{
  schemaVersion: typeof FEDERATION_SCHEMA_VERSION;
  trustDomainId: string;
  organizationId: string;
  name: string;
  status: TrustDomainStatus;
  version: number;
  memberOrganizationIds: readonly string[];
  policyBundleIds: readonly string[];
  signatureAlgorithm: string;
  createdAt: string;
  updatedAt: string;
  metadata: Record<string, string | number | boolean | null>;
}>;

export type Federation = Readonly<{
  schemaVersion: typeof FEDERATION_SCHEMA_VERSION;
  federationId: string;
  name: string;
  relationshipType: FederationRelationshipType;
  status: FederationMemberStatus;
  version: number;
  trustDomainId: string;
  memberOrganizations: readonly string[];
  nodeIds: readonly string[];
  createdAt: string;
  updatedAt: string;
  metadata: Record<string, string | number | boolean | null>;
}>;

export type FederationMember = Readonly<{
  memberId: string;
  federationId: string;
  organizationId: string;
  nodeId?: string;
  status: FederationMemberStatus;
  attestedAt?: string;
  joinedAt: string;
  metadata: Record<string, string | number | boolean | null>;
}>;

export type FederationError = Readonly<{
  code: string;
  message: string;
  metadata: Record<string, string | number | boolean | null>;
}>;

export type FederationResult<TValue = Organization> = Readonly<{
  ok: boolean;
  value?: TValue;
  values: readonly TValue[];
  errors: readonly FederationError[];
  metadata: Record<string, string | number | boolean | null>;
}>;

export const createFederationError = (code: string, message: string): FederationError =>
  Object.freeze({ code, message, metadata: Object.freeze({}) });

const sanitizeSegment = (value: string): string => {
  const normalized = value.trim().toLowerCase().replace(/[^a-z0-9]+/gu, '.').replace(/^\.+|\.+$/gu, '');
  return normalized.length > 0 ? normalized : 'ref';
};

export const createOrganizationId = (name: string): string => `org.${sanitizeSegment(name)}`;
export const createTenantId = (orgId: string, name: string): string => `tenant.${sanitizeSegment(orgId)}.${sanitizeSegment(name)}`;
export const createWorkspaceId = (tenantId: string, name: string): string => `workspace.${sanitizeSegment(tenantId)}.${sanitizeSegment(name)}`;
export const createTrustDomainId = (orgId: string, name: string): string => `trust.${sanitizeSegment(orgId)}.${sanitizeSegment(name)}`;
export const createFederationId = (name: string): string => `fed.${sanitizeSegment(name)}`;
export const createFederationMemberId = (federationId: string, orgId: string): string => `member.${sanitizeSegment(federationId)}.${sanitizeSegment(orgId)}`;

export const createResourceScope = (orgId: string, overrides?: Partial<ResourceScope>): ResourceScope =>
  Object.freeze({ organizationId: orgId, ...overrides });
