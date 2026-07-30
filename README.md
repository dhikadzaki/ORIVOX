# ORIVOX

ORIVOX is a specialized Software Architect CLI application.

It is not a chatbot, a general assistant, or a coding autocomplete tool.
AI models may be used internally as replaceable reasoning engines, but they
do not define ORIVOX's identity.

## What is ORIVOX?

ORIVOX is a specialized Software Architect.

Its mission is to transform software ideas and requirements into clear,
maintainable, secure, and implementable architecture blueprints.

ORIVOX is not a general-purpose chatbot, a virtual friend, a search engine,
an unrestricted coding assistant, an AI model, or a replacement for human
product ownership.

## Phase 2 — Identity Engine

Phase 2 introduces a deterministic Identity Engine that defines and exposes
ORIVOX's identity, role, responsibilities, principles, scope, and boundaries.
It also provides a local scope classifier that works without any AI provider.

## Phase 3 — Architecture Knowledge Engine

Phase 3 adds a deterministic Architecture Knowledge Engine.

Knowledge domains:

- Architecture principles (SOLID, DRY, KISS, YAGNI, and more)
- Design patterns (GoF patterns)
- Architecture styles (Layered, Clean, Hexagonal, Microservices, Event-Driven, CQRS, etc.)
- Architecture standards (C4, ADR, Arc42, OpenAPI, REST, OWASP, ISO 25010, RFC)
- Quality attributes (ISO/IEC 25010)
- Technology registry (Node.js, .NET, Java, Go, Rust, Python, PostgreSQL, MongoDB, Redis, Kafka, Docker, Kubernetes, Nginx, etc.)

Engines:

- Rule Engine — deterministic if-then rules for style recommendations
- Scoring Engine — 0-100 dimensional scores
- Recommendation Engine — combines rules and scores
- Architecture Decision Engine — validates constraints and produces recommendations

The engine is completely independent of AI providers. LLMs may later be used as
reasoning providers, but the architecture knowledge belongs to ORIVOX.

## Phase 3 — Brain Core Architecture

Phase 3 introduces the ORIVOX Brain Core, a modular internal architecture
modeled after human cognition. Each module has a single responsibility and
communicates through interfaces.

Brain modules:

- **Cortex** — coordinates requests and thinking pipeline
- **Knowledge** — permanent architecture knowledge (read-only)
- **Memory** — stores and retrieves information
- **Retrieval** — searches knowledge and memory
- **Context** — temporary project information
- **Attention** — determines priorities
- **Reasoning** — produces candidate conclusions
- **Validation** — verifies reasoning
- **Decision** — selects final output
- **Planner** — determines thinking order
- **State** — tracks brain activity
- **Learning** — manages candidate knowledge updates
- **Registry** — central module registry

The Brain Core is structurally complete but not yet intelligent. Future phases
will add intelligence for requirement discovery, architecture recommendation,
blueprint generation, and review.

## Phase 3.5 - Software Architecture Knowledge Foundation

Phase 3.5 adds the framework for permanent, versioned, sourced software
architecture knowledge. It introduces normalized records, source metadata,
typed relationships, package manifests, validation, deterministic indexes,
coverage tracking, and Learning-coordinated package installation.

The bundled `architecture-foundations@1.0.0` starter package contains 20
verified records, 28 explicit relationships, and 9 normalized sources. The
taxonomy defines 751 concrete knowledge units across 16 domains; the starter
package covers 20 of those units. The remaining 15 domains are represented by
draft manifests and concrete work queues, not by placeholder knowledge records.

Knowledge remains separate from Memory and Context, performs no reasoning, and
does not change automatically. Package admission is deterministic and local;
no AI provider is required. See `docs/brain/knowledge-architecture.md` and
`docs/brain/knowledge-indexing.md` for the implemented boundary and retrieval
behavior. Current coverage is reported in `docs/brain/knowledge-coverage.md`.

## Installation

Requires Node.js 22.13 or newer within Node.js 22, or Node.js >= 24, with npm
>= 10. Node.js 23 is not supported by the development toolchain.

```bash
npm install
npm run build
```

You can run it locally:

```bash
npm run orivox
npm run orivox -- help
```

Or, after building:

```bash
node dist/src/index.js
```

## Usage

