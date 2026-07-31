# ORIVOX AI Layer — Architecture & Design

**Phase:** 4.3A
**Status:** Architecture Design (no implementation)
**Date:** 2026-07-28
**Author:** Lead AI Software Architect

---

## 1. Architecture Overview

```text
┌──────────────────────────────────────────────────────────────────┐
│                      AI LAYER (Phase 4.3)                        │
│                                                                  │
│  ┌────────────┐  ┌────────────┐  ┌──────────┐  ┌──────────────┐│
│  │   Prompt   │→ │  Context   │→ │  Safety  │→ │ Enrichment   ││
│  │  Builder   │  │  Engine    │  │  Layer   │  │   Engine     ││
│  └────────────┘  └────────────┘  └──────────┘  └──────────────┘│
│        │              │              │               │          │
│        ▼              ▼              ▼               ▼          │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │                  AI Provider Layer                        │   │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────┐               │   │
│  │  │  OpenAI  │  │  Ollama  │  │  Custom  │   ...          │   │
│  │  └──────────┘  └──────────┘  └──────────┘               │   │
│  └──────────────────────────────────────────────────────────┘   │
│        │                                                         │
│        ▼                                                         │
│  ┌────────────┐                                                  │
│  │  Response  │                                                  │
│  │   Parser   │                                                  │
│  └────────────┘                                                  │
│        │                                                         │
│        ▼                                                         │
│  ┌────────────┐                                                  │
│  │ Confidence │                                                  │
│  │   Engine   │                                                  │
│  └────────────┘                                                  │
│        │                                                         │
└────────┼─────────────────────────────────────────────────────────┘
         │
         ▼
┌─────────────────────────────────────────────────────────────────┐
│           EXISTING DETERMINISTIC PIPELINE (Phase 4.2)            │
│     Analysis → Clarification → Validation → PipelineResult      │
└─────────────────────────────────────────────────────────────────┘
```

### Integration Point

The AI Layer receives a `ValidatedRequirementsAnalysis` from the deterministic pipeline and produces an `AiEnrichedResult`. The deterministic data is the **source of truth** and is never modified by the AI Layer.

---

## 2. Design Principles

| # | Principle | Description |
|---|-----------|-------------|
| 1 | **Additive Only** | AI never overwrites, deletes, or modifies deterministic data |
| 2 | **Deterministic-First** | Deterministic pipeline is the source of truth |
| 3 | **Provider-Independent** | All providers follow the same contract; any can be swapped |
| 4 | **Structured Output** | All AI responses must be parsed and validated before use |
| 5 | **Safe by Default** | Injection detection, content filtering, grounding checks |
| 6 | **Observable** | Every AI call is traced, timed, logged for audit |
| 7 | **Configurable** | Provider, model, temperature, safety — all configurable |
| 8 | **Backward Compatible** | All existing public APIs remain unchanged |
| 9 | **Modular** | Each module has one responsibility; can be tested independently |
| 10 | **Extensible** | Extension points for future Memory, RAG, tools, agents |

---

## 3. Layer Diagram

```text
┌──────────────────────────────────────────────────────────────────┐
│                    AI PIPELINE FLOW                               │
├──────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ValidatedRequirementsAnalysis                                   │
│         │                                                        │
│         ▼                                                        │
│  ┌──────────────┐                                                │
│  │    Config    │── Reads provider, model, safety settings       │
│  └──────┬───────┘                                                │
│         │                                                        │
│         ▼                                                        │
│  ┌──────────────┐                                                │
│  │   Context    │── Builds prioritized context from analysis     │
│  │   Engine     │── Trims to fit token window                    │
│  └──────┬───────┘                                                │
│         │                                                        │
│         ▼                                                        │
│  ┌──────────────┐                                                │
│  │   Prompt     │── Composes structured prompt from context      │
│  │   Builder    │── Applies template + version                   │
│  └──────┬───────┘                                                │
│         │                                                        │
│         ▼                                                        │
│  ┌──────────────┐                                                │
│  │   Safety     │── Scans for injection, validates content       │
│  │   Layer      │── Passes safe prompt or rejects                │
│  └──────┬───────┘                                                │
│         │                                                        │
│         ▼                                                        │
│  ┌──────────────┐                                                │
│  │   Provider   │── Sends to OpenAI / Ollama / custom            │
│  │   Layer      │── Handles retry, timeout, rate limiting        │
│  └──────┬───────┘                                                │
│         │                                                        │
│         ▼                                                        │
│  ┌──────────────┐                                                │
│  │   Parser     │── Parses JSON, validates schema                │
│  │              │── Extracts metadata, handles errors             │
│  └──────┬───────┘                                                │
│         │                                                        │
│         ▼                                                        │
│  ┌──────────────┐                                                │
│  │ Enrichment   │── Maps parsed result to AI suggestions         │
│  │   Engine     │── Preserves deterministic data                 │
│  └──────┬───────┘                                                │
│         │                                                        │
│         ▼                                                        │
│  ┌──────────────┐                                                │
│  │  Confidence  │── Computes AI-specific confidence               │
│  │   Engine     │── Reports separate from deterministic           │
│  └──────┬───────┘                                                │
│         │                                                        │
│         ▼                                                        │
│  AiEnrichedResult                                                 │
│  { deterministic: ..., aiSuggestions: [...], confidence: ... }    │
│                                                                  │
└──────────────────────────────────────────────────────────────────┘
```

