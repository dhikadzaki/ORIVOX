# Blueprint Generation

## Overview

The Blueprint Generation module creates architecture blueprints from selected candidates and decisions. It provides C4 model support, component diagrams, and validation to ensure blueprints are complete and consistent.

## Core Concepts

### Architecture Blueprint

A complete architecture description:

```typescript
interface ArchitectureBlueprint {
  blueprintId: string;
  projectId: string;
  name: string;
  description: string;
  version: string;
  status: BlueprintStatus;
  views: BlueprintView[];
  components: ComponentDefinition[];
  connectors: ConnectorDefinition[];
  decisions: string[]; // Decision IDs
  qualityAttributes: string[]; // Quality attribute IDs
  constraints: string[]; // Constraint IDs
  assumptions: string[]; // Assumption IDs
  createdAt: string;
  updatedAt: string;
}

type BlueprintStatus = 
  | 'draft'
  | 'validated'
  | 'approved'
  | 'implemented'
  | 'deprecated';

interface BlueprintView {
  viewId: string;
  type: ViewType;
  title: string;
  description: string;
  elements: ViewElement[];
  relationships: ViewRelationship[];
}

type ViewType = 
  | 'context'        // C4 Level 1
  | 'container'      // C4 Level 2
  | 'component'      // C4 Level 3
  | 'code'           // C4 Level 4
  | 'deployment'     // Deployment view
  | 'data_flow';     // Data flow view
```

### C4 Model

The C4 model provides a hierarchical way to visualize architecture:

```typescript
interface C4Element {
  elementId: string;
  name: string;
  type: C4ElementType;
  description: string;
  technology?: string;
  tags: string[];
  level: C4Level;
}

type C4ElementType = 
  | 'person'
  | 'system'
  | 'container'
  | 'component'
  | 'database'
  | 'external_system';

type C4Level = 1 | 2 | 3 | 4;

interface C4Relationship {
  relationshipId: string;
  sourceId: string;
  targetId: string;
  description: string;
  technology?: string;
  tags: string[];
}
```

**C4 Levels**:
1. **Context**: System and external actors
2. **Container**: High-level technology choices
3. **Component**: Application components
4. **Code**: Implementation details (optional)

### View Element

Elements in a blueprint view:

```typescript
interface ViewElement {
  elementId: string;
  componentId?: string;
  name: string;
  type: ElementType;
  description: string;
  position?: Position;
  style?: ElementStyle;
  properties: Record<string, string>;
}

type ElementType = 
  | 'component'
  | 'service'
  | 'database'
  | 'queue'
  | 'cache'
  | 'gateway'
  | 'external'
  | 'person';

interface Position {
  x: number;
  y: number;
}

interface ElementStyle {
  color?: string;
  shape?: string;
  icon?: string;
}
```

### View Relationship

Relationships between elements:

```typescript
interface ViewRelationship {
  relationshipId: string;
  connectorId?: string;
  sourceElementId: string;
  targetElementId: string;
  description: string;
  type: RelationshipType;
  style?: RelationshipStyle;
  properties: Record<string, string>;
}

type RelationshipType = 
  | 'synchronous'
  | 'asynchronous'
  | 'event_driven'
  | 'data_flow'
  | 'dependency';

interface RelationshipStyle {
  color?: string;
  lineStyle?: 'solid' | 'dashed' | 'dotted';
  arrow?: 'none' | 'forward' | 'backward' | 'both';
}
```

## Blueprint Validation

### Completeness Check

Ensures all required elements are present:

```typescript
interface BlueprintCompletenessCheck {
  blueprintId: string;
  complete: boolean;
  missingElements: MissingElement[];
  missingRelationships: MissingRelationship[];
  score: number; // 0 to 100
}

interface MissingElement {
  type: ElementType;
  reason: string;
  suggestion: string;
  importance: 'critical' | 'important' | 'nice_to_have';
}

interface MissingRelationship {
  sourceType: ElementType;
  targetType: ElementType;
  reason: string;
  suggestion: string;
}
```

**Validation Rules**:
- All components must have at least one relationship
- All databases must be connected to at least one service
- All external systems must be in context view
- All quality attributes must map to at least one component

### Consistency Check

Ensures blueprint is internally consistent:

