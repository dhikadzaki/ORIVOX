export const MEMORY_LIFECYCLE_SCHEMA_VERSION = '1.0';

export type MemoryRecordType = 'episodic' | 'semantic' | 'procedural' | 'preference' | 'project';
export type MemoryRecordStatus = 'proposed' | 'active' | 'rejected' | 'expired' | 'superseded' | 'deleted';
export type MemorySensitivity = 'public' | 'internal' | 'sensitive' | 'secret';
export type MemoryVerificationStatus = 'unverified' | 'user_confirmed' | 'system_verified' | 'disputed';
export type MemorySourceKind = 'user' | 'system' | 'model_candidate' | 'session' | 'durable_execution' | 'knowledge_reference';

export const MEMORY_RECORD_TYPES = Object.freeze([
  'episodic',
  'semantic',
  'procedural',
  'preference',
  'project',
] as const satisfies readonly MemoryRecordType[]);

export const MEMORY_RECORD_STATUSES = Object.freeze([
  'proposed',
  'active',
  'rejected',
  'expired',
  'superseded',
  'deleted',
] as const satisfies readonly MemoryRecordStatus[]);

export const MEMORY_SENSITIVITIES = Object.freeze([
  'public',
  'internal',
  'sensitive',
  'secret',
] as const satisfies readonly MemorySensitivity[]);

export const MEMORY_VERIFICATION_STATUSES = Object.freeze([
  'unverified',
  'user_confirmed',
  'system_verified',
  'disputed',
] as const satisfies readonly MemoryVerificationStatus[]);

export const MEMORY_SOURCE_KINDS = Object.freeze([
  'user',
  'system',
  'model_candidate',
  'session',
  'durable_execution',
  'knowledge_reference',
] as const satisfies readonly MemorySourceKind[]);

export const isMemoryRecordType = (value: unknown): value is MemoryRecordType =>
  typeof value === 'string' && MEMORY_RECORD_TYPES.includes(value as MemoryRecordType);

export const isMemoryRecordStatus = (value: unknown): value is MemoryRecordStatus =>
  typeof value === 'string' && MEMORY_RECORD_STATUSES.includes(value as MemoryRecordStatus);

export const isMemorySensitivity = (value: unknown): value is MemorySensitivity =>
  typeof value === 'string' && MEMORY_SENSITIVITIES.includes(value as MemorySensitivity);

export const isMemoryVerificationStatus = (value: unknown): value is MemoryVerificationStatus =>
  typeof value === 'string' && MEMORY_VERIFICATION_STATUSES.includes(value as MemoryVerificationStatus);

export const isMemorySourceKind = (value: unknown): value is MemorySourceKind =>
  typeof value === 'string' && MEMORY_SOURCE_KINDS.includes(value as MemorySourceKind);

export type MemoryMetadataValue = string | number | boolean | null;
export type MemoryMetadata = Readonly<Record<string, MemoryMetadataValue>>;

export const createMemoryMetadata = (metadata: MemoryMetadata = Object.freeze({})): MemoryMetadata =>
  Object.freeze({ ...metadata });

export const isMemoryMetadata = (value: unknown): value is MemoryMetadata => {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  return Object.entries(value as Readonly<Record<string, unknown>>).every(([key, nested]) =>
    key.trim().length > 0 && (nested === null || typeof nested === 'string' || typeof nested === 'boolean' || (typeof nested === 'number' && Number.isFinite(nested)))
  );
};

export type MemorySource = Readonly<{
  sourceId: string;
  kind: MemorySourceKind;
  ref: string;
  sessionId?: string;
  executionId?: string;
  durableExecutionId?: string;
  metadata: MemoryMetadata;
}>;

export type MemoryRecord = Readonly<{
  schemaVersion: typeof MEMORY_LIFECYCLE_SCHEMA_VERSION;
  recordId: string;
  type: MemoryRecordType;
  status: MemoryRecordStatus;
  source: MemorySource;
  content: string;
  tags: readonly string[];
  sensitivity: MemorySensitivity;
  confidence: number;
  verification: MemoryVerificationStatus;
  createdAt: string;
  updatedAt: string;
  version: number;
  expiresAt?: string;
  supersedesRecordId?: string;
  supersededByRecordId?: string;
  deletedAt?: string;
  deletionReason?: string;
  metadata: MemoryMetadata;
}>;

