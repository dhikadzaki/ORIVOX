# Recommendation Engine

## Overview

The Recommendation Engine generates architecture candidates based on requirements, constraints, and quality attributes. It provides style selection, pattern matching, and candidate evaluation to help architects explore design alternatives.

## Core Concepts

### Architecture Candidate

A proposed architecture solution:

```typescript
interface ArchitectureCandidate {
  candidateId: string;
  projectId: string;
  name: string;
  description: string;
  style: ArchitectureStyle;
  patterns: ArchitecturePattern[];
  components: ComponentDefinition[];
  connectors: ConnectorDefinition[];
  qualityAttributes: QualityAttributeMapping[];
  tradeoffs: TradeoffAnalysis;
  risks: ArchitectureRisk[];
  evidence: EvidenceReference[];
  confidence: number; // 0.0 to 1.0
  status: CandidateStatus;
  provenance: ProvenanceRecord;
  createdAt: string;
  updatedAt: string;
}

type CandidateStatus = 
  | 'generated'
  | 'evaluated'
  | 'selected'
  | 'rejected'
  | 'refined';

interface ArchitectureStyle {
  styleId: string;
  name: string;
  description: string;
  characteristics: string[];
  strengths: string[];
  weaknesses: string[];
  useCases: string[];
}

interface ArchitecturePattern {
  patternId: string;
  name: string;
  description: string;
  category: PatternCategory;
  applicability: string[];
  implementation: string[];
}

type PatternCategory = 
  | 'structural'
  | 'behavioral'
  | 'creational'
  | 'architectural'
  | 'integration';
```

### Component Definition

Represents a component in the architecture:

```typescript
interface ComponentDefinition {
  componentId: string;
  name: string;
  type: ComponentType;
  responsibility: string;
  interfaces: InterfaceDefinition[];
  dependencies: string[]; // Component IDs
  technology?: TechnologyCandidate;
  qualityAttributes: string[]; // Quality attribute IDs
  boundedContextId?: string;
}

type ComponentType = 
  | 'service'
  | 'api'
  | 'database'
  | 'queue'
  | 'cache'
  | 'gateway'
  | 'worker'
  | 'frontend';

interface InterfaceDefinition {
  interfaceId: string;
  name: string;
  type: InterfaceType;
  protocol: string;
  operations: OperationDefinition[];
}

type InterfaceType = 
  | 'rest_api'
  | 'grpc'
  | 'graphql'
  | 'message_queue'
  | 'event_stream'
  | 'database';

interface OperationDefinition {
  name: string;
  description: string;
  input: string;
  output: string;
  async: boolean;
}
```

### Connector Definition

Represents communication between components:

```typescript
interface ConnectorDefinition {
  connectorId: string;
  name: string;
  type: ConnectorType;
  sourceComponentId: string;
  targetComponentId: string;
  protocol: string;
  qualityAttributes: ConnectorQuality[];
}

type ConnectorType = 
  | 'synchronous'
  | 'asynchronous'
  | 'event_driven'
  | 'data_flow'
  | 'control_flow';

interface ConnectorQuality {
  attribute: 'latency' | 'throughput' | 'reliability' | 'security';
  target: string;
  mechanism: string;
}
```

### Architecture Style

Predefined architecture styles:

```typescript
interface ArchitectureStyle {
  styleId: string;
  name: string;
  description: string;
  category: StyleCategory;
  characteristics: string[];
  strengths: string[];
  weaknesses: string[];
  useCases: string[];
  qualityAttributeFit: QualityAttributeFit[];
  examples: string[];
  references: string[];
}

type StyleCategory = 
  | 'monolithic'
  | 'distributed'
  | 'event_driven'
  | 'data_centric'
  | 'client_server';

interface QualityAttributeFit {
  attribute: QualityAttributeName;
  fit: 'excellent' | 'good' | 'fair' | 'poor';
  reasoning: string;
}
```

**Available Styles**:
- **Monolithic**: Single deployable unit
- **Microservices**: Distributed, independent services
- **Event-Driven**: Asynchronous event processing
- **CQRS**: Command Query Responsibility Segregation
- **Pipe and Filter**: Data processing pipeline
- **Layered**: Separation of concerns by layers
- **Service-Oriented**: Reusable services
- **Space-Based**: Distributed in-memory processing

## Generation Process

### Style Selection

Select appropriate architecture style:

```typescript
interface StyleSelection {
  projectId: string;
  recommendations: StyleRecommendation[];
  reasoning: string;
}

interface StyleRecommendation {
  styleId: string;
  style: ArchitectureStyle;
  score: number; // 0 to 100
  fit: StyleFit[];
  tradeoffs: string[];
  confidence: number;
}

interface StyleFit {
  factor: string;
  score: number;
  reasoning: string;
}
```

