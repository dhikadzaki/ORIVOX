import { DiagnosticError, toDiagnosticError } from './diagnostic-errors.js';
import { DEFAULT_DIAGNOSTIC_RULES } from './diagnostic-rule.js';
import { createDiagnosticRuleRegistry } from './diagnostic-rule-registry.js';
import { createDiagnosticFromRule, sanitizeDiagnosticMetadata } from './diagnostic-result.js';
import { createDiagnosticsSnapshot } from './diagnostic-snapshot.js';
import { assertDiagnosticsInput, createDiagnosticWarning, createDiagnosticsValidation, validateDiagnostics } from './diagnostic-validator.js';
import { DIAGNOSTIC_CATEGORIES, DIAGNOSTIC_SEVERITY_RANK, meetsMinimumSeverity, resolveDiagnosticsPolicy } from './diagnostics-policy.js';
import type { Diagnostic, DiagnosticRule, DiagnosticRuleEvaluation, DiagnosticWarning, DiagnosticsBuildInput, DiagnosticsBuilder, DiagnosticsPolicy, DiagnosticsResult } from './diagnostics.types.js';

const nowIso = (input: DiagnosticsBuildInput): string => input.clock?.now().toISOString() ?? new Date().toISOString();

const normalizeEvaluations = (result: ReturnType<DiagnosticRule['evaluate']>): readonly DiagnosticRuleEvaluation[] => {
  if (result === null) return Object.freeze([]);
  return Object.freeze((Array.isArray(result) ? result : [result]).filter((evaluation) => evaluation.matched !== false));
};

const shouldIncludeDiagnostic = (diagnostic: Diagnostic, policy: DiagnosticsPolicy): boolean => {
  if (diagnostic.severity === 'info' && !policy.includeInfo && !policy.includeInformationalFindings) return false;
  if (diagnostic.status === 'healthy' && !policy.includeHealthy && !policy.includeHealthyFindings) return false;
  return meetsMinimumSeverity(diagnostic.severity, policy.minimumSeverity);
};

const SEVERITY_ORDER_DESC = Object.freeze(['critical', 'error', 'warning', 'info'] as const);

const sortDiagnostics = (diagnostics: readonly Diagnostic[]): readonly Diagnostic[] => {
  const buckets = new Map<string, Diagnostic[]>();
  for (const diagnostic of diagnostics) {
    const key = `${diagnostic.severity}:${diagnostic.category}`;
    const bucket = buckets.get(key);
    if (bucket === undefined) {
      buckets.set(key, [diagnostic]);
    } else {
      bucket.push(diagnostic);
    }
  }
  const ordered: Diagnostic[] = [];
  for (const severity of SEVERITY_ORDER_DESC) {
    for (const category of DIAGNOSTIC_CATEGORIES) {
      ordered.push(...(buckets.get(`${severity}:${category}`) ?? []));
    }
  }
  return Object.freeze(ordered);
};

const mergeDiagnostics = (left: Diagnostic, right: Diagnostic, policy: DiagnosticsPolicy): Diagnostic => {
  const evidence = Object.freeze([...left.evidence, ...right.evidence].slice(0, policy.maximumEvidenceEntries));
  const recommendations = Object.freeze([...left.recommendations, ...right.recommendations].slice(0, policy.maximumRecommendations));
  const chosen = DIAGNOSTIC_SEVERITY_RANK[right.severity] > DIAGNOSTIC_SEVERITY_RANK[left.severity] ? right : left;
  return Object.freeze({ ...chosen, evidence, recommendations });
};

const deduplicateDiagnostics = (details: {
  readonly diagnostics: readonly Diagnostic[];
  readonly policy: DiagnosticsPolicy;
  readonly warnings: DiagnosticWarning[];
  readonly executionId: string;
}): { readonly diagnostics: readonly Diagnostic[]; readonly duplicateCount: number; readonly omittedCount: number } => {
  const byFingerprint = new Map<string, Diagnostic>();
  let duplicateCount = 0;
  let omittedCount = 0;
  for (const diagnostic of details.diagnostics) {
    const previous = byFingerprint.get(diagnostic.fingerprint);
    if (previous === undefined) {
      byFingerprint.set(diagnostic.fingerprint, diagnostic);
      continue;
    }
    duplicateCount += 1;
    if (details.policy.duplicateDiagnosticMode === 'reject') {
      throw new DiagnosticError({
        code: 'DIAGNOSTICS_CONFIGURATION_ERROR',
        message: `Duplicate diagnostic fingerprint '${diagnostic.fingerprint}'.`,
        executionId: details.executionId,
        metadata: { ruleId: diagnostic.ruleId },
      });
    }
    details.warnings.push(createDiagnosticWarning({
      code: 'DIAGNOSTICS_DUPLICATE_DIAGNOSTIC',
      message: `Duplicate diagnostic '${diagnostic.diagnosticId}' was deduplicated.`,
      executionId: details.executionId,
      diagnosticId: diagnostic.diagnosticId,
      ruleId: diagnostic.ruleId,
      category: diagnostic.category,
    }));
    if (details.policy.duplicateDiagnosticMode === 'keep-first') {
      omittedCount += 1;
      continue;
    }
    if (details.policy.duplicateDiagnosticMode === 'merge-safe-evidence') {
      byFingerprint.set(diagnostic.fingerprint, mergeDiagnostics(previous, diagnostic, details.policy));
      omittedCount += 1;
      continue;
    }
    const winner = DIAGNOSTIC_SEVERITY_RANK[diagnostic.severity] > DIAGNOSTIC_SEVERITY_RANK[previous.severity] ? diagnostic : previous;
    byFingerprint.set(diagnostic.fingerprint, winner);
    omittedCount += 1;
  }
  return { diagnostics: Object.freeze([...byFingerprint.values()]), duplicateCount, omittedCount };
};

