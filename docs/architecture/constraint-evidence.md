# Constraint & Evidence

## Overview

The Constraint & Evidence module manages architectural constraints, assumptions, and supporting evidence. It provides validation engines for detecting unsupported claims, conflicting evidence, and assumption expiration.

## Core Concepts

### Constraint

Represents a limitation or restriction on the architecture:

```typescript
interface Constraint {
  constraintId: string;
  projectId: string;
  type: ConstraintType;
  description: string;
  source: ConstraintSource;
  impact: ImpactLevel;
  flexibility: FlexibilityLevel;
  rationale: string;
  evidence: EvidenceReference[];
  status: ConstraintStatus;
  expirationDate?: string;
  createdAt: string;
  updatedAt: string;
}

type ConstraintType = 
  | 'technical'        // Technology limitations
  | 'business'         // Budget, timeline, resources
  | 'regulatory'       // Compliance, legal
  | 'organizational'   // Skills, processes
  | 'environmental';   // Infrastructure, network

type ConstraintSource = 
  | 'regulation'
  | 'policy'
  | 'stakeholder'
  | 'technology'
  | 'resource'
  | 'inferred';

type ImpactLevel = 'critical' | 'high' | 'medium' | 'low';
type FlexibilityLevel = 'hard' | 'soft' | 'negotiable';
type ConstraintStatus = 'active' | 'relaxed' | 'removed' | 'expired';
```

### Assumption

Represents something assumed to be true without verification:

```typescript
interface Assumption {
  assumptionId: string;
  projectId: string;
  statement: string;
  type: AssumptionType;
  confidence: number; // 0.0 to 1.0
  evidence: EvidenceReference[];
  dependencies: string[]; // Other assumption IDs
  expirationDate?: string;
  validationPlan?: ValidationPlan;
  status: AssumptionStatus;
  provenance: ProvenanceRecord;
  createdAt: string;
  updatedAt: string;
}

type AssumptionType = 
  | 'technical'        // Technology capabilities
  | 'business'         // Market, users
  | 'organizational'   // Skills, processes
  | 'environmental';   // Infrastructure, network

type AssumptionStatus = 
  | 'active'
  | 'validated'
  | 'invalidated'
  | 'expired'
  | 'needs_validation';

interface ValidationPlan {
  method: 'test' | 'prototype' | 'research' | 'expert_review';
  responsible: string;
  deadline: string;
  criteria: string;
  status: 'planned' | 'in_progress' | 'completed' | 'failed';
  results?: string;
}
```

### Evidence

Represents supporting information for constraints, assumptions, or decisions:

```typescript
interface Evidence {
  evidenceId: string;
  projectId: string;
  type: EvidenceType;
  source: EvidenceSource;
  title: string;
  description: string;
  content: string;
  credibility: CredibilityLevel;
  recency: string; // ISO date
  relevance: RelevanceLevel;
  tags: string[];
  linkedArtifacts: string[]; // Artifact IDs
  createdAt: string;
  updatedAt: string;
}

type EvidenceType = 
  | 'document'         // Reports, specifications
  | 'data'             // Metrics, benchmarks
  | 'expert_opinion'   // Reviews, consultations
  | 'experiment'       // Tests, prototypes
  | 'observation';     // Monitoring, logs

type EvidenceSource = 
  | 'internal'         // Organization
  | 'external'         // Third-party
  | 'academic'         // Research
  | 'industry'         // Standards, best practices
  | 'empirical';       // Measured data

type CredibilityLevel = 'high' | 'medium' | 'low' | 'unverified';
type RelevanceLevel = 'direct' | 'indirect' | 'analogous' | 'weak';
```

## Validation Engines

### Unsupported Claim Detection

Identifies claims without sufficient evidence:

```typescript
interface UnsupportedClaimDetection {
  projectId: string;
  unsupportedClaims: UnsupportedClaimMatch[];
}

interface UnsupportedClaimMatch {
  artifactId: string;
  artifactType: 'constraint' | 'assumption' | 'decision';
  claim: string;
  issue: UnsupportedIssue;
  severity: 'critical' | 'important' | 'minor';
  suggestion: string;
}

type UnsupportedIssue = 
  | 'no_evidence'
  | 'insufficient_evidence'
  | 'low_credibility_evidence'
  | 'outdated_evidence'
  | 'irrelevant_evidence';
```

