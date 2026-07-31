export type StreamDrainPolicy = Readonly<{
  enabled: boolean;
  drainRequiredEvents: boolean;
  drainGovernanceEvents: boolean;
  drainCompletionEvents: boolean;
  emitDrainingLifecycleEvent: boolean;
  closeAfterDrain: boolean;
}>;

export const DEFAULT_STREAM_DRAIN_POLICY: StreamDrainPolicy = Object.freeze({
  enabled: true,
  drainRequiredEvents: true,
  drainGovernanceEvents: true,
  drainCompletionEvents: true,
  emitDrainingLifecycleEvent: true,
  closeAfterDrain: true,
});
