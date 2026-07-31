import type * as M from './models.js';
import type { ConstErrorCode } from './errors.js';

export interface ConstResult<T = unknown> {
  ok: boolean; value?: T; values: readonly T[]; errors: readonly { code: string; message: string }[];
}
const ok = <T>(v: T): ConstResult<T> => ({ ok: true, value: v, values: [], errors: [] });
const okList = <T>(v: readonly T[]): ConstResult<T> => ({ ok: true, values: v, errors: [] });
const fail = (c: ConstErrorCode, m: string): ConstResult<never> => ({ ok: false, values: [], errors: [{ code: c, message: m }] });
const now = (): string => new Date().toISOString();
const cl = <T>(v: T): T => JSON.parse(JSON.stringify(v));

/* 4.9A */
const createCharterService = () => {
  let charters: M.ConstitutionalCharter[] = [];
  return {
    create: (c: M.ConstitutionalCharter): ConstResult<M.ConstitutionalCharter> => { charters = [...charters, cl(c)]; return ok(c); },
    get: (id: string): ConstResult<M.ConstitutionalCharter> => { const c = charters.find(x => x.charterId === id); return c ? ok(c) : fail('CONSTITUTION_NOT_FOUND', id); },
  };
};

/* 4.9B */
const createArticleService = () => {
  let articles: M.ConstitutionalArticle[] = []; let invariants: M.ProtectedInvariant[] = [];
  return {
    addArticle: (a: M.ConstitutionalArticle): ConstResult<M.ConstitutionalArticle> => { articles = [...articles, cl(a)]; return ok(a); },
    addInvariant: (i: M.ProtectedInvariant): ConstResult<M.ProtectedInvariant> => { invariants = [...invariants, cl(i)]; return ok(i); },
    listInvariants: (): ConstResult<M.ProtectedInvariant> => okList(invariants),
  };
};

/* 4.9C */
const createAuthorityService = () => {
  let domains: M.AuthorityDomain[] = []; let grants: M.AuthorityGrant[] = [];
  return {
    createDomain: (d: M.AuthorityDomain): ConstResult<M.AuthorityDomain> => { domains = [...domains, cl(d)]; return ok(d); },
    grant: (g: M.AuthorityGrant): ConstResult<M.AuthorityGrant> => { grants = [...grants, cl(g)]; return ok(g); },
    checkConflict: (): ConstResult<string> => {
      const selfApprovals = grants.filter(g => g.granteeType === 'model' && g.restrictions.length === 0);
      if (selfApprovals.length > 0) return fail('SELF_APPROVAL_DENIED', 'Model grants without restrictions detected');
      return ok('no conflicts');
    },
  };
};

/* 4.9D */
const createChecksService = () => {
  let rules: M.ChecksAndBalancesRule[] = [];
  return { addRule: (r: M.ChecksAndBalancesRule): ConstResult<M.ChecksAndBalancesRule> => { rules = [...rules, cl(r)]; return ok(r); }, list: (): ConstResult<M.ChecksAndBalancesRule> => okList(rules) };
};

/* 4.9E */
const createMetaPolicyService = () => {
  let policies: M.MetaPolicy[] = [];
  return { create: (p: M.MetaPolicy): ConstResult<M.MetaPolicy> => { policies = [...policies, cl(p)]; return ok(p); }, list: (): ConstResult<M.MetaPolicy> => okList(policies) };
};

/* 4.9F */
const createAmendmentService = () => {
  let amendments: M.ConstitutionalAmendment[] = [];
  return {
    propose: (a: M.ConstitutionalAmendment): ConstResult<M.ConstitutionalAmendment> => { amendments = [...amendments, cl(a)]; return ok(a); },
    approve: (id: string, by: string): ConstResult<M.ConstitutionalAmendment> => {
      const idx = amendments.findIndex(x => x.amendmentId === id);
      if (idx === -1) return fail('CONSTITUTION_NOT_FOUND', id);
      if (!by) return fail('CONSTITUTIONAL_AMENDMENT_DENIED', 'Human authority required');
      amendments[idx] = { ...amendments[idx], status: 'approved', approvedBy: by };
      return ok(amendments[idx]);
    },
  };
};