**Detection Rules**:
- Constraints must have at least one evidence reference
- Assumptions with confidence > 0.8 need strong evidence
- Decisions must have evidence for each alternative considered
- Evidence older than 2 years flagged as outdated
- Evidence with credibility < 'medium' flagged

### Conflicting Evidence Detection

Identifies contradictory evidence:

```typescript
interface ConflictingEvidenceDetection {
  projectId: string;
  conflicts: EvidenceConflict[];
}

interface EvidenceConflict {
  conflictId: string;
  evidenceA: string;
  evidenceB: string;
  conflictType: EvidenceConflictType;
  description: string;
  severity: 'high' | 'medium' | 'low';
  resolution: ConflictResolution;
}

type EvidenceConflictType = 
  | 'direct_contradiction'  // Opposite claims
  | 'data_conflict'         // Different measurements
  | 'methodology_conflict'  // Different approaches
  | 'temporal_conflict';    // Different time periods

interface ConflictResolution {
  preferredEvidence?: string;
  reasoning: string;
  suggestedAction: 'investigate' | 'prioritize' | 'reconcile' | 'discard';
}
```

**Examples**:
- Evidence A: "System handles 1000 RPS" vs Evidence B: "System handles 500 RPS"
- Evidence A: "Users prefer mobile" vs Evidence B: "Users prefer desktop"
- Evidence A: "Cost is $10K/month" (2024) vs Evidence B: "Cost is $15K/month" (2026)

### Stale Assumption Detection

Identifies assumptions that may no longer be valid:

```typescript
interface StaleAssumptionDetection {
  projectId: string;
  staleAssumptions: StaleAssumptionMatch[];
}

interface StaleAssumptionMatch {
  assumptionId: string;
  statement: string;
  stalenessType: StalenessType;
  age?: number; // Days since last validation
  risk: 'high' | 'medium' | 'low';
  suggestion: string;
  validationNeeded: boolean;
}

type StalenessType = 
  | 'expired'              // Past expiration date
  | 'long_unvalidated'     // Not validated in >180 days
  | 'context_changed'      // Project context changed
  | 'evidence_outdated'     // Supporting evidence outdated
  | 'dependency_invalidated'; // Dependent assumption invalidated
```

**Detection Rules**:
- Assumptions with expiration date past → Expired
- Assumptions not validated in 180 days → Long unvalidated
- Assumptions with evidence older than 2 years → Evidence outdated
- Assumptions depending on invalidated assumptions → Dependency invalidated
- High-confidence assumptions (>0.8) without recent validation → High risk

## Service Layer

### Constraint Evidence Service

```typescript
interface ConstraintEvidenceService {
  // Constraint management
  createConstraint(input: ConstraintInput): Promise<Result<Constraint>>;
  updateConstraint(constraint: Constraint): Promise<Result<Constraint>>;
  findConstraintById(constraintId: string): Promise<Result<Constraint>>;
  listConstraintsByProject(projectId: string): Promise<Result<Constraint[]>>;
  listConstraintsByType(projectId: string, type: ConstraintType): Promise<Result<Constraint[]>>;
  
  // Assumption management
  createAssumption(input: AssumptionInput): Promise<Result<Assumption>>;
  updateAssumption(assumption: Assumption): Promise<Result<Assumption>>;
  findAssumptionById(assumptionId: string): Promise<Result<Assumption>>;
  listAssumptionsByProject(projectId: string): Promise<Result<Assumption[]>>;
  validateAssumption(assumptionId: string, results: string): Promise<Result<Assumption>>;
  
  // Evidence management
  createEvidence(input: EvidenceInput): Promise<Result<Evidence>>;
  updateEvidence(evidence: Evidence): Promise<Result<Evidence>>;
  findEvidenceById(evidenceId: string): Promise<Result<Evidence>>;
  listEvidenceByProject(projectId: string): Promise<Result<Evidence[]>>;
  linkEvidenceToArtifact(evidenceId: string, artifactId: string): Promise<Result<void>>;
  
  // Validation
  detectUnsupportedClaims(projectId: string): Promise<Result<UnsupportedClaimDetection>>;
  detectConflictingEvidence(projectId: string): Promise<Result<ConflictingEvidenceDetection>>;
  detectStaleAssumptions(projectId: string): Promise<Result<StaleAssumptionDetection>>;
  validateAll(projectId: string): Promise<Result<ValidationReport>>;
}
```

