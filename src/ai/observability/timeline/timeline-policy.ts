import { TimelineError } from './timeline-errors.js';
import type { TimelinePolicy, TimelinePolicyMode } from './timeline.types.js';

export const DEFAULT_TIMELINE_POLICY: TimelinePolicy = Object.freeze({
  strictSequenceValidation: false,
  allowUnknownEvents: true,
  allowIncompleteTimeline: true,
  duplicateEventMode: 'warn',
  duplicateStageMode: 'warn',
  missingStartMode: 'warn',
  missingEndMode: 'warn',
  timestampValidationMode: 'warn',
  negativeDurationMode: 'warn',
  maximumEntries: 512,
  maximumStages: 64,
  includeSystemEvents: true,
  includeComponentEvents: true,
  freezeOutput: true,
});

const isMode = (value: unknown): value is TimelinePolicyMode =>
  value === 'reject' || value === 'warn' || value === 'ignore';

const assertBoolean = (value: unknown, name: string): void => {
  if (typeof value !== 'boolean') {
    throw new TimelineError({ code: 'TIMELINE_CONFIGURATION_ERROR', message: `${name} must be a boolean.` });
  }
};

const assertPositiveInteger = (value: unknown, name: string, maximum: number): void => {
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0 || value > maximum) {
    throw new TimelineError({ code: 'TIMELINE_CONFIGURATION_ERROR', message: `${name} must be an integer between 1 and ${maximum}.` });
  }
};

const assertMode = (value: unknown, name: string): void => {
  if (!isMode(value)) {
    throw new TimelineError({ code: 'TIMELINE_CONFIGURATION_ERROR', message: `${name} must be reject, warn, or ignore.` });
  }
};

export const resolveTimelinePolicy = (input: Partial<TimelinePolicy> = {}): TimelinePolicy => {
  const policy: TimelinePolicy = Object.freeze({
    ...DEFAULT_TIMELINE_POLICY,
    ...input,
  });
  assertBoolean(policy.strictSequenceValidation, 'strictSequenceValidation');
  assertBoolean(policy.allowUnknownEvents, 'allowUnknownEvents');
  assertBoolean(policy.allowIncompleteTimeline, 'allowIncompleteTimeline');
  assertMode(policy.duplicateEventMode, 'duplicateEventMode');
  assertMode(policy.duplicateStageMode, 'duplicateStageMode');
  assertMode(policy.missingStartMode, 'missingStartMode');
  assertMode(policy.missingEndMode, 'missingEndMode');
  assertMode(policy.timestampValidationMode, 'timestampValidationMode');
  assertMode(policy.negativeDurationMode, 'negativeDurationMode');
  assertPositiveInteger(policy.maximumEntries, 'maximumEntries', 10_000);
  assertPositiveInteger(policy.maximumStages, 'maximumStages', 1_000);
  assertBoolean(policy.includeSystemEvents, 'includeSystemEvents');
  assertBoolean(policy.includeComponentEvents, 'includeComponentEvents');
  assertBoolean(policy.freezeOutput, 'freezeOutput');
  return policy;
};
