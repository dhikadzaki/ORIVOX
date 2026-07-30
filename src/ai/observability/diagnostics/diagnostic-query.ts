import type { Diagnostic, DiagnosticCategory, DiagnosticRecommendation, DiagnosticsSnapshot, DiagnosticSeverity, DiagnosticStatus } from './diagnostics.types.js';

export const getDiagnosticsStatus = (snapshot: DiagnosticsSnapshot): DiagnosticStatus => snapshot.status;

export const getDiagnosticsSummary = (snapshot: DiagnosticsSnapshot) => snapshot.summary;

export const getDiagnostics = (snapshot: DiagnosticsSnapshot): readonly Diagnostic[] => snapshot.diagnostics;

export const getAllDiagnostics = (snapshot: DiagnosticsSnapshot): readonly Diagnostic[] => getDiagnostics(snapshot);

export const getDiagnosticById = (snapshot: DiagnosticsSnapshot, diagnosticId: string): Diagnostic | undefined =>
  snapshot.diagnostics.find((diagnostic) => diagnostic.diagnosticId === diagnosticId || diagnostic.id === diagnosticId);

export const getDiagnosticsByRuleId = (snapshot: DiagnosticsSnapshot, ruleId: string): readonly Diagnostic[] =>
  Object.freeze(snapshot.diagnostics.filter((diagnostic) => diagnostic.ruleId === ruleId));

export const getByRuleId = (snapshot: DiagnosticsSnapshot, ruleId: string): readonly Diagnostic[] => getDiagnosticsByRuleId(snapshot, ruleId);

export const getDiagnosticsByCategory = (snapshot: DiagnosticsSnapshot, category: DiagnosticCategory): readonly Diagnostic[] =>
  Object.freeze(snapshot.diagnostics.filter((diagnostic) => diagnostic.category === category));

export const getByCategory = (snapshot: DiagnosticsSnapshot, category: DiagnosticCategory): readonly Diagnostic[] => getDiagnosticsByCategory(snapshot, category);

export const getDiagnosticsBySeverity = (snapshot: DiagnosticsSnapshot, severity: DiagnosticSeverity): readonly Diagnostic[] =>
  Object.freeze(snapshot.diagnostics.filter((diagnostic) => diagnostic.severity === severity));

export const getBySeverity = (snapshot: DiagnosticsSnapshot, severity: DiagnosticSeverity): readonly Diagnostic[] => getDiagnosticsBySeverity(snapshot, severity);

export const getDiagnosticsByStatus = (snapshot: DiagnosticsSnapshot, status: DiagnosticStatus): readonly Diagnostic[] =>
  Object.freeze(snapshot.diagnostics.filter((diagnostic) => diagnostic.status === status));

export const getDiagnosticsForStage = (snapshot: DiagnosticsSnapshot, stageId: string): readonly Diagnostic[] =>
  Object.freeze(snapshot.diagnostics.filter((diagnostic) => diagnostic.stageId === stageId || diagnostic.evidence.some((item) => item.stageId === stageId)));

export const getByStage = (snapshot: DiagnosticsSnapshot, stageId: string): readonly Diagnostic[] => getDiagnosticsForStage(snapshot, stageId);

export const getDiagnosticsForProvider = (snapshot: DiagnosticsSnapshot, providerId: string): readonly Diagnostic[] =>
  Object.freeze(snapshot.diagnostics.filter((diagnostic) => diagnostic.providerId === providerId || diagnostic.evidence.some((item) => item.providerId === providerId)));

export const getByProvider = (snapshot: DiagnosticsSnapshot, providerId: string): readonly Diagnostic[] => getDiagnosticsForProvider(snapshot, providerId);

export const getCriticalDiagnostics = (snapshot: DiagnosticsSnapshot): readonly Diagnostic[] => getDiagnosticsBySeverity(snapshot, 'critical');

export const getErrorDiagnostics = (snapshot: DiagnosticsSnapshot): readonly Diagnostic[] => getDiagnosticsBySeverity(snapshot, 'error');

export const getWarningDiagnostics = (snapshot: DiagnosticsSnapshot): readonly Diagnostic[] => getDiagnosticsBySeverity(snapshot, 'warning');

export const hasCriticalDiagnostics = (snapshot: DiagnosticsSnapshot): boolean => getCriticalDiagnostics(snapshot).length > 0;

export const hasErrorDiagnostics = (snapshot: DiagnosticsSnapshot): boolean => getErrorDiagnostics(snapshot).length > 0;

export const hasWarningDiagnostics = (snapshot: DiagnosticsSnapshot): boolean => getWarningDiagnostics(snapshot).length > 0;

export const isHealthy = (snapshot: DiagnosticsSnapshot): boolean => snapshot.status === 'healthy' && snapshot.validation.valid;

export const isPartial = (snapshot: DiagnosticsSnapshot): boolean => snapshot.summary.partial;

export const getRecommendations = (snapshot: DiagnosticsSnapshot): readonly DiagnosticRecommendation[] => Object.freeze(snapshot.diagnostics.flatMap((diagnostic) => diagnostic.recommendations));

export const getRecommendationsByPriority = (snapshot: DiagnosticsSnapshot, priority: DiagnosticRecommendation['priority']): readonly DiagnosticRecommendation[] =>
  Object.freeze(getRecommendations(snapshot).filter((recommendation) => recommendation.priority === priority));

export const getEvidence = (snapshot: DiagnosticsSnapshot) => Object.freeze(snapshot.diagnostics.flatMap((diagnostic) => diagnostic.evidence));
