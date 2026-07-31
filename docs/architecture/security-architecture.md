# Security Architecture

## Overview

The Security Architecture module provides threat modeling, security control analysis, and compliance tracking. It helps architects identify security risks, design mitigations, and ensure compliance with security standards.

## Core Concepts

### Security Architecture

Overall security posture:

```typescript
interface SecurityArchitecture {
  securityId: string;
  projectId: string;
  blueprintId: string;
  threatModel: ThreatModel;
  securityControls: SecurityControl[];
  complianceRequirements: ComplianceRequirement[];
  securityDecisions: SecurityDecision[];
  risks: SecurityRisk[];
  status: SecurityStatus;
  lastAssessment: string;
  nextAssessment: string;
  createdAt: string;
  updatedAt: string;
}

type SecurityStatus = 
  | 'not_assessed'
  | 'assessed'
  | 'compliant'
  | 'non_compliant'
  | 'at_risk';
```

### Threat Model

Systematic identification of threats:

```typescript
interface ThreatModel {
  modelId: string;
  methodology: ThreatModelingMethod;
  assets: SecurityAsset[];
  threats: Threat[];
  attackVectors: AttackVector[];
  trustBoundaries: TrustBoundary[];
  dataFlows: DataFlow[];
}

type ThreatModelingMethod = 
  | 'stride'
  | 'dread'
  | 'attack_trees'
  | 'persona_non_grata'
  | 'linicun';

interface SecurityAsset {
  assetId: string;
  name: string;
  type: AssetType;
  value: AssetValue;
  sensitivity: SensitivityLevel;
  location: string;
  owner: string;
}

type AssetType = 
  | 'data'
  | 'system'
  | 'service'
  | 'credential'
  | 'key';

type AssetValue = 'critical' | 'high' | 'medium' | 'low';
type SensitivityLevel = 'public' | 'internal' | 'confidential' | 'restricted';

interface Threat {
  threatId: string;
  name: string;
  description: string;
  category: ThreatCategory;
  stride: STRIDECategories;
  likelihood: ThreatLikelihood;
  impact: ThreatImpact;
  risk: ThreatRisk;
  affectedAssets: string[]; // Asset IDs
  mitigations: string[]; // Control IDs
  status: ThreatStatus;
}

type ThreatCategory = 
  | 'spoofing'
  | 'tampering'
  | 'repudiation'
  | 'information_disclosure'
  | 'denial_of_service'
  | 'elevation_of_privilege';

interface STRIDECategories {
  spoofing: boolean;
  tampering: boolean;
  repudiation: boolean;
  informationDisclosure: boolean;
  denialOfService: boolean;
  elevationOfPrivilege: boolean;
}

type ThreatLikelihood = 'certain' | 'likely' | 'possible' | 'unlikely' | 'rare';
type ThreatImpact = 'catastrophic' | 'major' | 'moderate' | 'minor' | 'negligible';
type ThreatRisk = 'critical' | 'high' | 'medium' | 'low';
type ThreatStatus = 'identified' | 'mitigated' | 'accepted' | 'transferred';
```

**STRIDE Threat Categories**:
- **S**poofing: Pretending to be something/someone else
- **T**ampering: Modifying data or code
- **R**epudiation: Claiming to not have performed an action
- **I**nformation Disclosure: Exposing information to unauthorized parties
- **D**enial of Service: Making system unavailable
- **E**levation of Privilege: Gaining capabilities without authorization

### Security Control

Measures to mitigate threats:

```typescript
interface SecurityControl {
  controlId: string;
  name: string;
  description: string;
  type: ControlType;
  category: ControlCategory;
  implementation: string;
  effectiveness: ControlEffectiveness;
  cost: ControlCost;
  mitigates: string[]; // Threat IDs
  status: ControlStatus;
  evidence: EvidenceReference[];
}

type ControlType = 
  | 'preventive'
  | 'detective'
  | 'corrective'
  | 'deterrent'
  | 'compensating';

type ControlCategory = 
  | 'authentication'
  | 'authorization'
  | 'encryption'
  | 'auditing'
  | 'monitoring'
  | 'backup'
  | 'network'
  | 'physical';

type ControlEffectiveness = 'high' | 'medium' | 'low';
type ControlCost = 'high' | 'medium' | 'low';
type ControlStatus = 'implemented' | 'planned' | 'not_implemented';
```

