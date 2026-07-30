import type * as M from './models.js';
import type { MiErrorCode } from './errors.js';

export interface MiResult<T = unknown> {
  ok: boolean; value?: T; values: readonly T[]; errors: readonly { code: string; message: string }[];
}

const ok = <T>(value: T): MiResult<T> => ({ ok: true, value, values: [], errors: [] });
const okList = <T>(values: readonly T[]): MiResult<T> => ({ ok: true, values, errors: [] });
const fail = (code: MiErrorCode, msg: string): MiResult<never> => ({ ok: false, values: [], errors: [{ code, message: msg }] });
const now = (): string => new Date().toISOString();
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));

const createObjectiveService = () => {
  let objectives: M.StrategicObjective[] = [];
  return {
    create: (o: M.StrategicObjective): MiResult<M.StrategicObjective> => { objectives = [...objectives, clone(o)]; return ok(o); },
    get: (id: string): MiResult<M.StrategicObjective> => { const o = objectives.find(x => x.objectiveId === id); return o ? ok(o) : fail('OBJECTIVE_NOT_FOUND', id); },
    listByMission: (mid: string): MiResult<M.StrategicObjective> => okList(objectives.filter(o => o.missionId === mid)),
    updateStatus: (id: string, status: M.ObjectiveStatus): MiResult<M.StrategicObjective> => {
      const idx = objectives.findIndex(o => o.objectiveId === id);
      if (idx === -1) return fail('OBJECTIVE_NOT_FOUND', id);
      objectives[idx] = { ...objectives[idx], status, updatedAt: now() };
      return ok(objectives[idx]);
    },
  };
};

const createContextService = () => {
  let contexts: M.StrategicContext[] = [];
  return {
    assess: (c: M.StrategicContext): MiResult<M.StrategicContext> => { contexts = [...contexts, clone(c)]; return ok(c); },
    getByMission: (mid: string): MiResult<M.StrategicContext> => okList(contexts.filter(c => c.missionId === mid)),
  };
};

const createDecisionService = () => {
  let decisions: M.DecisionContext[] = [];
  return {
    propose: (d: M.DecisionContext): MiResult<M.DecisionContext> => {
      if (d.alternatives.length === 0) return fail('DECISION_ALTERNATIVE_MISSING', d.title);
      decisions = [...decisions, clone(d)]; return ok(d);
    },
    get: (id: string): MiResult<M.DecisionContext> => { const d = decisions.find(x => x.decisionId === id); return d ? ok(d) : fail('DECISION_NOT_FOUND', id); },
    approve: (id: string, by: string): MiResult<M.DecisionContext> => {
      const idx = decisions.findIndex(d => d.decisionId === id);
      if (idx === -1) return fail('DECISION_NOT_FOUND', id);
      const d = decisions[idx];
      if (d.irreversibility === 'irreversible' && !by) return fail('DECISION_APPROVAL_REQUIRED', id);
      decisions[idx] = { ...d, status: 'approved', approvedBy: by, decidedAt: now() };
      return ok(decisions[idx]);
    },
  };
};

const createScenarioService = () => {
  let scenarios: M.Scenario[] = [];
  return {
    run: (s: M.Scenario): MiResult<M.Scenario> => { scenarios = [...scenarios, { ...s, executedAt: now() }]; return ok(s); },
    listByDecision: (did: string): MiResult<M.Scenario> => okList(scenarios.filter(s => s.decisionId === did)),
  };
};

const createUncertaintyService = () => {
  let records: M.UncertaintyRecord[] = []; let forecasts: M.Forecast[] = [];
  return {
    record: (u: M.UncertaintyRecord): MiResult<M.UncertaintyRecord> => { records = [...records, clone(u)]; return ok(u); },
    forecast: (f: M.Forecast): MiResult<M.Forecast> => { forecasts = [...forecasts, clone(f)]; return ok(f); },
  };
};

const createRiskService = () => {
  let risks: M.StrategicRisk[] = []; let opportunities: M.Opportunity[] = [];
  return {
    register: (r: M.StrategicRisk): MiResult<M.StrategicRisk> => { risks = [...risks, clone(r)]; return ok(r); },
    listByMission: (mid: string): MiResult<M.StrategicRisk> => okList(risks.filter(r => r.missionId === mid)),
    addOpportunity: (o: M.Opportunity): MiResult<M.Opportunity> => { opportunities = [...opportunities, clone(o)]; return ok(o); },
  };
};

