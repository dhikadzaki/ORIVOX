# Quality Attributes

## Overview

The Quality Attributes module defines, analyzes, and tracks non-functional requirements such as performance, scalability, security, and reliability. It provides scenario modeling, utility trees, and sensitivity analysis.

## Core Concepts

### Quality Attribute

Represents a non-functional requirement category:

```typescript
interface QualityAttribute {
  attributeId: string;
  projectId: string;
  name: QualityAttributeName;
  description: string;
  importance: ImportanceLevel;
  scenarios: QualityScenario[];
  tactics: ArchitectureTactic[];
  metrics: QualityMetric[];
  status: QualityAttributeStatus;
  createdAt: string;
  updatedAt: string;
}

type QualityAttributeName = 
  | 'performance'
  | 'scalability'
  | 'availability'
  | 'reliability'
  | 'security'
  | 'maintainability'
  | 'usability'
  | 'testability'
  | 'modifiability'
  | 'interoperability'
  | 'portability';

type ImportanceLevel = 'critical' | 'high' | 'medium' | 'low';
type QualityAttributeStatus = 'defined' | 'analyzed' | 'implemented' | 'validated';
```

### Quality Scenario

A concrete, measurable scenario for a quality attribute:

```typescript
interface QualityScenario {
  scenarioId: string;
  attributeId: string;
  projectId: string;
  stimulus: string;
  stimulusSource: string;
  environment: string;
  artifact: string;
  response: string;
  responseMeasure: ResponseMeasure;
  priority: ScenarioPriority;
  status: ScenarioStatus;
  provenance: ProvenanceRecord;
  createdAt: string;
  updatedAt: string;
}

interface ResponseMeasure {
  type: 'quantitative' | 'qualitative' | 'binary';
  target: string;           // e.g., "<2 seconds"
  acceptable: string;       // e.g., "<5 seconds"
  measurement: string;      // How to measure
  tool?: string;            // Measurement tool
}

type ScenarioPriority = 'high' | 'medium' | 'low';
type ScenarioStatus = 'proposed' | 'refined' | 'validated' | 'implemented';
```

**Scenario Structure (6-part)**:
1. **Stimulus Source**: Who/what initiates (user, system, attacker)
2. **Stimulus**: What happens (request, failure, attack)
3. **Environment**: System state (normal, peak, degraded)
4. **Artifact**: What is affected (system, component, data)
5. **Response**: What the system does
6. **Response Measure**: How to evaluate the response

**Example**:
```typescript
const scenario: QualityScenario = {
  stimulus: 'User submits search query',
  stimulusSource: 'End user',
  environment: 'Normal operation with 1000 concurrent users',
  artifact: 'Search service',
  response: 'Return search results',
  responseMeasure: {
    type: 'quantitative',
    target: 'Average response time <200ms',
    acceptable: 'Average response time <500ms',
    measurement: 'APM monitoring',
    tool: 'DataDog'
  }
};
```

### Utility Tree

Hierarchical organization of quality scenarios:

```typescript
interface UtilityTree {
  treeId: string;
  projectId: string;
  root: UtilityTreeNode;
  version: number;
  createdAt: string;
  updatedAt: string;
}

interface UtilityTreeNode {
  nodeId: string;
  name: string;
  description?: string;
  children: UtilityTreeNode[];
  scenarios?: QualityScenario[];
  priority?: PriorityPair;
  weight?: number; // 0.0 to 1.0
}

interface PriorityPair {
  businessImportance: 'high' | 'medium' | 'low';
  technicalDifficulty: 'high' | 'medium' | 'low';
}
```

**Utility Tree Structure**:
```
System Quality (root)
├── Performance
│   ├── Response Time (H,H) ← High importance, High difficulty
│   │   └── Scenario: Search <200ms
│   ├── Throughput (H,M)
│   │   └── Scenario: 1000 RPS
│   └── Resource Usage (M,L)
│       └── Scenario: <70% CPU
├── Availability
│   ├── Uptime (H,H)
│   │   └── Scenario: 99.9% availability
│   └── Recovery Time (H,M)
│       └── Scenario: <5 minutes
└── Security
    ├── Authentication (H,M)
    │   └── Scenario: OAuth2 login
    └── Data Protection (H,H)
        └── Scenario: Encrypt at rest
```