---

## 4. Sequence Diagram

```text
User              Pipeline           AI Layer              Provider
 │                    │                  │                     │
 │── analyze() ──────▶│                  │                     │
 │                    │                  │                     │
 │                    │── run ──────────▶│                     │
 │                    │   deterministic  │                     │
 │                    │◀─ analysis ───── │                     │
 │                    │                  │                     │
 │                    │  (if AI enabled) │                     │
 │                    │── buildContext ─▶│                     │
 │                    │◀─ context ────── │                     │
 │                    │                  │                     │
 │                    │── buildPrompt ─▶│                     │
 │                    │◀─ prompt ───────│                     │
 │                    │                  │                     │
 │                    │── safetyCheck ─▶│                     │
 │                    │◀─ safe ──────── │                     │
 │                    │                  │                     │
 │                    │── send ────────▶│──── request ───────▶│
 │                    │                  │◀─── response ──────│
 │                    │◀─ rawResult ────│                     │
 │                    │                  │                     │
 │                    │── parse ───────▶│                     │
 │                    │◀─ parsed ────── │                     │
 │                    │                  │                     │
 │                    │── enrich ──────▶│                     │
 │                    │◀─ enriched ──── │                     │
 │                    │                  │                     │
 │                    │── confidence ─▶│                     │
 │                    │◀─ scored ────── │                     │
 │                    │                  │                     │
 │◀── result ────────│                  │                     │
```

---

## 5. Module Diagram

```text
src/ai/
├── index.ts                          # Public barrel exports
│
├── config/
│   ├── ai-config.types.ts            # Configuration types & schemas
│   └── ai-config.ts                  # Configuration loading & merging
│
├── provider/
│   ├── provider.types.ts             # Core provider types & interfaces
│   ├── provider-registry.ts          # Provider registration & selection
│   ├── provider-base.ts              # Abstract base implementation
│   ├── openai-provider.ts            # OpenAI adapter
│   ├── ollama-provider.ts            # Ollama adapter
│   └── noop-provider.ts              # No-op fallback provider
│
├── prompt/
│   ├── prompt.types.ts               # Prompt types & structures
│   ├── prompt-builder.ts             # Prompt composition
│   ├── prompt-templates/             # Template definitions
│   │   ├── enrichment-v1.json        # Enrichment prompt template
│   │   ├── summary-v1.json           # Summary prompt template
│   │   └── analysis-v1.json          # Analysis prompt template
│   └── token-budget.ts               # Token calculation & budgeting
│
├── context/
│   ├── context.types.ts              # Context types
│   ├── context-builder.ts            # Context composition & prioritization
│   └── context-trimmer.ts            # Window fitting & trimming
│
├── parser/
│   ├── parser.types.ts               # Parser types & schemas
│   ├── json-parser.ts                # JSON extraction & validation
│   ├── schema-validator.ts           # Schema compliance checking
│   └── error-recovery.ts             # Malformed response handling
│
├── enrichment/
│   ├── enrichment.types.ts           # Enrichment types & result model
│   ├── enrichment-engine.ts          # Enrichment orchestration
│   ├── risk-enricher.ts              # Risk suggestions
│   ├── requirement-enricher.ts       # Requirement suggestions
│   └── summary-enricher.ts           # Executive summary generation
│
├── safety/
│   ├── safety.types.ts               # Safety types & configuration
│   ├── injection-detector.ts         # Prompt injection detection
│   ├── content-filter.ts             # Unsafe content filtering
│   └── grounding-verifier.ts         # Factual grounding checks
│
├── confidence/
│   ├── confidence.types.ts           # AI confidence types (separate)
│   ├── ai-confidence.ts              # AI-specific confidence calculation
│   └── provenance-tracker.ts         # AI provenance tracking
│
├── observability/
│   ├── ai-tracer.ts                  # AI execution tracing
│   ├── token-tracker.ts              # Token usage tracking
│   └── metrics-collector.ts          # Metrics & statistics
│
└── orchestration/
    ├── ai-pipeline.ts                # AI pipeline orchestrator
    └── ai-result.ts                  # AiEnrichedResult model
```