**Selection Factors**:
- Requirements complexity
- Team size and skills
- Scalability needs
- Deployment frequency
- Quality attribute priorities
- Organizational constraints

### Pattern Matching

Match patterns to requirements:

```typescript
interface PatternMatch {
  patternId: string;
  pattern: ArchitecturePattern;
  applicability: number; // 0.0 to 1.0
  reasoning: string;
  alternatives: string[]; // Other pattern IDs
}
```

**Pattern Categories**:
- **Structural**: Adapter, Facade, Proxy
- **Behavioral**: Observer, Strategy, Command
- **Architectural**: CQRS, Event Sourcing, Saga
- **Integration**: API Gateway, Message Broker

### Candidate Generation

Generate architecture candidates:

```typescript
interface CandidateGeneration {
  projectId: string;
  styleId: string;
  patterns: string[]; // Pattern IDs
  candidates: ArchitectureCandidate[];
  generationTime: number; // milliseconds
}
```

## Service Layer

### Recommendation Engine Service

```typescript
interface RecommendationEngineService {
  // Style selection
  recommendStyles(projectId: string): Promise<Result<StyleSelection>>;
  selectStyle(projectId: string, styleId: string): Promise<Result<ArchitectureStyle>>;
  
  // Pattern matching
  matchPatterns(projectId: string, styleId: string): Promise<Result<PatternMatch[]>>;
  selectPatterns(projectId: string, patternIds: string[]): Promise<Result<ArchitecturePattern[]>>;
  
  // Candidate generation
  generateCandidates(projectId: string, input: CandidateGenerationInput): Promise<Result<CandidateGeneration>>;
  refineCandidate(candidateId: string, feedback: CandidateFeedback): Promise<Result<ArchitectureCandidate>>;
  
  // Candidate evaluation
  evaluateCandidate(candidateId: string): Promise<Result<CandidateEvaluation>>;
  compareCandidates(candidateIds: string[]): Promise<Result<CandidateComparison>>;
  
  // Candidate management
  createCandidate(input: CandidateInput): Promise<Result<ArchitectureCandidate>>;
  updateCandidate(candidate: ArchitectureCandidate): Promise<Result<ArchitectureCandidate>>;
  findCandidateById(candidateId: string): Promise<Result<ArchitectureCandidate>>;
  listCandidatesByProject(projectId: string): Promise<Result<ArchitectureCandidate[]>>;
  selectCandidate(candidateId: string): Promise<Result<ArchitectureCandidate>>;
  rejectCandidate(candidateId: string, reason: string): Promise<Result<void>>;
}
```

### Candidate Generation Input

```typescript
interface CandidateGenerationInput {
  styleId: string;
  patternIds: string[];
  constraints: CandidateConstraint[];
  preferences: CandidatePreference[];
  maxCandidates: number;
}

interface CandidateConstraint {
  type: 'must_include' | 'must_exclude' | 'must_use' | 'must_not_use';
  element: string;
  reasoning: string;
}

interface CandidatePreference {
  type: 'prefer' | 'avoid';
  element: string;
  weight: number; // 0.0 to 1.0
  reasoning: string;
}
```

### Candidate Evaluation

```typescript
interface CandidateEvaluation {
  candidateId: string;
  overallScore: number; // 0 to 100
  qualityAttributeScores: QualityAttributeScore[];
  constraintSatisfaction: ConstraintSatisfaction[];
  risks: RiskAssessment[];
  strengths: string[];
  weaknesses: string[];
  recommendation: 'select' | 'consider' | 'reject';
  reasoning: string;
}

interface QualityAttributeScore {
  attribute: QualityAttributeName;
  score: number; // 0 to 100
  reasoning: string;
  tactics: string[]; // Applied tactics
}

interface ConstraintSatisfaction {
  constraintId: string;
  satisfied: boolean;
  reasoning: string;
}

interface RiskAssessment {
  risk: string;
  likelihood: 'high' | 'medium' | 'low';
  impact: 'high' | 'medium' | 'low';
  mitigation: string;
}
```

### Candidate Comparison

```typescript
interface CandidateComparison {
  candidates: ArchitectureCandidate[];
  comparisonMatrix: ComparisonMatrix;
  winner: string; // Candidate ID
  reasoning: string;
}

interface ComparisonMatrix {
  rows: ComparisonRow[];
}

interface ComparisonRow {
  candidateId: string;
  candidateName: string;
  overallScore: number;
  qualityAttributeScores: Record<QualityAttributeName, number>;
  strengths: string[];
  weaknesses: string[];
  risks: string[];
}
```

## Usage Examples

### Recommending Styles

