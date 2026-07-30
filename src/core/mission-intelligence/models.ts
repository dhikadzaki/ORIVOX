export const MI_SCHEMA_VERSION = '1.0';

/* 4.8B — Strategic Objective */
export type ObjectiveType = 'growth' | 'efficiency' | 'quality' | 'innovation' | 'compliance' | 'risk' | 'engagement';
export type ObjectiveStatus = 'draft' | 'active' | 'on_track' | 'at_risk' | 'behind' | 'completed' | 'cancelled';
export type ObjectivePriority = 'critical' | 'high' | 'medium' | 'low';

export interface KeyResult {
  keyResultId: string;
  title: string;
  baseline: number;
  target: number;
  current: number;
  unit: string;
  measurementWindow: string;
  evidenceSource: string;
}

export interface StrategicObjective {
  objectiveId: string;
  missionId: string;
  title: string;
  description: string;
  type: ObjectiveType;
  status: ObjectiveStatus;
  priority: ObjectivePriority;
  owner: string;
  timeHorizon: string;
  keyResults: readonly KeyResult[];
  dependencies: readonly string[];
  parentObjectiveId?: string;
  createdAt: string;
  updatedAt: string;
}

/* 4.8C — Strategic Context */
export type FactorCategory = 'internal' | 'external' | 'market' | 'regulatory' | 'technology' | 'organizational' | 'operational' | 'dependency';
export interface StrategicFactor {
  factorId: string;
  category: FactorCategory;
  description: string;
  source: string;
  confidence: number;
  freshness: string;
  impact: 'positive' | 'negative' | 'neutral';
}

export interface StrategicContext {
  contextId: string;
  missionId: string;
  factors: readonly StrategicFactor[];
  assessedAt: string;
  expiresAt: string;
}

/* 4.8D — Decision Intelligence */
export type DecisionType = 'strategic' | 'tactical' | 'operational' | 'architectural' | 'policy';
export type DecisionStatus = 'proposed' | 'under_review' | 'approved' | 'rejected' | 'superseded' | 'expired';
export type Irreversibility = 'reversible' | 'hard_to_reverse' | 'irreversible';

export interface DecisionCriterion {
  criterionId: string;
  name: string;
  weight: number;
  score: number;
  evidence: string;
}

export interface DecisionAlternative {
  alternativeId: string;
  title: string;
  description: string;
  criteria: readonly DecisionCriterion[];
  risk: string;
  expectedOutcome: string;
  uncertainty: number;
}

export interface DecisionContext {
  decisionId: string;
  missionId: string;
  type: DecisionType;
  title: string;
  owner: string;
  authority: string;
  alternatives: readonly DecisionAlternative[];
  rejectedAlternatives: readonly string[];
  proposal: string;
  record: string;
  status: DecisionStatus;
  irreversibility: Irreversibility;
  supersedes?: string;
  expiresAt?: string;
  createdAt: string;
  decidedAt?: string;
  approvedBy?: string;
}

/* 4.8E — Scenario */
export type ScenarioType = 'baseline' | 'optimistic' | 'pessimistic' | 'stress';
export interface ScenarioVariable {
  variableId: string;
  name: string;
  min: number;
  max: number;
  defaultValue: number;
}
export interface Scenario {
  scenarioId: string;
  decisionId: string;
  type: ScenarioType;
  name: string;
  variables: readonly ScenarioVariable[];
  assumptions: readonly string[];
  constraints: readonly string[];
  result: string;
  confidence: number;
  limitations: readonly string[];
  executedAt: string;
}

/* 4.8F — Uncertainty & Forecast */
export type UncertaintyType = 'known_known' | 'known_unknown' | 'unknown_unknown';
export interface UncertaintyRecord {
  recordId: string;
  decisionId?: string;
  type: UncertaintyType;
  description: string;
  probabilityRange: [number, number];
  confidenceRange: [number, number];
}
export interface Forecast {
  forecastId: string;
  objectiveId: string;
  horizon: string;
  value: number;
  source: string;
  version: string;
  accuracy: number;
  createdAt: string;
  staleAt: string;
}

