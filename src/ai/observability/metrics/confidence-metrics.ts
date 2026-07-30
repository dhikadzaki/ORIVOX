import { OBSERVABILITY_EVENT_NAMES, type ObservabilityEvent } from '../events/index.js';
import type { TimelineSnapshot } from '../timeline/index.js';
import type { ConfidenceMetrics } from './metrics.types.js';

const numberFrom = (record: Readonly<Record<string, unknown>> | undefined, key: string): number | undefined => {
  const value = record?.[key];
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
};

const stringFrom = (record: Readonly<Record<string, unknown>> | undefined, key: string): string | undefined => {
  const value = record?.[key];
  return typeof value === 'string' ? value : undefined;
};

const booleanFrom = (record: Readonly<Record<string, unknown>> | undefined, key: string): boolean | undefined => {
  const value = record?.[key];
  return typeof value === 'boolean' ? value : undefined;
};

export const buildConfidenceMetrics = (timeline: TimelineSnapshot, events?: readonly ObservabilityEvent[]): ConfidenceMetrics => {
  const eventPayload = (events ?? []).find((event) => event.name === OBSERVABILITY_EVENT_NAMES.CONFIDENCE_COMPLETED)?.payload;
  const summary = timeline.entries.find((entry) => entry.eventName === OBSERVABILITY_EVENT_NAMES.CONFIDENCE_COMPLETED)?.summary;
  const confidenceScore = numberFrom(eventPayload, 'overallScore') ?? numberFrom(summary, 'overallScore');
  const confidenceLabel = stringFrom(eventPayload, 'overallLabel') ?? stringFrom(summary, 'overallLabel');
  const confidenceStage = timeline.stages.find((stage) => stage.stageId === 'calculate-confidence');
  const executed = confidenceStage !== undefined && confidenceStage.status !== 'skipped' || eventPayload !== undefined || summary !== undefined;
  const factorCount = numberFrom(eventPayload, 'factorCount') ?? 0;
  const overrideCount = numberFrom(eventPayload, 'overrideCount') ?? 0;
  const capApplied = booleanFrom(eventPayload, 'capApplied') ?? false;
  return Object.freeze({
    availability: !executed ? 'not-applicable' as const : confidenceScore === undefined ? 'unavailable' as const : 'available' as const,
    ...(confidenceScore === undefined ? {} : { score: confidenceScore }),
    ...(confidenceLabel === undefined ? {} : { label: confidenceLabel }),
    ...(confidenceScore === undefined ? {} : { confidenceScore }),
    ...(confidenceLabel === undefined ? {} : { confidenceLabel }),
    factorCount,
    ...(numberFrom(eventPayload, 'positiveFactorCount') === undefined ? {} : { positiveFactorCount: numberFrom(eventPayload, 'positiveFactorCount') }),
    ...(numberFrom(eventPayload, 'negativeFactorCount') === undefined ? {} : { negativeFactorCount: numberFrom(eventPayload, 'negativeFactorCount') }),
    overrideCount,
    capApplied,
    ...(booleanFrom(eventPayload, 'floorApplied') === undefined ? {} : { floorApplied: booleanFrom(eventPayload, 'floorApplied') }),
    explanationAvailable: booleanFrom(eventPayload, 'explanationAvailable') ?? false,
    warningCount: timeline.entries.filter((entry) => entry.category === 'confidence' && entry.severity === 'warning').length,
    summary: Object.freeze({
      ...(numberFrom(eventPayload, 'scoredSuggestions') ?? numberFrom(summary, 'scoredSuggestions') === undefined ? {} : { scoredSuggestions: numberFrom(eventPayload, 'scoredSuggestions') ?? numberFrom(summary, 'scoredSuggestions') }),
    }),
  });
};
