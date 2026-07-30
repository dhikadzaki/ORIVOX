export const SECURITY_ARCH_SCHEMA_VERSION = '1.0';

export type SecurityDataClassification =
  | 'public'
  | 'internal'
  | 'confidential'
  | 'restricted'
  | 'regulated';

export const SECURITY_DATA_CLASSIFICATIONS = Object.freeze([
  'public',
  'internal',
  'confidential',
  'restricted',
  'regulated',
] as const satisfies readonly SecurityDataClassification[]);

export type ThreatSeverity = 'critical' | 'high' | 'medium' | 'low';
export type ThreatLikelihood = 'very_low' | 'low' | 'medium' | 'high' | 'very_high';

export type ControlStatus = 'proposed' | 'implemented' | 'tested' | 'failed' | 'superseded';
export type ComplianceStatus = 'compliant' | 'non_compliant' | 'partially_compliant' | 'not_assessed';

export type Asset = Readonly<{
  id: string;
  name: string;
  type: string;
  classification: SecurityDataClassification;
  owner: string;
  description: string;
  location: string;
  tags: readonly string[];
}>;

export type Actor = Readonly<{
  id: string;
  name: string;
  role: string;
  privileges: readonly string[];
  trustLevel: number;
}>;

export type SecurityTrustBoundary = Readonly<{
  name: string;
  type: string;
  description: string;
  entities: readonly string[];
  controls: readonly string[];
}>;

export type ThreatActor = Readonly<{
  id: string;
  name: string;
  motivation: string;
  capability: string;
  likelihood: ThreatLikelihood;
}>;

export type AttackSurface = Readonly<{
  id: string;
  name: string;
  vector: string;
  protocol: string;
  authentication: string;
  exposure: 'internal' | 'external' | 'partner';
}>;

export type ThreatScenario = Readonly<{
  id: string;
  description: string;
  precondition: string;
  attackSteps: readonly string[];
  postcondition: string;
}>;

export type Threat = Readonly<{
  id: string;
  name: string;
  actor: ThreatActor;
  attackSurface: AttackSurface;
  scenario: ThreatScenario;
  severity: ThreatSeverity;
  likelihood: ThreatLikelihood;
  impact: string;
  affectedAssets: readonly string[];
  tags: readonly string[];
}>;

export type SecurityControl = Readonly<{
  id: string;
  name: string;
  category: string;
  implementation: string;
  description: string;
  status: ControlStatus;
  effectiveness: number;
}>;

export type Mitigation = Readonly<{
  id: string;
  threatId: string;
  control: SecurityControl;
  status: ControlStatus;
  residualRisk: ThreatSeverity;
  implementedAt?: string;
  verifiedAt?: string;
}>;

export type ComplianceRequirement = Readonly<{
  id: string;
  standard: string;
  controlId: string;
  description: string;
  status: ComplianceStatus;
  evidence: readonly ComplianceEvidence[];
  gapAnalysis: string;
}>;

export type ComplianceEvidence = Readonly<{
  id: string;
  requirementId: string;
  description: string;
  sourceRef: string;
  collectedAt: string;
  collectedBy: string;
  validUntil?: string;
}>;

export type ControlGap = Readonly<{
  id: string;
  controlId: string;
  description: string;
  severity: ThreatSeverity;
  remediation: string;
  targetDate?: string;
}>;

export type AuthReview = Readonly<{
  id: string;
  reviewedAt: string;
  reviewer: string;
  mechanism: string;
  findings: readonly string[];
  passed: boolean;
  recommendations: readonly string[];
}>;

export type AuthzReview = Readonly<{
  id: string;
  reviewedAt: string;
  reviewer: string;
  model: string;
  findings: readonly string[];
  passed: boolean;
  recommendations: readonly string[];
}>;

export type SecretManagementReview = Readonly<{
  id: string;
  reviewedAt: string;
  reviewer: string;
  storage: string;
  rotation: string;
  findings: readonly string[];
  passed: boolean;
  recommendations: readonly string[];
}>;

export type DataProtectionReview = Readonly<{
  id: string;
  reviewedAt: string;
  reviewer: string;
  encryptionAtRest: string;
  encryptionInTransit: string;
  masking: string;
  findings: readonly string[];
  passed: boolean;
  recommendations: readonly string[];
}>;

export type SecurityDecision = Readonly<{
  id: string;
  title: string;
  description: string;
  rationale: string;
  implications: readonly string[];
  madeBy: string;
  madeAt: string;
  approvedBy?: string;
  approvedAt?: string;
}>;

export type SecurityArchModel = Readonly<{
  schemaVersion: typeof SECURITY_ARCH_SCHEMA_VERSION;
  id: string;
  projectId: string;
  assets: readonly Asset[];
  actors: readonly Actor[];
  trustBoundaries: readonly SecurityTrustBoundary[];
  dataClassification: SecurityDataClassification;
  threats: readonly Threat[];
  mitigations: readonly Mitigation[];
  controlMappings: Readonly<Record<string, string>>;
  complianceRequirements: readonly ComplianceRequirement[];
  controlGaps: readonly ControlGap[];
  authReviews: readonly AuthReview[];
  authzReviews: readonly AuthzReview[];
  secretReviews: readonly SecretManagementReview[];
  dataProtectionReviews: readonly DataProtectionReview[];
  decisions: readonly SecurityDecision[];
  version: number;
  createdAt: string;
  updatedAt: string;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

const sanitizeSegment = (value: string): string => {
  const normalized = value.trim().toLowerCase().replace(/[^a-z0-9]+/gu, '.').replace(/^\.+|\.+$/gu, '');
  return normalized.length > 0 ? normalized : 'ref';
};

export const deterministicSecurityModelId = (projectId: string, version: number): string =>
  `sec.model.${sanitizeSegment(projectId)}.v${version.toString().padStart(4, '0')}`;

export const deterministicThreatId = (modelId: string, index: number): string =>
  `sec.threat.${sanitizeSegment(modelId)}.${index.toString().padStart(3, '0')}`;

export const deterministicMitigationId = (modelId: string, index: number): string =>
  `sec.mitigation.${sanitizeSegment(modelId)}.${index.toString().padStart(3, '0')}`;

export const deterministicControlId = (name: string): string =>
  `sec.control.${sanitizeSegment(name)}`;

export const deterministicComplianceRequirementId = (standard: string, controlId: string): string =>
  `sec.compliance.${sanitizeSegment(standard)}.${sanitizeSegment(controlId)}`;