const addInputWarnings = (input: DiagnosticsBuildInput, policy: DiagnosticsPolicy, warnings: DiagnosticWarning[]): void => {
  const { timeline, metrics } = input;
  if (!timeline.validation.valid) {
    if (!policy.allowIncompleteTimeline) {
      throw new DiagnosticError({ code: 'DIAGNOSTICS_TIMELINE_INVALID', message: 'Diagnostics policy rejects invalid Timeline snapshots.', executionId: timeline.executionId });
    }
    warnings.push(createDiagnosticWarning({ code: 'DIAGNOSTICS_TIMELINE_INVALID', message: 'Diagnostics were built from an invalid Timeline snapshot.', executionId: timeline.executionId, category: 'lifecycle' }));
  }
  if (!metrics.validation.valid) {
    if (!policy.allowPartialMetrics) {
      throw new DiagnosticError({ code: 'DIAGNOSTICS_METRICS_INVALID', message: 'Diagnostics policy rejects invalid Metrics snapshots.', executionId: timeline.executionId });
    }
    warnings.push(createDiagnosticWarning({ code: 'DIAGNOSTICS_METRICS_INVALID', message: 'Diagnostics were built from an invalid Metrics snapshot.', executionId: timeline.executionId, category: 'general' }));
  }
  if (metrics.status === 'partial' || metrics.status === 'complete-with-warnings') {
    if (!policy.allowPartialMetrics) {
      throw new DiagnosticError({ code: 'DIAGNOSTICS_METRICS_PARTIAL', message: 'Diagnostics policy rejects partial Metrics snapshots.', executionId: timeline.executionId });
    }
    warnings.push(createDiagnosticWarning({ code: 'DIAGNOSTICS_METRICS_PARTIAL', message: 'Diagnostics were built from partial Metrics data.', executionId: timeline.executionId, category: 'general', metadata: { metricsStatus: metrics.status } }));
  }
  if (metrics.status === 'unavailable' && policy.unknownMetricMode !== 'omit') {
    const warning = createDiagnosticWarning({ code: 'DIAGNOSTICS_METRICS_UNAVAILABLE', message: 'Diagnostics were built from unavailable Metrics data.', executionId: timeline.executionId, category: 'general' });
    if (policy.unknownMetricMode === 'reject') {
      throw new DiagnosticError({ code: 'DIAGNOSTICS_METRICS_UNAVAILABLE', message: warning.message, executionId: timeline.executionId });
    }
    warnings.push(warning);
  }
  if (metrics.sourceSummary.eventSourceProvided && metrics.sourceSummary.sourceEventCount !== metrics.sourceSummary.timelineEventCount && policy.inconsistentSourceMode !== 'omit') {
    const warning = createDiagnosticWarning({ code: 'DIAGNOSTICS_SOURCE_INCONSISTENT', message: 'Diagnostics input Metrics source summary differs from Timeline event count.', executionId: timeline.executionId, category: 'general' });
    if (policy.inconsistentSourceMode === 'reject') {
      throw new DiagnosticError({ code: 'DIAGNOSTICS_SOURCE_INCONSISTENT', message: warning.message, executionId: timeline.executionId });
    }
    warnings.push(warning);
  }
};

export class DefaultDiagnosticsBuilder implements DiagnosticsBuilder {
  private readonly defaultRules: readonly DiagnosticRule[];

  constructor(defaultRules: readonly DiagnosticRule[] = DEFAULT_DIAGNOSTIC_RULES) {
    this.defaultRules = Object.freeze([...defaultRules]);
  }

