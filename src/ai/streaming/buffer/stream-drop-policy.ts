import type { StreamEnvelope } from '../models/index.js';

export type StreamDropPolicy = Readonly<{
  allowDropOptionalProgress: boolean;
  allowDropOptionalHeartbeat: boolean;
  allowDropOptionalNoop: boolean;
  allowDropOptionalObservation: boolean;
  allowDropOptionalMetrics: boolean;
  allowDropContentChunks: boolean;
  allowDropGovernanceEvents: false;
  allowDropCompletionEvents: false;
  emitDropWarning: boolean;
}>;

export const DEFAULT_STREAM_DROP_POLICY: StreamDropPolicy = Object.freeze({
  allowDropOptionalProgress: true,
  allowDropOptionalHeartbeat: true,
  allowDropOptionalNoop: true,
  allowDropOptionalObservation: true,
  allowDropOptionalMetrics: true,
  allowDropContentChunks: false,
  allowDropGovernanceEvents: false,
  allowDropCompletionEvents: false,
  emitDropWarning: true,
});

export const isRequiredStreamEvent = (envelope: StreamEnvelope): boolean =>
  envelope.eventType === 'stream.lifecycle' ||
  envelope.eventType === 'stream.governance' ||
  envelope.eventType === 'stream.completion' ||
  envelope.eventType === 'stream.error' ||
  envelope.eventType === 'stream.warning';

export const canDropStreamEvent = (envelope: StreamEnvelope, policy: StreamDropPolicy): boolean => {
  if (isRequiredStreamEvent(envelope)) return false;
  if (envelope.eventName === 'stream.heartbeat') return policy.allowDropOptionalHeartbeat;
  if (envelope.eventName === 'stream.noop') return policy.allowDropOptionalNoop;
  if (envelope.eventType === 'stream.progress') return policy.allowDropOptionalProgress;
  if (envelope.eventType === 'stream.observation') return policy.allowDropOptionalObservation;
  if (envelope.eventType === 'stream.metrics') return policy.allowDropOptionalMetrics;
  if (envelope.eventType === 'stream.content_chunk') return policy.allowDropContentChunks;
  return false;
};
