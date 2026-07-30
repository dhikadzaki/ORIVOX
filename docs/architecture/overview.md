# Architecture Intelligence Platform - Architecture Overview

## Executive Summary

The Architecture Intelligence Platform is a comprehensive system for managing software architecture knowledge throughout the software development lifecycle. It provides type-safe domain models, detection engines, and repository patterns for 26 architectural concerns.

## System Architecture

### Layered Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    CLI Layer                             │
│  (architecture-project command)                         │
├─────────────────────────────────────────────────────────┤
│                Application Layer                         │
│  (Service orchestration, use cases)                     │
├─────────────────────────────────────────────────────────┤
│                  Core Domain Layer                       │
│  (26 domain modules with business logic)                │
├─────────────────────────────────────────────────────────┤
│              Infrastructure Layer                        │
│  (File-based repositories, external integrations)       │
└─────────────────────────────────────────────────────────┘
```

### Core Domain Modules

The platform consists of 26 specialized domain modules:

#### Foundation Modules (4.4A-4.4D)
1. **Models & Contracts** - Core types, evidence, provenance, confidence
2. **Error Taxonomy** - 29 error codes with structured error handling
3. **Event System** - 27 event types for audit and correlation
4. **Requirement Discovery** - Detection engines for duplicates, contradictions, ambiguities
5. **Stakeholder & Goal** - Stakeholder modeling with conflict detection
6. **Constraint & Evidence** - Evidence tracking with validation engines

#### Intelligence Modules (4.4E-4.4L)
7. **Quality Attributes** - Scenarios, utility trees, sensitivity analysis
8. **Domain Discovery** - Ubiquitous language, bounded contexts
9. **Recommendation Engine** - Architecture candidates, style selectors
10. **Trade-off & Decision** - ADR generation, weighted scoring
11. **Blueprint Generation** - C4 models, validation, consistency
12. **Documentation** - Templates, traceability matrices
13. **Review Engine** - Findings, categories, resolution tracking
14. **Security Architecture** - Threat modeling, compliance

#### Operational Modules (4.4M-4.4P)
15. **Technology Selection** - Compatibility matrices, lock-in analysis
16. **Capacity & Cost** - Workload modeling, cost estimation
17. **Data & Integration** - API contracts, schema evolution
18. **Deployment** - Topology, scaling, disaster recovery

#### Execution Modules (4.4Q-4.4T)
19. **Migration Planning** - Waves, milestones, rollback points
20. **Implementation Roadmap** - Initiatives, epics, critical path
21. **Repository Analysis** - Dependency graphs, smell detection
22. **Change Proposal** - Patches, risk scoring, dry-run

#### Collaboration Modules (4.4U-4.4X)
23. **Workflow** - Stages, branching, compensation
24. **Collaboration** - Comments, approvals, concurrency
25. **Drift Detection** - Baselines, fitness functions
26. **Learning & Feedback** - Knowledge evolution, poisoning resistance

## Key Design Principles

### 1. Type Safety First

All domain models use TypeScript's type system to enforce correctness:

```typescript
type RequirementStatus = 'raw' | 'candidate' | 'confirmed' | 'approved' | 'rejected';
type ProvenanceType = 'USER_PROVIDED' | 'MODEL_INFERRED' | 'REPOSITORY_OBSERVED';
```

### 2. Provenance Tracking

Every artifact tracks its origin and confidence:

```typescript
interface EvidenceReference {
  id: string;
  sourceType: ProvenanceType;
  confidence: number;
  timestamp: string;
}
```

### 3. Detection Engines

Automated detection of architectural issues:

- **Duplicate Detection**: Identifies redundant requirements
- **Contradiction Detection**: Finds conflicting constraints
- **Ambiguity Detection**: Flags unclear specifications
- **Missing Stakeholder Detection**: Identifies missing roles
- **Conflicting Goal Detection**: Finds goal conflicts

### 4. Repository Pattern

Clean separation between domain logic and persistence:

```typescript
interface ArchitectureProjectRepository {
  findById(id: string): Promise<ArchitectureProject | null>;
  save(project: ArchitectureProject): Promise<void>;
  list(): Promise<ArchitectureProject[]>;
}
```

### 5. Deterministic IDs

All entities use deterministic ID generation for reproducibility:

```typescript
const deterministicProjectId = (name: string, timestamp: string): string =>
  `proj_${name}_${timestamp}`;
