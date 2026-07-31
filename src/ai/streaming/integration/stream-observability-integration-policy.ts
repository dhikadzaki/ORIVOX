export type StreamObservabilityIntegrationPolicy = Readonly<{
  enabled: boolean;
  emitTimelineUpdates: boolean;
  emitMetricsUpdates: boolean;
  emitDiagnosticsUpdates: boolean;
  emitReportUpdates: boolean;
  requireSafeSummaries: boolean;
  forbidRawSourceArtifacts: true;
}>;

export const DEFAULT_STREAM_OBSERVABILITY_INTEGRATION_POLICY: StreamObservabilityIntegrationPolicy = Object.freeze({
  enabled: true,
  emitTimelineUpdates: true,
  emitMetricsUpdates: true,
  emitDiagnosticsUpdates: true,
  emitReportUpdates: true,
  requireSafeSummaries: true,
  forbidRawSourceArtifacts: true,
});
