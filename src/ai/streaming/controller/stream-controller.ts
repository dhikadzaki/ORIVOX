import { DEFAULT_STREAM_BACKPRESSURE_POLICY, createStreamBackpressureSignal, validateStreamBackpressurePolicy, type StreamBackpressurePolicy } from '../backpressure/index.js';
import { DEFAULT_STREAM_BUFFER_POLICY, DEFAULT_STREAM_DROP_POLICY, appendStreamBuffer, createStreamBuffer, type StreamBufferPolicy, type StreamDropPolicy } from '../buffer/index.js';
import { orderStreamEvents, createValidatedStreamEvent } from '../events/index.js';
import { DEFAULT_STREAM_EMISSION_POLICY, DEFAULT_STREAM_ORDERING_POLICY, type StreamEmissionPolicy, type StreamEnvelope, type StreamErrorPayload, type StreamSourceMapping, type StreamStatus, type StreamWarningPayload, type StreamOrderingPolicy } from '../models/index.js';
import { validateStreamingSecurity } from '../validation/streaming-security-validator.js';
import { validateStreamingSerialization } from '../validation/streaming-serialization-validator.js';
import type { StreamControllerResult } from './stream-controller-result.js';

export type StreamControllerInput = Readonly<{
  streamId: string;
  executionId: string;
  sourceMappings: readonly StreamSourceMapping[];
  initialStatus?: StreamStatus;
  initialSequence?: number;
  emissionPolicy?: Partial<StreamEmissionPolicy>;
  orderingPolicy?: Partial<StreamOrderingPolicy>;
  bufferPolicy?: Partial<StreamBufferPolicy>;
  dropPolicy?: Partial<StreamDropPolicy>;
  backpressurePolicy?: Partial<StreamBackpressurePolicy>;
}>;

export type StreamController = Readonly<{
  process(input: StreamControllerInput): StreamControllerResult;
}>;

const warning = (code: string, message: string): StreamWarningPayload => Object.freeze({
  code,
  category: 'backpressure',
  severity: 'medium',
  message,
  metadata: Object.freeze({}),
});

const error = (code: string, message: string, category: StreamErrorPayload['category'] = 'backpressure'): StreamErrorPayload => Object.freeze({
  code,
  category,
  severity: 'high',
  message,
  recoverable: true,
  metadata: Object.freeze({}),
});

const validateSourceMappingSafety = (mapping: StreamSourceMapping): readonly StreamErrorPayload[] => {
  const security = validateStreamingSecurity(mapping);
  const serialization = validateStreamingSerialization(mapping);
  return Object.freeze([...security.errors, ...serialization.errors]);
};

const mergeEmissionPolicy = (policy?: Partial<StreamEmissionPolicy>): StreamEmissionPolicy => Object.freeze({
  ...DEFAULT_STREAM_EMISSION_POLICY,
  ...(policy ?? {}),
});

const shouldEmit = (mapping: StreamSourceMapping, policy: StreamEmissionPolicy): boolean => {
  switch (mapping.eventType) {
    case 'stream.lifecycle': return policy.emitLifecycle;
    case 'stream.progress': return mapping.eventName === 'stream.heartbeat' ? policy.emitHeartbeat : mapping.eventName === 'stream.noop' ? policy.emitNoop : policy.emitProgress;
    case 'stream.content_chunk': return policy.emitContentChunks;
    case 'stream.observation': return policy.emitObservation;
    case 'stream.metrics': return policy.emitMetrics;
    case 'stream.diagnostics': return policy.emitDiagnostics;
    case 'stream.report': return policy.emitReport;
    case 'stream.governance': return policy.emitGovernance;
    case 'stream.warning': return policy.emitWarnings;
    case 'stream.error': return policy.emitErrors;
    case 'stream.completion': return policy.emitCompletion;
  }
};

const statusFromEvents = (events: readonly StreamEnvelope[], initialStatus: StreamStatus): StreamStatus => {
  const completion = events.find((event) => event.eventType === 'stream.completion');
  if (completion !== undefined) {
    const payload = completion.payload;
    if (typeof payload === 'object' && payload !== null && 'status' in payload) {
      const status = (payload as Readonly<{ status?: StreamStatus }>).status;
      if (status !== undefined) return status;
    }
    return 'completed';
  }
  if (events.some((event) => event.eventName === 'stream.failed')) return 'failed';
  if (events.some((event) => event.eventName === 'stream.closed')) return 'closed';
  if (events.some((event) => event.eventName === 'stream.draining')) return 'draining';
  if (events.some((event) => event.eventName === 'stream.activated')) return 'active';
  if (events.some((event) => event.eventName === 'stream.opened')) return 'open';
  return initialStatus;
};