/* 4.8G — Risk & Opportunity */
export type RiskCategory = 'strategic' | 'operational' | 'financial' | 'security' | 'compliance' | 'reputational' | 'technical';
export type RiskStatus = 'identified' | 'assessed' | 'mitigated' | 'accepted' | 'escalated';
export interface StrategicRisk {
  riskId: string;
  missionId: string;
  category: RiskCategory;
  title: string;
  likelihood: number;
  impact: number;
  exposure: number;
  owner: string;
  trigger: string;
  mitigation: string;
  contingency: string;
  residualRisk: number;
  status: RiskStatus;
  dependencies: readonly string[];
}
export interface Opportunity {
  opportunityId: string;
  missionId: string;
  title: string;
  value: number;
  uncertainty: number;
  dependencies: readonly string[];
}

/* 4.8H — Resource */
export type ResourceType = 'human' | 'compute' | 'model' | 'provider' | 'infrastructure' | 'budget';
export interface ResourcePool {
  poolId: string;
  organizationId: string;
  type: ResourceType;
  capacity: number;
  available: number;
  constraints: readonly string[];
}
export interface ResourceAllocation {
  allocationId: string;
  poolId: string;
  initiativeId?: string;
  amount: number;
  period: string;
  approvedBy?: string;
}

/* 4.8I — Budget */
export interface BudgetPlan {
  planId: string;
  missionId: string;
  period: string;
  owner: string;
  total: number;
  contingency: number;
}
export interface BudgetAllocation {
  allocationId: string;
  planId: string;
  targetId: string;
  committed: number;
  consumed: number;
  forecast: number;
  approvedBy?: string;
}

/* 4.8J — Portfolio */
export interface PortfolioItem {
  itemId: string;
  initiativeId: string;
  valueScore: number;
  riskScore: number;
  costScore: number;
  urgencyScore: number;
  dependencyScore: number;
  mandatory: boolean;
  recommendation: string;
}

/* 4.8K — Program & Initiative */
export type InitiativeStatus = 'draft' | 'approved' | 'in_progress' | 'blocked' | 'completed' | 'cancelled';
export interface Initiative {
  initiativeId: string;
  programId: string;
  name: string;
  status: InitiativeStatus;
  owner: string;
  dependencies: readonly string[];
  startBy: string;
  deadline: string;
}
export interface Milestone {
  milestoneId: string;
  initiativeId: string;
  name: string;
  deliverable: string;
  dueDate: string;
  status: 'pending' | 'achieved' | 'missed';
}

/* 4.8L — Policy */
export interface PolicyObjective {
  policyId: string;
  missionId: string;
  name: string;
  controlOwner: string;
  purpose: string;
  status: 'active' | 'inactive' | 'proposed' | 'expired';
  effectiveness: number;
}

/* 4.8M — Compliance */
export interface ComplianceObligation {
  obligationId: string;
  missionId: string;
  source: string;
  jurisdiction: string;
  owner: string;
  status: 'compliant' | 'non_compliant' | 'unknown' | 'remediating';
  evidenceRefs: readonly string[];
}

/* 4.8N — Organization */
export type OrgUnitType = 'division' | 'department' | 'team' | 'squad' | 'guild' | 'committee';
export interface OrganizationalUnit {
  unitId: string;
  organizationId: string;
  type: OrgUnitType;
  name: string;
  parentUnitId?: string;
  owner: string;
}
export interface ResponsibilityAssignment {
  assignmentId: string;
  unitId: string;
  role: string;
  accountable: string;
  responsible: string;
  consulted: readonly string[];
  informed: readonly string[];
}

/* 4.8O — Knowledge Graph */
export interface StrategicRelation {
  relationId: string;
  sourceId: string;
  targetId: string;
  relationType: 'mission_objective' | 'objective_program' | 'decision_evidence' | 'decision_outcome' | 'incident_learning' | 'assumption_decision' | 'risk_decision';
  confidence: number;
  provenance: string;
}