### Validation Report

```typescript
interface ValidationReport {
  projectId: string;
  timestamp: string;
  unsupportedClaims: UnsupportedClaimMatch[];
  conflictingEvidence: EvidenceConflict[];
  staleAssumptions: StaleAssumptionMatch[];
  summary: ValidationSummary;
  recommendations: string[];
}

interface ValidationSummary {
  totalConstraints: number;
  totalAssumptions: number;
  totalEvidence: number;
  issuesFound: number;
  criticalIssues: number;
  validationScore: number; // 0 to 100
}
```

## Repository Layer

### Constraint Repository

```typescript
interface ConstraintRepository {
  save(constraint: Constraint): Promise<void>;
  findById(constraintId: string): Promise<Constraint | null>;
  listByProject(projectId: string): Promise<Constraint[]>;
  listByType(projectId: string, type: ConstraintType): Promise<Constraint[]>;
  update(constraint: Constraint): Promise<void>;
  delete(constraintId: string): Promise<void>;
}
```

### Assumption Repository

```typescript
interface AssumptionRepository {
  save(assumption: Assumption): Promise<void>;
  findById(assumptionId: string): Promise<Assumption | null>;
  listByProject(projectId: string): Promise<Assumption[]>;
  listByStatus(projectId: string, status: AssumptionStatus): Promise<Assumption[]>;
  listExpired(projectId: string): Promise<Assumption[]>;
  update(assumption: Assumption): Promise<void>;
  delete(assumptionId: string): Promise<void>;
}
```

### Evidence Repository

```typescript
interface EvidenceRepository {
  save(evidence: Evidence): Promise<void>;
  findById(evidenceId: string): Promise<Evidence | null>;
  listByProject(projectId: string): Promise<Evidence[]>;
  listByType(projectId: string, type: EvidenceType): Promise<Evidence[]>;
  listByArtifact(artifactId: string): Promise<Evidence[]>;
  update(evidence: Evidence): Promise<void>;
  delete(evidenceId: string): Promise<void>;
}
```

## Usage Examples

### Creating Constraints

```typescript
const service = createConstraintEvidenceService(
  constraintRepo,
  assumptionRepo,
  evidenceRepo
);

const result = await service.createConstraint({
  projectId: 'proj_123',
  type: 'regulatory',
  description: 'Must comply with GDPR for EU user data',
  source: 'regulation',
  impact: 'critical',
  flexibility: 'hard',
  rationale: 'Legal requirement for processing EU citizen data',
  evidence: ['ev_gdpr_regulation']
});

if (result.ok) {
  console.log('Created constraint:', result.value.constraintId);
}
```

### Creating Assumptions with Validation Plan

```typescript
const result = await service.createAssumption({
  projectId: 'proj_123',
  statement: 'Users will accept 2-second page load times',
  type: 'business',
  confidence: 0.6,
  evidence: ['ev_competitor_benchmark'],
  validationPlan: {
    method: 'test',
    responsible: 'UX Team',
    deadline: '2026-09-01',
    criteria: 'User satisfaction > 80% in usability testing',
    status: 'planned'
  }
});
```

### Detecting Unsupported Claims

```typescript
const detection = await service.detectUnsupportedClaims('proj_123');

if (detection.ok) {
  detection.value.unsupportedClaims.forEach(claim => {
    console.log(`Unsupported: ${claim.claim}`);
    console.log(`Issue: ${claim.issue}`);
    console.log(`Suggestion: ${claim.suggestion}`);
  });
}
```

### Validating Assumptions