```typescript
const service = createRecommendationEngineService(
  styleRepo,
  patternRepo,
  candidateRepo
);

const selection = await service.recommendStyles('proj_123');

if (selection.ok) {
  console.log('Recommended styles:');
  selection.value.recommendations.forEach(rec => {
    console.log(`${rec.style.name}: ${rec.score}/100`);
    console.log(`  Fit:`);
    rec.fit.forEach(f => {
      console.log(`    ${f.factor}: ${f.score} - ${f.reasoning}`);
    });
  });
}
```

### Generating Candidates

```typescript
const generation = await service.generateCandidates('proj_123', {
  styleId: 'microservices',
  patternIds: ['cqrs', 'event_sourcing', 'api_gateway'],
  constraints: [
    {
      type: 'must_use',
      element: 'PostgreSQL',
      reasoning: 'Organizational standard'
    }
  ],
  preferences: [
    {
      type: 'prefer',
      element: 'Event-driven communication',
      weight: 0.8,
      reasoning: 'Better scalability'
    }
  ],
  maxCandidates: 3
});

if (generation.ok) {
  console.log(`Generated ${generation.value.candidates.length} candidates`);
  generation.value.candidates.forEach(candidate => {
    console.log(`- ${candidate.name} (confidence: ${candidate.confidence})`);
  });
}
```

### Evaluating Candidates

```typescript
const evaluation = await service.evaluateCandidate('cand_123');

if (evaluation.ok) {
  const eval = evaluation.value;
  console.log(`Overall score: ${eval.overallScore}/100`);
  console.log(`Recommendation: ${eval.recommendation}`);
  console.log('Quality attribute scores:');
  eval.qualityAttributeScores.forEach(score => {
    console.log(`  ${score.attribute}: ${score.score}/100`);
  });
  console.log('Strengths:');
  eval.strengths.forEach(s => console.log(`  - ${s}`));
  console.log('Weaknesses:');
  eval.weaknesses.forEach(w => console.log(`  - ${w}`));
}
```

### Comparing Candidates

```typescript
const comparison = await service.compareCandidates([
  'cand_123',
  'cand_456',
  'cand_789'
]);

if (comparison.ok) {
  console.log('Comparison Matrix:');
  comparison.value.comparisonMatrix.rows.forEach(row => {
    console.log(`${row.candidateName}: ${row.overallScore}/100`);
    console.log(`  Strengths: ${row.strengths.join(', ')}`);
    console.log(`  Weaknesses: ${row.weaknesses.join(', ')}`);
  });
  console.log(`\nWinner: ${comparison.value.winner}`);
  console.log(`Reasoning: ${comparison.value.reasoning}`);
}
```

## Best Practices

### 1. Generate Multiple Candidates

```typescript
// ✅ Good - Explore alternatives
const generation = await service.generateCandidates('proj_123', {
  maxCandidates: 3, // Generate 3 alternatives
  // ...
});

// ❌ Bad - Single candidate
const generation = await service.generateCandidates('proj_123', {
  maxCandidates: 1,
  // ...
});
```

### 2. Evaluate Before Selecting

```typescript
// ✅ Good - Evaluate first
const evaluation = await service.evaluateCandidate(candidateId);
if (evaluation.value.recommendation === 'select') {
  await service.selectCandidate(candidateId);
}

// ❌ Bad - Select without evaluation
await service.selectCandidate(candidateId);
```

### 3. Compare Candidates

```typescript
// ✅ Good - Compare before deciding
const comparison = await service.compareCandidates(candidateIds);
const winner = comparison.value.winner;
await service.selectCandidate(winner);
```

### 4. Document Reasoning

```typescript
// ✅ Good - Document why
const candidate = await service.createCandidate({
  // ...
  evidence: ['ev_requirement_analysis', 'ev_quality_scenarios'],
  provenance: {
    label: 'INFERENCE',
    reasoning: 'Based on scalability requirements and team skills'
  }
});
```

## Known Limitations

1. **Pattern-Based**: Limited to known patterns and styles
2. **No Auto-Generation**: Requires manual refinement
3. **Subjective Scoring**: Evaluation scores are subjective
4. **No Cost Analysis**: Does not consider implementation cost
5. **Limited Context**: Does not consider organizational culture

## Future Enhancements (Phase 4.5)

1. **AI-Powered Generation**: Use LLMs to generate novel architectures
2. **Cost Estimation**: Integrate with capacity planning for cost analysis
3. **Organizational Fit**: Consider team skills and culture
4. **Simulation**: Simulate architecture performance
5. **Visualization**: Generate architecture diagrams automatically

## References

- [Quality Attributes](./quality-attributes.md)
- [Trade-off & Decision](./tradeoff-decision.md)
- [Blueprint Generation](./blueprint-generation.md)

---

**Document Version**: 1.0.0  
**Last Updated**: 2026-07-30  
**Maintainers**: ORIVOX Architecture Team
