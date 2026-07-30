import { createFedOpsError, type FedOpsResult, type PolicyBundleStatus } from '../federation-ops-models.js';
import type { DelegatedRole, PolicyBundle } from '../federation-ops-models.js';

const ok = <T>(value: T): FedOpsResult<T> => ({ ok: true, value, values: [], errors: [] });
const okList = <T>(values: readonly T[]): FedOpsResult<T> => ({ ok: true, values: [...values], errors: [] });
const fail = (code: string, msg: string): FedOpsResult<never> => ({ ok: false, values: [], errors: [createFedOpsError(code, msg)] });

export const createRolesService = () => {
  let roles: DelegatedRole[] = [];
  let bundles: PolicyBundle[] = [];

  return {
    assignRole: (role: DelegatedRole): FedOpsResult<DelegatedRole> => {
      if (roles.some((r) => r.roleId === role.roleId)) return fail('DUPLICATE_ROLE', `Role '${role.roleId}' already exists.`);
      roles = [...roles, { ...role }];
      return ok(role);
    },
    revokeRole: (roleId: string): FedOpsResult<void> => {
      roles = roles.filter((r) => r.roleId !== roleId);
      return ok(void 0);
    },
    listRoles: (orgId: string): FedOpsResult<DelegatedRole> => okList(roles.filter((r) => r.organizationId === orgId)),
    publishPolicyBundle: (bundle: PolicyBundle): FedOpsResult<PolicyBundle> => {
      if (bundles.some((b) => b.bundleId === bundle.bundleId)) return fail('DUPLICATE_BUNDLE', `Bundle '${bundle.bundleId}' already exists.`);
      if (!bundle.signatureRef || bundle.signatureRef.length === 0) return fail('MISSING_SIGNATURE', 'Policy bundle must have a signature reference.');
      bundles = [...bundles, { ...bundle }];
      return ok(bundle);
    },
    activatePolicyBundle: (bundleId: string): FedOpsResult<PolicyBundle> => {
      const idx = bundles.findIndex((b) => b.bundleId === bundleId);
      if (idx === -1) return fail('POLICY_BUNDLE_NOT_FOUND', 'Bundle not found.');
      bundles[idx] = { ...bundles[idx], status: 'active' as PolicyBundleStatus };
      return ok(bundles[idx]);
    },
    listBundles: (): readonly PolicyBundle[] => bundles,
  };
};

export type RolesService = ReturnType<typeof createRolesService>;