```bash
orivox              # Display the startup banner and readiness status
orivox help         # Display available commands
orivox status       # Display version, workspace, configuration, and readiness
orivox doctor       # Run the complete system health inspection
orivox doctor --repair # Apply supported, data-preserving repairs
orivox identity     # Display the ORIVOX identity, role, principles, and scope
orivox init [name]  # Initialize an ORIVOX workspace in the current directory
orivox scope "..."  # Evaluate whether a request is within ORIVOX scope
orivox provider list   # List registered reasoning providers
orivox provider status # Show local provider configuration without connecting
orivox provider test   # Explicitly test selected-provider connectivity
orivox --provider ollama status # Override selection for this invocation only

# Phase 4.2 — Requirements Analysis
orivox requirements analyze --deterministic "..." # Local deterministic analysis
orivox --provider openai requirements analyze "..." # Optional validated AI enrichment
orivox requirements show                         # Show the current saved analysis
orivox requirements questions                    # Show unresolved questions
orivox requirements export --format markdown     # Export validated Markdown
orivox requirements export --format json         # Export the stable JSON schema
orivox requirements clear                        # Clear only requirements analysis
orivox requirements session --deterministic      # Interactive clarification session

# Phase 3 — Architecture Knowledge Engine
orivox knowledge                   # Knowledge engine summary
orivox principles                  # Architecture principles
orivox patterns                    # Design patterns
orivox styles                      # Architecture styles
orivox standards                   # Architecture standards
orivox technologies                # Technology registry
orivox quality                     # Quality attributes
orivox architect recommend [flags] # Recommend architecture using rules
```

### Scope classification

The `orivox scope` command is a deterministic, local classifier. It does not
use an AI provider. It evaluates the request against keyword groups and rules,
returning one of:

- `SUPPORTED` — the request is within ORIVOX's software-architecture scope
- `UNSUPPORTED` — the request is outside ORIVOX's scope
- `NEEDS_CLARIFICATION` — the request is ambiguous or lacks architectural context

Examples:

```bash
orivox scope "Design a scalable queue management system"
# SUPPORTED

orivox scope "Write me a romantic poem"
# UNSUPPORTED

orivox scope "Create a REST API architecture for inventory management"
# SUPPORTED

orivox scope "Tell me which stock to buy"
# UNSUPPORTED

orivox scope "Help me make a platform"
# NEEDS_CLARIFICATION
```

Classification is rule-based and uses transparent scoring. It is not perfect.
Ambiguous requests intentionally return `NEEDS_CLARIFICATION` so the user can
add more context.

### Requirements analysis

Requirements Analysis turns a natural-language project description into a
versioned model containing goals, stakeholders, actors, functional and
non-functional requirements, rules, constraints, assumptions, entities,
contexts, events, risks, ambiguities, and clarification questions.

Deterministic analysis is always available and does not invent missing facts.
AI enrichment is optional, strictly validated, and retained only as unconfirmed
suggestions. Provider failures or malformed provider JSON fall back to the
deterministic result.

The current analysis and interactive session are kept separately from
`workspace.json`:

```text
.orivox/requirements-analysis.json
.orivox/requirements-session.json
```

Use `--no-save` for one-shot analysis without changing either Requirements
storage or Brain Memory. Running `orivox` in a terminal also exposes an
interactive menu with the Requirements session and read commands. See
`docs/requirements-analysis.md` for the schema, REPL commands, security
boundary, and persistence lifecycle.

### Terminal experience

ORIVOX's long-term terminal product vision is documented separately from the
official implementation roadmap. See `docs/terminal-experience-design.md` for
the Terminal Experience (TX) design direction, including the Architect Console,
command palette, dashboard, widgets, themes, accessibility, and responsive
layout guidance.

### Architecture recommendation

The `orivox architect recommend` command uses deterministic rules and a scoring
engine. It does not call an AI provider. Provide constraints as flags:

```bash
orivox architect recommend --team-size=small --domain=small --deployment=single
orivox architect recommend --team-size=large --throughput=high --communication-style=async --coupling=loose
orivox architect recommend --domain-boundaries=emerging --team-size=small
```

Available flags: `--team-size`, `--domain`, `--deployment`, `--throughput`,
`--communication-style`, `--coupling`, `--latency`, `--domain-boundaries`.

The output includes the recommended architecture style, a confidence score,
dimensional scores (0-100), matched rules, alternatives, and tradeoffs.

### Reasoning providers

ORIVOX includes `noop`, `openai`, and `ollama` reasoning providers. Provider
selection follows this precedence:

```text
--provider > ORIVOX_PROVIDER > .orivox/workspace.json > noop
```

Environment values can select a provider and model without changing workspace
configuration:

```bash
export ORIVOX_PROVIDER=openai
export ORIVOX_MODEL=gpt-4.1-mini
export OPENAI_API_KEY=your-key

export ORIVOX_PROVIDER=ollama
export ORIVOX_MODEL=llama3.2
export OLLAMA_HOST=http://127.0.0.1:11434
```

Workspace configuration stores only non-secret settings and the name of the
environment variable containing a credential:

```json
{
  "provider": {
    "name": "openai",
    "model": "gpt-4.1-mini",
    "endpoint": "https://api.openai.com/v1",
    "timeoutMs": 30000,
    "retry": {
      "maxAttempts": 2,
      "baseDelayMs": 250
    },
    "credentialEnv": "OPENAI_API_KEY"
  }
}
```

The `provider` object is an optional field inside the existing complete
`.orivox/workspace.json` document. API keys are never valid workspace fields.
`provider status` and normal doctor execution are local-only. `provider test`
performs a bounded connectivity request, while an explicit provider-backed
`requirements analyze` or `requirements session` turn may submit the supplied
project description for validated enrichment. See
`docs/reasoning-providers.md` for contracts, fallback behavior, and security
limits.

