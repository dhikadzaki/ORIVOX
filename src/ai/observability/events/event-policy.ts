import { OBSERVABILITY_EVENT_VERSION } from './event-names.js';
import { EventSystemError } from './event-errors.js';
import type { EventPolicy } from './event.types.js';

export const DEFAULT_EVENT_POLICY: EventPolicy = Object.freeze({
  enabled: true,
  eventVersion: OBSERVABILITY_EVENT_VERSION,
  maximumPayloadBytes: 16_384,
  maximumMetadataKeys: 32,
  maximumObjectDepth: 6,
  maximumArrayLength: 64,
  subscriberFailureMode: 'collect-and-continue',
  unknownEventMode: 'reject',
  duplicateSubscriberBehavior: 'reject',
  validationStrict: true,
  collector: Object.freeze({
    maxEventsPerExecution: 512,
    maxExecutionCollections: 128,
    retentionMode: 'drop-oldest',
  }),
});

const positiveInt = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value > 0;

export const resolveEventPolicy = (input: Partial<EventPolicy> = {}): EventPolicy => {
  const policy: EventPolicy = {
    ...DEFAULT_EVENT_POLICY,
    ...input,
    collector: {
      ...DEFAULT_EVENT_POLICY.collector,
      ...input.collector,
    },
  };
  if (typeof policy.enabled !== 'boolean') throwConfig('enabled must be a boolean');
  if (policy.eventVersion !== OBSERVABILITY_EVENT_VERSION) throwConfig('eventVersion is unsupported');
  if (!positiveInt(policy.maximumPayloadBytes) || policy.maximumPayloadBytes > 1_000_000) throwConfig('maximumPayloadBytes is invalid');
  if (!positiveInt(policy.maximumMetadataKeys) || policy.maximumMetadataKeys > 256) throwConfig('maximumMetadataKeys is invalid');
  if (!positiveInt(policy.maximumObjectDepth) || policy.maximumObjectDepth > 32) throwConfig('maximumObjectDepth is invalid');
  if (!positiveInt(policy.maximumArrayLength) || policy.maximumArrayLength > 10_000) throwConfig('maximumArrayLength is invalid');
  if (!['isolate', 'collect-and-continue', 'fail-publish'].includes(policy.subscriberFailureMode)) throwConfig('subscriberFailureMode is invalid');
  if (!['reject', 'drop'].includes(policy.unknownEventMode)) throwConfig('unknownEventMode is invalid');
  if (!['reject', 'ignore', 'replace'].includes(policy.duplicateSubscriberBehavior)) throwConfig('duplicateSubscriberBehavior is invalid');
  if (typeof policy.validationStrict !== 'boolean') throwConfig('validationStrict must be a boolean');
  if (!positiveInt(policy.collector.maxEventsPerExecution)) throwConfig('collector.maxEventsPerExecution is invalid');
  if (!positiveInt(policy.collector.maxExecutionCollections)) throwConfig('collector.maxExecutionCollections is invalid');
  if (!['drop-oldest', 'reject-new', 'no-retention'].includes(policy.collector.retentionMode)) throwConfig('collector.retentionMode is invalid');
  return Object.freeze({ ...policy, collector: Object.freeze({ ...policy.collector }) });
};

const throwConfig = (message: string): never => {
  throw new EventSystemError({ code: 'EVENT_CONFIGURATION_ERROR', message });
};
