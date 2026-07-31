# Domain Models

## Overview

The domain models form the foundation of the Architecture Intelligence Platform. They define the core types, contracts, and data structures used across all 26 modules.

## Core Types

### Architecture Project

The top-level container for all architectural artifacts:

```typescript
interface ArchitectureProject {
  projectId: string;
  name: string;
  description: string;
  status: ProjectStatus;
  createdAt: string;
  updatedAt: string;
  metadata: Record<string, unknown>;
}

type ProjectStatus = 'active' | 'archived' | 'completed';
```

### Architecture Artifact

Base type for all architectural artifacts:

```typescript
interface ArchitectureArtifact {
  artifactId: string;
  projectId: string;
  type: ArtifactType;
  version: number;
  status: ArtifactStatus;
  provenance: ProvenanceRecord;
  createdAt: string;
  updatedAt: string;
}

type ArtifactType = 
  | 'requirement'
  | 'stakeholder'
  | 'goal'
  | 'constraint'
  | 'assumption'
  | 'evidence'
  | 'quality_scenario'
  | 'domain_term'
  | 'candidate'
  | 'decision'
  | 'blueprint'
  | 'review'
  | 'threat'
  | 'technology'
  | 'workload'
  | 'data_domain'
  | 'deployment_unit'
  | 'migration_wave'
  | 'initiative'
  | 'change_proposal';

type ArtifactStatus = 
  | 'draft'
  | 'candidate'
  | 'confirmed'
  | 'approved'
  | 'rejected'
  | 'archived';
```

### Evidence Reference

Tracks the origin and reliability of information:

```typescript
interface EvidenceReference {
  id: string;
  sourceType: ProvenanceType;
  sourceId: string;
  confidence: number; // 0.0 to 1.0
  timestamp: string;
  metadata?: Record<string, unknown>;
}

type ProvenanceType = 
  | 'USER_PROVIDED'
  | 'MODEL_INFERRED'
  | 'REPOSITORY_OBSERVED'
  | 'TOOL_GENERATED'
  | 'EXTERNAL_SOURCE';
```

### Provenance Record

Comprehensive provenance for artifacts:

```typescript
interface ProvenanceRecord {
  label: FactLabel;
  evidence: EvidenceReference[];
  confidence: number;
  reasoning?: string;
  model?: string;
  timestamp: string;
}

type FactLabel = 
  | 'FACT'           // Verified information
  | 'ASSUMPTION'     // Unverified but accepted
  | 'INFERENCE'      // Derived from other facts
  | 'RECOMMENDATION' // Suggested action
  | 'QUESTION';      // Open question
```

## ID Generation

### Deterministic IDs

All entities use deterministic ID generation for reproducibility and idempotency:

```typescript
const deterministicProjectId = (name: string, timestamp: string): string =>
  `proj_${sanitize(name)}_${timestamp}`;

const deterministicArtifactId = (
  projectId: string,
  type: ArtifactType,
  timestamp: string
): string =>
  `art_${projectId}_${type}_${timestamp}`;

const deterministicEvidenceId = (
  sourceType: ProvenanceType,
  sourceId: string
): string =>
  `ev_${sourceType}_${sanitize(sourceId)}`;
```

### Sanitization

IDs are sanitized to ensure filesystem and database compatibility:

```typescript
const sanitize = (input: string): string =>
  input
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
```

## Error Handling

### Error Taxonomy

29 specific error codes for precise error handling:

```typescript
type ArchitectureErrorCode =
  // Project errors
  | 'PROJECT_NOT_FOUND'
  | 'PROJECT_ALREADY_EXISTS'
  | 'PROJECT_ARCHIVED'
  
  // Artifact errors
  | 'ARTIFACT_NOT_FOUND'
  | 'ARTIFACT_VERSION_CONFLICT'
  | 'ARTIFACT_STATUS_INVALID'
  
  // Requirement errors
  | 'REQUIREMENT_DUPLICATE'
  | 'REQUIREMENT_CONTRADICTORY'
  | 'REQUIREMENT_AMBIGUOUS'
  
  // Stakeholder errors
  | 'STAKEHOLDER_MISSING_ROLE'
  | 'STAKEHOLDER_CONFLICT'
  
  // Goal errors
  | 'GOAL_CONFLICT'
  | 'GOAL_UNVERIFIABLE'
  
  // Constraint errors
  | 'CONSTRAINT_UNSUPPORTED'
  | 'CONSTRAINT_CONFLICT'
  
  // Evidence errors
  | 'EVIDENCE_INSUFFICIENT'
  | 'EVIDENCE_STALE'
  
  // Quality errors
  | 'QUALITY_SCENARIO_INCOMPLETE'
  | 'QUALITY_ATTRIBUTE_CONFLICT'
  
  // Decision errors
  | 'DECISION_INCOMPLETE'
  | 'DECISION_CONTRADICTORY'
  
  // Blueprint errors
  | 'BLUEPRINT_INCONSISTENT'
  | 'BLUEPRINT_ORPHAN_COMPONENT'
  | 'BLUEPRINT_CIRCULAR_DEPENDENCY'
  
  // Review errors
  | 'REVIEW_DUPLICATE_FINDING'
  | 'REVIEW_INCOMPLETE'
  
  // Security errors
  | 'SECURITY_THREAT_UNMITIGATED'
  | 'SECURITY_CONTROL_GAP'
  
  // General errors
  | 'VALIDATION_FAILED'
  | 'REPOSITORY_ERROR';
```

