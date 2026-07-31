export const CONST_SCHEMA_VERSION = '1.0';

/* 4.9A — Constitutional Charter */
export interface ConstitutionalCharter {
  charterId: string;
  version: string;
  name: string;
  status: 'draft' | 'active' | 'superseded' | 'archived';
  ownerId: string;
  organizationId: string;
  preamble: string;
  createdAt: string;
  updatedAt: string;
}

/* 4.9B — Constitutional Articles & Protected Invariants */
export type ArticleType = 'right' | 'obligation' | 'invariant' | 'procedure' | 'authority' | 'restriction';
export interface ConstitutionalArticle {
  articleId: string;
  charterId: string;
  type: ArticleType;
  title: string;
  body: string;
  precedence: number;
  status: 'active' | 'proposed' | 'repealed';
  createdAt: string;
}
export type InvariantSeverity = 'critical' | 'high' | 'medium';
export interface ProtectedInvariant {
  invariantId: string;
  articleId: string;
  name: string;
  expression: string;
  severity: InvariantSeverity;
  evaluator: 'deterministic' | 'model_assisted';
  status: 'active' | 'inactive';
}

/* 4.9C — Authority Domain & Separation */
export type AuthorityType = 'propose' | 'review' | 'approve' | 'execute' | 'audit' | 'admin';
export interface AuthorityDomain {
  domainId: string;
  name: string;
  organizationId: string;
  type: AuthorityType;
  scope: string;
  source: string;
  expiresAt?: string;
}
export interface AuthorityGrant {
  grantId: string;
  domainId: string;
  granteeId: string;
  granteeType: 'user' | 'model' | 'agent' | 'workflow';
  restrictions: readonly string[];
  grantedAt: string;
  expiresAt?: string;
}

/* 4.9D — Checks & Balances */
export interface ChecksAndBalancesRule {
  ruleId: string;
  name: string;
  requireDualControl: boolean;
  requireMultiApproval: number;
  requireIndependentReview: boolean;
  requireQuorum: number;
  allowVeto: boolean;
  reviewTimeout: string;
  escalationPath: readonly string[];
}

/* 4.9E — Meta-Policy */
export type PolicyLifecycleStage = 'proposed' | 'simulated' | 'reviewed' | 'approved' | 'active' | 'expired' | 'revoked';
export interface MetaPolicy {
  policyId: string;
  name: string;
  author: string;
  lifecycle: PolicyLifecycleStage;
  impact: string;
  compatibility: readonly string[];
  activatedAt?: string;
  expiresAt?: string;
}

/* 4.9F — Constitutional Amendment */
export interface ConstitutionalAmendment {
  amendmentId: string;
  charterId: string;
  rationale: string;
  affectedArticles: readonly string[];
  affectedInvariants: readonly string[];
  compatibilityImpact: string;
  securityImpact: string;
  tenantImpact: string;
  organizationImpact: string;
  simulationRef?: string;
  status: 'proposed' | 'reviewed' | 'approved' | 'rejected' | 'active';
  approvedBy?: string;
  effectiveDate?: string;
  rollbackVersion?: string;
  createdAt: string;
}

/* 4.9G — Decision Assurance */
export interface DecisionAssuranceRecord {
  recordId: string;
  decisionId: string;
  authorityValid: boolean;
  evidenceComplete: boolean;
  alternativesComplete: boolean;
  rejectedAlternatives: readonly string[];
  riskValidated: boolean;
  policyCompliant: boolean;
  constitutionalCompliant: boolean;
  approvalValid: boolean;
  legitimacyStatus: 'valid' | 'invalid' | 'uncertain';
  checkedAt: string;
}

/* 4.9H — Formal Invariant */
export interface FormalInvariant {
  formalId: string;
  invariantId: string;
  precondition: string;
  postcondition: string;
  stateExpression: string;
  transitionExpression: string;
  lastResult: 'pass' | 'fail' | 'untested';
  counterexample?: string;
}

/* 4.9I — Long-Horizon */
export interface LongHorizonPlan {
  planId: string;
  missionId: string;
  horizon: string;
  checkpoints: readonly { date: string; criterion: string; met: boolean }[];
  driftDetected: boolean;
  lastReview: string;
}

/* 4.9J — Institutional Memory */
export interface InstitutionalMemoryRecord {
  recordId: string;
  category: 'decision' | 'outcome' | 'incident' | 'lesson' | 'correction';
  timestamp: string;
  context: string;
  evidence: string;
  outcome: string;
  immutable: boolean;
}

/* 4.9K — Authority Succession */
export interface AuthoritySuccessionPlan {
  planId: string;
  domainId: string;
  primary: string;
  successors: readonly string[];
  condition: string;
  status: 'active' | 'activated' | 'expired';
  activatedAt?: string;
}

