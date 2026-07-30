# Documentation Generation

## Overview

The Documentation Generation module creates comprehensive architecture documentation from blueprints, decisions, and other artifacts. It provides templates, traceability matrices, and automated documentation updates.

## Core Concepts

### Documentation Artifact

A generated documentation artifact:

```typescript
interface DocumentationArtifact {
  docId: string;
  projectId: string;
  type: DocumentationType;
  title: string;
  content: string;
  format: DocumentationFormat;
  template: string; // Template ID
  sources: DocumentationSource[];
  version: string;
  status: DocumentationStatus;
  traceability: TraceabilityMatrix;
  createdAt: string;
  updatedAt: string;
}

type DocumentationType = 
  | 'architecture_overview'
  | 'technical_design'
  | 'api_specification'
  | 'deployment_guide'
  | 'operations_manual'
  | 'security_documentation'
  | 'compliance_report'
  | 'adr_collection';

type DocumentationFormat = 
  | 'markdown'
  | 'html'
  | 'pdf'
  | 'docx';

type DocumentationStatus = 
  | 'draft'
  | 'reviewed'
  | 'approved'
  | 'published'
  | 'deprecated';
```

### Documentation Source

Source artifacts for documentation:

```typescript
interface DocumentationSource {
  sourceId: string;
  type: SourceType;
  artifactId: string;
  sections: string[]; // Specific sections to include
  filter?: SourceFilter;
}

type SourceType = 
  | 'blueprint'
  | 'decision'
  | 'requirement'
  | 'quality_attribute'
  | 'constraint'
  | 'assumption';

interface SourceFilter {
  status?: string[];
  tags?: string[];
  dateRange?: { from: string; to: string };
}
```

### Traceability Matrix

Tracks relationships between artifacts:

```typescript
interface TraceabilityMatrix {
  matrixId: string;
  docId: string;
  rows: TraceabilityRow[];
  coverage: TraceabilityCoverage;
}

interface TraceabilityRow {
  requirementId: string;
  requirementTitle: string;
  designElements: string[]; // Component IDs
  decisions: string[]; // Decision IDs
  testCases: string[]; // Test case IDs
  status: TraceabilityStatus;
}

type TraceabilityStatus = 
  | 'complete'       // All columns filled
  | 'partial'        // Some columns filled
  | 'missing';       // No design elements

interface TraceabilityCoverage {
  totalRequirements: number;
  coveredRequirements: number;
  coveragePercentage: number;
  gaps: TraceabilityGap[];
}

interface TraceabilityGap {
  requirementId: string;
  requirementTitle: string;
  missingElements: string[];
  recommendation: string;
}
```

### Documentation Template

Reusable templates for documentation:

```typescript
interface DocumentationTemplate {
  templateId: string;
  name: string;
  description: string;
  type: DocumentationType;
  sections: TemplateSection[];
  variables: TemplateVariable[];
  format: DocumentationFormat;
}

interface TemplateSection {
  sectionId: string;
  title: string;
  content: string;
  required: boolean;
  subsections: TemplateSection[];
}

interface TemplateVariable {
  name: string;
  description: string;
  type: 'string' | 'number' | 'boolean' | 'array';
  required: boolean;
  defaultValue?: unknown;
}
```

**Example Template**:
```markdown
# {{projectName}} Architecture Overview

## Executive Summary
{{executiveSummary}}

## Context
### Business Context
{{businessContext}}

### Technical Context
{{technicalContext}}

## Architecture
### High-Level View
{{blueprintDiagram}}

### Key Components
{{componentList}}

## Decisions
{{decisionList}}

## Quality Attributes
{{qualityAttributeList}}

## Risks
{{riskList}}

## Appendix
### Glossary
{{glossary}}

### References
{{references}}
```

## Generation Process

### Template Selection

Select appropriate template:

```typescript
interface TemplateSelection {
  docType: DocumentationType;
  recommendations: TemplateRecommendation[];
}

interface TemplateRecommendation {
  templateId: string;
  template: DocumentationTemplate;
  fit: number; // 0 to 100
  reasoning: string;
}
```

### Content Generation

Generate content from sources:

```typescript
interface ContentGeneration {
  docId: string;
  sections: GeneratedSection[];
  variables: Record<string, unknown>;
  generationTime: number; // milliseconds
}

interface GeneratedSection {
  sectionId: string;
  title: string;
  content: string;
  sources: string[]; // Source artifact IDs
  completeness: 'complete' | 'partial' | 'missing';
}
```

### Staleness Detection

Detect outdated documentation:

