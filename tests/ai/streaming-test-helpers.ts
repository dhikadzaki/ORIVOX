import {
  createStreamController,
  type StreamControllerInput,
  type StreamControllerResult,
  type StreamLifecyclePayload,
  type StreamSourceMapping,
} from '../../src/ai/streaming/index.js';

export const testMetadata = Object.freeze({ source: 'streaming-test' });

export const lifecycleMapping = (status: StreamLifecyclePayload['status'], eventName = 'stream.opened'): StreamSourceMapping<StreamLifecyclePayload> => Object.freeze({
  sourceType: 'lifecycle',
  eventType: 'stream.lifecycle',
  eventName: eventName as StreamSourceMapping<StreamLifecyclePayload>['eventName'],
  payload: Object.freeze({ status, safeSummary: `Stream ${status}.` }),
  visibility: 'safe_external',
  metadata: testMetadata,
  required: true,
});

export const contentMapping = (chunkIndex: number, content = 'safe content'): StreamSourceMapping => Object.freeze({
  sourceType: 'content',
  eventType: 'stream.content_chunk',
  eventName: chunkIndex === 0 ? 'content.chunk.created' : 'content.chunk.completed',
  payload: Object.freeze({ chunkIndex, contentType: 'text', content, final: chunkIndex > 0, safe: true }),
  visibility: 'safe_external',
  metadata: testMetadata,
  required: false,
});

export const governanceMapping = (): StreamSourceMapping => Object.freeze({
  sourceType: 'governance',
  eventType: 'stream.governance',
  eventName: 'governance.decision.available',
  payload: Object.freeze({ decision: 'block', status: 'blocked', safeSummary: 'Governance block label available.', informationalOnly: true }),
  visibility: 'governance_safe',
  metadata: testMetadata,
  required: true,
});

export const metricsMapping = (): StreamSourceMapping => Object.freeze({
  sourceType: 'metrics',
  eventType: 'stream.metrics',
  eventName: 'metrics.snapshot.available',
  payload: Object.freeze({ status: 'complete', safeSummary: 'Metrics snapshot available.', values: Object.freeze({ durationMs: 42 }) }),
  visibility: 'diagnostic_safe',
  metadata: testMetadata,
  required: false,
});

export const diagnosticsMapping = (): StreamSourceMapping => Object.freeze({
  sourceType: 'diagnostics',
  eventType: 'stream.diagnostics',
  eventName: 'diagnostics.finding.available',
  payload: Object.freeze({ diagnosticId: 'diag-1', severity: 'warning', category: 'lifecycle', title: 'Lifecycle warning', safeSummary: 'Safe diagnostic summary.' }),
  visibility: 'diagnostic_safe',
  metadata: testMetadata,
  required: false,
});

export const reportMapping = (): StreamSourceMapping => Object.freeze({
  sourceType: 'report',
  eventType: 'stream.report',
  eventName: 'report.ready',
  payload: Object.freeze({ reportId: 'report-1', status: 'complete', ready: true, safeSummary: 'Execution report is ready.' }),
  visibility: 'safe_external',
  metadata: testMetadata,
  required: false,
});

export const completionMapping = (): StreamSourceMapping => Object.freeze({
  sourceType: 'completion',
  eventType: 'stream.completion',
  eventName: 'stream.completed',
  payload: Object.freeze({ status: 'completed', finalSequence: 2, safeSummary: 'Stream completed.', governanceDecision: 'allow' }),
  visibility: 'safe_external',
  metadata: testMetadata,
  required: true,
});

export const sampleControllerInput = (overrides: Partial<StreamControllerInput> = {}): StreamControllerInput => Object.freeze({
  streamId: 'stream-1',
  executionId: 'exec-1',
  sourceMappings: Object.freeze([
    lifecycleMapping('open'),
    contentMapping(0),
    completionMapping(),
  ]),
  ...overrides,
});

export const runSampleController = (overrides: Partial<StreamControllerInput> = {}): StreamControllerResult =>
  createStreamController().process(sampleControllerInput(overrides));