```typescript
interface BlueprintConsistencyCheck {
  blueprintId: string;
  consistent: boolean;
  issues: ConsistencyIssue[];
  score: number; // 0 to 100
}

interface ConsistencyIssue {
  issueId: string;
  type: ConsistencyIssueType;
  description: string;
  elements: string[]; // Element IDs
  severity: 'error' | 'warning' | 'info';
  suggestion: string;
}

type ConsistencyIssueType = 
  | 'circular_dependency'
  | 'orphan_component'
  | 'missing_interface'
  | 'incompatible_protocol'
  | 'violated_constraint';
```

### Decision Consistency

Ensures blueprint aligns with decisions:

```typescript
interface DecisionConsistencyCheck {
  blueprintId: string;
  consistent: boolean;
  issues: DecisionConsistencyIssue[];
}

interface DecisionConsistencyIssue {
  decisionId: string;
  decisionTitle: string;
  issue: string;
  affectedElements: string[];
  suggestion: string;
}
```

## Service Layer

### Blueprint Generation Service

```typescript
interface BlueprintGenerationService {
  // Blueprint management
  createBlueprint(input: BlueprintInput): Promise<Result<ArchitectureBlueprint>>;
  updateBlueprint(blueprint: ArchitectureBlueprint): Promise<Result<ArchitectureBlueprint>>;
  findBlueprintById(blueprintId: string): Promise<Result<ArchitectureBlueprint>>;
  listBlueprintsByProject(projectId: string): Promise<Result<ArchitectureBlueprint[]>>;
  
  // Generation
  generateFromCandidate(candidateId: string): Promise<Result<ArchitectureBlueprint>>;
  generateFromDecision(decisionId: string): Promise<Result<ArchitectureBlueprint>>;
  generateC4Views(blueprintId: string): Promise<Result<BlueprintView[]>>;
  
  // View management
  createView(blueprintId: string, input: ViewInput): Promise<Result<BlueprintView>>;
  updateView(view: BlueprintView): Promise<Result<BlueprintView>>;
  listViewsByBlueprint(blueprintId: string): Promise<Result<BlueprintView[]>>;
  
  // Validation
  validateCompleteness(blueprintId: string): Promise<Result<BlueprintCompletenessCheck>>;
  validateConsistency(blueprintId: string): Promise<Result<BlueprintConsistencyCheck>>;
  validateDecisionConsistency(blueprintId: string): Promise<Result<DecisionConsistencyCheck>>;
  validateAll(blueprintId: string): Promise<Result<BlueprintValidationReport>>;
  
  // Export
  exportToMermaid(blueprintId: string): Promise<Result<string>>;
  exportToPlantUML(blueprintId: string): Promise<Result<string>>;
  exportToJSON(blueprintId: string): Promise<Result<string>>;
  exportToImage(blueprintId: string, format: 'png' | 'svg'): Promise<Result<Buffer>>;
}
```

### Blueprint Input

```typescript
interface BlueprintInput {
  projectId: string;
  name: string;
  description: string;
  candidateId?: string;
  decisionIds?: string[];
  components?: ComponentDefinition[];
  connectors?: ConnectorDefinition[];
}

interface ViewInput {
  type: ViewType;
  title: string;
  description: string;
  elements: ViewElement[];
  relationships: ViewRelationship[];
}
```

### Blueprint Validation Report

```typescript
interface BlueprintValidationReport {
  blueprintId: string;
  timestamp: string;
  completeness: BlueprintCompletenessCheck;
  consistency: BlueprintConsistencyCheck;
  decisionConsistency: DecisionConsistencyCheck;
  overallScore: number; // 0 to 100
  issues: ValidationIssue[];
  recommendations: string[];
}

interface ValidationIssue {
  issueId: string;
  source: 'completeness' | 'consistency' | 'decision';
  severity: 'error' | 'warning' | 'info';
  description: string;
  suggestion: string;
}
```

## Usage Examples

### Generating Blueprint from Candidate

```typescript
const service = createBlueprintGenerationService(
  blueprintRepo,
  viewRepo,
  candidateRepo
);

const blueprint = await service.generateFromCandidate('cand_123');

if (blueprint.ok) {
  console.log('Generated blueprint:', blueprint.value.blueprintId);
  console.log('Components:', blueprint.value.components.length);
  console.log('Connectors:', blueprint.value.connectors.length);
  
  // Generate C4 views
  const views = await service.generateC4Views(blueprint.value.blueprintId);
  if (views.ok) {
    console.log('Generated views:', views.value.length);
  }
}
```

### Creating Views Manually

