import type { OperationsMetadata } from './product/product-models.js';

export const OPERATIONS_V2_SCHEMA_VERSION = '1.0';

/* === Anomaly (4.6H) === */
export type AnomalyType = 'rate' | 'latency' | 'error' | 'resource' | 'usage' | 'cost' | 'security';
export type AnomalySeverity = 'info' | 'warning' | 'critical';
export type Anomaly = Readonly<{
  anomalyId: string;
  serviceId: string;
  type: AnomalyType;
  severity: AnomalySeverity;
  metric: string;
  observedValue: number;
  expectedMin: number;
  expectedMax: number;
  confidence: number;
  detectedAt: string;
  suppressed: boolean;
  metadata: OperationsMetadata;
}>;

/* === Incident (4.6I) === */
export type IncidentStatus = 'detected' | 'triaging' | 'investigating' | 'mitigating' | 'monitoring' | 'resolved' | 'closed' | 'reopened';
export type IncidentSeverity = 'SEV1' | 'SEV2' | 'SEV3' | 'SEV4' | 'SEV5';
export type Incident = Readonly<{
  schemaVersion: typeof OPERATIONS_V2_SCHEMA_VERSION;
  incidentId: string;
  title: string;
  status: IncidentStatus;
  severity: IncidentSeverity;
  priority: number;
  affectedProductId?: string;
  affectedServiceIds: readonly string[];
  affectedEnvironmentIds: readonly string[];
  detectionSource: string;
  symptom: string;
  impact: string;
  customerImpact: string;
  businessImpact: string;
  detectedAt: string;
  triagedAt?: string;
  mitigatedAt?: string;
  resolvedAt?: string;
  closedAt?: string;
  owner?: string;
  escalationLevel: number;
  timeline: readonly string[];
  metadata: OperationsMetadata;
}>;

/* === Post-Incident Review (4.6L) === */
export type PostIncidentReview = Readonly<{
  reviewId: string;
  incidentId: string;
  status: 'draft' | 'completed' | 'action_items_pending' | 'closed';
  impactSummary: string;
  detectionAnalysis: string;
  responseAnalysis: string;
  recoveryAnalysis: string;
  rootCauseRefs: readonly string[];
  contributingFactors: readonly string[];
  whatWentWell: readonly string[];
  whatWentWrong: readonly string[];
  actionItems: readonly PostIncidentActionItem[];
  createdAt: string;
  completedAt?: string;
  metadata: OperationsMetadata;
}>;

export type PostIncidentActionItem = Readonly<{
  actionId: string;
  description: string;
  owner: string;
  priority: 'critical' | 'high' | 'medium' | 'low';
  status: 'open' | 'in_progress' | 'completed' | 'cancelled';
  effectivenessReview?: string;
  dueBy?: string;
  completedAt?: string;
}>;

/* === Root Cause Hypothesis (4.6J) — simplified === */
export type HypothesisStatus = 'proposed' | 'investigating' | 'confirmed' | 'rejected' | 'insufficient_evidence';
export type RootCauseHypothesis = Readonly<{
  hypothesisId: string;
  incidentId: string;
  title: string;
  status: HypothesisStatus;
  evidence: readonly string[];
  conflictingEvidence: readonly string[];
  confidence: number;
  deploymentCorrelation: readonly string[];
  codeChangeCorrelation: readonly string[];
  proposedAt: string;
  metadata: OperationsMetadata;
}>;

/* === Remediation (4.6K) === */
export type RemediationType = 'mitigation' | 'rollback' | 'configuration' | 'scaling' | 'feature_disable' | 'traffic_shift' | 'code_fix' | 'dependency_rollback';
export type RemediationCandidate = Readonly<{
  candidateId: string;
  incidentId: string;
  type: RemediationType;
  title: string;
  riskLevel: 'low' | 'medium' | 'high' | 'critical';
  expectedImpact: string;
  reversible: boolean;
  requiredCapability: string;
  requiresApproval: boolean;
  precondition: string;
  validationPlan: string;
  rollbackPlan: string;
  createdAt: string;
  metadata: OperationsMetadata;
}>;

/* === Feature Flag (4.6M) === */
export type FlagType = 'release' | 'experiment' | 'ops' | 'permission';
export type FlagStatus = 'active' | 'inactive' | 'expired';
export type FeatureFlag = Readonly<{
  flagId: string;
  name: string;
  type: FlagType;
  status: FlagStatus;
  enabled: boolean;
  environmentScope: readonly string[];
  tenantScope: readonly string[];
  rolloutPercentage: number;
  dependencies: readonly string[];
  owner: string;
  expiresAt?: string;
  metadata: OperationsMetadata;
}>;