/* 4.8P — Conflict */
export interface ConflictRecord {
  conflictId: string;
  parties: readonly string[];
  positions: readonly string[];
  interests: readonly string[];
  constraints: readonly string[];
  status: 'open' | 'negotiating' | 'resolved' | 'escalated';
  resolution?: string;
}

/* 4.8Q — Cross-Org */
export interface FederatedMission {
  missionId: string;
  participatingOrgs: readonly string[];
  sharedObjectives: readonly string[];
  authorityBoundary: string;
}

/* 4.8R — Early Warning */
export interface EarlyWarningSignal {
  signalId: string;
  source: string;
  confidence: number;
  freshness: string;
  threshold: number;
  currentValue: number;
  status: 'normal' | 'warning' | 'critical';
}

/* 4.8S — Adaptive Plan */
export type ReplanTrigger = 'ASSUMPTION_INVALIDATED' | 'RISK_THRESHOLD_EXCEEDED' | 'BUDGET_VARIANCE' | 'OBJECTIVE_DEGRADATION' | 'RESOURCE_UNAVAILABLE' | 'POLICY_CHANGE' | 'INCIDENT' | 'MARKET_CHANGE' | 'DEPENDENCY_FAILURE';
export interface AdaptivePlan {
  planId: string;
  missionId: string;
  version: number;
  trigger: ReplanTrigger;
  scope: string;
  objectiveChanges: readonly string[];
  initiativeChanges: readonly string[];
  approved: boolean;
  maxCycles: number;
  cycle: number;
}

/* 4.8T — Executive Brief */
export interface ExecutiveBrief {
  briefId: string;
  missionId: string;
  missionSummary: string;
  objectiveSummaries: readonly string[];
  budgetSummary: string;
  riskSummary: string;
  complianceSummary: string;
  pendingDecisions: readonly string[];
  generatedAt: string;
}

/* 4.8U — Crisis */
export type CrisisSeverity = 'SEV1' | 'SEV2' | 'SEV3';
export type CrisisStatus = 'declared' | 'responding' | 'recovering' | 'resolved';
export interface Crisis {
  crisisId: string;
  missionId: string;
  type: string;
  severity: CrisisSeverity;
  status: CrisisStatus;
  owner: string;
  scope: readonly string[];
  declaredAt: string;
  expiresAt: string;
  resolvedAt?: string;
}
export interface CrisisResponsePlan {
  planId: string;
  crisisId: string;
  commandAuthority: string;
  emergencyDelegation: string;
  communicationPlan: string;
  continuityObjectives: readonly string[];
  recoveryPriority: readonly string[];
}

/* 4.8V — Digital Twin */
export interface EnterpriseDigitalTwin {
  twinId: string;
  organizationId: string;
  version: string;
  projections: readonly string[];
  freshness: string;
  missingDataMarkers: readonly string[];
}

/* 4.8W — Mission Execution */
export type ExecutionStatus = 'pending' | 'authorized' | 'in_progress' | 'paused' | 'completed' | 'failed' | 'cancelled';
export interface MissionExecution {
  executionId: string;
  missionId: string;
  stage: string;
  status: ExecutionStatus;
  capabilityRequirements: readonly string[];
  permissionRequirements: readonly string[];
  approvalRequirements: readonly string[];
  budgetLimit: number;
  timeLimit: string;
  iterationLimit: number;
  iteration: number;
  preconditions: readonly string[];
  completionConditions: readonly string[];
  stopCondition: string;
  startedAt?: string;
  completedAt?: string;
  approvedBy?: string;
}

/* 4.8X — Mission Outcome */
export interface MissionOutcome {
  outcomeId: string;
  missionId: string;
  status: 'success' | 'partial' | 'failure' | 'inconclusive';
  expectedBenefits: readonly string[];
  realizedBenefits: readonly string[];
  costVariance: number;
  timeVariance: number;
  riskOutcomes: readonly string[];
  unintendedConsequences: readonly string[];
  lessons: readonly string[];
  evaluatedAt: string;
}