export const createStreamController = (): StreamController => ({
  process: (input) => {
    const emissionPolicy = mergeEmissionPolicy(input.emissionPolicy);
    const orderingPolicy = Object.freeze({ ...DEFAULT_STREAM_ORDERING_POLICY, ...(input.orderingPolicy ?? {}) });
    const bufferPolicy = Object.freeze({ ...DEFAULT_STREAM_BUFFER_POLICY, ...(input.bufferPolicy ?? {}) });
    const dropPolicy = Object.freeze({ ...DEFAULT_STREAM_DROP_POLICY, ...(input.dropPolicy ?? {}) });
    const backpressurePolicy = Object.freeze({ ...DEFAULT_STREAM_BACKPRESSURE_POLICY, ...(input.backpressurePolicy ?? {}) });
    const warnings: StreamWarningPayload[] = [];
    const errors: StreamErrorPayload[] = validateStreamBackpressurePolicy(backpressurePolicy).map((message) => error('STREAM_BACKPRESSURE_POLICY_INVALID', message));
    let buffer = createStreamBuffer({ streamId: input.streamId, executionId: input.executionId });
    const emitted: StreamEnvelope[] = [];
    let nextSequence = input.initialSequence ?? 0;
    for (const mapping of input.sourceMappings) {
      const safetyErrors = validateSourceMappingSafety(mapping);
      if (safetyErrors.length > 0) {
        errors.push(...safetyErrors);
        if (mapping.required) warnings.push(warning('STREAM_REQUIRED_EVENT_INVALID', 'Required event failed stream safety validation.'));
        continue;
      }
      if (!shouldEmit(mapping, emissionPolicy)) {
        if (mapping.required) warnings.push(warning('STREAM_REQUIRED_EVENT_SUPPRESSED', 'Required event was suppressed by emission policy.'));
        continue;
      }
      let envelope: StreamEnvelope;
      try {
        envelope = createValidatedStreamEvent({
          streamId: input.streamId,
          executionId: input.executionId,
          sequence: nextSequence,
          eventType: mapping.eventType,
          eventName: mapping.eventName,
          visibility: mapping.visibility,
          payload: mapping.payload,
          metadata: mapping.metadata,
        });
      } catch {
        errors.push(error('STREAM_EVENT_VALIDATION_FAILED', 'Stream source mapping failed event validation.', 'validation'));
        if (mapping.required) warnings.push(warning('STREAM_REQUIRED_EVENT_INVALID', 'Required event failed stream event validation.'));
        continue;
      }
      nextSequence += 1;
      const appendResult = appendStreamBuffer(buffer, envelope, bufferPolicy, dropPolicy);
      buffer = appendResult.buffer;
      if (appendResult.accepted) emitted.push(envelope);
      if (appendResult.dropped !== undefined && dropPolicy.emitDropWarning) warnings.push(warning('STREAM_EVENT_DROPPED', appendResult.dropped.safeSummary));
    }
    const orderedEvents = orderingPolicy.sortBySequence ? orderStreamEvents(emitted) : Object.freeze([...emitted]);
    const status = errors.length > 0 && backpressurePolicy.strategy === 'fail_stream' ? 'failed' : statusFromEvents(orderedEvents, input.initialStatus ?? 'created');
    const backpressureSignal = createStreamBackpressureSignal({ streamId: input.streamId, executionId: input.executionId, bufferedEvents: buffer.events.length, policy: backpressurePolicy });
    if (backpressureSignal.active && backpressurePolicy.emitWarningOnBackpressure) warnings.push(warning('STREAM_BACKPRESSURE_ACTIVE', backpressureSignal.safeMessage));
    const completionEvent = orderedEvents.find((event) => event.eventType === 'stream.completion');
    const state = Object.freeze({ streamId: input.streamId, executionId: input.executionId, status, lastSequence: nextSequence - 1, buffer });
    return Object.freeze({
      streamId: input.streamId,
      executionId: input.executionId,
      status,
      emittedEvents: orderedEvents,
      bufferedEvents: buffer.events,
      droppedEvents: buffer.droppedEvents,
      warnings: Object.freeze(warnings),
      errors: Object.freeze(errors),
      ...(completionEvent === undefined ? {} : { completionEvent }),
      backpressureSignal,
      buffer,
      state,
    });
  },
});

export const streamController = createStreamController();