### Result Pattern

Structured error handling with results:

```typescript
interface Result<T, E = ArchitectureError> {
  ok: boolean;
  value?: T;
  error?: E;
  warnings: ArchitectureWarning[];
}

interface ArchitectureError {
  code: ArchitectureErrorCode;
  message: string;
  details?: Record<string, unknown>;
}

interface ArchitectureWarning {
  code: string;
  message: string;
  severity: 'low' | 'medium' | 'high';
}
```

## Event System

### Event Types

27 event types for audit and correlation:

```typescript
type ArchitectureEvent =
  // Project events
  | 'project.created'
  | 'project.updated'
  | 'project.archived'
  
  // Artifact events
  | 'artifact.created'
  | 'artifact.updated'
  | 'artifact.status_changed'
  | 'artifact.archived'
  
  // Requirement events
  | 'requirement.discovered'
  | 'requirement.confirmed'
  | 'requirement.rejected'
  
  // Decision events
  | 'decision.proposed'
  | 'decision.approved'
  | 'decision.rejected'
  
  // Review events
  | 'review.started'
  | 'review.finding_added'
  | 'review.completed'
  
  // Detection events
  | 'detection.duplicate'
  | 'detection.contradiction'
  | 'detection.ambiguity'
  | 'detection.missing_stakeholder'
  | 'detection.conflicting_goal'
  
  // Correlation events
  | 'correlation.created'
  | 'correlation.updated';
```

### Event Structure

```typescript
interface ArchitectureEventPayload {
  eventId: string;
  eventType: ArchitectureEvent;
  timestamp: string;
  correlationId: string;
  projectId: string;
  artifactId?: string;
  userId?: string;
  metadata: Record<string, unknown>;
}
```

## Metadata Pattern

Flexible metadata storage for extensibility:

```typescript
interface Metadata {
  [key: string]: MetadataValue;
}

type MetadataValue = 
  | string
  | number
  | boolean
  | null
  | MetadataValue[]
  | Metadata;
```

### Common Metadata Keys

```typescript
const METADATA_KEYS = {
  // Source information
  SOURCE_TOOL: 'source.tool',
  SOURCE_VERSION: 'source.version',
  
  // Quality metrics
  QUALITY_CONFIDENCE: 'quality.confidence',
  QUALITY_COMPLETENESS: 'quality.completeness',
  
  // Relationships
  RELATED_ARTIFACTS: 'related.artifacts',
  PARENT_ARTIFACT: 'related.parent',
  
  // Lifecycle
  LIFECYCLE_PHASE: 'lifecycle.phase',
  LIFECYCLE_OWNER: 'lifecycle.owner',
  
  // Tags
  TAGS: 'tags',
  CATEGORIES: 'categories'
} as const;
```

## Validation

### Type Guards

Runtime type checking for all domain types:

```typescript
const isArchitectureProject = (value: unknown): value is ArchitectureProject =>
  typeof value === 'object' &&
  value !== null &&
  'projectId' in value &&
  'name' in value &&
  'status' in value;

const isEvidenceReference = (value: unknown): value is EvidenceReference =>
  typeof value === 'object' &&
  value !== null &&
  'id' in value &&
  'sourceType' in value &&
  'confidence' in value;
```

### Validation Functions

```typescript
const validateConfidence = (confidence: number): boolean =>
  typeof confidence === 'number' &&
  confidence >= 0.0 &&
  confidence <= 1.0;

const validateTimestamp = (timestamp: string): boolean =>
  typeof timestamp === 'string' &&
  !isNaN(Date.parse(timestamp));
```

## Best Practices

### 1. Always Use Type Guards

```typescript
// ✅ Good
if (isArchitectureProject(data)) {
  processProject(data);
}

// ❌ Bad
processProject(data as ArchitectureProject);
```

### 2. Always Validate IDs

```typescript
// ✅ Good
const id = deterministicProjectId(name, timestamp);
if (isValidProjectId(id)) {
  save(id);
}

// ❌ Bad
save(`${name}_${timestamp}`);
```

### 3. Always Track Provenance

```typescript
// ✅ Good
const artifact = {
  ...data,
  provenance: {
    label: 'FACT',
    evidence: [evidenceRef],
    confidence: 0.95,
    timestamp: new Date().toISOString()
  }
};

// ❌ Bad
const artifact = { ...data };
```

### 4. Always Use Result Pattern

```typescript
// ✅ Good
const result = await service.createProject(input);
if (!result.ok) {
  handleError(result.error);
  return;
}
processProject(result.value);

// ❌ Bad
const project = await service.createProject(input);
processProject(project);
```

## Testing

All domain models have comprehensive type-level tests:

```typescript
// Type-level test
type TestProject = ArchitectureProject;
const testProject: TestProject = {
  projectId: 'proj_test_2026',
  name: 'Test Project',
  description: 'Test',
  status: 'active',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  metadata: {}
};

// Runtime test
assert(isArchitectureProject(testProject));
```

## Migration

No migration needed. Domain models are backward compatible with Phase 4.3.

## References

- [Architecture Overview](./overview.md)
- [Error Taxonomy](../implementation/phase-4.4-completion-report.md#security-invariants)
- [API Documentation](#) (Phase 4.5)

---

**Document Version**: 1.0.0  
**Last Updated**: 2026-07-30  
**Maintainers**: ORIVOX Architecture Team
