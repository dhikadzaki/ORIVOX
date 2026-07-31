export const DATA_INTEGRATION_SCHEMA_VERSION = '1.0';

export type DataDomain = Readonly<{
  schemaVersion: typeof DATA_INTEGRATION_SCHEMA_VERSION;
  domainId: string;
  projectId: string;
  name: string;
  owner: string;
  classification: DataClassification;
  sourceOfTruth: string;
  lifecycle: DataLifecycle;
  retention: RetentionPolicy;
  consistency: ConsistencyRequirement;
  tags: readonly string[];
  version: number;
  createdAt: string;
  updatedAt: string;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

export type DataClassification = 'public' | 'internal' | 'confidential' | 'restricted' | 'regulated';

export const DATA_CLASSIFICATIONS = Object.freeze([
  'public', 'internal', 'confidential', 'restricted', 'regulated',
] as const satisfies readonly DataClassification[]);

export type DataLifecycle = 'active' | 'cold' | 'archived' | 'purged';

export type RetentionPolicy = Readonly<{
  durationDays: number;
  archivalAfterDays: number;
  purgeAfterDays: number;
  complianceRegulations: readonly string[];
  legalHold: boolean;
}>;

export type ConsistencyRequirement = 'strong' | 'eventual' | 'causal' | 'read_your_writes' | 'bounded_staleness';

export type DataStore = Readonly<{
  schemaVersion: typeof DATA_INTEGRATION_SCHEMA_VERSION;
  storeId: string;
  projectId: string;
  name: string;
  type: DataStoreType;
  technology: string;
  schema: string;
  ownership: string;
  domainId: string;
  tags: readonly string[];
  version: number;
  createdAt: string;
  updatedAt: string;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

export type DataStoreType =
  | 'relational' | 'document' | 'key_value' | 'graph' | 'column_family'
  | 'time_series' | 'search' | 'blob' | 'data_lake' | 'data_warehouse';

export type IntegrationContract = Readonly<{
  schemaVersion: typeof DATA_INTEGRATION_SCHEMA_VERSION;
  contractId: string;
  projectId: string;
  name: string;
  type: IntegrationType;
  protocol: string;
  format: DataFormat;
  endpoints: readonly IntegrationEndpoint[];
  security: IntegrationSecurity;
  version: number;
  createdAt: string;
  updatedAt: string;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

export type IntegrationType = 'api' | 'event' | 'message' | 'batch' | 'sync' | 'async' | 'stream';

export type DataFormat = 'json' | 'xml' | 'avro' | 'protobuf' | 'parquet' | 'csv' | 'yaml' | 'custom';

export type IntegrationEndpoint = Readonly<{
  url: string;
  method: HttpMethod;
  authentication: AuthMethod;
  rateLimit: number;
  timeoutMs: number;
  retryPolicy: RetryPolicy;
}>;

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export type AuthMethod = 'none' | 'api_key' | 'basic' | 'oauth2' | 'jwt' | 'mTLS' | 'saml';

export type RetryPolicy = Readonly<{
  maxRetries: number;
  backoffMs: number;
  backoffMultiplier: number;
  maxBackoffMs: number;
  retryableStatuses: readonly number[];
}>;

export type IntegrationSecurity = Readonly<{
  encryptionInTransit: boolean;
  encryptionAtRest: boolean;
  authentication: AuthMethod;
  authorization: string;
  auditEnabled: boolean;
  complianceStandards: readonly string[];
}>;

export type ApiCandidate = Readonly<{
  candidateId: string;
  name: string;
  version: string;
  endpoints: readonly IntegrationEndpoint[];
  protocol: string;
  format: DataFormat;
  versioningStrategy: ApiVersioningStrategy;
  security: IntegrationSecurity;
}>;

export type ApiVersioningStrategy = 'uri' | 'header' | 'query' | 'media_type' | 'no_versioning';

export type EventContract = Readonly<{
  contractId: string;
  eventType: string;
  schema: string;
  producer: string;
  consumers: readonly string[];
  deliveryGuarantee: DeliveryGuarantee;
  ordering: OrderingRequirement;
  schemaEvolution: SchemaEvolutionStrategy;
  retentionDays: number;
}>;

export type DeliveryGuarantee = 'at_most_once' | 'at_least_once' | 'exactly_once';

export type OrderingRequirement = 'strict' | 'partition' | 'no_ordering';

export type SchemaEvolutionStrategy = 'forward' | 'backward' | 'full' | 'no_evolution';

export type MessageContract = Readonly<{
  contractId: string;
  queueName: string;
  messageType: string;
  schema: string;
  producer: string;
  consumers: readonly string[];
  idempotency: IdempotencyRequirement;
  deliveryGuarantee: DeliveryGuarantee;
  ordering: OrderingRequirement;
  maxMessageSizeKb: number;
}>;

export type IdempotencyRequirement = 'required' | 'supported' | 'not_required';

export type BatchIntegration = Readonly<{
  integrationId: string;
  name: string;
  source: string;
  target: string;
  frequency: BatchFrequency;
  batchSize: number;
  windowHours: number;
  errorHandling: ErrorHandlingStrategy;
}>;

export type BatchFrequency = 'hourly' | 'daily' | 'weekly' | 'monthly' | 'on_demand';

export type ErrorHandlingStrategy = 'skip' | 'retry' | 'dead_letter' | 'halt' | 'manual_review';

export type SyncIntegration = Readonly<{
  integrationId: string;
  name: string;
  source: string;
  target: string;
  timeoutMs: number;
  consistency: ConsistencyRequirement;
  errorHandling: ErrorHandlingStrategy;
}>;

export type AsyncIntegration = Readonly<{
  integrationId: string;
  name: string;
  source: string;
  target: string;
  messageBroker: string;
  deliveryGuarantee: DeliveryGuarantee;
  ordering: OrderingRequirement;
  idempotency: IdempotencyRequirement;
  errorHandling: ErrorHandlingStrategy;
}>;

export type IntegrationFailure = Readonly<{
  failureId: string;
  contractId: string;
  timestamp: string;
  errorType: IntegrationErrorType;
  message: string;
  severity: DataFailureSeverity;
  resolution: string;
}>;

export type IntegrationErrorType =
  | 'timeout' | 'authentication' | 'authorization' | 'rate_limit'
  | 'schema_mismatch' | 'network' | 'data_corruption' | 'unknown';

export type DataFailureSeverity = 'critical' | 'major' | 'minor' | 'warning';

export type OwnershipConflict = Readonly<{
  conflictId: string;
  domainId: string;
  dataEntity: string;
  parties: readonly string[];
  description: string;
  status: ConflictStatus;
  resolution?: string;
}>;

export type ConflictStatus = 'open' | 'in_discussion' | 'resolved' | 'escalated';

export type DataFlowValidation = Readonly<{
  validationId: string;
  domainId: string;
  checks: readonly DataFlowCheck[];
  overallStatus: DataValidationStatus;
  timestamp: string;
}>;

export type DataFlowCheck = Readonly<{
  checkId: string;
  name: string;
  status: DataValidationStatus;
  details: string;
}>;

export type DataValidationStatus = 'passed' | 'failed' | 'warning' | 'skipped';

const sanitizeSegment = (value: string): string => {
  const normalized = value.trim().toLowerCase().replace(/[^a-z0-9]+/gu, '.').replace(/^\.+|\.+$/gu, '');
  return normalized.length > 0 ? normalized : 'ref';
};

export const deterministicDataDomainId = (projectId: string, name: string): string =>
  `di.domain.${sanitizeSegment(projectId)}.${sanitizeSegment(name)}`;

export const deterministicDataStoreId = (projectId: string, name: string): string =>
  `di.store.${sanitizeSegment(projectId)}.${sanitizeSegment(name)}`;

export const deterministicIntegrationContractId = (projectId: string, name: string): string =>
  `di.contract.${sanitizeSegment(projectId)}.${sanitizeSegment(name)}`;

export const deterministicIntegrationFailureId = (projectId: string, index: number): string =>
  `di.failure.${sanitizeSegment(projectId)}.${index.toString().padStart(3, '0')}`;

export const deterministicOwnershipConflictId = (projectId: string, index: number): string =>
  `di.conflict.${sanitizeSegment(projectId)}.${index.toString().padStart(3, '0')}`;

export const deterministicDataFlowValidationId = (projectId: string, index: number): string =>
  `di.validation.${sanitizeSegment(projectId)}.${index.toString().padStart(3, '0')}`;