```typescript
const result = await service.validateAssumption(
  'ass_123',
  'Usability testing showed 85% satisfaction with 1.8s load time'
);

if (result.ok) {
  console.log('Assumption status:', result.value.status); // 'validated'
  console.log('New confidence:', result.value.confidence); // Increased
}
```

## Best Practices

### 1. Document All Constraints

```typescript
// ✅ Good - Explicit constraint with evidence
const constraint = {
  type: 'business',
  description: 'Budget limited to $50K/month',
  source: 'stakeholder',
  impact: 'high',
  flexibility: 'soft',
  evidence: ['ev_budget_approval']
};

// ❌ Bad - Implicit constraint
// (Not documented, discovered later)
```

### 2. Validate Assumptions Early

```typescript
// ✅ Good - Validate high-confidence assumptions
const highConfidence = assumptions.filter(a => a.confidence > 0.8);
for (const assumption of highConfidence) {
  if (assumption.status === 'needs_validation') {
    await validateAssumption(assumption.assumptionId);
  }
}
```

### 3. Track Evidence Quality

```typescript
// ✅ Good - Assess evidence credibility
const evidence = await service.createEvidence({
  type: 'data',
  source: 'empirical',
  credibility: 'high',
  recency: new Date().toISOString(),
  relevance: 'direct'
});
```

### 4. Set Expiration Dates

```typescript
// ✅ Good - Time-bound assumptions
const assumption = {
  statement: 'Current API will support our needs',
  expirationDate: '2026-12-31', // Review before end of year
  validationPlan: {
    method: 'prototype',
    deadline: '2026-11-01'
  }
};
```

### 5. Run Regular Validation

```typescript
// ✅ Good - Monthly validation
const report = await service.validateAll('proj_123');
if (report.value.summary.criticalIssues > 0) {
  await notifyTeam(report.value);
  await createValidationTasks(report.value);
}
```

## Testing

### Unit Tests

```typescript
describe('Unsupported Claim Detection', () => {
  it('detects constraints without evidence', () => {
    const constraints = [
      createConstraint({ evidence: [] })
    ];
    
    const detection = detectUnsupportedClaims(constraints);
    expect(detection.unsupportedClaims).toHaveLength(1);
    expect(detection.unsupportedClaims[0].issue).toBe('no_evidence');
  });
  
  it('detects low credibility evidence', () => {
    const constraints = [
      createConstraint({
        evidence: [createEvidence({ credibility: 'low' })]
      })
    ];
    
    const detection = detectUnsupportedClaims(constraints);
    expect(detection.unsupportedClaims[0].issue).toBe('low_credibility_evidence');
  });
});

describe('Stale Assumption Detection', () => {
  it('detects expired assumptions', () => {
    const assumptions = [
      createAssumption({
        expirationDate: '2025-01-01', // Past date
        status: 'active'
      })
    ];
    
    const detection = detectStaleAssumptions(assumptions);
    expect(detection.staleAssumptions).toHaveLength(1);
    expect(detection.staleAssumptions[0].stalenessType).toBe('expired');
  });
});
```

## Known Limitations

1. **Evidence Quality Assessment**: Credibility scoring is subjective
2. **No Auto-Validation**: Assumptions require manual validation
3. **Limited Conflict Resolution**: Conflicts require human judgment
4. **No Evidence Synthesis**: Cannot combine multiple evidence sources
5. **Static Analysis**: Does not track evidence changes over time

## Future Enhancements (Phase 4.5)

1. **AI-Powered Evidence Analysis**: Use LLMs to assess evidence quality
2. **Auto-Validation Suggestions**: AI-generated validation plans
3. **Evidence Synthesis**: Combine multiple evidence sources
4. **Temporal Tracking**: Track evidence and assumption changes over time
5. **Integration with Decisions**: Link evidence to architecture decisions

## References

- [Requirement Discovery](./requirement-discovery.md)
- [Stakeholder & Goal](./stakeholder-goal.md)
- [Quality Attributes](./quality-attributes.md)

---

**Document Version**: 1.0.0  
**Last Updated**: 2026-07-30  
**Maintainers**: ORIVOX Architecture Team