export type ProposeMemoryInput = Readonly<{
  recordId: string;
  type: MemoryRecordType;
  source: MemorySource;
  content: string;
  tags?: readonly string[];
  sensitivity: MemorySensitivity;
  confidence: number;
  timestamp: string;
  expiresAt?: string;
  supersedesRecordId?: string;
  metadata?: MemoryMetadata;
}>;

export type MemoryLifecycleQuery = Readonly<{
  types?: readonly MemoryRecordType[];
  statuses?: readonly MemoryRecordStatus[];
  tags?: readonly string[];
  keywords?: readonly string[];
  maxSensitivity?: MemorySensitivity;
  now?: string;
  limit?: number;
}>;

export type MemoryContextSelectionInput = Readonly<{
  query: MemoryLifecycleQuery;
  maxRecords: number;
  maxTotalContentLength: number;
  allowedSensitivities: readonly MemorySensitivity[];
  timestamp?: string;
}>;

export type MemoryContextItem = Readonly<{
  recordId: string;
  type: MemoryRecordType;
  content: string;
  tags: readonly string[];
  sensitivity: MemorySensitivity;
  confidence: number;
  sourceKind: MemorySourceKind;
  truncated: boolean;
  metadata: MemoryMetadata;
}>;

export type MemoryContextSelection = Readonly<{
  items: readonly MemoryContextItem[];
  totalContentLength: number;
  budgetExhausted: boolean;
  metadata: MemoryMetadata;
}>;

export type MemoryAuditEventType =
  | 'memory.proposed'
  | 'memory.accepted'
  | 'memory.rejected'
  | 'memory.verified'
  | 'memory.expired'
  | 'memory.superseded'
  | 'memory.deleted'
  | 'memory.context.selected';

export type MemoryAuditEvent = Readonly<{
  eventId: string;
  recordId: string;
  sequence: number;
  eventType: MemoryAuditEventType;
  status: MemoryRecordStatus;
  timestamp: string;
  safeSummary: string;
  metadata: MemoryMetadata;
}>;

export type MemoryLifecycleError = Readonly<{
  code: string;
  message: string;
  retryable: boolean;
  severity: 'error' | 'critical';
  metadata: MemoryMetadata;
}>;

export type MemoryLifecycleWarning = Readonly<{
  code: string;
  message: string;
  severity: 'info' | 'warning';
  metadata: MemoryMetadata;
}>;

export type MemoryLifecycleResult<TValue = MemoryRecord> = Readonly<{
  ok: boolean;
  value?: TValue;
  values: readonly TValue[];
  warnings: readonly MemoryLifecycleWarning[];
  errors: readonly MemoryLifecycleError[];
  auditEvents: readonly MemoryAuditEvent[];
  metadata: MemoryMetadata;
}>;

export const createMemoryLifecycleError = (
  code: string,
  message: string,
  metadata: MemoryMetadata = Object.freeze({}),
  retryable = false,
): MemoryLifecycleError => Object.freeze({
  code,
  message,
  retryable,
  severity: 'error',
  metadata: createMemoryMetadata(metadata),
});

export const createMemoryLifecycleWarning = (
  code: string,
  message: string,
  metadata: MemoryMetadata = Object.freeze({}),
): MemoryLifecycleWarning => Object.freeze({
  code,
  message,
  severity: 'warning',
  metadata: createMemoryMetadata(metadata),
});

const sanitizeSegment = (value: string): string => {
  const normalized = value.trim().toLowerCase().replace(/[^a-z0-9]+/gu, '.').replace(/^\.+|\.+$/gu, '');
  return normalized.length > 0 ? normalized : 'ref';
};

export const deterministicMemoryAuditEventId = (recordId: string, sequence: number): string => {
  if (!Number.isInteger(sequence) || sequence < 0) throw new Error('sequence must be a non-negative integer');
  return `memory.audit.${sanitizeSegment(recordId)}.${sequence.toString().padStart(6, '0')}`;
};
