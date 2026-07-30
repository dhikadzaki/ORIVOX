import type { EventPayloadValue, ObservabilityEvent } from '../events/index.js';
import type { TimelineEntry, TimelineEntryType, TimelineLifecycleType, TimelineSafeMetadata } from './timeline.types.js';
import { lifecycleTypeForEventName } from './timeline-status.js';

const SENSITIVE_KEY = /api[_-]?key|access[_-]?token|refresh[_-]?token|authorization|password|secret|credential|cookie|session|private[_-]?key|client[_-]?secret|token|prompt|response|content|messages|payload|stack/iu;
const SUMMARY_KEYS = new Set([
  'mode',
  'status',
  'stage',
  'reason',
  'code',
  'retryable',
  'fallbackAvailable',
  'fallbackActivated',
  'providerId',
  'modelId',
  'durationMs',
  'warningCount',
  'issueCount',
  'errorCount',
  'success',
  'timeout',
  'disposition',
  'passed',
  'score',
  'threatCount',
  'groundingStatus',
  'recoveredIssueCount',
  'finishReason',
  'retryCount',
  'activeSuggestions',
  'rejectedSuggestions',
  'overallScore',
  'overallLabel',
  'scoredSuggestions',
]);

const isSafeValue = (value: EventPayloadValue): boolean =>
  value === null || typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean';

const safeRecord = (record: Readonly<Record<string, EventPayloadValue>>, allowSummaryOnly: boolean): TimelineSafeMetadata => {
  const safe: Record<string, EventPayloadValue> = {};
  for (const [key, value] of Object.entries(record)) {
    if (SENSITIVE_KEY.test(key)) continue;
    if (allowSummaryOnly && !SUMMARY_KEYS.has(key)) continue;
    if (isSafeValue(value)) safe[key] = value;
  }
  return Object.freeze(safe);
};

const typeForEvent = (event: ObservabilityEvent): TimelineEntryType => {
  if (event.category === 'execution') return 'execution-lifecycle';
  if (event.category === 'stage') return 'stage-lifecycle';
  if (event.category === 'provider') return 'provider-lifecycle';
  if (event.category === 'parser') return 'parser-lifecycle';
  if (event.category === 'safety') return 'safety-lifecycle';
  if (event.category === 'enrichment') return 'enrichment-lifecycle';
  if (event.category === 'confidence') return 'confidence-lifecycle';
  if (event.category === 'fallback') return 'fallback-lifecycle';
  if (event.category === 'system') return 'system';
  return 'generic';
};

export const stageIdFromEvent = (event: ObservabilityEvent): string | undefined => {
  const stage = event.payload.stage;
  if (typeof stage === 'string' && stage.length > 0) return stage;
  if (event.name.includes('.provider.')) return 'execute-provider';
  if (event.name.includes('.parser.')) return 'parse-response';
  if (event.name.includes('.safety.preflight.')) return 'preflight-safety';
  if (event.name.includes('.safety.postflight.')) return 'postflight-safety';
  if (event.name.includes('.enrichment.')) return 'enrich-result';
  if (event.name.includes('.confidence.')) return 'calculate-confidence';
  return undefined;
};

export const createTimelineEntry = (event: ObservabilityEvent): TimelineEntry => {
  const lifecycleType: TimelineLifecycleType = lifecycleTypeForEventName(event.name);
  return Object.freeze({
    eventId: event.id,
    executionId: event.executionId,
    sequence: event.sequence,
    eventName: event.name,
    category: event.category,
    timestamp: event.timestamp,
    source: event.source,
    severity: event.severity,
    type: typeForEvent(event),
    lifecycleType,
    ...(stageIdFromEvent(event) === undefined ? {} : { stageId: stageIdFromEvent(event) }),
    summary: safeRecord(event.payload, true),
    metadata: safeRecord(event.metadata, false),
  });
};