**Common Security Controls**:
- **Authentication**: OAuth2, MFA, SSO
- **Authorization**: RBAC, ABAC, ACL
- **Encryption**: TLS, AES-256, RSA
- **Auditing**: Audit logs, SIEM
- **Monitoring**: IDS/IPS, WAF, DLP
- **Backup**: Automated backups, disaster recovery

### Compliance Requirement

Regulatory and standard requirements:

```typescript
interface ComplianceRequirement {
  requirementId: string;
  standard: ComplianceStandard;
  control: string;
  description: string;
  level: ComplianceLevel;
  status: ComplianceStatus;
  evidence: EvidenceReference[];
  lastAudit: string;
  nextAudit: string;
  gaps: ComplianceGap[];
}

type ComplianceStandard = 
  | 'pci_dss'
  | 'hipaa'
  | 'gdpr'
  | 'sox'
  | 'iso_27001'
  | 'nist_csf'
  | 'owasp_top_10';

type ComplianceLevel = 'required' | 'recommended' | 'optional';
type ComplianceStatus = 'compliant' | 'non_compliant' | 'partial' | 'not_assessed';

interface ComplianceGap {
  gapId: string;
  description: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  remediation: string;
  estimatedEffort: string;
  deadline: string;
}
```

### Security Risk

Quantified security risks:

```typescript
interface SecurityRisk {
  riskId: string;
  threatId: string;
  description: string;
  likelihood: number; // 1-5
  impact: number; // 1-5
  riskScore: number; // likelihood * impact
  riskLevel: RiskLevel;
  treatment: RiskTreatment;
  residualRisk: number;
  acceptedBy?: string;
  acceptedAt?: string;
}

type RiskLevel = 'critical' | 'high' | 'medium' | 'low';

type RiskTreatment = 
  | 'mitigate'
  | 'transfer'
  | 'accept'
  | 'avoid';
```

## Service Layer

### Security Architecture Service

```typescript
interface SecurityArchitectureService {
  // Security architecture management
  createSecurityArchitecture(input: SecurityArchitectureInput): Promise<Result<SecurityArchitecture>>;
  updateSecurityArchitecture(arch: SecurityArchitecture): Promise<Result<SecurityArchitecture>>;
  findSecurityArchitectureById(securityId: string): Promise<Result<SecurityArchitecture>>;
  findSecurityArchitectureByBlueprint(blueprintId: string): Promise<Result<SecurityArchitecture>>;
  
  // Threat modeling
  createThreatModel(blueprintId: string, methodology: ThreatModelingMethod): Promise<Result<ThreatModel>>;
  updateThreatModel(model: ThreatModel): Promise<Result<ThreatModel>>;
  identifyThreats(modelId: string): Promise<Result<Threat[]>>;
  assessThreat(threatId: string): Promise<Result<ThreatRisk>>;
  
  // Security controls
  createControl(input: SecurityControlInput): Promise<Result<SecurityControl>>;
  updateControl(control: SecurityControl): Promise<Result<SecurityControl>>;
  listControlsByProject(projectId: string): Promise<Result<SecurityControl[]>>;
  recommendControls(threatId: string): Promise<Result<SecurityControl[]>>;
  assessControlEffectiveness(controlId: string): Promise<Result<ControlEffectiveness>>;
  
  // Compliance
  createComplianceRequirement(input: ComplianceRequirementInput): Promise<Result<ComplianceRequirement>>;
  updateComplianceRequirement(req: ComplianceRequirement): Promise<Result<ComplianceRequirement>>;
  listComplianceByProject(projectId: string): Promise<Result<ComplianceRequirement[]>>;
  assessCompliance(requirementId: string): Promise<Result<ComplianceStatus>>;
  identifyGaps(projectId: string): Promise<Result<ComplianceGap[]>>;
  
  // Risk management
  calculateRisk(threatId: string): Promise<Result<SecurityRisk>>;
  treatRisk(riskId: string, treatment: RiskTreatment): Promise<Result<SecurityRisk>>;
  acceptRisk(riskId: string, acceptedBy: string, rationale: string): Promise<Result<SecurityRisk>>;
  listRisksByProject(projectId: string): Promise<Result<SecurityRisk[]>>;
  generateRiskMatrix(projectId: string): Promise<Result<RiskMatrix>>;
  
  // Assessment
  assessSecurity(projectId: string): Promise<Result<SecurityAssessment>>;
  generateSecurityReport(projectId: string): Promise<Result<SecurityReport>>;
}
```

