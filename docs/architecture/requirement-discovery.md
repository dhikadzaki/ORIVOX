# Requirement Discovery

## Overview

The Requirement Discovery module provides intelligent detection and analysis of architectural requirements. It includes engines for detecting duplicates, contradictions, ambiguities, and missing details.

## Core Concepts

### Requirement Candidate

A requirement in various stages of validation:

```typescript
interface RequirementCandidate {
  candidateId: string;
  projectId: string;
  title: string;
  description: string;
  status: RequirementStatus;
  type: RequirementType;
  priority: Priority;
  provenance: ProvenanceRecord;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

type RequirementStatus = 
  | 'raw'           // Initial capture
  | 'candidate'     // Detected, needs review
  | 'confirmed'     // Human confirmed
  | 'approved'      // Formally approved
  | 'rejected';     // Rejected or duplicate

type RequirementType = 
  | 'functional'
  | 'non_functional'
  | 'constraint'
  | 'assumption'
  | 'quality_attribute';

type Priority = 'critical' | 'high' | 'medium' | 'low' | 'unknown';
```

## Detection Engines

### 1. Duplicate Detection

Identifies redundant or highly similar requirements:

```typescript
interface DuplicateDetection {
  candidateId: string;
  duplicates: DuplicateMatch[];
}

interface DuplicateMatch {
  matchId: string;
  similarity: number; // 0.0 to 1.0
  matchType: 'exact' | 'semantic' | 'structural';
  reasoning: string;
}
```

**Algorithm**:
1. Text similarity using Levenshtein distance
2. Semantic similarity using keyword overlap
3. Structural similarity using requirement type and priority

**Threshold**: Similarity > 0.85 triggers duplicate warning

### 2. Contradiction Detection

Finds conflicting requirements:

```typescript
interface ContradictionDetection {
  candidateId: string;
  contradictions: ContradictionMatch[];
}

interface ContradictionMatch {
  conflictId: string;
  conflictingCandidateId: string;
  conflictType: 'direct' | 'implicit' | 'temporal';
  severity: 'high' | 'medium' | 'low';
  reasoning: string;
  suggestedResolution?: string;
}
```

**Detection Patterns**:
- **Direct**: "Must support X" vs "Must not support X"
- **Implicit**: "Max 100ms latency" vs "Complex encryption on all requests"
- **Temporal**: "Phase 1: Manual process" vs "Fully automated from day 1"

### 3. Ambiguity Detection

Flags unclear or vague requirements:

```typescript
interface AmbiguityDetection {
  candidateId: string;
  ambiguities: AmbiguityMatch[];
}

interface AmbiguityMatch {
  ambiguityId: string;
  type: AmbiguityType;
  location: string; // Text span
  suggestion: string;
  severity: 'high' | 'medium' | 'low';
}

type AmbiguityType = 
  | 'vague_quantifier'    // "many", "some", "few"
  | 'vague_adjective'     // "fast", "easy", "robust"
  | 'ambiguous_reference' // "the system", "it"
  | 'missing_context'     // Who? When? Where?
  | 'incomplete_condition'; // "if necessary"
```

**Example Detections**:
- ❌ "The system should be fast" → Suggest: "The system should respond within 200ms for 95% of requests"
- ❌ "Support many users" → Suggest: "Support 10,000 concurrent users"
- ❌ "Easy to use" → Suggest: "New users can complete primary task within 5 minutes without training"

### 4. Missing Detail Detection

Identifies requirements lacking sufficient detail:

```typescript
interface MissingDetailDetection {
  candidateId: string;
  missingDetails: MissingDetailMatch[];
}

interface MissingDetailMatch {
  detailId: string;
  type: MissingDetailType;
  description: string;
  importance: 'critical' | 'important' | 'nice_to_have';
  example?: string;
}

type MissingDetailType = 
  | 'acceptance_criteria'
  | 'performance_target'
  | 'error_handling'
  | 'edge_cases'
  | 'dependencies'
  | 'constraints';
```

**Detection Rules**:
- Non-functional requirements must have measurable targets
- Functional requirements must have acceptance criteria
- All requirements should specify error handling
- Critical requirements must list dependencies

## Service Layer

### Requirement Discovery Service

