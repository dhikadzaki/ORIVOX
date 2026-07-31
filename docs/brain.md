# ORIVOX Brain Core Architecture

The ORIVOX Brain Core is a modular, deterministic internal architecture modeled
after human cognition. Each brain module has a single responsibility and
communicates through interfaces. No module stores another module's data or
performs another module's work.

## Module overview

```
          ┌─────────────┐
          │   Cortex    │
          │ Coordinator │
          └──────┬──────┘
                 │
    ┌────────────┼────────────┐
    │            │            │
    ▼            ▼            ▼
┌────────┐  ┌────────┐  ┌──────────┐
│ Planner│  │  State │  │ Context  │
└────────┘  └────────┘  └──────────┘
    │
    ▼
┌─────────────────────────────────────────┐
│ Understand → Retrieve → Reason →      │
│ Validate → Decide → Respond             │
└─────────────────────────────────────────┘
    │            │            │
    ▼            ▼            ▼
┌──────────┐  ┌──────────┐  ┌────────────┐
│Knowledge │  │  Memory  │  │ Retrieval  │
└──────────┘  └──────────┘  └────────────┘
    │            │            │
    ▼            ▼            ▼
┌──────────┐  ┌──────────┐  ┌────────────┐
│ Attention│  │ Reasoning│  │ Validation │
└──────────┘  └──────────┘  └────────────┘
    │            │            │
    ▼            ▼            ▼
┌──────────┐  ┌──────────┐  ┌────────────┐
│ Decision │  │ Learning │  │  Registry  │
└──────────┘  └──────────┘  └────────────┘
```

## Responsibilities

### Cortex
- Receives every request.
- Determines which brain modules should be used.
- Coordinates the thinking pipeline.
- Does not store knowledge, reason, or decide.

### Knowledge
- Stores permanent software architecture information.
- Includes normalized records, sources, relationships, package metadata, and a
  coverage taxonomy alongside the earlier static catalogs.
- Read-only. Never performs reasoning or changes automatically.

### Memory
- Stores temporary and historical information.
- Categories: architecture, technology, domain, project, history, decision.
- Responsible only for storing and retrieving information.

### Retrieval
- Searches the brain for relevant knowledge and memory.
- Returns ranked items based on keyword relevance.
- Does not reason.

### Context
- Stores temporary project information.
- Examples: current project, requirements, constraints, assumptions,
  stakeholders, current architecture.
- Context is temporary; knowledge is permanent.

### Attention
- Determines priorities from the request and context.
- Example: Security, Performance, Scalability, Maintainability.
- Reasoning focuses on high-priority dimensions first.

### Reasoning
- Combines knowledge, memory, context, and attention.
- Produces candidate conclusions.
- Never stores information or modifies knowledge.

### Validation
- Verifies reasoning and context.
- Checks for missing information, contradictions, and incomplete requirements.
- Never performs reasoning.

### Decision
- Receives validated conclusions.
- Selects the final output.
- Always explains why.

### Planner
- Determines the thinking order.
- Default flow: Understand → Retrieve → Reason → Validate → Decide → Respond.
- Never performs reasoning or decides.

### State
- Tracks current brain activity.
- States: Idle, Understanding, Retrieving, Reasoning, Validating, Deciding,
  Responding, Finished.

### Learning
- Keeps candidate proposals in Memory after exact duplicate checks.
- Coordinates validated installation and upgrade of authored knowledge packages.
- Does not author records, verify claims, or promote Memory into Knowledge.

### Registry
- Central registry of all brain modules.
- Wires modules together without exposing concrete dependencies to the outside.

### Requirements Analysis

Requirements Analysis is a separate deterministic core domain under
`src/core/requirements/`. It evaluates explicit project descriptions before
architecture recommendation and does not change Cortex, Decision, or Knowledge
responsibilities.

The application layer may enrich a deterministic analysis through the existing
`ReasoningProvider`, but provider output remains unconfirmed until a user
explicitly supplies the information. Validated analyses are persisted through a
dedicated repository, not in Knowledge or `workspace.json`.

After a successful save, the current process may place a concise confirmed
summary in the existing `project` Memory category. The full input, raw provider
response, and unconfirmed AI suggestions are not stored in Brain Memory.

## Absolute rules

- Knowledge never performs reasoning.
- Reasoning never stores knowledge.
- Memory never makes decisions.
- Decision never retrieves knowledge.
- Validation never reasons.
- Planner never decides.
- Every module has exactly one responsibility.

## Design location

- Source: `src/core/brain/`
- Shared types: `src/core/brain/brain.types.ts`
- Each module lives in its own folder with a single responsibility.
- Knowledge framework: `src/core/brain/knowledge/`
- Authored package data: `data/knowledge/`
- Detailed design: `docs/brain/knowledge-architecture.md`
- Indexing and retrieval: `docs/brain/knowledge-indexing.md`
- Learning boundary: `docs/brain/learning-flow.md`
- Current coverage: `docs/brain/knowledge-coverage.md`

## Current status

The Brain Core is structurally complete. Phase 3.5 supplies a deterministic,
sourced knowledge-package framework and the 20-record
`architecture-foundations` starter package. The broader taxonomy contains 751
units and remains in progress. The Brain is not yet intelligent; future phases
will add intelligence without changing module responsibilities. ORIVOX now also
includes the separate Phase 4.2 Requirements Analysis boundary. Architecture
recommendation, blueprint generation, and review behavior remain independent
future concerns and do not move into Knowledge.