### Security Architecture Input

```typescript
interface SecurityArchitectureInput {
  projectId: string;
  blueprintId: string;
  methodology?: ThreatModelingMethod;
}

interface SecurityControlInput {
  projectId: string;
  name: string;
  description: string;
  type: ControlType;
  category: ControlCategory;
  implementation: string;
  mitigates: string[];
}

interface ComplianceRequirementInput {
  projectId: string;
  standard: ComplianceStandard;
  control: string;
  description: string;
  level: ComplianceLevel;
}
```

### Security Assessment

```typescript
interface SecurityAssessment {
  projectId: string;
  timestamp: string;
  threatModel: ThreatModelAssessment;
  controls: ControlAssessment;
  compliance: ComplianceAssessment;
  risks: RiskAssessment;
  overallScore: number; // 0 to 100
  grade: SecurityGrade;
  recommendations: string[];
}

type SecurityGrade = 'A' | 'B' | 'C' | 'D' | 'F';

interface ThreatModelAssessment {
  totalThreats: number;
  mitigatedThreats: number;
  unmitigatedThreats: number;
  criticalThreats: number;
  coverage: number; // percentage
}

interface ControlAssessment {
  totalControls: number;
  implementedControls: number;
  plannedControls: number;
  effectiveness: number; // average effectiveness score
}

interface ComplianceAssessment {
  totalRequirements: number;
  compliantRequirements: number;
  nonCompliantRequirements: number;
  gaps: number;
  complianceRate: number; // percentage
}

interface RiskAssessment {
  totalRisks: number;
  criticalRisks: number;
  highRisks: number;
  mediumRisks: number;
  lowRisks: number;
  acceptedRisks: number;
  residualRiskScore: number;
}

interface RiskMatrix {
  rows: RiskMatrixRow[];
}

interface RiskMatrixRow {
  likelihood: ThreatLikelihood;
  impacts: Record<ThreatImpact, Threat[]>;
}
```

## Usage Examples

### Creating Threat Model

```typescript
const service = createSecurityArchitectureService(
  securityRepo,
  threatRepo,
  controlRepo,
  complianceRepo
);

const threatModel = await service.createThreatModel('blue_123', 'stride');

if (threatModel.ok) {
  console.log('Created threat model:', threatModel.value.modelId);
  
  // Identify threats
  const threats = await service.identifyThreats(threatModel.value.modelId);
  if (threats.ok) {
    console.log('Identified threats:', threats.value.length);
    threats.value.forEach(threat => {
      console.log(`  ${threat.name}: ${threat.category}`);
    });
  }
}
```

### Implementing Security Controls

```typescript
const control = await service.createControl({
  projectId: 'proj_123',
  name: 'Multi-Factor Authentication',
  description: 'Require MFA for all user logins',
  type: 'preventive',
  category: 'authentication',
  implementation: 'Implement TOTP-based MFA using authenticator apps',
  mitigates: ['threat_spoofing_001', 'threat_elevation_001']
});

if (control.ok) {
  console.log('Created control:', control.value.controlId);
  
  // Assess effectiveness
  const effectiveness = await service.assessControlEffectiveness(control.value.controlId);
  console.log('Effectiveness:', effectiveness.value);
}
```

### Managing Compliance

```typescript
const requirement = await service.createComplianceRequirement({
  projectId: 'proj_123',
  standard: 'pci_dss',
  control: 'Requirement 3.4',
  description: 'Render PAN unreadable anywhere it is stored',
  level: 'required'
});

if (requirement.ok) {
  // Assess compliance
  const status = await service.assessCompliance(requirement.value.requirementId);
  console.log('Compliance status:', status.value);
  
  // Identify gaps
  const gaps = await service.identifyGaps('proj_123');
  if (gaps.ok && gaps.value.length > 0) {
    console.log('Compliance gaps:');
    gaps.value.forEach(gap => {
      console.log(`  ${gap.description} (${gap.severity})`);
      console.log(`    Remediation: ${gap.remediation}`);
    });
  }
}
```

### Calculating Risk