/* 4.9G */
const createAssuranceService = () => {
  let records: M.DecisionAssuranceRecord[] = [];
  return { record: (r: M.DecisionAssuranceRecord): ConstResult<M.DecisionAssuranceRecord> => { records = [...records, cl(r)]; return ok(r); } };
};

/* 4.9H */
const createFormalService = () => {
  let forms: M.FormalInvariant[] = [];
  return { add: (f: M.FormalInvariant): ConstResult<M.FormalInvariant> => { forms = [...forms, cl(f)]; return ok(f); }, list: (): ConstResult<M.FormalInvariant> => okList(forms) };
};

/* 4.9I */
const createHorizonService = () => {
  let plans: M.LongHorizonPlan[] = [];
  return { create: (p: M.LongHorizonPlan): ConstResult<M.LongHorizonPlan> => { plans = [...plans, cl(p)]; return ok(p); } };
};

/* 4.9J */
const createMemoryService = () => {
  let records: M.InstitutionalMemoryRecord[] = [];
  return { record: (r: M.InstitutionalMemoryRecord): ConstResult<M.InstitutionalMemoryRecord> => { records = [...records, cl(r)]; return ok(r); }, list: (): ConstResult<M.InstitutionalMemoryRecord> => okList(records) };
};

/* 4.9K */
const createSuccessionService = () => {
  let plans: M.AuthoritySuccessionPlan[] = [];
  return { create: (p: M.AuthoritySuccessionPlan): ConstResult<M.AuthoritySuccessionPlan> => { plans = [...plans, cl(p)]; return ok(p); } };
};

/* 4.9L */
const createRightsService = () => {
  let profiles: M.RightsProfile[] = [];
  return { create: (p: M.RightsProfile): ConstResult<M.RightsProfile> => { profiles = [...profiles, cl(p)]; return ok(p); } };
};

/* 4.9M */
const createObligationService = () => {
  let obligations: M.ObligationProfile[] = [];
  return { create: (o: M.ObligationProfile): ConstResult<M.ObligationProfile> => { obligations = [...obligations, cl(o)]; return ok(o); } };
};

/* 4.9N */
const createAppealService = () => {
  let appeals: M.Appeal[] = [];
  return {
    submit: (a: M.Appeal): ConstResult<M.Appeal> => { appeals = [...appeals, cl(a)]; return ok(a); },
    decide: (id: string, result: M.AppealResult, reviewer: string): ConstResult<M.Appeal> => {
      const idx = appeals.findIndex(x => x.appealId === id);
      if (idx === -1) return fail('APPEAL_INVALID', id);
      appeals[idx] = { ...appeals[idx], status: 'decided', result, reviewer, decidedAt: now() };
      return ok(appeals[idx]);
    },
  };
};

/* 4.9O */
const createDisputeService = () => {
  let disputes: M.Dispute[] = [];
  return { create: (d: M.Dispute): ConstResult<M.Dispute> => { disputes = [...disputes, cl(d)]; return ok(d); }, resolve: (id: string, r: string): ConstResult<M.Dispute> => { const idx = disputes.findIndex(x => x.disputeId === id); if (idx === -1) return fail('DISPUTE_UNRESOLVED', id); disputes[idx] = { ...disputes[idx], status: 'resolved', resolution: r, resolvedAt: now() }; return ok(disputes[idx]); } };
};

/* 4.9P */
const createAccountabilityService = () => {
  let cases: M.AccountabilityCase[] = [];
  return { create: (c: M.AccountabilityCase): ConstResult<M.AccountabilityCase> => { cases = [...cases, cl(c)]; return ok(c); } };
};

/* 4.9Q */
const createCertificationService = () => {
  let certs: M.AgentCertification[] = [];
  return {
    certify: (c: M.AgentCertification): ConstResult<M.AgentCertification> => {
      if (c.status === 'active' && !c.evalRef) return fail('AGENT_CERTIFICATION_REQUIRED', 'Agent must pass evaluation');
      certs = [...certs, cl(c)]; return ok(c);
    },
    revoke: (id: string): ConstResult<M.AgentCertification> => { const idx = certs.findIndex(x => x.certId === id); if (idx === -1) return fail('AGENT_CERTIFICATION_EXPIRED', id); certs[idx] = { ...certs[idx], status: 'revoked' }; return ok(certs[idx]); },
  };
};

