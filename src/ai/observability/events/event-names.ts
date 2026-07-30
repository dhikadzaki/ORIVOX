export const OBSERVABILITY_EVENT_VERSION = '1.0';

export const OBSERVABILITY_EVENT_NAMES = Object.freeze({
  EXECUTION_STARTED: 'ai.execution.started',
  EXECUTION_COMPLETED: 'ai.execution.completed',
  EXECUTION_COMPLETED_WITH_WARNINGS: 'ai.execution.completed_with_warnings',
  EXECUTION_FAILED: 'ai.execution.failed',
  EXECUTION_CANCELLED: 'ai.execution.cancelled',
  EXECUTION_TIMED_OUT: 'ai.execution.timed_out',
  EXECUTION_FALLBACK_ACTIVATED: 'ai.execution.fallback_activated',

  STAGE_STARTED: 'ai.stage.started',
  STAGE_COMPLETED: 'ai.stage.completed',
  STAGE_SKIPPED: 'ai.stage.skipped',
  STAGE_FAILED: 'ai.stage.failed',

  PROVIDER_RESOLVED: 'ai.provider.resolved',
  PROVIDER_STARTED: 'ai.provider.started',
  PROVIDER_COMPLETED: 'ai.provider.completed',
  PROVIDER_FAILED: 'ai.provider.failed',
  PROVIDER_RETRY: 'ai.provider.retry',
  PROVIDER_TIMEOUT: 'ai.provider.timeout',

  PARSER_STARTED: 'ai.parser.started',
  PARSER_COMPLETED: 'ai.parser.completed',
  PARSER_RECOVERED: 'ai.parser.recovered',
  PARSER_FAILED: 'ai.parser.failed',

  SAFETY_PREFLIGHT_STARTED: 'ai.safety.preflight.started',
  SAFETY_PREFLIGHT_COMPLETED: 'ai.safety.preflight.completed',
  SAFETY_PREFLIGHT_REJECTED: 'ai.safety.preflight.rejected',
  SAFETY_POSTFLIGHT_STARTED: 'ai.safety.postflight.started',
  SAFETY_POSTFLIGHT_COMPLETED: 'ai.safety.postflight.completed',
  SAFETY_POSTFLIGHT_REJECTED: 'ai.safety.postflight.rejected',

  ENRICHMENT_STARTED: 'ai.enrichment.started',
  ENRICHMENT_COMPLETED: 'ai.enrichment.completed',
  ENRICHMENT_FAILED: 'ai.enrichment.failed',

  CONFIDENCE_STARTED: 'ai.confidence.started',
  CONFIDENCE_COMPLETED: 'ai.confidence.completed',
  CONFIDENCE_FAILED: 'ai.confidence.failed',

  OBSERVABILITY_SUBSCRIBER_FAILED: 'ai.observability.subscriber_failed',
  OBSERVABILITY_EVENT_DROPPED: 'ai.observability.event_dropped',
  OBSERVABILITY_VALIDATION_FAILED: 'ai.observability.validation_failed',
} as const);

export type ObservabilityEventName = typeof OBSERVABILITY_EVENT_NAMES[keyof typeof OBSERVABILITY_EVENT_NAMES];

export const OBSERVABILITY_EVENT_NAME_SET = new Set<string>(Object.values(OBSERVABILITY_EVENT_NAMES));

export const isObservabilityEventName = (value: unknown): value is ObservabilityEventName =>
  typeof value === 'string' && OBSERVABILITY_EVENT_NAME_SET.has(value);
