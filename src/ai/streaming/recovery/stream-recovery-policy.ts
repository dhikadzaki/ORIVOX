export type StreamRecoveryPolicy = Readonly<{
  enabled: boolean;
  allowReplay: boolean;
  allowResumeFromSequence: boolean;
  allowSnapshotRecovery: boolean;
  preserveOriginalEventIds: boolean;
  preserveOriginalSequence: boolean;
  emitRecoveryWarning: boolean;
}>;

export const DEFAULT_STREAM_RECOVERY_POLICY: StreamRecoveryPolicy = Object.freeze({
  enabled: true,
  allowReplay: true,
  allowResumeFromSequence: true,
  allowSnapshotRecovery: true,
  preserveOriginalEventIds: true,
  preserveOriginalSequence: true,
  emitRecoveryWarning: true,
});