```typescript
interface RequirementDiscoveryService {
  // Ingestion
  ingestRaw(input: RawRequirementInput): Promise<Result<RequirementCandidate>>;
  ingestBatch(inputs: RawRequirementInput[]): Promise<Result<RequirementCandidate[]>>;
  
  // Detection
  detectDuplicates(candidateId: string): Promise<Result<DuplicateDetection>>;
  detectContradictions(candidateId: string): Promise<Result<ContradictionDetection>>;
  detectAmbiguities(candidateId: string): Promise<Result<AmbiguityDetection>>;
  detectMissingDetails(candidateId: string): Promise<Result<MissingDetailDetection>>;
  detectAll(candidateId: string): Promise<Result<ComprehensiveDetection>>;
  
  // Lifecycle
  confirmCandidate(candidateId: string, userId: string): Promise<Result<RequirementCandidate>>;
  approveCandidate(candidateId: string, userId: string): Promise<Result<RequirementCandidate>>;
  rejectCandidate(candidateId: string, reason: string): Promise<Result<void>>;
  
  // Query
  findById(candidateId: string): Promise<Result<RequirementCandidate>>;
  listByProject(projectId: string): Promise<Result<RequirementCandidate[]>>;
  listByStatus(projectId: string, status: RequirementStatus): Promise<Result<RequirementCandidate[]>>;
}
```

### Comprehensive Detection

Run all detection engines at once:

```typescript
interface ComprehensiveDetection {
  candidateId: string;
  duplicates: DuplicateMatch[];
  contradictions: ContradictionMatch[];
  ambiguities: AmbiguityMatch[];
  missingDetails: MissingDetailMatch[];
  overallQuality: QualityScore;
  recommendations: string[];
}

interface QualityScore {
  score: number; // 0 to 100
  grade: 'A' | 'B' | 'C' | 'D' | 'F';
  breakdown: {
    clarity: number;
    completeness: number;
    consistency: number;
    testability: number;
  };
}
```

## Repository Layer

### Requirement Candidate Repository

```typescript
interface RequirementCandidateRepository {
  save(candidate: RequirementCandidate): Promise<void>;
  findById(candidateId: string): Promise<RequirementCandidate | null>;
  listByProject(projectId: string): Promise<RequirementCandidate[]>;
  listByStatus(projectId: string, status: RequirementStatus): Promise<RequirementCandidate[]>;
  listByType(projectId: string, type: RequirementType): Promise<RequirementCandidate[]>;
  update(candidate: RequirementCandidate): Promise<void>;
  delete(candidateId: string): Promise<void>;
  
  // Search
  searchByKeyword(projectId: string, keyword: string): Promise<RequirementCandidate[]>;
  findByTag(projectId: string, tag: string): Promise<RequirementCandidate[]>;
}
```

## Usage Examples

### Basic Ingestion

```typescript
const service = createRequirementDiscoveryService(repository);

const result = await service.ingestRaw({
  projectId: 'proj_123',
  title: 'User Authentication',
  description: 'The system must support user authentication',
  type: 'functional',
  priority: 'high'
});

if (result.ok) {
  console.log('Created candidate:', result.value.candidateId);
}
```

### Running Detection

```typescript
const detection = await service.detectAll(candidateId);

if (detection.ok) {
  const { duplicates, contradictions, ambiguities, missingDetails } = detection.value;
  
  console.log(`Found ${duplicates.length} duplicates`);
  console.log(`Found ${contradictions.length} contradictions`);
  console.log(`Found ${ambiguities.length} ambiguities`);
  console.log(`Found ${missingDetails.length} missing details`);
  console.log(`Quality score: ${detection.value.overallQuality.score}/100`);
}
```

### Confirming a Candidate

```typescript
const result = await service.confirmCandidate(candidateId, 'user_123');

if (result.ok) {
  console.log('Candidate confirmed:', result.value.status);
}
```

## Best Practices

### 1. Always Run Detection Before Confirmation

```typescript
// ✅ Good
const detection = await service.detectAll(candidateId);
if (detection.ok && detection.value.overallQuality.score >= 70) {
  await service.confirmCandidate(candidateId, userId);
}

// ❌ Bad
await service.confirmCandidate(candidateId, userId); // Without detection
```

### 2. Address High-Severity Issues First