```typescript
const risk = await service.calculateRisk('threat_123');

if (risk.ok) {
  console.log('Risk Assessment:');
  console.log(`  Likelihood: ${risk.value.likelihood}`);
  console.log(`  Impact: ${risk.value.impact}`);
  console.log(`  Risk Score: ${risk.value.riskScore}`);
  console.log(`  Risk Level: ${risk.value.riskLevel}`);
  
  // Treat risk
  if (risk.value.riskLevel === 'high') {
    const treated = await service.treatRisk(risk.value.riskId, 'mitigate');
    console.log('Residual risk:', treated.value.residualRisk);
  }
}
```

### Generating Security Report

```typescript
const report = await service.generateSecurityReport('proj_123');

if (report.ok) {
  console.log('Security Report:');
  console.log(`  Overall Score: ${report.value.assessment.overallScore}/100`);
  console.log(`  Grade: ${report.value.assessment.grade}`);
  
  console.log('\nThreat Model:');
  console.log(`  Total Threats: ${report.value.assessment.threatModel.totalThreats}`);
  console.log(`  Mitigated: ${report.value.assessment.threatModel.mitigatedThreats}`);
  console.log(`  Coverage: ${report.value.assessment.threatModel.coverage}%`);
  
  console.log('\nControls:');
  console.log(`  Implemented: ${report.value.assessment.controls.implementedControls}`);
  console.log(`  Effectiveness: ${report.value.assessment.controls.effectiveness}`);
  
  console.log('\nCompliance:');
  console.log(`  Compliance Rate: ${report.value.assessment.compliance.complianceRate}%`);
  console.log(`  Gaps: ${report.value.assessment.compliance.gaps}`);
  
  console.log('\nRecommendations:');
  report.value.assessment.recommendations.forEach(rec => {
    console.log(`  - ${rec}`);
  });
}
```

## Best Practices

### 1. Threat Model Early

```typescript
// ✅ Good - Threat model before design
const threatModel = await service.createThreatModel(blueprintId, 'stride');
const threats = await service.identifyThreats(threatModel.value.modelId);

// Design with threats in mind
const blueprint = await generateSecureBlueprint(blueprintId, threats.value);
```

### 2. Implement Defense in Depth

```typescript
// ✅ Good - Multiple layers of controls
const controls = [
  await service.createControl({ type: 'preventive', /* ... */ }),
  await service.createControl({ type: 'detective', /* ... */ }),
  await service.createControl({ type: 'corrective', /* ... */ })
];
```

### 3. Assess Control Effectiveness

```typescript
// ✅ Good - Regular effectiveness assessment
const controls = await service.listControlsByProject('proj_123');
for (const control of controls.value) {
  const effectiveness = await service.assessControlEffectiveness(control.controlId);
  if (effectiveness.value === 'low') {
    await improveControl(control.controlId);
  }
}
```

### 4. Track Compliance Continuously

```typescript
// ✅ Good - Continuous compliance monitoring
const gaps = await service.identifyGaps('proj_123');
if (gaps.value.length > 0) {
  await createRemediationPlan(gaps.value);
  await scheduleComplianceAudit();
}
```

### 5. Accept Risks Formally

```typescript
// ✅ Good - Formal risk acceptance
if (risk.riskLevel === 'medium' && mitigation.cost > benefit) {
  await service.acceptRisk(
    risk.riskId,
    'cto@company.com',
    'Cost of mitigation exceeds potential loss'
  );
}
```

## Known Limitations

1. **Manual Threat Identification**: Requires expert knowledge
2. **No Auto-Mitigation**: Controls must be manually implemented
3. **Limited Automation**: No automated security testing
4. **Subjective Scoring**: Risk scores are subjective
5. **No Penetration Testing**: Does not include actual security testing

## Future Enhancements (Phase 4.5)

1. **Automated Threat Detection**: AI-powered threat identification
2. **Security Testing Integration**: Integrate with SAST/DAST tools
3. **Automated Compliance**: Automated compliance checking
4. **Security Metrics**: Advanced security metrics and dashboards
5. **Incident Response**: Integration with incident response processes

## References

- [Blueprint Generation](./blueprint-generation.md)
- [Review Engine](./review-engine.md)
- [Compliance](./compliance.md) (Phase 4.5)

---

**Document Version**: 1.0.0  
**Last Updated**: 2026-07-30  
**Maintainers**: ORIVOX Architecture Team