### Architecture Tactic

Design patterns for achieving quality attributes:

```typescript
interface ArchitectureTactic {
  tacticId: string;
  name: string;
  description: string;
  type: TacticType;
  qualityAttributes: QualityAttributeName[];
  tradeoffs: TacticTradeoff[];
  applicability: string[];
  examples: string[];
  references: string[];
}

type TacticType = 
  | 'performance'
  | 'scalability'
  | 'availability'
  | 'security'
  | 'maintainability'
  | 'testability';

interface TacticTradeoff {
  benefit: string;
  cost: string;
  risk: string;
  alternative?: string;
}
```

**Example Tactics**:
- **Caching**: Improve performance, tradeoff: consistency
- **Load Balancing**: Improve scalability, tradeoff: complexity
- **Redundancy**: Improve availability, tradeoff: cost
- **Encryption**: Improve security, tradeoff: performance
- **Modularity**: Improve maintainability, tradeoff: integration complexity

### Sensitivity Analysis

Identifies which parameters most affect quality attributes:

```typescript
interface SensitivityAnalysis {
  analysisId: string;
  projectId: string;
  parameters: SensitivityParameter[];
  results: SensitivityResult[];
  recommendations: string[];
  createdAt: string;
}

interface SensitivityParameter {
  parameterId: string;
  name: string;
  description: string;
  currentValue: number;
  range: { min: number; max: number };
  unit: string;
}

interface SensitivityResult {
  parameterId: string;
  qualityAttribute: QualityAttributeName;
  sensitivity: 'high' | 'medium' | 'low';
  impact: number; // -1.0 to 1.0
  explanation: string;
}
```

**Example**:
```typescript
const result: SensitivityResult = {
  parameterId: 'cache_size',
  qualityAttribute: 'performance',
  sensitivity: 'high',
  impact: 0.8, // Increasing cache size significantly improves performance
  explanation: 'Cache size has high impact on response time. Increasing from 1GB to 4GB reduces average response time by 60%.'
};
```

## Service Layer

### Quality Attribute Service

```typescript
interface QualityAttributeService {
  // Attribute management
  createAttribute(input: QualityAttributeInput): Promise<Result<QualityAttribute>>;
  updateAttribute(attribute: QualityAttribute): Promise<Result<QualityAttribute>>;
  findAttributeById(attributeId: string): Promise<Result<QualityAttribute>>;
  listAttributesByProject(projectId: string): Promise<Result<QualityAttribute[]>>;
  
  // Scenario management
  createScenario(input: QualityScenarioInput): Promise<Result<QualityScenario>>;
  updateScenario(scenario: QualityScenario): Promise<Result<QualityScenario>>;
  findScenarioById(scenarioId: string): Promise<Result<QualityScenario>>;
  listScenariosByAttribute(attributeId: string): Promise<Result<QualityScenario[]>>;
  
  // Utility tree
  createUtilityTree(projectId: string): Promise<Result<UtilityTree>>;
  updateUtilityTree(tree: UtilityTree): Promise<Result<UtilityTree>>;
  getUtilityTree(projectId: string): Promise<Result<UtilityTree>>;
  addScenarioToTree(treeId: string, nodeId: string, scenarioId: string): Promise<Result<UtilityTree>>;
  
  // Analysis
  analyzeSensitivity(projectId: string): Promise<Result<SensitivityAnalysis>>;
  identifyTradeoffs(projectId: string): Promise<Result<TradeoffAnalysis>>;
  recommendTactics(scenarioId: string): Promise<Result<ArchitectureTactic[]>>;
  validateScenarios(projectId: string): Promise<Result<ScenarioValidationReport>>;
}
```

### Scenario Validation Report