```typescript
// ✅ Good
const highSeverity = ambiguities.filter(a => a.severity === 'high');
if (highSeverity.length > 0) {
  return { ok: false, error: 'Address high-severity ambiguities first' };
}
```

### 3. Track Detection Results

```typescript
// ✅ Good
const detection = await service.detectAll(candidateId);
await logDetectionResults(candidateId, detection.value);

// Store for trend analysis
await metrics.recordDetection(candidateId, detection.value);
```

### 4. Use Comprehensive Detection

```typescript
// ✅ Good - Run all at once
const detection = await service.detectAll(candidateId);

// ❌ Bad - Run separately (slower, inconsistent state)
const duplicates = await service.detectDuplicates(candidateId);
const contradictions = await service.detectContradictions(candidateId);
// ... etc
```

## Performance

### Benchmarks

- **Duplicate Detection**: 45ms for 100 candidates (O(n²))
- **Contradiction Detection**: 38ms for 100 candidates (O(n²))
- **Ambiguity Detection**: 2.1ms per candidate (O(n))
- **Missing Detail Detection**: 1.8ms per candidate (O(n))
- **Comprehensive Detection**: 87ms for 100 candidates

### Scaling

- **Linear**: Ambiguity and missing detail detection
- **Quadratic**: Duplicate and contradiction detection (pairwise comparison)
- **Recommended**: <200 candidates per project for optimal performance

### Optimization Tips

1. **Batch Processing**: Process multiple candidates in parallel
2. **Incremental Detection**: Only re-run detection for changed candidates
3. **Caching**: Cache detection results for unchanged candidates
4. **Thresholds**: Adjust similarity thresholds to reduce false positives

## Testing

### Unit Tests

```typescript
describe('Duplicate Detection', () => {
  it('detects exact duplicates', () => {
    const candidates = [
      createCandidate('The system must support HTTPS'),
      createCandidate('The system must support HTTPS')
    ];
    
    const detection = detectDuplicates(candidates[0], candidates);
    expect(detection.duplicates).toHaveLength(1);
    expect(detection.duplicates[0].similarity).toBe(1.0);
  });
  
  it('detects semantic duplicates', () => {
    const candidates = [
      createCandidate('The system must be fast'),
      createCandidate('The system should have low latency')
    ];
    
    const detection = detectDuplicates(candidates[0], candidates);
    expect(detection.duplicates).toHaveLength(1);
    expect(detection.duplicates[0].similarity).toBeGreaterThan(0.85);
  });
});
```

### Integration Tests

```typescript
describe('Requirement Discovery Service', () => {
  it('processes full lifecycle', async () => {
    // Ingest
    const ingest = await service.ingestRaw(input);
    expect(ingest.ok).toBe(true);
    
    // Detect
    const detection = await service.detectAll(ingest.value.candidateId);
    expect(detection.ok).toBe(true);
    
    // Confirm
    const confirm = await service.confirmCandidate(
      ingest.value.candidateId,
      'user_123'
    );
    expect(confirm.ok).toBe(true);
    expect(confirm.value.status).toBe('confirmed');
  });
});
```

## Known Limitations

1. **O(n²) Scaling**: Duplicate and contradiction detection scale quadratically
2. **No Semantic Understanding**: Detection is pattern-based, not AI-powered
3. **Language Support**: Only English language patterns implemented
4. **Context Awareness**: Limited context from other artifacts
5. **No Auto-Resolution**: Suggestions require human review

## Future Enhancements (Phase 4.5)

1. **AI-Powered Detection**: Use LLMs for semantic understanding
2. **Cross-Artifact Detection**: Detect issues across requirements, stakeholders, and constraints
3. **Auto-Resolution**: Suggest and apply fixes automatically
4. **Multi-Language Support**: Add patterns for other languages
5. **Incremental Detection**: Only re-detect changed candidates

## References

- [Domain Models](./domain-models.md)
- [Stakeholder & Goal](./stakeholder-goal.md)
- [Constraint & Evidence](./constraint-evidence.md)
- [Implementation](../implementation/phase-4.4-completion-report.md)

---

**Document Version**: 1.0.0  
**Last Updated**: 2026-07-30  
**Maintainers**: ORIVOX Architecture Team
