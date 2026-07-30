export type GovernanceThresholds = Readonly<{
  minimumConfidenceScore?: number;
  maximumExecutionDurationMs?: number;
  maximumProviderLatencyMs?: number;
  maximumRetryCount?: number;
  maximumFallbackCount?: number;
  maximumTokenUsage?: number;
  maximumWarningCount?: number;
  maximumHighSeverityFindingCount?: number;
  maximumCriticalFindingCount?: number;
  requireDiagnosticsSnapshot: boolean;
  requireExecutionReport: boolean;
  requireEvidence: boolean;
  requireSerializationSafety: boolean;
}>;
