import { createFederationError, type FederationResult, type ResourceScope } from './federation-models.js';

const ok = <T>(value: T): FederationResult<T> => Object.freeze({
  ok: true, value: structuredClone(value) as T,
  values: Object.freeze([]), errors: Object.freeze([]), metadata: Object.freeze({}),
});

const fail = (code: string, msg: string): FederationResult<never> => Object.freeze({
  ok: false, values: Object.freeze([]),
  errors: Object.freeze([createFederationError(code, msg)]),
  metadata: Object.freeze({}),
});

export type IsolationService = Readonly<{
  validateScope(requestingScope: ResourceScope, targetScope: ResourceScope): FederationResult<boolean>;
  assertTenantAccess(scope: ResourceScope): FederationResult<string>;
  requiresCrossTenant(scope: ResourceScope): boolean;
  hasValidEncryptionScope(requestingOrg: string, targetOrg: string): boolean;
}>;

export const createIsolationService = (): IsolationService => {
  const service: IsolationService = Object.freeze({
    validateScope: (requestingScope, targetScope): FederationResult<boolean> => {
      if (requestingScope.organizationId !== targetScope.organizationId) {
        if (targetScope.tenantId !== undefined) return fail('CROSS_TENANT_ACCESS_DENIED', 'Cross-tenant access is denied by default.');
        return fail('CROSS_ORGANIZATION_ACCESS_DENIED', 'Cross-organization access is denied by default.');
      }
      if (requestingScope.tenantId !== undefined && targetScope.tenantId !== undefined) {
        if (requestingScope.tenantId !== targetScope.tenantId) return fail('CROSS_TENANT_ACCESS_DENIED', 'Cross-tenant access is denied within organization.');
      }
      return ok(true);
    },
    assertTenantAccess: (scope): FederationResult<string> => {
      if (scope.organizationId.trim().length === 0) return fail('SCOPE_MISSING_ORGANIZATION', 'Organization scope is required.');
      return ok(scope.organizationId);
    },
    requiresCrossTenant: (scope): boolean => {
      if (scope.organizationId === undefined || scope.organizationId.trim().length === 0) return true;
      return false;
    },
    hasValidEncryptionScope: (requestingOrg, targetOrg): boolean => requestingOrg === targetOrg,
  });

  return service;
};