```typescript
interface ScenarioValidationReport {
  projectId: string;
  timestamp: string;
  totalScenarios: number;
  validatedScenarios: number;
  issues: ScenarioIssue[];
  coverage: QualityCoverage;
  recommendations: string[];
}

interface ScenarioIssue {
  scenarioId: string;
  issueType: 'incomplete' | 'unmeasurable' | 'unrealistic' | 'conflicting';
  description: string;
  severity: 'high' | 'medium' | 'low';
  suggestion: string;
}

interface QualityCoverage {
  attributes: {
    name: QualityAttributeName;
    scenarioCount: number;
    coverage: 'excellent' | 'good' | 'fair' | 'poor';
  }[];
  overallCoverage: number; // 0 to 100
}
```

## Repository Layer

### Quality Attribute Repository

```typescript
interface QualityAttributeRepository {
  save(attribute: QualityAttribute): Promise<void>;
  findById(attributeId: string): Promise<QualityAttribute | null>;
  listByProject(projectId: string): Promise<QualityAttribute[]>;
  listByName(projectId: string, name: QualityAttributeName): Promise<QualityAttribute[]>;
  update(attribute: QualityAttribute): Promise<void>;
  delete(attributeId: string): Promise<void>;
}
```

### Quality Scenario Repository

```typescript
interface QualityScenarioRepository {
  save(scenario: QualityScenario): Promise<void>;
  findById(scenarioId: string): Promise<QualityScenario | null>;
  listByAttribute(attributeId: string): Promise<QualityScenario[]>;
  listByProject(projectId: string): Promise<QualityScenario[]>;
  listByPriority(projectId: string, priority: ScenarioPriority): Promise<QualityScenario[]>;
  update(scenario: QualityScenario): Promise<void>;
  delete(scenarioId: string): Promise<void>;
}
```

## Usage Examples

### Creating Quality Scenarios

```typescript
const service = createQualityAttributeService(
  attributeRepo,
  scenarioRepo,
  utilityTreeRepo
);

// Create performance attribute
const attribute = await service.createAttribute({
  projectId: 'proj_123',
  name: 'performance',
  description: 'System response time and throughput',
  importance: 'critical'
});

// Create scenario
const scenario = await service.createScenario({
  attributeId: attribute.value.attributeId,
  projectId: 'proj_123',
  stimulus: 'User submits search query',
  stimulusSource: 'End user',
  environment: 'Normal operation with 1000 concurrent users',
  artifact: 'Search service',
  response: 'Return search results',
  responseMeasure: {
    type: 'quantitative',
    target: 'Average response time <200ms',
    acceptable: 'Average response time <500ms',
    measurement: '95th percentile response time',
    tool: 'DataDog APM'
  },
  priority: 'high'
});
```

### Building Utility Tree

```typescript
const tree = await service.createUtilityTree('proj_123');

// Add nodes
await service.addScenarioToTree(
  tree.value.treeId,
  'performance.response_time',
  scenario.value.scenarioId
);

// Set priorities
const updatedTree = await service.updateUtilityTree({
  ...tree.value,
  root: {
    ...tree.value.root,
    children: [
      {
        nodeId: 'performance',
        name: 'Performance',
        children: [
          {
            nodeId: 'performance.response_time',
            name: 'Response Time',
            priority: {
              businessImportance: 'high',
              technicalDifficulty: 'high'
            },
            scenarios: [scenario.value]
          }
        ]
      }
    ]
  }
});
```

### Analyzing Sensitivity

```typescript
const analysis = await service.analyzeSensitivity('proj_123');

if (analysis.ok) {
  const highSensitivity = analysis.value.results.filter(
    r => r.sensitivity === 'high'
  );
  
  console.log('High sensitivity parameters:');
  highSensitivity.forEach(result => {
    console.log(`- ${result.parameterId}: ${result.explanation}`);
  });
  
  console.log('Recommendations:');
  analysis.value.recommendations.forEach(rec => {
    console.log(`- ${rec}`);
  });
}
```

### Recommending Tactics

```typescript
const tactics = await service.recommendTactics(scenario.value.scenarioId);

if (tactics.ok) {
  console.log('Recommended tactics:');
  tactics.value.forEach(tactic => {
    console.log(`- ${tactic.name}: ${tactic.description}`);
    console.log(`  Tradeoffs:`);
    tactic.tradeoffs.forEach(t => {
      console.log(`    Benefit: ${t.benefit}`);
      console.log(`    Cost: ${t.cost}`);
      console.log(`    Risk: ${t.risk}`);
    });
  });
}
```

