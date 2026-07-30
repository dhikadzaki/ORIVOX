import { createValidatedStreamEvent, orderStreamEvents } from '../events/index.js';
import type { StreamBuffer } from '../buffer/index.js';
import type { StreamEnvelope, StreamErrorPayload, StreamWarningPayload } from '../models/index.js';
import { filterEnvelopeForVisibility } from '../transport/index.js';
import type { StreamRecoveryPolicy } from './stream-recovery-policy.js';
import type { StreamRecoveryRequest } from './stream-recovery-request.js';
import type { StreamResumePlan } from './stream-resume-plan.js';
import { createStreamResumePlan } from './stream-resume-plan.js';

export type StreamRecoveryResult = Readonly<{
  streamId: string;
  executionId: string;
  mode: 'replay' | 'resume' | 'snapshot';
  recovered: boolean;
  envelopes: readonly StreamEnvelope[];
  warnings: readonly StreamWarningPayload[];
  errors: readonly StreamErrorPayload[];
  resumePlan: StreamResumePlan;
}>;

const warning = (message: string): StreamWarningPayload => Object.freeze({
  code: 'STREAM_RECOVERY_WARNING',
  category: 'recovery',
  severity: 'medium',
  message,
  metadata: Object.freeze({}),
});

const error = (message: string): StreamErrorPayload => Object.freeze({
  code: 'STREAM_RECOVERY_ERROR',
  category: 'recovery',
  severity: 'high',
  message,
  recoverable: true,
  metadata: Object.freeze({}),
});

const eventsAfterCursor = (events: readonly StreamEnvelope[], request: StreamRecoveryRequest): readonly StreamEnvelope[] => {
  const afterSequence = request.cursor?.afterSequence;
  const fromSequence = request.cursor?.fromSequence;
  return orderStreamEvents(events.filter((event) => {
    if (afterSequence !== undefined) return event.sequence > afterSequence;
    if (fromSequence !== undefined) return event.sequence >= fromSequence;
    return true;
  }));
};

export const recoverStream = (
  buffer: StreamBuffer,
  request: StreamRecoveryRequest,
  policy: StreamRecoveryPolicy,
): StreamRecoveryResult => {
  const errors: StreamErrorPayload[] = [];
  const warnings: StreamWarningPayload[] = [];
  if (!policy.enabled) errors.push(error('Stream recovery is disabled.'));
  if (request.streamId !== buffer.streamId || request.executionId !== buffer.executionId) errors.push(error('Recovery request does not match stream buffer identity.'));
  const fromSequence = request.cursor?.fromSequence ?? request.cursor?.afterSequence ?? 0;
  const resumePlan = createStreamResumePlan({
    streamId: request.streamId,
    executionId: request.executionId,
    fromSequence,
    expectedNextSequence: buffer.lastSequence + 1,
    mode: request.mode,
    safeMessage: 'Resume plan is stream delivery only.',
  });
  if (errors.length > 0) {
    return Object.freeze({ streamId: request.streamId, executionId: request.executionId, mode: request.mode, recovered: false, envelopes: Object.freeze([]), warnings: Object.freeze(warnings), errors: Object.freeze(errors), resumePlan });
  }
  if ((request.mode === 'replay' && !policy.allowReplay) || (request.mode === 'resume' && !policy.allowResumeFromSequence)) {
    errors.push(error(`Recovery mode ${request.mode} is disabled.`));
    return Object.freeze({ streamId: request.streamId, executionId: request.executionId, mode: request.mode, recovered: false, envelopes: Object.freeze([]), warnings: Object.freeze(warnings), errors: Object.freeze(errors), resumePlan });
  }
  if (request.mode === 'snapshot') {
    if (!policy.allowSnapshotRecovery) {
      errors.push(error('Snapshot recovery is disabled.'));
      return Object.freeze({ streamId: request.streamId, executionId: request.executionId, mode: request.mode, recovered: false, envelopes: Object.freeze([]), warnings: Object.freeze(warnings), errors: Object.freeze(errors), resumePlan });
    }
    const snapshotEvent = createValidatedStreamEvent({
      streamId: request.streamId,
      executionId: request.executionId,
      sequence: buffer.lastSequence + 1,
      eventType: 'stream.observation',
      eventName: 'observation.timeline.updated',
      deliveryMode: 'snapshot',
      visibility: 'safe_external',
      payload: Object.freeze({
        source: 'system',
        safeSummary: 'Stream snapshot recovery summary.',
        metadata: Object.freeze({
          lastSequence: buffer.lastSequence,
          eventCount: buffer.events.length,
          droppedEventCount: buffer.droppedEvents.length,
        }),
      }),
      metadata: Object.freeze({ recovery: 'snapshot' }),
    });
    return Object.freeze({ streamId: request.streamId, executionId: request.executionId, mode: request.mode, recovered: true, envelopes: Object.freeze([snapshotEvent]), warnings: Object.freeze(warnings), errors: Object.freeze(errors), resumePlan });
  }
  if (policy.emitRecoveryWarning) warnings.push(warning('Stream delivery recovered by replay.'));
  const envelopes = eventsAfterCursor(buffer.events, request)
    .map((event) => filterEnvelopeForVisibility(event, 'internal_only'))
    .filter((event): event is StreamEnvelope => event !== undefined);
  return Object.freeze({ streamId: request.streamId, executionId: request.executionId, mode: request.mode, recovered: true, envelopes, warnings: Object.freeze(warnings), errors: Object.freeze(errors), resumePlan });
};