const createResourceService = () => {
  let pools: M.ResourcePool[] = []; let allocations: M.ResourceAllocation[] = [];
  return {
    createPool: (p: M.ResourcePool): MiResult<M.ResourcePool> => { pools = [...pools, clone(p)]; return ok(p); },
    allocate: (a: M.ResourceAllocation): MiResult<M.ResourceAllocation> => {
      const pool = pools.find(p => p.poolId === a.poolId);
      if (!pool || pool.available < a.amount) return fail('RESOURCE_ALLOCATION_CONFLICT', a.poolId);
      pools = pools.map(p => p.poolId === a.poolId ? { ...p, available: p.available - a.amount } : p);
      allocations = [...allocations, clone(a)]; return ok(a);
    },
  };
};

const createBudgetService = () => {
  let plans: M.BudgetPlan[] = []; let allocations: M.BudgetAllocation[] = [];
  return {
    createPlan: (p: M.BudgetPlan): MiResult<M.BudgetPlan> => { plans = [...plans, clone(p)]; return ok(p); },
    allocate: (a: M.BudgetAllocation): MiResult<M.BudgetAllocation> => {
      const plan = plans.find(p => p.planId === a.planId);
      if (!plan) return fail('BUDGET_EXCEEDED', a.planId);
      const totalAllocated = allocations.filter(x => x.planId === a.planId).reduce((s, x) => s + x.committed, 0);
      if (totalAllocated + a.committed > plan.total) return fail('BUDGET_EXCEEDED', `Plan ${a.planId} would exceed budget`);
      allocations = [...allocations, clone(a)]; return ok(a);
    },
  };
};

const createPortfolioService = () => {
  let items: M.PortfolioItem[] = [];
  return { add: (i: M.PortfolioItem): MiResult<M.PortfolioItem> => { items = [...items, clone(i)]; return ok(i); }, list: (): MiResult<M.PortfolioItem> => okList(items) };
};

const createProgramService = () => {
  let initiatives: M.Initiative[] = []; let milestones: M.Milestone[] = [];
  return {
    createInitiative: (i: M.Initiative): MiResult<M.Initiative> => { initiatives = [...initiatives, clone(i)]; return ok(i); },
    updateStatus: (id: string, status: M.InitiativeStatus): MiResult<M.Initiative> => {
      const idx = initiatives.findIndex(x => x.initiativeId === id);
      if (idx === -1) return fail('OBJECTIVE_NOT_FOUND', id);
      initiatives[idx] = { ...initiatives[idx], status }; return ok(initiatives[idx]);
    },
    addMilestone: (m: M.Milestone): MiResult<M.Milestone> => { milestones = [...milestones, clone(m)]; return ok(m); },
  };
};

const createPolicyService = () => {
  let policies: M.PolicyObjective[] = [];
  return { create: (p: M.PolicyObjective): MiResult<M.PolicyObjective> => { policies = [...policies, clone(p)]; return ok(p); }, listByMission: (mid: string): MiResult<M.PolicyObjective> => okList(policies.filter(p => p.missionId === mid)) };
};

const createComplianceService = () => {
  let obligations: M.ComplianceObligation[] = [];
  return { register: (o: M.ComplianceObligation): MiResult<M.ComplianceObligation> => { obligations = [...obligations, clone(o)]; return ok(o); }, list: (): MiResult<M.ComplianceObligation> => okList(obligations) };
};

const createOrgService = () => {
  let units: M.OrganizationalUnit[] = []; let assignments: M.ResponsibilityAssignment[] = [];
  return { addUnit: (u: M.OrganizationalUnit): MiResult<M.OrganizationalUnit> => { units = [...units, clone(u)]; return ok(u); }, assign: (a: M.ResponsibilityAssignment): MiResult<M.ResponsibilityAssignment> => { assignments = [...assignments, clone(a)]; return ok(a); } };
};

const createKnowledgeGraphService = () => {
  let relations: M.StrategicRelation[] = [];
  return { addRelation: (r: M.StrategicRelation): MiResult<M.StrategicRelation> => { relations = [...relations, clone(r)]; return ok(r); }, list: (): MiResult<M.StrategicRelation> => okList(relations) };
};

const createConflictService = () => {
  let conflicts: M.ConflictRecord[] = [];
  return { record: (c: M.ConflictRecord): MiResult<M.ConflictRecord> => { conflicts = [...conflicts, clone(c)]; return ok(c); }, resolve: (id: string, resolution: string): MiResult<M.ConflictRecord> => { const idx = conflicts.findIndex(x => x.conflictId === id); if (idx === -1) return fail('NEGOTIATION_UNRESOLVED', id); conflicts[idx] = { ...conflicts[idx], status: 'resolved', resolution }; return ok(conflicts[idx]); } };
};

