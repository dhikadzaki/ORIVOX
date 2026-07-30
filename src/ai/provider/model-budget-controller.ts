import {
  createModelRoutingError,
  createModelRoutingMetadata,
  createModelRoutingWarning,
  deterministicModelRoutingAuditEventId,
  type ModelBudgetEntry,
  type ModelBudgetLimits,
  type ModelBudgetReservationInput,
  type ModelBudgetResult,
  type ModelBudgetState,
  type ModelBudgetUsageInput,
  type ModelRoutingAuditEvent,
  type ModelRoutingError,
  type ModelRoutingMetadata,
  type ModelRoutingWarning,
} from './model-routing-models.js';
import { DEFAULT_MODEL_ROUTING_POLICY } from './model-routing-policy.js';

export type ModelBudgetController = Readonly<{
  reserveBudget(input: ModelBudgetReservationInput): ModelBudgetResult;
  commitUsage(input: ModelBudgetUsageInput): ModelBudgetResult;
  releaseReservation(reservationId: string, timestamp: string, reason: string): ModelBudgetResult;
  getState(): ModelBudgetState;
  listAuditEvents(requestId?: string): readonly ModelRoutingAuditEvent[];
  clear(): ModelBudgetResult;
}>;

const ISO_TIMESTAMP_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/u;

const isNonEmptyString = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;

const isStrictIsoTimestamp = (value: unknown): value is string => {
  if (typeof value !== 'string' || !ISO_TIMESTAMP_PATTERN.test(value)) return false;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString() === value;
};

const isNonNegativeInteger = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && value >= 0;

const isPositiveInteger = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && value > 0;

const cloneEntry = (entry: ModelBudgetEntry): ModelBudgetEntry => structuredClone(entry) as ModelBudgetEntry;

const normalizeLimits = (limits: Partial<ModelBudgetLimits> = Object.freeze({})): ModelBudgetLimits => {
  const normalized = Object.freeze({
    maximumInputTokens: limits.maximumInputTokens ?? DEFAULT_MODEL_ROUTING_POLICY.maximumInputTokens,
    maximumOutputTokens: limits.maximumOutputTokens ?? DEFAULT_MODEL_ROUTING_POLICY.maximumOutputTokens,
    maximumTotalTokens: limits.maximumTotalTokens ?? DEFAULT_MODEL_ROUTING_POLICY.maximumTotalTokens,
  });
  if (!isPositiveInteger(normalized.maximumInputTokens) || !isPositiveInteger(normalized.maximumOutputTokens) || !isPositiveInteger(normalized.maximumTotalTokens)) {
    throw new Error('model budget limits must be positive integers');
  }
  return normalized;
};

const auditEventFor = (
  events: readonly ModelRoutingAuditEvent[],
  requestId: string,
  timestamp: string,
  eventType: ModelRoutingAuditEvent['eventType'],
  safeSummary: string,
  metadata: ModelRoutingMetadata = Object.freeze({}),
): ModelRoutingAuditEvent => {
  const sequence = events.filter((event) => event.requestId === requestId).length + 1;
  return Object.freeze({
    eventId: deterministicModelRoutingAuditEventId(requestId, sequence),
    requestId,
    sequence,
    eventType,
    decision: eventType === 'model.budget.denied' ? 'denied' : 'selected',
    timestamp,
    safeSummary,
    metadata: createModelRoutingMetadata(metadata),
  });
};

