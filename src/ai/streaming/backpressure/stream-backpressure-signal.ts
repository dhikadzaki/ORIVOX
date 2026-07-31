import type { StreamBackpressurePolicy } from './stream-backpressure-policy.js';

export type StreamBackpressureSignal = Readonly<{
  streamId: string;
  executionId: string;
  active: boolean;
  bufferedEvents: number;
  highWatermarkReached: boolean;
  lowWatermarkReached: boolean;
  strategy: StreamBackpressurePolicy['strategy'];
  safeMessage: string;
}>;

export const createStreamBackpressureSignal = (details: {
  readonly streamId: string;
  readonly executionId: string;
  readonly bufferedEvents: number;
  readonly policy: StreamBackpressurePolicy;
}): StreamBackpressureSignal => {
  const highWatermarkReached = details.bufferedEvents >= details.policy.highWatermark;
  const lowWatermarkReached = details.bufferedEvents <= details.policy.lowWatermark;
  return Object.freeze({
    streamId: details.streamId,
    executionId: details.executionId,
    active: details.policy.enabled && highWatermarkReached,
    bufferedEvents: details.bufferedEvents,
    highWatermarkReached,
    lowWatermarkReached,
    strategy: details.policy.strategy,
    safeMessage: highWatermarkReached ? 'Backpressure active.' : 'Backpressure relieved.',
  });
};