const createCrossOrgService = () => {
  let missions: M.FederatedMission[] = [];
  return { create: (m: M.FederatedMission): MiResult<M.FederatedMission> => { missions = [...missions, clone(m)]; return ok(m); } };
};

const createWarningService = () => {
  let signals: M.EarlyWarningSignal[] = [];
  return { add: (s: M.EarlyWarningSignal): MiResult<M.EarlyWarningSignal> => { signals = [...signals, clone(s)]; return ok(s); }, list: (): MiResult<M.EarlyWarningSignal> => okList(signals) };
};

const createAdaptivePlanService = () => {
  let plans: M.AdaptivePlan[] = [];
  return { create: (p: M.AdaptivePlan): MiResult<M.AdaptivePlan> => {
    if (p.cycle >= p.maxCycles) return fail('REPLANNING_EXHAUSTED', p.planId);
    plans = [...plans, clone(p)]; return ok(p);
  } };
};

const createBriefService = () => {
  let briefs: M.ExecutiveBrief[] = [];
  return { generate: (b: M.ExecutiveBrief): MiResult<M.ExecutiveBrief> => { briefs = [...briefs, { ...b, generatedAt: now() }]; return ok(b); } };
};

const createCrisisService = () => {
  let crises: M.Crisis[] = []; let plans: M.CrisisResponsePlan[] = [];
  return {
    declare: (c: M.Crisis): MiResult<M.Crisis> => {
      crises = [...crises, clone(c)]; return ok(c);
    },
    resolve: (id: string): MiResult<M.Crisis> => {
      const idx = crises.findIndex(x => x.crisisId === id);
      if (idx === -1) return fail('OBJECTIVE_NOT_FOUND', id);
      crises[idx] = { ...crises[idx], status: 'resolved', resolvedAt: now() };
      return ok(crises[idx]);
    },
    createPlan: (p: M.CrisisResponsePlan): MiResult<M.CrisisResponsePlan> => { plans = [...plans, clone(p)]; return ok(p); },
  };
};

const createTwinService = () => {
  let twins: M.EnterpriseDigitalTwin[] = [];
  return { create: (t: M.EnterpriseDigitalTwin): MiResult<M.EnterpriseDigitalTwin> => { twins = [...twins, clone(t)]; return ok(t); } };
};

const createExecutionService = () => {
  let executions: M.MissionExecution[] = [];
  return {
    create: (e: M.MissionExecution): MiResult<M.MissionExecution> => { executions = [...executions, clone(e)]; return ok(e); },
    updateStatus: (id: string, status: M.ExecutionStatus): MiResult<M.MissionExecution> => {
      const idx = executions.findIndex(x => x.executionId === id);
      if (idx === -1) return fail('MISSION_EXECUTION_DENIED', id);
      executions[idx] = { ...executions[idx], status, ...(status === 'completed' || status === 'failed' ? { completedAt: now() } : {}) };
      return ok(executions[idx]);
    },
  };
};

const createOutcomeService = () => {
  let outcomes: M.MissionOutcome[] = [];
  return { evaluate: (o: M.MissionOutcome): MiResult<M.MissionOutcome> => { outcomes = [...outcomes, clone(o)]; return ok(o); } };
};

export const createMissionIntelligenceService = () => ({
  objectives: createObjectiveService(),
  context: createContextService(),
  decisions: createDecisionService(),
  scenarios: createScenarioService(),
  uncertainty: createUncertaintyService(),
  risk: createRiskService(),
  resource: createResourceService(),
  budget: createBudgetService(),
  portfolio: createPortfolioService(),
  programs: createProgramService(),
  policy: createPolicyService(),
  compliance: createComplianceService(),
  org: createOrgService(),
  knowledgeGraph: createKnowledgeGraphService(),
  conflict: createConflictService(),
  crossOrg: createCrossOrgService(),
  warning: createWarningService(),
  adaptivePlan: createAdaptivePlanService(),
  brief: createBriefService(),
  crisis: createCrisisService(),
  twin: createTwinService(),
  execution: createExecutionService(),
  outcome: createOutcomeService(),
});

export type MissionIntelligenceService = ReturnType<typeof createMissionIntelligenceService>;