### Health checks and recovery

Every command except `doctor` starts with a read-only health patrol. It checks
the workspace, Brain composition, knowledge contracts and package checksum,
repository/index consistency, provider status, storage, configuration, and
required runtime files. A missing reasoning provider is a warning because all
deterministic features remain available.

Use `orivox doctor` for the startup checks plus version, dependency, project
structure, build freshness, emitted import, and command-registry checks. The
command only changes state when `--repair` is provided. Workspace recovery
preserves invalid configuration as a timestamped backup before creating a
valid replacement.

Exit codes are stable for automation: `0` means success (including warnings),
`1` means an operational or health failure, and `2` means invalid command-line
usage. See `docs/system-health.md` for the check and recovery contracts.

## Development scripts

| Script | Purpose |
|--------|---------|
| `npm run clean` | Remove generated files from `dist/` |
| `npm run build` | Compile TypeScript to `dist/` |
| `npm run dev` | Watch and compile TypeScript |
| `npm run test` | Build and run automated tests |
| `npm run typecheck` | Run TypeScript without emitting files |
| `npm run lint` | Run ESLint over source and tests |
| `npm run test:coverage` | Run tests and enforce line, function, and branch coverage thresholds |
| `npm run audit` | Reject high-severity production or development dependency vulnerabilities |
| `npm run start` | Run the CLI from the built output |
| `npm run orivox` | Build and run the CLI |
| `npm run verify:knowledge` | Validate bundled knowledge integrity and coverage |
| `npm run verify:package` | Pack, install, and smoke-test the distributable CLI |
| `npm run verify` | Run the complete release quality gate |

### Release verification

Use the complete reproducibility check before packaging or publishing:

```bash
npm run verify
```

Production builds clean `dist/` before compiling. `npm pack` runs a fresh build
and publishes only the compiled CLI modules, bundled knowledge data,
documentation, README, and LICENSE. The package smoke test installs the tarball
in an isolated temporary directory and executes the installed `orivox --help`
binary. The complete gate also enforces TypeScript, ESLint, test coverage,
knowledge integrity, and dependency audit checks. GitHub Actions runs the same
gate on Node.js 22.13, the current Node.js 22 release, and Node.js 24.

## Architecture

- `src/cli/` — terminal presentation, command routing, banner, output formatting.
- `src/core/` — domain logic: identity, architecture principles, knowledge, brain, and reasoning ports.
- `src/application/` — command use cases that orchestrate core and infrastructure.
- `src/infrastructure/` — adapters for config, storage, and external providers.
- `data/knowledge/` - taxonomy, package payloads, manifests, work queues, and JSON Schemas.
- `src/index.ts` — CLI entry point.

The domain core never depends on a specific AI provider or terminal library.
External tools and models are injected as replaceable adapters.

### Phase 3 directory structure

```
src/core/architecture/
├── principles/      # Architecture principles
├── patterns/        # Design patterns
├── styles/          # Architecture styles
├── standards/       # Architecture standards
├── quality/         # Quality attributes
├── technologies/    # Technology registry
├── decisions/       # Rule, scoring, recommendation, decision engines
├── validators/      # Constraint validators
└── registry/        # Knowledge registry aggregator

src/core/brain/
├── cortex/          # Brain coordinator
├── knowledge/       # Permanent architecture knowledge
├── memory/          # Information storage
├── retrieval/       # Search and retrieval
├── context/         # Temporary project context
├── attention/       # Priority determination
├── reasoning/       # Candidate conclusion generation
├── validation/      # Verification
├── decision/        # Final selection
├── planner/         # Thinking order
├── state/           # Activity tracking
├── learning/        # Knowledge update pipeline
└── registry/        # Brain module registry

data/knowledge/
├── catalog/         # Taxonomy and concrete remaining-work queue
├── packages/        # Loadable versioned knowledge packages
├── manifests/       # Discovered draft package metadata
└── schemas/         # Machine-readable knowledge contracts
```

## Roadmap

- Phase 1 — CLI foundation and workspace management ✅
- Phase 2 — Identity Engine and scope classifier ✅
- Phase 3 — Architecture Knowledge Engine (rule-based recommendation) ✅
- Phase 3 — Brain Core Architecture (modular brain) ✅
- Phase 3.5 - Software Architecture Knowledge Foundation (framework and starter package) ✅
- Phase 4.1 — AI provider foundation ✅
- Phase 4.2 — Requirements Analysis ✅
- Phase 4.3J — AI Observability: Events, Timeline, Metrics, Diagnostics, Execution Reports, and Exporters ✅
- Phase 4.3K — AI Governance & Quality Control ✅
- Phase 4.3L — Streaming foundation ✅
- Phase 4.3M — Session Manager
- Phase 4.3N — Extension SDK

## License

MIT. See `LICENSE`.
