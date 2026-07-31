import { createFedOpsError, type FedOpsResult } from '../federation-ops-models.js';
import type { DataResidencyRule, Entitlement, Quota, GlobalOperationalView, ComplianceEvidencePackage, OfflineOperation, SynchronizationSession } from '../federation-ops-models.js';

const ok = <T>(value: T): FedOpsResult<T> => ({ ok: true, value, values: [], errors: [] });
const okBool = (value: boolean): FedOpsResult<boolean> => ({ ok: true, value, values: [], errors: [] });
const fail = (code: string, msg: string): FedOpsResult<never> => ({ ok: false, values: [], errors: [createFedOpsError(code, msg)] });

export const createGovernanceService = () => {
  let residencyRules: DataResidencyRule[] = [];
  let entitlements: Entitlement[] = [];
  let quotas: Quota[] = [];
  let offlineOps: OfflineOperation[] = [];
  let syncSessions: SynchronizationSession[] = [];
  let globalViews: GlobalOperationalView[] = [];
  let complianceEvidence: ComplianceEvidencePackage[] = [];

  return {
    recordOfflineOperation: (op: OfflineOperation): FedOpsResult<OfflineOperation> => { offlineOps = [...offlineOps, { ...op }]; return ok(op); },
    startSyncSession: (session: SynchronizationSession): FedOpsResult<SynchronizationSession> => { syncSessions = [...syncSessions, { ...session }]; return ok(session); },
    defineResidencyRule: (rule: DataResidencyRule): FedOpsResult<DataResidencyRule> => { residencyRules = [...residencyRules, { ...rule }]; return ok(rule); },
    validateDataResidency: (ruleId: string, targetRegion: string): FedOpsResult<boolean> => {
      const rule = residencyRules.find((r) => r.ruleId === ruleId);
      if (!rule) return fail('DATA_RESIDENCY_RULE_NOT_FOUND', 'Rule not found.');
      return okBool(rule.allowedStorageRegions.includes(targetRegion));
    },
    assignEntitlement: (entitlement: Entitlement): FedOpsResult<Entitlement> => { entitlements = [...entitlements, { ...entitlement }]; return ok(entitlement); },
    setQuota: (quota: Quota): FedOpsResult<Quota> => { quotas = [...quotas, { ...quota }]; return ok(quota); },
    consumeQuota: (quotaId: string, amount: number): FedOpsResult<Quota> => {
      const idx = quotas.findIndex((q) => q.quotaId === quotaId);
      if (idx === -1) return fail('QUOTA_NOT_FOUND', 'Quota not found.');
      quotas[idx] = { ...quotas[idx], currentUsage: quotas[idx].currentUsage + amount };
      return ok(quotas[idx]);
    },
    generateGlobalView: (view: GlobalOperationalView): FedOpsResult<GlobalOperationalView> => { globalViews = [...globalViews, { ...view }]; return ok(view); },
    recordComplianceEvidence: (evidence: ComplianceEvidencePackage): FedOpsResult<ComplianceEvidencePackage> => { complianceEvidence = [...complianceEvidence, { ...evidence }]; return ok(evidence); },
  };
};

export type GovernanceService = ReturnType<typeof createGovernanceService>;