```typescript
const view = await service.createView(blueprintId, {
  type: 'container',
  title: 'Container View',
  description: 'High-level technology choices',
  elements: [
    {
      elementId: 'web_app',
      name: 'Web Application',
      type: 'container',
      description: 'React SPA',
      properties: { technology: 'React' }
    },
    {
      elementId: 'api_service',
      name: 'API Service',
      type: 'service',
      description: 'REST API',
      properties: { technology: 'Node.js' }
    },
    {
      elementId: 'database',
      name: 'Database',
      type: 'database',
      description: 'Primary database',
      properties: { technology: 'PostgreSQL' }
    }
  ],
  relationships: [
    {
      relationshipId: 'web_to_api',
      sourceElementId: 'web_app',
      targetElementId: 'api_service',
      description: 'Makes API calls',
      type: 'synchronous'
    },
    {
      relationshipId: 'api_to_db',
      sourceElementId: 'api_service',
      targetElementId: 'database',
      description: 'Reads and writes data',
      type: 'synchronous'
    }
  ]
});
```

### Validating Blueprint

```typescript
const validation = await service.validateAll(blueprintId);

if (validation.ok) {
  const report = validation.value;
  console.log(`Overall score: ${report.overallScore}/100`);
  
  console.log('\nCompleteness:');
  console.log(`  Score: ${report.completeness.score}/100`);
  console.log(`  Missing elements: ${report.completeness.missingElements.length}`);
  
  console.log('\nConsistency:');
  console.log(`  Score: ${report.consistency.score}/100`);
  console.log(`  Issues: ${report.consistency.issues.length}`);
  
  console.log('\nAll issues:');
  report.issues.forEach(issue => {
    console.log(`  [${issue.severity}] ${issue.description}`);
    console.log(`    Suggestion: ${issue.suggestion}`);
  });
}
```

### Exporting to Mermaid

```typescript
const mermaid = await service.exportToMermaid(blueprintId);

if (mermaid.ok) {
  console.log('Mermaid diagram:');
  console.log(mermaid.value);
  
  // Save to file
  await writeFile('docs/blueprint.md', `
# Architecture Blueprint

\`\`\`mermaid
${mermaid.value}
\`\`\`
  `);
}
```

## Best Practices

### 1. Generate from Candidate

```typescript
// ✅ Good - Generate from evaluated candidate
const blueprint = await service.generateFromCandidate(candidateId);

// ❌ Bad - Create manually from scratch
const blueprint = await service.createBlueprint({
  // Manual component definitions
});
```

### 2. Validate Before Approval

```typescript
// ✅ Good - Validate first
const validation = await service.validateAll(blueprintId);
if (validation.value.overallScore >= 80) {
  await approveBlueprint(blueprintId);
}

// ❌ Bad - Approve without validation
await approveBlueprint(blueprintId);
```

### 3. Use C4 Model

```typescript
// ✅ Good - Hierarchical views
const views = await service.generateC4Views(blueprintId);
// Level 1: Context
// Level 2: Container
// Level 3: Component
```

### 4. Keep Views Focused

```typescript
// ✅ Good - One view per concern
const contextView = await service.createView(blueprintId, {
  type: 'context',
  // Only system and external actors
});

const containerView = await service.createView(blueprintId, {
  type: 'container',
  // Only high-level technology choices
});
```

### 5. Export for Documentation

```typescript
// ✅ Good - Export to multiple formats
const mermaid = await service.exportToMermaid(blueprintId);
const plantuml = await service.exportToPlantUML(blueprintId);
const json = await service.exportToJSON(blueprintId);

// Use in different contexts
await saveToDocs(mermaid.value); // Markdown
await saveToWiki(plantuml.value); // PlantUML
await saveToAPI(json.value); // JSON
```

## Known Limitations

1. **No Auto-Layout**: Manual positioning required
2. **Limited Visualization**: Only text-based exports
3. **No Simulation**: Cannot simulate blueprint behavior
4. **Static Views**: No interactive diagrams
5. **No Code Generation**: Cannot generate code from blueprint

## Future Enhancements (Phase 4.5)

1. **Auto-Layout**: Automatic element positioning
2. **Interactive Diagrams**: Web-based interactive views
3. **Blueprint Simulation**: Simulate architecture behavior
4. **Code Generation**: Generate skeleton code from blueprint
5. **Integration with Tools**: Export to Lucidchart, Draw.io, etc.

## References

- [Recommendation Engine](./recommendation-engine.md)
- [Trade-off & Decision](./tradeoff-decision.md)
- [Documentation Generation](./documentation-generation.md)

---

**Document Version**: 1.0.0  
**Last Updated**: 2026-07-30  
**Maintainers**: ORIVOX Architecture Team