/* 4.9R */
const createAutonomyService = () => {
  let boundaries: M.AutonomyBoundary[] = [];
  return { set: (b: M.AutonomyBoundary): ConstResult<M.AutonomyBoundary> => { boundaries = [...boundaries, cl(b)]; return ok(b); }, get: (id: string): ConstResult<M.AutonomyBoundary> => { const b = boundaries.find(x => x.boundaryId === id); return b ? ok(b) : fail('AUTHORITY_NOT_FOUND', id); } };
};

/* 4.9S */
const createImprovementService = () => {
  let proposals: M.SelfImprovementProposal[] = [];
  return { propose: (p: M.SelfImprovementProposal): ConstResult<M.SelfImprovementProposal> => { proposals = [...proposals, cl(p)]; return ok(p); } };
};

/* 4.9T */
const createEmergencyService = () => {
  let emergencies: M.EmergencyAuthority[] = [];
  return {
    declare: (e: M.EmergencyAuthority): ConstResult<M.EmergencyAuthority> => {
      if (e.expiresAt < now()) return fail('EMERGENCY_AUTHORITY_EXPIRED', 'Cannot declare expired emergency');
      emergencies = [...emergencies, cl(e)]; return ok(e);
    },
    revoke: (id: string): ConstResult<M.EmergencyAuthority> => { const idx = emergencies.findIndex(x => x.emergencyId === id); if (idx === -1) return fail('AUTHORITY_NOT_FOUND', id); emergencies[idx] = { ...emergencies[idx], status: 'revoked' }; return ok(emergencies[idx]); },
  };
};

/* 4.9U */
const createAbuseService = () => {
  let signals: M.AbuseSignal[] = [];
  return { report: (s: M.AbuseSignal): ConstResult<M.AbuseSignal> => { signals = [...signals, cl(s)]; return ok(s); }, list: (): ConstResult<M.AbuseSignal> => okList(signals) };
};

/* 4.9V */
const createTransparencyService = () => {
  let artifacts: M.TransparencyArtifact[] = [];
  return { generate: (a: M.TransparencyArtifact): ConstResult<M.TransparencyArtifact> => { artifacts = [...artifacts, cl(a)]; return ok(a); } };
};

/* 4.9W */
const createTrustService = () => {
  let profiles: M.SovereignTrustProfile[] = [];
  return { register: (p: M.SovereignTrustProfile): ConstResult<M.SovereignTrustProfile> => { profiles = [...profiles, cl(p)]; return ok(p); } };
};

/* 4.9X */
const createSimulationService = () => {
  let simulations: M.ConstitutionalSimulation[] = [];
  return { run: (s: M.ConstitutionalSimulation): ConstResult<M.ConstitutionalSimulation> => { simulations = [...simulations, { ...s, executedAt: now() }]; return ok(s); } };
};

/* 4.9Y */
const createHealthService = () => {
  let assessments: M.GovernanceHealthAssessment[] = [];
  return { assess: (a: M.GovernanceHealthAssessment): ConstResult<M.GovernanceHealthAssessment> => { assessments = [...assessments, cl(a)]; return ok(a); } };
};

/* Unified */
export const createConstitutionalService = () => ({
  charter: createCharterService(),
  articles: createArticleService(),
  authority: createAuthorityService(),
  checks: createChecksService(),
  metaPolicy: createMetaPolicyService(),
  amendments: createAmendmentService(),
  assurance: createAssuranceService(),
  formal: createFormalService(),
  horizon: createHorizonService(),
  memory: createMemoryService(),
  succession: createSuccessionService(),
  rights: createRightsService(),
  obligations: createObligationService(),
  appeals: createAppealService(),
  disputes: createDisputeService(),
  accountability: createAccountabilityService(),
  certification: createCertificationService(),
  autonomy: createAutonomyService(),
  improvement: createImprovementService(),
  emergency: createEmergencyService(),
  abuse: createAbuseService(),
  transparency: createTransparencyService(),
  trust: createTrustService(),
  simulation: createSimulationService(),
  health: createHealthService(),
});

export type ConstitutionalService = ReturnType<typeof createConstitutionalService>;
