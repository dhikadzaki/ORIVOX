export type StreamEmissionPolicy = Readonly<{
  emitLifecycle: boolean;
  emitProgress: boolean;
  emitContentChunks: boolean;
  emitObservation: boolean;
  emitMetrics: boolean;
  emitDiagnostics: boolean;
  emitReport: boolean;
  emitGovernance: boolean;
  emitWarnings: boolean;
  emitErrors: boolean;
  emitCompletion: boolean;
  emitHeartbeat: boolean;
  emitNoop: boolean;
}>;

export const DEFAULT_STREAM_EMISSION_POLICY: StreamEmissionPolicy = Object.freeze({
  emitLifecycle: true,
  emitProgress: true,
  emitContentChunks: true,
  emitObservation: true,
  emitMetrics: true,
  emitDiagnostics: true,
  emitReport: true,
  emitGovernance: true,
  emitWarnings: true,
  emitErrors: true,
  emitCompletion: true,
  emitHeartbeat: true,
  emitNoop: false,
});