/* 4.9L — Rights & Protected Interests */
export interface RightsProfile {
  profileId: string;
  partyId: string;
  partyType: 'user' | 'tenant' | 'organization';
  rights: readonly { type: string; scope: string; nonNegotiable: boolean }[];
  consents: readonly string[];
}

/* 4.9M — Obligations */
export interface ObligationProfile {
  obligationId: string;
  actorId: string;
  type: string;
  condition: string;
  deadline: string;
  status: 'pending' | 'fulfilled' | 'violated';
  evidence?: string;
}

/* 4.9N — Appeal */
export type AppealStatus = 'submitted' | 'under_review' | 'decided';
export type AppealResult = 'upheld' | 'modified' | 'reversed' | 'remanded';
export interface Appeal {
  appealId: string;
  decisionId: string;
  appellant: string;
  grounds: string;
  evidence: readonly string[];
  status: AppealStatus;
  reviewer?: string;
  result?: AppealResult;
  decidedAt?: string;
}

/* 4.9O — Dispute */
export interface Dispute {
  disputeId: string;
  parties: readonly string[];
  subject: string;
  evidence: readonly string[];
  status: 'open' | 'mediating' | 'resolved' | 'escalated';
  resolution?: string;
  resolvedAt?: string;
}

/* 4.9P — Accountability */
export interface AccountabilityCase {
  caseId: string;
  actorId: string;
  action: string;
  authorityEvidence: string;
  policyEvidence: string;
  finding: string;
  severity: InvariantSeverity;
  correctiveAction: string;
  status: 'open' | 'closed' | 'contested';
}

/* 4.9Q — Agent Certification */
export interface AgentCertification {
  certId: string;
  agentId: string;
  modelId: string;
  role: string;
  capabilityScope: readonly string[];
  riskLevel: 'low' | 'medium' | 'high' | 'critical';
  evalRef: string;
  status: 'active' | 'expired' | 'revoked';
  expiresAt: string;
  modelVersion: string;
  providerId: string;
}

/* 4.9R — Autonomy Boundary */
export interface AutonomyBoundary {
  boundaryId: string;
  agentId: string;
  level: 'observe' | 'recommend' | 'act_approved' | 'act_autonomous';
  allowedActions: readonly string[];
  prohibitedActions: readonly string[];
  maxDuration: string;
  maxIterations: number;
  maxCost: number;
  maxDelegationDepth: number;
  killSwitchAuthority: string;
}

/* 4.9S — Self-Improvement */
export interface SelfImprovementProposal {
  proposalId: string;
  targetComponent: string;
  changeDescription: string;
  evidenceThreshold: number;
  evaluationRef: string;
  simulationRef: string;
  status: 'proposed' | 'approved' | 'rolled_out' | 'rolled_back';
  approvedBy?: string;
}

/* 4.9T — Emergency Powers */
export interface EmergencyAuthority {
  emergencyId: string;
  type: string;
  declaredBy: string;
  scope: readonly string[];
  permittedActions: readonly string[];
  prohibitedActions: readonly string[];
  status: 'active' | 'expired' | 'revoked';
  declaredAt: string;
  expiresAt: string;
  renewedAt?: string;
}

/* 4.9U — Anti-Abuse */
export interface AbuseSignal {
  signalId: string;
  type: 'authority_misuse' | 'approval_concentration' | 'audit_suppression' | 'policy_capture' | 'conflict_of_interest';
  severity: InvariantSeverity;
  description: string;
  evidence: string;
  status: 'detected' | 'investigating' | 'resolved' | 'false_positive';
}

/* 4.9V — Transparency */
export interface TransparencyArtifact {
  artifactId: string;
  type: 'decision_summary' | 'authority_summary' | 'risk_summary' | 'model_involvement';
  audience: 'internal' | 'tenant' | 'organization' | 'regulator';
  content: string;
  redacted: boolean;
  generatedAt: string;
}

/* 4.9W — Sovereign Trust */
export interface SovereignTrustProfile {
  profileId: string;
  organizationId: string;
  keyRef: string;
  algorithm: string;
  status: 'active' | 'compromised' | 'revoked';
  rotatedAt?: string;
}

/* 4.9X — Constitutional Simulation */
export interface ConstitutionalSimulation {
  simulationId: string;
  scenario: string;
  expectedInvariants: readonly string[];
  failureInjections: readonly string[];
  result: 'passed' | 'failed' | 'inconclusive';
  findings: readonly string[];
  resilienceScore: number;
  executedAt: string;
}

/* 4.9Y — Governance Health */
export interface GovernanceHealthAssessment {
  assessmentId: string;
  organizationId: string;
  activeInvariants: number;
  openAppeals: number;
  openDisputes: number;
  activeEmergencies: number;
  certifiedAgents: number;
  abuseSignals: number;
  overallHealth: 'healthy' | 'warning' | 'critical';
  assessedAt: string;
}
