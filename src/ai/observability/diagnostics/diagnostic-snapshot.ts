import { deepFreeze } from '../../../core/deep-freeze.js';
import { createDiagnosticsValidation } from './diagnostic-validator.js';
import { DIAGNOSTIC_CATEGORIES, DIAGNOSTIC_SEVERITY_RANK } from './diagnostics-policy.js';
import type { Diagnostic, DiagnosticCategory, DiagnosticSeverity, DiagnosticStatus, DiagnosticWarning, DiagnosticsSnapshot, DiagnosticsValidation, DiagnosticSafeMetadata } from './diagnostics.types.js';

export const DIAGNOSTICS_SCHEMA_VERSION = '1.0';

const statusRank: Record<DiagnosticStatus, number> = {
  healthy: 0,
  unknown: 1,
  warning: 2,
  unhealthy: 3,
};

const emptyCategoryCounts = (): Record<DiagnosticCategory, number> => ({
  lifecycle: 0,
  performance: 0,
  provider: 0,
  token: 0,
  safety: 0,
  confidence: 0,
  retry: 0,
  fallback: 0,
  general: 0,
});

const emptyStatusCounts = (): Record<DiagnosticStatus, number> => ({
  healthy: 0,
  warning: 0,
  unhealthy: 0,
  unknown: 0,
});

export const statusFromDiagnostics = (diagnostics: readonly Diagnostic[]): DiagnosticStatus => {
  if (diagnostics.length === 0) return 'healthy';
  return diagnostics.reduce<DiagnosticStatus>((status, diagnostic) => statusRank[diagnostic.status] > statusRank[status] ? diagnostic.status : status, 'healthy');
};

const highestSeverity = (diagnostics: readonly Diagnostic[]): DiagnosticSeverity | undefined => {
  let highest: DiagnosticSeverity | undefined;
  for (const diagnostic of diagnostics) {
    if (highest === undefined || DIAGNOSTIC_SEVERITY_RANK[diagnostic.severity] > DIAGNOSTIC_SEVERITY_RANK[highest]) {
      highest = diagnostic.severity;
    }
  }
  return highest;
};

export const createDiagnosticsSnapshot = (details: {
  readonly executionId: string;
  readonly diagnostics: readonly Diagnostic[];
  readonly warnings: readonly DiagnosticWarning[];
  readonly validation?: DiagnosticsValidation;
  readonly metadata: DiagnosticSafeMetadata;
  readonly createdAt: string;
  readonly freezeOutput: boolean;
  readonly partial?: boolean;
}): DiagnosticsSnapshot => {
  const severityCounts = details.diagnostics.reduce<Record<DiagnosticSeverity, number>>((counts, diagnostic) => {
    counts[diagnostic.severity] += 1;
    return counts;
  }, { info: 0, warning: 0, error: 0, critical: 0 });
  const categoryCounts = details.diagnostics.reduce<Record<DiagnosticCategory, number>>((counts, diagnostic) => {
    counts[diagnostic.category] += 1;
    return counts;
  }, emptyCategoryCounts());
  const statusCounts = details.diagnostics.reduce<Record<DiagnosticStatus, number>>((counts, diagnostic) => {
    counts[diagnostic.status] += 1;
    return counts;
  }, emptyStatusCounts());
  const status = details.validation?.valid === false ? 'unhealthy' : statusFromDiagnostics(details.diagnostics);
  const snapshot: DiagnosticsSnapshot = {
    executionId: details.executionId,
    status,
    summary: Object.freeze({
      total: details.diagnostics.length,
      info: severityCounts.info,
      warnings: severityCounts.warning,
      errors: severityCounts.error,
      critical: severityCounts.critical,
      byCategory: Object.freeze(DIAGNOSTIC_CATEGORIES.reduce<Record<DiagnosticCategory, number>>((counts, category) => ({ ...counts, [category]: categoryCounts[category] }), emptyCategoryCounts())),
      byStatus: Object.freeze((['healthy', 'warning', 'unhealthy', 'unknown'] as const).reduce<Record<DiagnosticStatus, number>>((counts, item) => ({ ...counts, [item]: statusCounts[item] }), emptyStatusCounts())),
      highestSeverity: highestSeverity(details.diagnostics),
      status,
      partial: details.partial ?? false,
    }),
    diagnostics: Object.freeze([...details.diagnostics]),
    warnings: Object.freeze([...details.warnings]),
    validation: details.validation ?? createDiagnosticsValidation({ warnings: details.warnings }),
    metadata: details.metadata,
    createdAt: details.createdAt,
    schemaVersion: DIAGNOSTICS_SCHEMA_VERSION,
  };
  return details.freezeOutput ? deepFreeze(snapshot) as DiagnosticsSnapshot : Object.freeze(snapshot);
};