```typescript
interface StalenessDetection {
  docId: string;
  stale: boolean;
  issues: StalenessIssue[];
  lastUpdated: string;
  recommendedAction: 'update' | 'review' | 'deprecate';
}

interface StalenessIssue {
  issueId: string;
  type: StalenessType;
  description: string;
  affectedSections: string[];
  sourceArtifactId: string;
  lastChange: string;
}

type StalenessType = 
  | 'source_changed'
  | 'decision_changed'
  | 'blueprint_changed'
  | 'requirement_changed'
  | 'time_based';
```

## Service Layer

### Documentation Generation Service

```typescript
interface DocumentationGenerationService {
  // Documentation management
  createDocumentation(input: DocumentationInput): Promise<Result<DocumentationArtifact>>;
  updateDocumentation(doc: DocumentationArtifact): Promise<Result<DocumentationArtifact>>;
  findDocumentationById(docId: string): Promise<Result<DocumentationArtifact>>;
  listDocumentationByProject(projectId: string): Promise<Result<DocumentationArtifact[]>>;
  
  // Generation
  generateFromTemplate(templateId: string, input: GenerationInput): Promise<Result<DocumentationArtifact>>;
  generateFromBlueprint(blueprintId: string): Promise<Result<DocumentationArtifact>>;
  generateFromDecision(decisionId: string): Promise<Result<DocumentationArtifact>>;
  generateOverview(projectId: string): Promise<Result<DocumentationArtifact>>;
  
  // Template management
  createTemplate(input: TemplateInput): Promise<Result<DocumentationTemplate>>;
  updateTemplate(template: DocumentationTemplate): Promise<Result<DocumentationTemplate>>;
  listTemplates(): Promise<Result<DocumentationTemplate[]>>;
  recommendTemplates(docType: DocumentationType): Promise<Result<TemplateSelection>>;
  
  // Traceability
  generateTraceabilityMatrix(docId: string): Promise<Result<TraceabilityMatrix>>;
  updateTraceabilityMatrix(matrix: TraceabilityMatrix): Promise<Result<TraceabilityMatrix>>;
  analyzeTraceability(docId: string): Promise<Result<TraceabilityCoverage>>;
  
  // Staleness detection
  detectStaleness(docId: string): Promise<Result<StalenessDetection>>;
  detectAllStaleness(projectId: string): Promise<Result<StalenessDetection[]>>;
  
  // Export
  exportToMarkdown(docId: string): Promise<Result<string>>;
  exportToHTML(docId: string): Promise<Result<string>>;
  exportToPDF(docId: string): Promise<Result<Buffer>>;
  exportToDOCX(docId: string): Promise<Result<Buffer>>;
}
```

### Documentation Input

```typescript
interface DocumentationInput {
  projectId: string;
  type: DocumentationType;
  title: string;
  templateId?: string;
  sources: DocumentationSource[];
  variables?: Record<string, unknown>;
}

interface GenerationInput {
  projectId: string;
  title: string;
  sources: DocumentationSource[];
  variables?: Record<string, unknown>;
}

interface TemplateInput {
  name: string;
  description: string;
  type: DocumentationType;
  sections: TemplateSection[];
  variables: TemplateVariable[];
  format: DocumentationFormat;
}
```

## Usage Examples

### Generating Documentation from Blueprint

```typescript
const service = createDocumentationGenerationService(
  docRepo,
  templateRepo,
  traceabilityRepo
);

const doc = await service.generateFromBlueprint('blue_123');

if (doc.ok) {
  console.log('Generated documentation:', doc.value.docId);
  console.log('Format:', doc.value.format);
  console.log('Sections:', doc.value.content.split('##').length - 1);
  
  // Export to markdown
  const markdown = await service.exportToMarkdown(doc.value.docId);
  await writeFile('docs/architecture.md', markdown.value);
}
```

### Generating Architecture Overview

```typescript
const overview = await service.generateOverview('proj_123');

if (overview.ok) {
  console.log('Generated overview:', overview.value.docId);
  
  // Generate traceability matrix
  const matrix = await service.generateTraceabilityMatrix(overview.value.docId);
  if (matrix.ok) {
    console.log('Coverage:', matrix.value.coverage.coveragePercentage + '%');
    console.log('Gaps:', matrix.value.coverage.gaps.length);
  }
}
```

### Using Custom Templates