/* === Experiment (4.6N) === */
export type ExperimentStatus = 'draft' | 'running' | 'completed' | 'cancelled' | 'guardrail_violated';
export type ExperimentResult = 'significant_positive' | 'significant_negative' | 'inconclusive' | 'not_analyzed';
export type Experiment = Readonly<{
  experimentId: string;
  name: string;
  hypothesis: string;
  status: ExperimentStatus;
  primaryMetricId: string;
  guardrailMetricIds: readonly string[];
  controlVariant: string;
  treatmentVariant: string;
  allocationPercent: number;
  minimumSampleSize: number;
  startCondition: string;
  stopCondition: string;
  result: ExperimentResult;
  confidence?: number;
  contaminated: boolean;
  guardrailViolated: boolean;
  startedAt?: string;
  completedAt?: string;
  metadata: OperationsMetadata;
}>;

/* === Maintenance & Tech Debt (4.6P) === */
export type MaintenanceType = 'dependency' | 'runtime' | 'database' | 'infrastructure' | 'security' | 'documentation' | 'test';
export type MaintenanceCandidate = Readonly<{
  candidateId: string;
  type: MaintenanceType;
  title: string;
  description: string;
  urgency: number;
  aging: number;
  debtInterest: string;
  impact: string;
  remediationEstimateHours: number;
  riskLevel: 'low' | 'medium' | 'high';
  requiresApproval: boolean;
  detectedAt: string;
  metadata: OperationsMetadata;
}>;

/* === Cost Record (4.6Q) — simplified === */
export type CostRecord = Readonly<{
  costId: string;
  serviceId?: string;
  environmentId?: string;
  tenantScope?: string;
  providerRef?: string;
  category: 'compute' | 'storage' | 'network' | 'provider' | 'infrastructure';
  amount: number;
  currency: string;
  periodStart: string;
  periodEnd: string;
  metadata: OperationsMetadata;
}>;

/* === Security Signal (4.6R) — simplified === */
export type SecuritySignalType = 'vulnerability' | 'suspicious_activity' | 'auth_anomaly' | 'authz_anomaly' | 'secret_exposure' | 'dependency_vuln' | 'config_risk';
export type SecuritySignal = Readonly<{
  signalId: string;
  type: SecuritySignalType;
  title: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  exploitability: number;
  affectedAsset: string;
  exposureWindow: string;
  detectedAt: string;
  metadata: OperationsMetadata;
}>;

/* === Privacy Signal (4.6S) — simplified === */
export type PrivacySignalType = 'retention_violation' | 'unauthorized_access' | 'overcollection' | 'purpose_mismatch';
export type PrivacySignal = Readonly<{
  signalId: string;
  type: PrivacySignalType;
  dataCategory: string;
  sensitivity: 'low' | 'medium' | 'high' | 'critical';
  owner: string;
  detectedAt: string;
  metadata: OperationsMetadata;
}>;

/* === Improvement Candidate (4.6T) === */
export type ImprovementCandidateType = 'prompt' | 'policy' | 'routing' | 'capability' | 'tool' | 'workflow' | 'evaluation' | 'knowledge' | 'memory' | 'architecture' | 'code' | 'test' | 'operations';
export type EvolutionProposal = Readonly<{
  proposalId: string;
  title: string;
  candidateType: ImprovementCandidateType;
  observedProblem: string;
  supportingEvidence: readonly string[];
  expectedImprovement: string;
  successMetricIds: readonly string[];
  riskLevel: 'low' | 'medium' | 'high';
  affectedComponent: string;
  securityImpact: string;
  costImpact: string;
  rollbackStrategy: string;
  requiresApproval: boolean;
  proposedAt: string;
  metadata: OperationsMetadata;
}>;

/* === Portfolio (4.6V) — simplified === */
export type Portfolio = Readonly<{
  portfolioId: string;
  name: string;
  productIds: readonly string[];
  projectIds: readonly string[];
  serviceIds: readonly string[];
  owner: string;
  healthStatus: 'healthy' | 'degraded' | 'unhealthy' | 'unknown';
  metadata: OperationsMetadata;
}>;

/* === Simulation (4.6W) — simplified === */
export type SimulationType = 'failure' | 'latency' | 'provider_failure' | 'database_failure' | 'queue_failure' | 'network_failure' | 'resource_pressure' | 'partial_outage' | 'security_scenario';
export type SimulationResult = 'passed' | 'failed' | 'inconclusive';
export type Simulation = Readonly<{
  simulationId: string;
  type: SimulationType;
  targetServiceId: string;
  scenario: string;
  result: SimulationResult;
  unexpectedBehavior: readonly string[];
  resilienceFindings: readonly string[];
  executedAt: string;
  metadata: OperationsMetadata;
}>;

/* === Operations Workflow (4.6X) — simplified === */
export type OpsWorkflowStage =
  | 'observe' | 'validate' | 'assess_health' | 'detect_anomaly'
  | 'create_incident' | 'investigate' | 'propose_remediation'
  | 'approve' | 'execute' | 'verify' | 'review' | 'learn';
export type OpsWorkflow = Readonly<{
  workflowId: string;
  version: number;
  stages: readonly OpsWorkflowStage[];
  maxIterations: number;
  maxCost: number;
  currentStage: OpsWorkflowStage;
  status: 'running' | 'paused' | 'completed' | 'failed' | 'escalated';
  incidentId?: string;
  metadata: OperationsMetadata;
}>;
