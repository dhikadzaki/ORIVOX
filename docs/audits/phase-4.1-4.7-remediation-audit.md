# ORIVOX Cross-Phase Audit Finding Registry (4.1–4.7)

**Created:** 2026-07-30  
**Branch:** phase-42-requirements-analysis-clean  
**Baseline:** typecheck PASS, build PASS, 1100 tests / 198 suites ALL PASS  
**Format:** `NOT_STARTED` → `VERIFIED` (or `FINDING_REJECTED`) per finding.

---

## Finding Registry

| Finding ID | Phase | Reported Finding | Verification Status | Evidence | Affected Files | Risk | Correction Owner | Required Tests | Final Status |
|---|---|---|---|---|---|---|---|---|---|
| F-4.3-001 | 4.3 | New AI orchestrator not wired to CLI/application | FINDING_CONFIRMED | createDefaultAiEngine exists at ai-engine.ts:692 but NOT imported in src/application/ or src/cli/; requirements-ai.ts uses old ReasoningProvider | src/ai/orchestrator/ai-engine.ts, src/application/requirements/requirements-ai.ts, src/cli/commands/requirements.ts | High | | |
| F-4.3-002 | 4.3 | Two provider configuration systems (ORIVOX_PROVIDER vs ORIVOX_AI_PROVIDER) | FINDING_CONFIRMED | noop-provider.ts uses ORIVOX_AI_PROVIDER; providerConfig.ts uses ORIVOX_PROVIDER | src/ai/config/ai-config.ts, src/infrastructure/config/providerConfig.ts | High | | |
| F-4.3-003 | 4.3 | AI provider registry empty in production (only noop registered) | FINDING_CONFIRMED | createDefaultAiEngine only registers noop; no OpenAI/Ollama AiProvider descriptors | src/ai/provider/provider-registry.ts, src/ai/orchestrator/ai-engine.ts:697-703 | High | | |
| F-4.3-004 | 4.3 | 4.3J and 4.3K implemented but not tracked in master queue | FINDING_CONFIRMED | src/ai/observability/ and src/ai/governance/ exist with tests; queue starts at 4.3L | docs/implementation/master-work-queue.md | Low | | |
| F-4.3-005 | 4.3 | 4.3Z Platform Hardening & Release Certification NOT_STARTED | FINDING_CONFIRMED | Queue shows Z-001..Z-063 as NOT_STARTED | docs/implementation/master-work-queue.md, tests/hardening/ | High | | |
| F-4.3-006 | 4.3 | Type-only circular import in enrichment.types ↔ confidence.types | FINDING_CONFIRMED | enrichment.types imports AiConfidenceReport; confidence.types imports AiEnrichedResult/AiEnrichmentSuggestion | src/ai/enrichment/enrichment.types.ts:2, src/ai/confidence/confidence.types.ts:2 | Low | | |
| F-4.3-007 | 4.3 | Type-only circular import in export-errors ↔ export.types | VERIFYING | | src/ai/observability/exporters/export-errors.ts, src/ai/observability/exporters/export.types.ts | Low | | |
| F-4.3-008 | 4.3 | Layer cycle: application ↔ infrastructure imports | VERIFYING | | src/application/commandContext.ts, src/infrastructure/health/system-patrol.ts | Medium | | |
| F-4.4-001 | 4.4 | 4.4E–4.4X have no concrete repository implementations | FINDING_CONFIRMED | Service files define interfaces only; no concrete repos in src/infrastructure/architecture/ for E-X | src/core/architecture-intelligence/*/service.ts, src/infrastructure/architecture/ | Medium | | |
| F-4.4-002 | 4.4 | 4.4E–4.4X have no behavioral tests (type-check only) | FINDING_CONFIRMED | No test files for E-X domains | tests/core/architecture-intelligence/ | Medium | | |
| F-4.4-003 | 4.4 | CLI only exposes project CRUD (4.4A), not other domains | FINDING_CONFIRMED | architecture-project.ts only has project create/list/get/complete | src/cli/commands/architecture-project.ts | Low | | |
| F-4.4-004 | 4.4 | Legacy architecture application not wired to new modules | VERIFYING | | src/application/architecture/*.ts | Medium | | |
| F-4.4-005 | 4.4 | No composition root for architecture-intelligence services | VERIFYING | | src/core/architecture-intelligence/ | Medium | | |
| F-4.5-001 | 4.5 | No hardening test suite (phase-4.5-hardening.test.ts missing) | FINDING_CONFIRMED | tests/hardening/ has 4.6 and 4.7 hardening only; no 4.5 | tests/hardening/ | Medium | | |
| F-4.6-001 | 4.6 | 4.6L Post-Incident Review completely missing | FINDING_CONFIRMED | No PostIncidentReview model, service, or test in src/core/operations/ | src/core/operations/ | High | | |
| F-4.6-002 | 4.6 | 4.6X and 4.6Y implemented but queue says NOT_STARTED | FINDING_CONFIRMED | operations-workflow-service.ts and enterprise-control-plane-service.ts exist and have tests; queue says NOT_STARTED | docs/implementation/master-work-queue.md, src/core/operations/workflow/, src/core/operations/control-plane/ | High | | |
| F-4.6-003 | 4.6 | confirmHypothesis logic flaw: low confidence with conflicting evidence can be confirmed | FINDING_CONFIRMED | Line 129: blindly sets confidence:1 and status:'confirmed' without checking current confidence or conflicting evidence | src/core/operations/operations-service.ts:126-132 | High | | |
| F-4.6-004 | 4.6 | 4.6H–4.6W are CRUD-only (no analytical behavior) | FINDING_CONFIRMED | Most methods only push to arrays and return; no threshold, triage, correlation, cost anomaly, etc. | src/core/operations/operations-service.ts | Medium | | |
| F-4.6-005 | 4.6 | Cross-phase references are string-only, not validated | FINDING_CONFIRMED | product-models.ts uses EngineeringProjectRef string; engineering/models.ts uses architectureProjectId string | src/core/operations/product/product-models.ts, src/core/engineering/models.ts | Medium | | |
| F-4.7-001 | 4.7 | 4.7D–4.7W conflated into one monolithic service | FINDING_CONFIRMED | Single 279-line federation-ops-service.ts with 20+ domain methods | src/core/federation/federation-ops-service.ts | Medium | | |
| F-4.7-002 | 4.7 | Repository ports unused by federation-service.ts | FINDING_CONFIRMED | federation-repository-ports.ts defines ports but federation-service.ts uses direct in-memory arrays | src/core/federation/federation-repository-ports.ts, src/core/federation/federation-service.ts | Medium | | |
| F-4.7-003 | 4.7 | Federation not wired to CLI or application layer | FINDING_CONFIRMED | No "federation" reference in src/cli/, src/application/, or src/index.ts | src/cli/, src/application/ | High | | |
| F-4.7-004 | 4.7 | 4.7N (Model & Provider Federation) has no dedicated test | FINDING_CONFIRMED | federation-ops.test.ts covers D-M, O-W; no N test | tests/core/federation/federation-ops.test.ts | Medium | | |
| F-4.7-005 | 4.7 | Minimal validation in ops service | FINDING_CONFIRMED | assignRole no duplicate check; requestRemoteExecution no signature/replay check | src/core/federation/federation-ops-service.ts | High | | |
| F-4.7-006 | 4.7 | Identity federation does not enforce org ownership | VERIFYING | | src/core/federation/identity-federation-service.ts | Medium | | |
| F-4.7-007 | 4.7 | 4.7V/4.7X/4.7Y deferred but claimed VERIFIED | FINDING_CONFIRMED | Queue shows DEFERRED for V/X/Y but still counted in "4.7A-4.7Z verified" range | docs/implementation/master-work-queue.md | High | | |
| F-4.7-008 | 4.7 | Deferred items not actually merged | FINDING_CONFIRMED | No federation SDK in src/ai/extensions/; no simulation in hardening tests; no federation migration in engineering | src/ai/extensions/, tests/hardening/, src/core/engineering/ | Medium | | |
| F-MQ-001 | ALL | Master queue progress claims 100% but includes DEFERRED/NOT_STARTED | FINDING_CONFIRMED | 4.6O/U DEFERRED, 4.6X/Y NOT_STARTED, 4.7V/X/Y DEFERRED, 4.3Z NOT_STARTED all in 68/68 range | docs/implementation/master-work-queue.md | High | | |
| F-MQ-002 | ALL | No central src/core/index.ts barrel export | VERIFYING | | src/core/ | Low | | |