```typescript
// Create custom template
const template = await service.createTemplate({
  name: 'Security Documentation',
  description: 'Comprehensive security documentation',
  type: 'security_documentation',
  sections: [
    {
      sectionId: 'threat_model',
      title: 'Threat Model',
      content: '{{threatModel}}',
      required: true,
      subsections: []
    },
    {
      sectionId: 'security_controls',
      title: 'Security Controls',
      content: '{{securityControls}}',
      required: true,
      subsections: []
    }
  ],
  variables: [
    {
      name: 'threatModel',
      description: 'Threat model diagram and description',
      type: 'string',
      required: true
    },
    {
      name: 'securityControls',
      description: 'List of security controls',
      type: 'array',
      required: true
    }
  ],
  format: 'markdown'
});

// Generate from template
const doc = await service.generateFromTemplate(template.value.templateId, {
  projectId: 'proj_123',
  title: 'Security Documentation',
  sources: [
    {
      sourceId: 'src_1',
      type: 'blueprint',
      artifactId: 'blue_123',
      sections: ['security']
    }
  ],
  variables: {
    threatModel: 'STRIDE analysis...',
    securityControls: ['Encryption', 'Authentication', 'Authorization']
  }
});
```

### Detecting Stale Documentation

```typescript
const staleness = await service.detectAllStaleness('proj_123');

if (staleness.ok) {
  console.log('Stale documentation:');
  staleness.value.forEach(detection => {
    if (detection.stale) {
      console.log(`\n${detection.docId}:`);
      console.log(`  Last updated: ${detection.lastUpdated}`);
      console.log(`  Recommended action: ${detection.recommendedAction}`);
      detection.issues.forEach(issue => {
        console.log(`  - ${issue.type}: ${issue.description}`);
      });
    }
  });
}
```

### Analyzing Traceability

```typescript
const coverage = await service.analyzeTraceability(docId);

if (coverage.ok) {
  console.log('Traceability Coverage:');
  console.log(`  Total requirements: ${coverage.value.totalRequirements}`);
  console.log(`  Covered: ${coverage.value.coveredRequirements}`);
  console.log(`  Coverage: ${coverage.value.coveragePercentage}%`);
  
  if (coverage.value.gaps.length > 0) {
    console.log('\nGaps:');
    coverage.value.gaps.forEach(gap => {
      console.log(`  ${gap.requirementTitle}:`);
      console.log(`    Missing: ${gap.missingElements.join(', ')}`);
      console.log(`    Recommendation: ${gap.recommendation}`);
    });
  }
}
```

## Best Practices

### 1. Use Templates

```typescript
// ✅ Good - Use standardized templates
const templates = await service.recommendTemplates('architecture_overview');
const template = templates.value.recommendations[0];
const doc = await service.generateFromTemplate(template.templateId, input);

// ❌ Bad - Create ad-hoc documentation
const doc = await service.createDocumentation({
  content: 'Manual content...'
});
```

### 2. Generate from Sources

```typescript
// ✅ Good - Generate from blueprint
const doc = await service.generateFromBlueprint(blueprintId);

// ❌ Bad - Manual transcription
const doc = await service.createDocumentation({
  content: manuallyDescribeBlueprint(blueprint)
});
```

### 3. Maintain Traceability

```typescript
// ✅ Good - Generate traceability matrix
const matrix = await service.generateTraceabilityMatrix(docId);
if (matrix.value.coverage.coveragePercentage < 80) {
  await addMissingTraceability(matrix.value.coverage.gaps);
}
```

### 4. Detect Staleness

```typescript
// ✅ Good - Regular staleness checks
const staleness = await service.detectStaleness(docId);
if (staleness.value.stale) {
  await regenerateDocumentation(docId);
}
```

### 5. Export to Multiple Formats

```typescript
// ✅ Good - Export for different audiences
const markdown = await service.exportToMarkdown(docId); // Developers
const pdf = await service.exportToPDF(docId); // Management
const html = await service.exportToHTML(docId); // Web
```

## Known Limitations

1. **Template-Based**: Limited to predefined templates
2. **No Auto-Update**: Documentation requires regeneration
3. **Limited Formats**: Only text-based exports
4. **No Collaboration**: No real-time collaboration
5. **No Version Control**: No built-in version control

## Future Enhancements (Phase 4.5)

1. **Auto-Update**: Automatically update documentation when sources change
2. **Rich Media**: Support for diagrams, videos, interactive content
3. **Collaboration**: Real-time collaborative editing
4. **Version Control**: Built-in version control and diff
5. **AI-Powered Generation**: Use LLMs to generate narrative content

## References

- [Blueprint Generation](./blueprint-generation.md)
- [Trade-off & Decision](./tradeoff-decision.md)
- [Review Engine](./review-engine.md)

---

**Document Version**: 1.0.0  
**Last Updated**: 2026-07-30  
**Maintainers**: ORIVOX Architecture Team