  build(input: DiagnosticsBuildInput): DiagnosticsResult {
    try {
      assertDiagnosticsInput(input);
      const policy = resolveDiagnosticsPolicy(input.policy);
      const { timeline, metrics } = input;
      if (timeline.executionId !== metrics.executionId) {
        throw new DiagnosticError({
          code: 'DIAGNOSTICS_EXECUTION_ID_MISMATCH',
          message: 'Diagnostics input timeline and metrics execution IDs must match.',
          executionId: timeline.executionId,
          metadata: { metricsExecutionId: metrics.executionId },
        });
      }
      const warnings: DiagnosticWarning[] = [];
      addInputWarnings(input, policy, warnings);
      const registry = createDiagnosticRuleRegistry(this.defaultRules);
      for (const rule of input.rules ?? []) {
        registry.register(rule);
      }
      const activeRules = registry.resolve(policy);
      const checkedRules: string[] = [];
      const matchedRules: string[] = [];
      const skippedRules: string[] = [];
      const failedRules: string[] = [];
      const diagnostics: Diagnostic[] = [];
      const context = { timeline, metrics, policy };
      for (const rule of activeRules) {
        checkedRules.push(rule.id);
        try {
          const evaluations = normalizeEvaluations(rule.evaluate(context));
          if (evaluations.length === 0) {
            skippedRules.push(rule.id);
            continue;
          }
          matchedRules.push(rule.id);
          for (const evaluation of evaluations) {
            const diagnostic = createDiagnosticFromRule(rule, evaluation, policy, timeline.executionId);
            if (shouldIncludeDiagnostic(diagnostic, policy)) {
              diagnostics.push(diagnostic);
            } else {
              skippedRules.push(rule.id);
            }
          }
        } catch (error) {
          failedRules.push(rule.id);
          warnings.push(createDiagnosticWarning({
            code: 'DIAGNOSTICS_RULE_FAILED',
            message: error instanceof Error ? error.message : `Diagnostic rule '${rule.id}' failed.`,
            executionId: timeline.executionId,
            ruleId: rule.id,
            category: rule.category,
          }));
        }
      }
      const deduplicated = deduplicateDiagnostics({ diagnostics, policy, warnings, executionId: timeline.executionId });
      const sortedDiagnostics = sortDiagnostics(deduplicated.diagnostics);
      let limitedDiagnostics = sortedDiagnostics;
      let omittedDiagnostics = deduplicated.omittedCount;
      if (sortedDiagnostics.length > policy.maximumDiagnostics) {
        limitedDiagnostics = sortedDiagnostics.slice(0, policy.maximumDiagnostics);
        omittedDiagnostics += sortedDiagnostics.length - limitedDiagnostics.length;
        warnings.push(createDiagnosticWarning({ code: 'DIAGNOSTICS_LIMIT_REACHED', message: 'Diagnostics limit reached; additional diagnostics were omitted.', executionId: timeline.executionId }));
      }
      const diagnosticValidation = validateDiagnostics(limitedDiagnostics, policy);
      const allWarnings = Object.freeze([...warnings, ...diagnosticValidation.warnings].slice(0, policy.maximumWarnings));
      const validation = createDiagnosticsValidation({
        errors: diagnosticValidation.errors,
        warnings: allWarnings,
        checkedRules,
        matchedRules,
        skippedRules,
        failedRules,
        omittedDiagnostics,
        unsafeEvidenceCount: diagnosticValidation.unsafeEvidenceCount,
        duplicateCount: deduplicated.duplicateCount + diagnosticValidation.duplicateCount,
      });
      const snapshot = createDiagnosticsSnapshot({
        executionId: timeline.executionId,
        diagnostics: limitedDiagnostics,
        warnings: allWarnings,
        validation,
        metadata: sanitizeDiagnosticMetadata(input.metadata, policy),
        createdAt: input.createdAt ?? nowIso(input),
        freezeOutput: policy.freezeOutput,
        partial: metrics.status === 'partial' || metrics.status === 'complete-with-warnings' || !metrics.validation.valid || !timeline.validation.valid,
      });
      return Object.freeze({ diagnostics: snapshot, validation: snapshot.validation, warnings: snapshot.warnings });
    } catch (error) {
      throw toDiagnosticError(error, {
        code: error instanceof DiagnosticError ? error.code : 'DIAGNOSTICS_BUILD_FAILED',
        message: error instanceof Error ? error.message : 'Diagnostics build failed.',
        executionId: input.timeline?.executionId,
      });
    }
  }
}

export const createDiagnosticsBuilder = (rules: readonly DiagnosticRule[] = DEFAULT_DIAGNOSTIC_RULES): DiagnosticsBuilder => new DefaultDiagnosticsBuilder(rules);