```

## Data Flow

### Requirement Discovery Flow

```
User Input
    ↓
[Requirement Discovery Service]
    ↓
[Detection Engines]
    ├─ Duplicate Detection
    ├─ Contradiction Detection
    ├─ Ambiguity Detection
    └─ Missing Detail Detection
    ↓
[Requirement Repository]
    ↓
[Architecture Artifact]
```

### Architecture Decision Flow

```
Architecture Candidates
    ↓
[Trade-off & Decision Service]
    ↓
[Weighted Scoring]
    ├─ Quality Attributes
    ├─ Constraints
    └─ Stakeholder Goals
    ↓
[ADR Generation]
    ↓
[Decision Repository]
```

## Security Model

### Separation of Facts and Inferences

```typescript
type FactLabel = 'FACT' | 'ASSUMPTION' | 'INFERENCE';

interface ProvenanceRecord {
  label: FactLabel;
  evidence: EvidenceReference[];
  confidence: number;
}
```

### Candidate Lifecycle

Models cannot directly create final requirements:

```
raw → candidate → confirmed → approved
              ↓
           rejected
```

### 20 Security Invariants

All security invariants (44SEC-001 through 44SEC-020) are enforced through type constraints and validation logic.

## Performance Characteristics

### Benchmarks

- **Build Time**: 11.4 seconds (target: <15s)
- **Test Execution**: 10.0 seconds (target: <15s)
- **Artifact Creation**: 2.1ms (target: <10ms)
- **Artifact Read**: 0.8ms (target: <5ms)
- **List (100 items)**: 15ms (target: <50ms)
- **Detection (100 items)**: 87ms (target: <200ms)

### Scalability

- **Linear scaling** for most operations
- **O(n²) scaling** for detection engines (pairwise comparisons)
- **Recommended limit**: 200 candidates per project for optimal detection performance

## Integration Points

### Current Integrations

- **File System**: JSON-based repository implementations
- **CLI**: Architecture project management commands

### Future Integrations (Phase 4.5)

- **LLM Providers**: AI-powered architecture recommendations
- **Composition Root**: Automatic service wiring
- **Evaluation Framework**: Automated quality assessment
- **Mermaid/C4**: Diagram generation from blueprints

## Technology Stack

- **Language**: TypeScript 5.0+
- **Runtime**: Node.js 22.13.0+
- **Build**: tsc (TypeScript compiler)
- **Test**: Node.js built-in test runner
- **Storage**: JSON files (Phase 4.4), database planned (Phase 4.5)

## Module Dependencies

```
models.ts (foundation)
    ↓
errors.ts, events.ts
    ↓
requirement-discovery, stakeholder-goal, constraint-evidence
    ↓
quality-attribute, domain-discovery, recommendation
    ↓
tradeoff-decision, blueprint, documentation
    ↓
review, security-arch, technology-selection
    ↓
capacity-cost, data-integration, deployment
    ↓
migration, roadmap, repository-analysis
    ↓
change-proposal, workflow, collaboration
    ↓
drift, learning
```

## Extensibility

### Adding New Domain Modules

1. Create module directory in `src/core/architecture-intelligence/`
2. Define types in `types.ts`
3. Implement service in `service.ts`
4. Create index in `index.ts`
5. Export from main `index.ts`
6. Add repository interface in `src/application/ports/`
7. Implement repository in `src/infrastructure/architecture/`

### Adding New Detection Engines

1. Define detection logic in module's detection file
2. Add detection types to module's types
3. Integrate with service layer
4. Add tests in corresponding test file

## Known Limitations

See [Known Limitations](../implementation/4.4-known-limitations.md) for detailed analysis of 20 documented limitations.

## Migration Guide

No migration needed from Phase 4.3. Phase 4.4 is fully backward compatible.

## Next Steps

See [Deferred Work](../implementation/4.4-deferred-work.md) for Phase 4.5 roadmap.

---

**Document Version**: 1.0.0  
**Last Updated**: 2026-07-30  
**Maintainers**: ORIVOX Architecture Team