export const createModelBudgetController = (limits: Partial<ModelBudgetLimits> = Object.freeze({})): ModelBudgetController => {
  const budgetLimits = normalizeLimits(limits);
  let entries = Object.freeze([] as ModelBudgetEntry[]);
  let auditEvents = Object.freeze([] as ModelRoutingAuditEvent[]);

  const appendAudit = (event: ModelRoutingAuditEvent): void => {
    auditEvents = Object.freeze([...auditEvents, event].sort((left, right) => left.requestId.localeCompare(right.requestId) || left.sequence - right.sequence));
  };

  const state = (): ModelBudgetState => {
    const committed = entries.filter((entry) => entry.status === 'committed');
    const reserved = entries.filter((entry) => entry.status === 'reserved');
    const usedInputTokens = committed.reduce((total, entry) => total + entry.actualInputTokens, 0);
    const usedOutputTokens = committed.reduce((total, entry) => total + entry.actualOutputTokens, 0);
    const reservedInputTokens = reserved.reduce((total, entry) => total + entry.reservedInputTokens, 0);
    const reservedOutputTokens = reserved.reduce((total, entry) => total + entry.reservedOutputTokens, 0);
    return Object.freeze({
      limits: budgetLimits,
      usedInputTokens,
      usedOutputTokens,
      reservedInputTokens,
      reservedOutputTokens,
      availableTokens: budgetLimits.maximumTotalTokens - usedInputTokens - usedOutputTokens - reservedInputTokens - reservedOutputTokens,
      entries: Object.freeze(entries.map(cloneEntry)),
      metadata: createModelRoutingMetadata({ entryCount: entries.length }),
    });
  };

  const result = <TValue extends ModelBudgetEntry>(details: Readonly<{
    value?: TValue;
    values?: readonly TValue[];
    warnings?: readonly ModelRoutingWarning[];
    errors?: readonly ModelRoutingError[];
    auditEvents?: readonly ModelRoutingAuditEvent[];
    metadata?: ModelRoutingMetadata;
  }> = Object.freeze({})): ModelBudgetResult<TValue> => Object.freeze({
    ok: (details.errors?.length ?? 0) === 0,
    ...(details.value === undefined ? {} : { value: cloneEntry(details.value) as TValue }),
    values: Object.freeze([...(details.values ?? [])].map((entry) => cloneEntry(entry) as TValue)),
    warnings: Object.freeze([...(details.warnings ?? [])]),
    errors: Object.freeze([...(details.errors ?? [])]),
    auditEvents: Object.freeze([...(details.auditEvents ?? [])]),
    state: state(),
    metadata: createModelRoutingMetadata(details.metadata),
  });

  const validateCommon = (reservationId: string, requestId: string, timestamp: string): readonly ModelRoutingError[] => {
    const errors: ModelRoutingError[] = [];
    if (!isNonEmptyString(reservationId)) errors.push(createModelRoutingError('MODEL_BUDGET_RESERVATION_INVALID', 'reservationId is required.'));
    if (!isNonEmptyString(requestId)) errors.push(createModelRoutingError('MODEL_BUDGET_REQUEST_INVALID', 'requestId is required.'));
    if (!isStrictIsoTimestamp(timestamp)) errors.push(createModelRoutingError('MODEL_ROUTING_TIMESTAMP_INVALID', 'timestamp must be a canonical ISO timestamp.'));
    return Object.freeze(errors);
  };

  const controller: ModelBudgetController = Object.freeze({
    reserveBudget: (input): ModelBudgetResult => {
      const errors = [...validateCommon(input.reservationId, input.requestId, input.timestamp)];
      if (entries.some((entry) => entry.reservationId === input.reservationId && entry.status === 'reserved')) errors.push(createModelRoutingError('MODEL_BUDGET_RESERVATION_DUPLICATE', 'Reservation is already active.'));
      if (input.route.estimatedInputTokens > budgetLimits.maximumInputTokens) errors.push(createModelRoutingError('MODEL_BUDGET_INPUT_DENIED', 'Reservation input tokens exceed budget limits.'));
      if (input.route.reservedOutputTokens > budgetLimits.maximumOutputTokens) errors.push(createModelRoutingError('MODEL_BUDGET_OUTPUT_DENIED', 'Reservation output tokens exceed budget limits.'));
      const currentState = state();
      if (currentState.availableTokens < input.route.estimatedTotalTokens) errors.push(createModelRoutingError('MODEL_BUDGET_TOTAL_DENIED', 'Reservation would exceed remaining total budget.'));
      if (errors.length > 0) {
        const event = auditEventFor(auditEvents, input.requestId, input.timestamp, 'model.budget.denied', 'Model budget reservation denied.', { reservationId: input.reservationId });
        appendAudit(event);
        return result({ errors, auditEvents: Object.freeze([event]) });
      }
      const entry: ModelBudgetEntry = Object.freeze({
        entryId: `model.budget.entry.${input.reservationId}`,
        reservationId: input.reservationId,
        requestId: input.requestId,
        providerId: input.route.providerId,
        modelId: input.route.modelId,
        status: 'reserved',
        reservedInputTokens: input.route.estimatedInputTokens,
        reservedOutputTokens: input.route.reservedOutputTokens,
        actualInputTokens: 0,
        actualOutputTokens: 0,
        timestamp: input.timestamp,
        metadata: createModelRoutingMetadata(input.metadata),
      });
      entries = Object.freeze([...entries, entry]);
      const event = auditEventFor(auditEvents, input.requestId, input.timestamp, 'model.budget.reserved', 'Model budget reserved.', { reservationId: input.reservationId, providerId: input.route.providerId, modelId: input.route.modelId });
      appendAudit(event);
      return result({ value: entry, values: Object.freeze([entry]), auditEvents: Object.freeze([event]) });
    },
    commitUsage: (input): ModelBudgetResult => {
      const reservation = entries.find((entry) => entry.reservationId === input.reservationId && entry.status === 'reserved');
      const errors = [...validateCommon(input.reservationId, reservation?.requestId ?? input.reservationId, input.timestamp)];
      if (reservation === undefined) errors.push(createModelRoutingError('MODEL_BUDGET_RESERVATION_NOT_FOUND', 'Active reservation was not found.'));
      if (!isNonNegativeInteger(input.inputTokens) || !isNonNegativeInteger(input.outputTokens)) errors.push(createModelRoutingError('MODEL_BUDGET_USAGE_INVALID', 'Usage tokens must be non-negative integers.'));
      if (reservation === undefined || errors.length > 0) return result({ errors });
      const warnings: ModelRoutingWarning[] = [];
      if (input.inputTokens > reservation.reservedInputTokens || input.outputTokens > reservation.reservedOutputTokens) warnings.push(createModelRoutingWarning('MODEL_BUDGET_USAGE_EXCEEDED_RESERVATION', 'Actual model usage exceeded the reservation.', { reservationId: input.reservationId }));
      const committed: ModelBudgetEntry = Object.freeze({
        ...reservation,
        status: 'committed',
        actualInputTokens: input.inputTokens,
        actualOutputTokens: input.outputTokens,
        timestamp: input.timestamp,
        metadata: createModelRoutingMetadata(input.metadata),
      });
      entries = Object.freeze(entries.map((entry) => entry.reservationId === input.reservationId && entry.status === 'reserved' ? committed : entry));
      const event = auditEventFor(auditEvents, committed.requestId, input.timestamp, 'model.budget.committed', 'Model budget usage committed.', { reservationId: input.reservationId, totalTokens: input.inputTokens + input.outputTokens });
      appendAudit(event);
      return result({ value: committed, values: Object.freeze([committed]), warnings, auditEvents: Object.freeze([event]) });
    },
    releaseReservation: (reservationId, timestamp, reason): ModelBudgetResult => {
      const reservation = entries.find((entry) => entry.reservationId === reservationId && entry.status === 'reserved');
      const errors = [...validateCommon(reservationId, reservation?.requestId ?? reservationId, timestamp)];
      if (reservation === undefined) errors.push(createModelRoutingError('MODEL_BUDGET_RESERVATION_NOT_FOUND', 'Active reservation was not found.'));
      if (!isNonEmptyString(reason)) errors.push(createModelRoutingError('MODEL_BUDGET_RELEASE_REASON_REQUIRED', 'Release reason is required.'));
      if (reservation === undefined || errors.length > 0) return result({ errors });
      const released: ModelBudgetEntry = Object.freeze({
        ...reservation,
        status: 'released',
        timestamp,
        metadata: createModelRoutingMetadata({ ...reservation.metadata, releaseReason: reason }),
      });
      entries = Object.freeze(entries.map((entry) => entry.reservationId === reservationId && entry.status === 'reserved' ? released : entry));
      const event = auditEventFor(auditEvents, released.requestId, timestamp, 'model.budget.released', 'Model budget reservation released.', { reservationId, reason });
      appendAudit(event);
      return result({ value: released, values: Object.freeze([released]), auditEvents: Object.freeze([event]) });
    },
    getState: (): ModelBudgetState => state(),
    listAuditEvents: (requestId): readonly ModelRoutingAuditEvent[] => Object.freeze(auditEvents.filter((event) => requestId === undefined || event.requestId === requestId).map((event) => structuredClone(event) as ModelRoutingAuditEvent)),
    clear: (): ModelBudgetResult => {
      entries = Object.freeze([]);
      auditEvents = Object.freeze([]);
      return result();
    },
  });
  return controller;
};
