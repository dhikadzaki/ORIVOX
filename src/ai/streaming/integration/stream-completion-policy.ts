export type StreamCompletionPolicy = Readonly<{
  requireCompletionEvent: boolean;
  allowCompletionWithoutGovernance: boolean;
  allowCompletionWithoutReport: boolean;
  emitCompletionWarningOnMissingGovernance: boolean;
  emitCompletionWarningOnMissingReport: boolean;
}>;

export const DEFAULT_STREAM_COMPLETION_POLICY: StreamCompletionPolicy = Object.freeze({
  requireCompletionEvent: true,
  allowCompletionWithoutGovernance: true,
  allowCompletionWithoutReport: true,
  emitCompletionWarningOnMissingGovernance: true,
  emitCompletionWarningOnMissingReport: true,
});
