import type { AiProviderCapability } from './provider.types.js';

export const MODEL_ROUTING_SCHEMA_VERSION = '1.0';

export type ModelRoutingTask =
  | 'requirements-enrichment'
  | 'chat'
  | 'structured-output'
  | 'streaming'
  | 'embedding'
  | 'tool-calling';

export type ModelRoutingDecision = 'selected' | 'denied';
export type ModelRoutingFallbackMode = 'none' | 'same-provider' | 'any-provider';
export type ModelBudgetEntryStatus = 'reserved' | 'committed' | 'released' | 'denied';

export type ModelRoutingMetadataValue = string | number | boolean | null;
export type ModelRoutingMetadata = Readonly<Record<string, ModelRoutingMetadataValue>>;

export const createModelRoutingMetadata = (metadata: ModelRoutingMetadata = Object.freeze({})): ModelRoutingMetadata =>
  Object.freeze({ ...metadata });

export const isModelRoutingMetadata = (value: unknown): value is ModelRoutingMetadata => {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  return Object.entries(value as Readonly<Record<string, unknown>>).every(([key, nested]) =>
    key.trim().length > 0 && (nested === null || typeof nested === 'string' || typeof nested === 'boolean' || (typeof nested === 'number' && Number.isFinite(nested)))
  );
};

export type ModelProfile = Readonly<{
  schemaVersion: typeof MODEL_ROUTING_SCHEMA_VERSION;
  profileId: string;
  providerId: string;
  modelId: string;
  capabilities: readonly AiProviderCapability[];
  contextWindowTokens: number;
  maxOutputTokens: number;
  inputCostPerMillionTokens?: number;
  outputCostPerMillionTokens?: number;
  priority: number;
  enabled: boolean;
  metadata: ModelRoutingMetadata;
}>;

export type ModelRoutingPolicy = Readonly<{
  schemaVersion: typeof MODEL_ROUTING_SCHEMA_VERSION;
  policyId: string;
  defaultDecision: 'deny';
  allowedProviders?: readonly string[];
  deniedProviders: readonly string[];
  maximumInputTokens: number;
  maximumOutputTokens: number;
  maximumTotalTokens: number;
  maximumEstimatedCostUsd?: number;
  fallbackMode: ModelRoutingFallbackMode;
  metadata: ModelRoutingMetadata;
}>;

export type ModelRouteRequest = Readonly<{
  requestId: string;
  task: ModelRoutingTask;
  requiredCapabilities: readonly AiProviderCapability[];
  preferredProviderId?: string;
  preferredModelId?: string;
  estimatedInputTokens: number;
  requestedOutputTokens: number;
  allowFallback: boolean;
  timestamp: string;
  metadata: ModelRoutingMetadata;
}>;

export type ModelRoute = Readonly<{
  providerId: string;
  modelId: string;
  profileId: string;
  capabilities: readonly AiProviderCapability[];
  contextWindowTokens: number;
  maxOutputTokens: number;
  estimatedInputTokens: number;
  reservedOutputTokens: number;
  estimatedTotalTokens: number;
  estimatedCostUsd?: number;
  fallbackRank: number;
  metadata: ModelRoutingMetadata;
}>;

export type ModelRoutingError = Readonly<{
  code: string;
  message: string;
  retryable: boolean;
  severity: 'error' | 'critical';
  metadata: ModelRoutingMetadata;
}>;

export type ModelRoutingWarning = Readonly<{
  code: string;
  message: string;
  severity: 'info' | 'warning';
  metadata: ModelRoutingMetadata;
}>;

export type ModelRoutingAuditEvent = Readonly<{
  eventId: string;
  requestId: string;
  sequence: number;
  eventType: 'model.route.selected' | 'model.route.denied' | 'model.budget.reserved' | 'model.budget.committed' | 'model.budget.released' | 'model.budget.denied';
  decision: ModelRoutingDecision;
  timestamp: string;
  safeSummary: string;
  metadata: ModelRoutingMetadata;
}>;

export type ModelRouteResult = Readonly<{
  ok: boolean;
  decision: ModelRoutingDecision;
  route?: ModelRoute;
  candidates: readonly ModelRoute[];
  warnings: readonly ModelRoutingWarning[];
  errors: readonly ModelRoutingError[];
  auditEvent: ModelRoutingAuditEvent;
  metadata: ModelRoutingMetadata;
}>;

export type ModelBudgetLimits = Readonly<{
  maximumInputTokens: number;
  maximumOutputTokens: number;
  maximumTotalTokens: number;
}>;

export type ModelBudgetReservationInput = Readonly<{
  reservationId: string;
  requestId: string;
  route: ModelRoute;
  timestamp: string;
  metadata?: ModelRoutingMetadata;
}>;

export type ModelBudgetUsageInput = Readonly<{
  reservationId: string;
  timestamp: string;
  inputTokens: number;
  outputTokens: number;
  metadata?: ModelRoutingMetadata;
}>;

export type ModelBudgetEntry = Readonly<{
  entryId: string;
  reservationId: string;
  requestId: string;
  providerId: string;
  modelId: string;
  status: ModelBudgetEntryStatus;
  reservedInputTokens: number;
  reservedOutputTokens: number;
  actualInputTokens: number;
  actualOutputTokens: number;
  timestamp: string;
  metadata: ModelRoutingMetadata;
}>;

export type ModelBudgetState = Readonly<{
  limits: ModelBudgetLimits;
  usedInputTokens: number;
  usedOutputTokens: number;
  reservedInputTokens: number;
  reservedOutputTokens: number;
  availableTokens: number;
  entries: readonly ModelBudgetEntry[];
  metadata: ModelRoutingMetadata;
}>;

export type ModelBudgetResult<TValue = ModelBudgetEntry> = Readonly<{
  ok: boolean;
  value?: TValue;
  values: readonly TValue[];
  warnings: readonly ModelRoutingWarning[];
  errors: readonly ModelRoutingError[];
  auditEvents: readonly ModelRoutingAuditEvent[];
  state: ModelBudgetState;
  metadata: ModelRoutingMetadata;
}>;

export const createModelRoutingError = (
  code: string,
  message: string,
  metadata: ModelRoutingMetadata = Object.freeze({}),
  retryable = false,
): ModelRoutingError => Object.freeze({
  code,
  message,
  retryable,
  severity: 'error',
  metadata: createModelRoutingMetadata(metadata),
});

export const createModelRoutingWarning = (
  code: string,
  message: string,
  metadata: ModelRoutingMetadata = Object.freeze({}),
): ModelRoutingWarning => Object.freeze({
  code,
  message,
  severity: 'warning',
  metadata: createModelRoutingMetadata(metadata),
});

const sanitizeSegment = (value: string): string => {
  const normalized = value.trim().toLowerCase().replace(/[^a-z0-9]+/gu, '.').replace(/^\.+|\.+$/gu, '');
  return normalized.length > 0 ? normalized : 'ref';
};

export const deterministicModelRoutingAuditEventId = (requestId: string, sequence: number): string => {
  if (!Number.isInteger(sequence) || sequence < 0) throw new Error('sequence must be a non-negative integer');
  return `model.routing.audit.${sanitizeSegment(requestId)}.${sequence.toString().padStart(6, '0')}`;
};