---

## 6. Module Responsibilities

| Module | Responsibility |
|---|---|
| **config/** | Define, load, merge AI configuration from CLI flags, environment, and workspace files |
| **provider/** | Abstract LLM communication, credential handling, retry/timeout, capability detection, health monitoring |
| **prompt/** | Convert validated analysis into structured prompt using versioned templates with token budgeting |
| **context/** | Select, prioritize, trim, and package context to fit the provider's window |
| **parser/** | Parse raw AI text into validated structured result with schema checking and error recovery |
| **enrichment/** | Coordinate enrichment categories, merge AI suggestions alongside immutable deterministic data |
| **safety/** | Detect prompt injection, filter unsafe content, verify factual grounding against deterministic facts |
| **confidence/** | Compute AI-specific confidence scores independently from deterministic confidence |
| **observability/** | Trace execution, track tokens, collect metrics, log provider statistics |
| **orchestration/** | Sequence the AI pipeline stages, call existing deterministic pipeline, return unified result |

---

## 7. Dependencies

```text
 ALL AI MODULES (import from)
 ├── core/requirements/domain.types.ts       # READ-ONLY - never modify
 ├── core/requirements/requirements.types.ts # READ-ONLY
 ├── core/requirements/clarification.types.ts# READ-ONLY
 ├── core/requirements/validation.types.ts   # READ-ONLY
 └── core/requirements/pipeline.types.ts     # READ-ONLY

 config/
 └── infrastructure/config/ (configuration conventions)

 provider/
 ├── core/reasoning/engine.ts                # EXTENDS ReasoningProvider
 └── infrastructure/providers/               # REUSES existing adapter patterns

 orchestration/
 └── core/requirements/pipeline.ts           # CALLS deterministic pipeline

 INTER-MODULE DEPENDENCIES:
 orchestration → config, context, prompt, safety, provider, parser, enrichment, confidence
 enrichment   → confidence, parser
 prompt       → context
 safety       → (none, except types)
 parser       → (none, pure)
 confidence   → (none, pure)
```

---

## 8. Public Interfaces

### 8.1 AI Provider Layer

```typescript
// ─── Core Types ────────────────────────────────────

type AiProviderCapability =
  | 'chat'
  | 'structured-output'
  | 'streaming'
  | 'embedding'
  | 'tool-calling';

interface AiProviderConfig {
  name: string;
  model?: string;
  temperature?: number;
  topP?: number;
  topK?: number;
  maxTokens?: number;
  timeoutMs?: number;
  retry: { maxAttempts: number; baseDelayMs: number };
  credentialEnv?: string;
}

interface AiMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

interface AiRequest {
  messages: AiMessage[];
  config: AiProviderConfig;
  signal?: AbortSignal;
}

interface AiResponse {
  content: string;
  provider: string;
  model?: string;
  usage?: { inputTokens: number; outputTokens: number; totalTokens: number };
  finishReason?: string;
}

interface AiProviderHealth {
  available: boolean;
  configured: boolean;
  model?: string;
  capabilities: AiProviderCapability[];
  latencyMs?: number;
}

// ─── Provider Interface ────────────────────────────

interface AiProvider {
  readonly name: string;
  readonly config: AiProviderConfig;

  isAvailable(): boolean;
  getCapabilities(): AiProviderCapability[];
  health(): Promise<AiProviderHealth>;
  chat(request: AiRequest): Promise<AiResponse>;
  chatStream?(request: AiRequest): AsyncIterable<AiChunk>;
}

// ─── Provider Registry ─────────────────────────────

interface AiProviderDescriptor {
  name: string;
  description: string;
  capabilities: AiProviderCapability[];
  defaultModel?: string;
  credentialEnv?: string;
  factory: (config: AiProviderConfig) => AiProvider;
}

interface AiProviderRegistry {
  register(descriptor: AiProviderDescriptor): void;
  create(config: AiProviderConfig): AiProvider;
  list(): AiProviderDescriptor[];
  get(name: string): AiProviderDescriptor | undefined;
}
```

### 8.2 Prompt Builder

```typescript
interface PromptTemplate {
  id: string;
  version: string;
  systemPrompt: string;
  sections: PromptSection[];
  outputSchema: Record<string, unknown>;
  maxTokens?: number;
}

interface PromptSection {
  name: string;
  priority: number;       // 0=highest
  required: boolean;
  content: string;
  maxTokens?: number;
}

interface BuiltPrompt {
  messages: AiMessage[];
  estimatedTokens: number;
  templateId: string;
  templateVersion: string;
  sections: string[];
}

interface TokenBudget {
  maxTokens: number;
  reservedSystem: number;
  reservedOutput: number;
  availableContext: number;
  sectionAllocations: Map<string, number>;
}
```

### 8.3 Context Engine

```typescript
interface AiContext {
  originalInput: string;
  deterministic: {
    goal: string | null;
    problem: string | null;
    actors: string[];
    stakeholders: string[];
    functionalRequirements: string[];
    nonFunctionalRequirements: string[];
    businessRules: string[];
    constraints: string[];
    assumptions: string[];
    entities: string[];
  };
  status: string;
  clarificationQuestions: { question: string; required: boolean }[];
  validationIssues: { code: string; severity: string; message: string }[];
  metadata: { language: string; timestamp: string };

  // Future extension points
  memory?: unknown[];
  knowledge?: unknown[];
}

interface ContextBuildResult {
  context: AiContext;
  sections: PromptSection[];
  tokenEstimate: number;
  warnings: string[];
}
```

### 8.4 Response Parser

```typescript
interface ParserResult<T = Record<string, unknown>> {
  success: boolean;
  data?: T;
  error?: string;
  rawText: string;
  metadata: {
    provider: string;
    model?: string;
    inputTokens?: number;
    outputTokens?: number;
  };
}

interface ParserConfig {
  strictMode: boolean;        // reject unknown fields
  maxResponseBytes: number;   // response size limit
  allowedKeys: string[];      // known field names
}
```

### 8.5 AI Enrichment Engine

```typescript
type AiEnrichmentCategory =
  | 'executive-summary'
  | 'requirement-summary'
  | 'risk-suggestion'
  | 'missing-requirement'
  | 'architecture-suggestion'
  | 'technology-suggestion'
  | 'improvement-recommendation'
  | 'clarification-recommendation';

interface AiEnrichmentSuggestion {
  id: string;
  category: AiEnrichmentCategory;
  value: string;
  confidence: number;
  provenance: { provider: string; model?: string; timestamp: string };
  evidence?: string[];
  status: 'suggested' | 'accepted' | 'rejected';
}

interface AiEnrichedResult {
  // Immutable source of truth
  deterministic: ValidatedRequirementsAnalysis;

  // AI additions
  aiSuggestions: AiEnrichmentSuggestion[];
  executiveSummary?: string;

  // Mode
  enrichmentMode: 'deterministic-only' | 'ai-enriched' | 'ai-fallback';

  // Safety
  warnings: string[];
  safetyLog?: SafetyLogEntry[];
}
```

### 8.6 Safety Layer

```typescript
interface SafetyConfig {
  enableInjectionDetection: boolean;
  enableGroundingCheck: boolean;
  enableContentFilter: boolean;
  maxInputLength: number;
  blockedPatterns: RegExp[];
}

interface SafetyCheckResult {
  passed: boolean;
  threats: SafetyThreat[];
  score: number;     // 0.0 (unsafe) to 1.0 (safe)
}

interface SafetyThreat {
  type: 'injection' | 'unsafe-content' | 'ungrounded-claim' | 'malformed-output';
  severity: 'low' | 'medium' | 'high' | 'critical';
  detail: string;
  location?: string;
}
```

### 8.7 Confidence Engine

```typescript
interface AiConfidenceReport {
  overall: number;            // 0-1
  model: string;
  provider: string;
  factors: AiConfidenceFactor[];
  label: 'high' | 'medium' | 'low' | 'zero';
}

interface AiConfidenceFactor {
  name: string;
  score: number;              // 0-1
  weight: number;             // relative importance
  reason: string;
}

// Separate from deterministic:
//   deterministic: EXPLICIT=1.0, INFERENCE=0.7, UNKNOWN=0
//   ai: HIGH=0.8-1.0, MEDIUM=0.5-0.79, LOW=0-0.49, ZERO=0
```

### 8.8 Configuration

```typescript
interface AiConfig {
  provider: {
    name: string;
    model?: string;
    temperature: number;     // default: 0.3
    topP: number;            // default: 1.0
    topK?: number;
    maxTokens: number;       // default: 2048
    timeoutMs: number;       // default: 30000
    retry: { maxAttempts: number; baseDelayMs: number };
  };
  enrichment: {
    enabled: boolean;
    categories: AiEnrichmentCategory[];
    maxPerCategory: number;  // default: 5
  };
  safety: {
    injectionDetection: boolean;   // default: true
    groundingCheck: boolean;       // default: true
    contentFilter: boolean;        // default: true
    maxInputLength: number;        // default: 32768
  };
  logging: {
    logPrompts: boolean;      // default: false (debug only)
    logResponses: boolean;    // default: false
    logTokens: boolean;       // default: true
  };
}
```

---

## 9. Folder Structure

```text
src/ai/                              ← NEW top-level layer
├── index.ts                         ← Public API barrel
├── config/                          ← Configuration
│   ├── ai-config.types.ts
│   └── ai-config.ts
├── provider/                        ← AI Provider Layer
│   ├── provider.types.ts
│   ├── provider-registry.ts
│   ├── provider-base.ts
│   ├── openai-provider.ts
│   ├── ollama-provider.ts
│   └── noop-provider.ts
├── prompt/                          ← Prompt Builder
│   ├── prompt.types.ts
│   ├── prompt-builder.ts
│   ├── prompt-templates/
│   └── token-budget.ts
├── context/                         ← Context Engine
│   ├── context.types.ts
│   ├── context-builder.ts
│   └── context-trimmer.ts
├── parser/                          ← Response Parser
│   ├── parser.types.ts
│   ├── json-parser.ts
│   ├── schema-validator.ts
│   └── error-recovery.ts
├── enrichment/                      ← AI Enrichment Engine
│   ├── enrichment.types.ts
│   ├── enrichment-engine.ts
│   ├── risk-enricher.ts
│   ├── requirement-enricher.ts
│   └── summary-enricher.ts
├── safety/                          ← Safety Layer
│   ├── safety.types.ts
│   ├── injection-detector.ts
│   ├── content-filter.ts
│   └── grounding-verifier.ts
├── confidence/                      ← Confidence Engine
│   ├── confidence.types.ts
│   ├── ai-confidence.ts
│   └── provenance-tracker.ts
├── observability/                   ← Observability
│   ├── ai-tracer.ts
│   ├── token-tracker.ts
│   └── metrics-collector.ts
└── orchestration/                   ← Pipeline Integration
    ├── ai-pipeline.ts
    └── ai-result.ts
```

**Rationale:** New `src/ai/` top-level directory keeps AI code completely separate from the deterministic core. The existing `src/application/requirements/requirements-ai.ts` can be migrated into this structure during 4.3B.

---

## 10. Configuration Strategy

### Precedence

```text
CLI --provider flag              ← highest priority
  > ORIVOX_AI_ environment vars  ← overrides workspace config
    > .orivox/ai-config.json    ← workspace-level config
      > defaults                 ← lowest priority
```

### Configuration Sources

| Source | Example |
|---|---|
| CLI | `--provider openai --model gpt-4` |
| Environment | `ORIVOX_AI_PROVIDER=openai` |
| Workspace file | `.orivox/ai-config.json` |
| Defaults | Hardcoded in `ai-config.ts` |

### Schema

```json
{
  "provider": {
    "name": "openai",
    "model": "gpt-4.1-mini",
    "temperature": 0.3,
    "maxTokens": 2048,
    "timeoutMs": 30000,
    "retry": { "maxAttempts": 2, "baseDelayMs": 250 }
  },
  "enrichment": {
    "enabled": true,
    "categories": ["executive-summary", "risk-suggestion", "missing-requirement"],
    "maxPerCategory": 5
  },
  "safety": {
    "injectionDetection": true,
    "groundingCheck": true,
    "contentFilter": true
  },
  "logging": {
    "logTokens": true
  }
}
```

### Design Decisions

- Credentials remain in environment variables (following existing ORIVOX convention)
- Model selection is separate from provider selection
- Temperature defaults to 0.3 for more deterministic outputs
- Safety settings have sensible defaults that minimize risk

---

## 11. Provider Strategy

### Extending Existing Foundation

The current `ReasoningProvider` interface in `src/core/reasoning/engine.ts` already provides:

```typescript
interface ReasoningProvider {
  name: string;
  model?: string;
  isAvailable(): boolean;
  healthCheck?(): Promise<ProviderHealth>;
  testConnection?(): Promise<ProviderHealth>;
  analyze(request: ReasoningRequest): Promise<ReasoningResponse>;
}
```

**Phase 4.3B extends this with:**

```typescript
interface AiProvider extends Omit<ReasoningProvider, 'analyze'> {
  readonly config: AiProviderConfig;
  getCapabilities(): AiProviderCapability[];
  health(): Promise<AiProviderHealth>;
  chat(request: AiRequest): Promise<AiResponse>;
}
```

### Provider Lifecycle

```text
1. Configuration loaded (from CLI / env / file)
2. Registry selects matching provider factory
3. Factory creates provider instance with resolved credentials
4. Provider health check (optional)
5. Chat request with structured messages
6. Response returned with metadata (tokens, model, latency)
7. Error handling with retry and fallback
```

### Capability Detection

Each provider declares capabilities:

```typescript
interface AiProviderDescriptor {
  capabilities: AiProviderCapability[];
  // Example: OpenAI → ['chat', 'structured-output', 'streaming', 'embedding']
  // Example: Ollama → ['chat', 'streaming']
  // Example: Noop    → []
}
```

The orchestrator checks capabilities before sending requests. If a required capability is missing, it falls back gracefully.

### Built-in Providers

| Provider | Capabilities | Default Model |
|---|---|---|
| **OpenAI** | chat, structured-output, streaming | gpt-4.1-mini |
| **Ollama** | chat, streaming | llama3.2 |
| **Noop** | (none) | — |
| **Custom** | configurable | configurable |

### Retry & Timeout Strategy

```text
Retry:
  - Retry only retryable errors (rate limit, timeout, 5xx)
  - Linear backoff: baseDelayMs × attempt
  - Max attempts: configurable (default: 2)

Timeout:
  - Per-attempt timeout: configurable (default: 30s)
  - Propagates AbortSignal for cancellation
  - Timeout classified as TIMEOUT (retryable)
```

### Rate Limiting

- Track per-provider request counts within a sliding window
- When approaching limits, queue or throttle requests
- Rate-limit errors use existing `RATE_LIMITED` error code
- Rate limiting configuration is provider-specific

---

## 12. Prompt Strategy

### Composition

```text
┌──────────────────────────────────────────────────┐
│ SYSTEM PROMPT (reserved tokens)                  │
│ "You are ORIVOX AI Architect..."                  │
│                                                  │
│ Rules:                                           │
│ - Return ONLY valid JSON                         │
│ - Do not invent facts                            │
│ - Base suggestions on provided context            │
│ - ...                                            │
│                                                  │
│ Output Schema:                                    │
│ {                                                │
│   "summary": "string",                           │
│   "risks": [{"description": "string", ...}],     │
│   ...                                            │
│ }                                                │
├──────────────────────────────────────────────────┤
│ CONTEXT SECTIONS (prioritized, trimmed)          │
│  1. User Original Input       (always included)  │
│  2. Project Goal              (always included)  │
│  3. Functional Requirements   (high priority)    │
│  4. Actors & Stakeholders     (high priority)    │
│  5. Clarification Questions   (medium priority)  │
│  6. Validation Issues         (medium priority)  │
│  7. Constraints & Assumptions (low priority)     │
│  8. Entities & Events          (low priority)    │
├──────────────────────────────────────────────────┤
│ USER PROMPT (task description)                   │
│ "Based on the analysis above, provide:            │
│  1. Executive summary                            │
│  2. Risk suggestions                             │
│  3. Missing requirements                          │
│  4. Architecture suggestions                     │
│  5. Improvement recommendations                  │
│                                                  │
│  Return ONLY valid JSON matching the schema."    │
└──────────────────────────────────────────────────┘
```

### Template Versioning

```typescript
interface PromptTemplate {
  id: string;            // e.g., "requirements-enrichment"
  version: string;       // e.g., "1.0.0"
  minModelContext?: number;  // minimum context window needed
  sections: PromptSection[];
  outputSchema: object;
}
```

- Templates are JSON files stored in `src/ai/prompt/prompt-templates/`
- Version is checked in the response parser for compatibility
- Future: template inheritance and custom templates

### Token Budgeting Algorithm

```
1. Determine max model context window (e.g., 128K for gpt-4)
2. Reserve tokens for system prompt + output schema
3. Reserve tokens for estimated output (based on enrichment categories)
4. Allocate remaining tokens to context sections by priority
5. Trim lowest-priority sections to fit within budget
6. If still over budget, trim sections proportionally
7. Return error if minimum required sections don't fit
```

---

## 13. Safety Strategy

| Threat | Detection Method | Response |
|---|---|---|
| **Prompt Injection** | Pattern matching for known injection patterns (role-breaking, instruction override) + role separation in system prompt | Reject request, log safety incident, return error |
| **Hallucination** | Grounding check: cross-reference AI claims against deterministic facts | Downgrade confidence, flag as "ungrounded" |
| **Unsupported Claims** | Confidence scoring based on evidence in context | Mark as "unsupported" in provenance |
| **Invalid Output** | JSON schema validation, field type checking, range validation | Discard invalid fields, use partial result, retry if critical |
| **Malformed JSON** | Try/catch JSON.parse, check root type, check required fields | Return parser error, trigger deterministic fallback |
| **Unsafe Responses** | Content blocklist, regex patterns for PII / credentials / harmful content | Filter or reject response, log incident |
| **Oversized Response** | Response byte limit (existing 1 MiB) plus stricter per-field limits | Truncate or reject oversized response |

### Safety Pipeline Order

```text
Pre-flight (before provider call):
  1. Input length check
  2. Injection pattern scan
  3. Content policy check

Post-flight (after provider response):
  1. Size check
  2. JSON parse
  3. Schema validation
  4. Grounding verification
  5. Content filter
  6. Confidence calibration
```

### Grounding Verification

```
For each AI suggestion:
  1. Extract claims from suggestion text
  2. Compare against deterministic facts
     - Goal, actors, requirements, constraints
  3. If claim contradicts deterministic fact → mark as CONFLICT
  4. If claim matches deterministic fact → mark as GROUNDED
  5. If claim is new (not in deterministic data) → mark as UNVERIFIED
  6. Confidence adjusted based on grounding status:
     - GROUNDED  → confidence preserved
     - UNVERIFIED → confidence halved
     - CONFLICT  → confidence set to 0, flag contradiction
```

---

## 14. Confidence Strategy

### Two Separate Models

```text
DETERMINISTIC CONFIDENCE (unchanged from Phase 4.2):
  Value   Label          Meaning
  1.0     EXPLICIT       Directly stated by user
  0.7     INFERENCE      Inferred by deterministic rules
  0       UNKNOWN        Not determined

AI CONFIDENCE (new in Phase 4.3):
  Range   Label       Meaning
  0.8-1.0  HIGH        Verified against deterministic facts
  0.5-0.79 MEDIUM      Plausible but unverified
  0.0-0.49 LOW         Speculative or partial match
  0        ZERO        Rejected by safety layer or contradicting facts
```

### Reporting Strategy

```typescript
interface AiConfidenceReport {
  // Overall AI confidence for this enrichment
  overall: AiConfidenceLevel;

  // Per-suggestion confidence
  bySuggestion: Map<string, AiConfidenceLevel>;

  // Factors contributing to confidence
  factors: {
    groundingScore: number;       // 0-1: how well claims match facts
    consistencyScore: number;     // 0-1: internal consistency
    specificityScore: number;     // 0-1: how specific vs vague
  };

  // Never merged with deterministic
  deterministicConfidence: number;  // reported for reference only
}
```

### Rules

- AI confidence is **never merged** with deterministic confidence
- AI confidence is **reported separately** in the enriched result
- AI suggestions always have `status: 'suggested'` regardless of confidence
- Users can accept/reject AI suggestions based on confidence + review

---

## 15. Context Strategy

### Context Prioritization

| Priority | Section | Always Included? |
|:---:|---|:---:|
| 1 | User original input | ✅ Yes |
| 2 | Project goal | ✅ Yes |
| 3 | Functional requirements | ✅ Yes |
| 4 | Actors & stakeholders | ✅ Yes |
| 5 | Non-functional requirements | ⚠️ If present |
| 6 | Open clarification questions | ⚠️ If present |
| 7 | Validation issues | ⚠️ If present |
| 8 | Constraints & assumptions | ❌ Trimmed first |
| 9 | Entities & events | ❌ Trimmed first |
| 10 | Full analysis sections | ❌ Trimmed first |

### Trimming Strategy

```
1. Start with max context tokens (model-specific)
2. Subtract system prompt + output schema tokens
3. Subtract estimated output tokens (50% of max output)
4. Include mandatory sections (priorities 1-4)
5. Add optional sections (priorities 5-7) in priority order
6. If budget remains, add low-priority sections
7. If over budget, trim from lowest priority upward
8. Trim by reducing section detail (summarizing lists, removing examples)
9. If still over budget with mandatory sections → error (context too large)
```

### Future Extension Points

```typescript
interface AiContext {
  // Current
  originalInput: string;
  deterministic: { ... };
  ...

  // Future: Memory injection point
  memory?: {
    entries: MemoryEntry[];
    relevanceScore: number;
  };

  // Future: Knowledge / RAG injection point
  knowledge?: {
    entries: KnowledgeEntry[];
    source: string;
    confidence: number;
  };

  // Future: Conversation history
  history?: {
    turns: ConversationTurn[];
    currentTurnIndex: number;
  };
}
```

---

## 16. Future Extension Points

| Extension | Where It Plugs In | Interface / Hook |
|---|---|---|
| **Memory Engine** | Context Engine | `AiContext.memory?: MemoryEntry[]` |
| **Embeddings** | Provider Layer | `AiProvider.embed?(text: string): Promise<number[]>` |
| **Vector Database** | New `src/ai/vector/` module | `VectorRepository` port (load, search, save) |
| **RAG (Retrieval)** | Context Engine | `AiContext.knowledge?: KnowledgeEntry[]` |
| **Tool Calling** | Provider Layer | `AiProviderCapability.name === 'tool-calling'` |
| **Function Calling** | Prompt Builder + Parser | Structured output schema → function call format |
| **MCP (Model Context Protocol)** | New `src/ai/protocol/mcp/` | Standard MCP message format adapter |
| **Workflow Engine** | Orchestration | Multi-step AI workflow with state machine |
| **Plugin System** | Enrichment Engine | Plugin interface for custom enrichment categories |
| **Multi-Agent** | New `src/ai/agents/` | Agent modules orchestrated by WorkflowEngine |

Each extension point is designed as an **optional interface** that returns a default value when not implemented. This ensures backward compatibility.

---

## 17. Recommended Phase 4.3B Implementation Order

| Milestone | Module | Description | Depends On |
|:---:|---|:---|:---:|
| 4.3B-1 | `config/` | AI configuration types, loading, defaults, merging | — |
| 4.3B-2 | `provider/` | Provider types, registry, base, adapters (OpenAI, Ollama, Noop) | config |
| 4.3B-3 | `prompt/` | Prompt builder, templates, versions, token budgeting | context (types) |
| 4.3B-4 | `context/` | Context builder, prioritization, trimming | — |
| 4.3B-5 | `parser/` | JSON parsing, schema validation, error recovery | — |
| 4.3B-6 | `safety/` | Injection detection, content filter, grounding verification | — |
| 4.3B-7 | `enrichment/` | Enrichment engine, category enrichers | parser, confidence |
| 4.3B-8 | `confidence/` | AI confidence calculation, provenance tracking | — |
| 4.3B-9 | `observability/` | Tracing, metrics, token tracking | — |
| 4.3B-10 | `orchestration/` | AI pipeline integration with Phase 4.2 pipeline | all above |
| 4.3B-11 | Tests | Unit + integration tests for all AI modules | all above |
| 4.3B-12 | Hardening | Error handling, edge cases, quality gate | all above |

### Milestone 4.3B-1 Detail (First to Build)

**Files to create:**
- `src/ai/config/ai-config.types.ts` — Configuration interfaces
- `src/ai/config/ai-config.ts` — Configuration loading, merging, defaults

**What it does:**
1. Define `AiConfig` interface (provider, enrichment, safety, logging settings)
2. Define default configuration values
3. Implement config loading: CLI flags → environment variables → workspace file → defaults
4. Implement config merging utility

**Tests:**
- Default config values
- CLI flag override
- Environment variable override
- Config file loading
- Unknown config field rejection

---

## Final Architecture Summary

### What was designed

| # | Module | Status |
|:---:|:---|---:|
| 1 | AI Provider Layer | ✅ Designed (extends existing ReasoningProvider) |
| 2 | Prompt Builder | ✅ Designed (templates, versions, token budget) |
| 3 | Context Engine | ✅ Designed (prioritization, trimming, future extensions) |
| 4 | Response Parser | ✅ Designed (JSON parsing, schema validation, recovery) |
| 5 | AI Enrichment Engine | ✅ Designed (8 enrichment categories, merge strategy) |
| 6 | Safety Layer | ✅ Designed (injection, grounding, content filter) |
| 7 | Confidence Engine | ✅ Designed (separate AI confidence model) |
| 8 | Configuration Layer | ✅ Designed (provider, model, safety, logging) |

### What was NOT done

- ❌ No production code written
- ❌ No files in `src/ai/` created
- ❌ No existing files modified
- ❌ No providers implemented
- ❌ No API calls made
- ❌ No prompts implemented
- ❌ No parsers implemented
- ❌ No breaking changes to existing architecture

### Status

**The repository remains unchanged.** The existing deterministic pipeline (Phase 4.2) is untouched. The AI Layer architecture is fully designed and ready for implementation in Phase 4.3B.

**Designed by:** Lead AI Software Architect
**Document version:** 1.0
**Ready for:** Phase 4.3B implementation
