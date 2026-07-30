import type { StreamControllerResult } from '../controller/index.js';
import type { StreamDroppedEvent } from '../buffer/index.js';
import type { StreamEnvelope, StreamErrorPayload, StreamStatus, StreamWarningPayload } from '../models/index.js';

export type StreamingQueryApi = Readonly<{
  getStatus(): StreamStatus;
  getLastSequence(): number;
  getEmittedEvents(): readonly StreamEnvelope[];
  getBufferedEvents(): readonly StreamEnvelope[];
  getDroppedEvents(): readonly StreamDroppedEvent[];
  getWarnings(): readonly StreamWarningPayload[];
  getErrors(): readonly StreamErrorPayload[];
  getCompletionEvent(): StreamEnvelope | undefined;
  getGovernanceEvents(): readonly StreamEnvelope[];
  getDiagnosticsEvents(): readonly StreamEnvelope[];
  getMetricsEvents(): readonly StreamEnvelope[];
  getReportEvents(): readonly StreamEnvelope[];
}>;

export const createStreamingQueryApi = (result: StreamControllerResult): StreamingQueryApi => Object.freeze({
  getStatus: () => result.status,
  getLastSequence: () => result.state.lastSequence,
  getEmittedEvents: () => Object.freeze([...result.emittedEvents]),
  getBufferedEvents: () => Object.freeze([...result.bufferedEvents]),
  getDroppedEvents: () => Object.freeze([...result.droppedEvents]),
  getWarnings: () => Object.freeze([...result.warnings]),
  getErrors: () => Object.freeze([...result.errors]),
  getCompletionEvent: () => result.completionEvent,
  getGovernanceEvents: () => Object.freeze(result.emittedEvents.filter((event) => event.eventType === 'stream.governance')),
  getDiagnosticsEvents: () => Object.freeze(result.emittedEvents.filter((event) => event.eventType === 'stream.diagnostics')),
  getMetricsEvents: () => Object.freeze(result.emittedEvents.filter((event) => event.eventType === 'stream.metrics')),
  getReportEvents: () => Object.freeze(result.emittedEvents.filter((event) => event.eventType === 'stream.report')),
});

export const streamingQueryApi = createStreamingQueryApi;