## Best Practices

### 1. Use 6-Part Scenarios

```typescript
// ✅ Good - Complete 6-part scenario
const scenario = {
  stimulus: 'User submits search query',
  stimulusSource: 'End user',
  environment: 'Normal operation with 1000 concurrent users',
  artifact: 'Search service',
  response: 'Return search results',
  responseMeasure: {
    type: 'quantitative',
    target: 'Average response time <200ms',
    acceptable: 'Average response time <500ms',
    measurement: '95th percentile response time'
  }
};

// ❌ Bad - Incomplete scenario
const scenario = {
  stimulus: 'User searches',
  response: 'Fast'
};
```

### 2. Make Scenarios Measurable

```typescript
// ✅ Good - Quantitative measure
const measure = {
  type: 'quantitative',
  target: 'Average response time <200ms',
  measurement: '95th percentile response time'
};

// ❌ Bad - Qualitative measure
const measure = {
  type: 'qualitative',
  target: 'Fast response'
};
```

### 3. Prioritize Using Utility Tree

```typescript
// ✅ Good - High importance, high difficulty (H,H)
const node = {
  name: 'Response Time',
  priority: {
    businessImportance: 'high',
    technicalDifficulty: 'high'
  }
};
// Focus on (H,H) scenarios first
```

### 4. Consider Tradeoffs

```typescript
// ✅ Good - Document tradeoffs
const tactic = {
  name: 'Caching',
  tradeoffs: [
    {
      benefit: 'Reduces response time by 60%',
      cost: 'Increases memory usage by 2GB',
      risk: 'Cache invalidation complexity'
    }
  ]
};
```

### 5. Validate Scenarios Early

```typescript
// ✅ Good - Validate before implementation
const report = await service.validateScenarios('proj_123');
if (report.value.issues.length > 0) {
  await refineScenarios(report.value.issues);
}
```

## Testing

### Unit Tests

```typescript
describe('Quality Scenario Validation', () => {
  it('validates 6-part scenario structure', () => {
    const scenario = createScenario({
      stimulus: 'User request',
      stimulusSource: 'End user',
      environment: 'Normal',
      artifact: 'System',
      response: 'Process request',
      responseMeasure: {
        type: 'quantitative',
        target: '<200ms',
        acceptable: '<500ms',
        measurement: 'Response time'
      }
    });
    
    expect(validateScenario(scenario)).toBe(true);
  });
  
  it('rejects incomplete scenarios', () => {
    const scenario = createScenario({
      stimulus: 'User request'
      // Missing other parts
    });
    
    expect(validateScenario(scenario)).toBe(false);
  });
});

describe('Utility Tree', () => {
  it('prioritizes (H,H) scenarios', () => {
    const tree = createUtilityTree();
    const prioritized = prioritizeScenarios(tree);
    
    expect(prioritized[0].priority).toEqual({
      businessImportance: 'high',
      technicalDifficulty: 'high'
    });
  });
});
```

## Known Limitations

1. **Subjective Prioritization**: Priority pairs are subjective
2. **Limited Tactic Library**: Only common tactics included
3. **No Auto-Generation**: Scenarios require manual creation
4. **Static Analysis**: Does not track scenario changes over time
5. **No Performance Modeling**: Cannot predict actual performance

## Future Enhancements (Phase 4.5)

1. **AI-Powered Scenario Generation**: Use LLMs to generate scenarios from requirements
2. **Performance Modeling**: Integrate with capacity planning for predictions
3. **Expanded Tactic Library**: Add more architecture tactics
4. **Scenario Templates**: Pre-built templates for common scenarios
5. **Integration with Testing**: Link scenarios to test cases

## References

- [Requirement Discovery](./requirement-discovery.md)
- [Constraint & Evidence](./constraint-evidence.md)
- [Blueprint Generation](./blueprint-generation.md)

---

**Document Version**: 1.0.0  
**Last Updated**: 2026-07-30  
**Maintainers**: ORIVOX Architecture Team
