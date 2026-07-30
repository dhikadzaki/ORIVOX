export const PRODUCT_OPERATIONS_SCHEMA_VERSION = '1.0';

export type ProductStatus = 'active' | 'deprecated' | 'retired';
export type ProductVersionStatus = 'planned' | 'active' | 'deprecated' | 'retired';
export type ServiceStatus = 'active' | 'degraded' | 'unhealthy' | 'retired';
export type EnvironmentType = 'development' | 'staging' | 'production' | 'dr';

export const PRODUCT_STATUSES = Object.freeze([
  'active', 'deprecated', 'retired',
] as const satisfies readonly ProductStatus[]);

export const PRODUCT_VERSION_STATUSES = Object.freeze([
  'planned', 'active', 'deprecated', 'retired',
] as const satisfies readonly ProductVersionStatus[]);

export const SERVICE_STATUSES = Object.freeze([
  'active', 'degraded', 'unhealthy', 'retired',
] as const satisfies readonly ServiceStatus[]);

export const ENVIRONMENT_TYPES = Object.freeze([
  'development', 'staging', 'production', 'dr',
] as const satisfies readonly EnvironmentType[]);

export const isProductStatus = (value: unknown): value is ProductStatus =>
  typeof value === 'string' && PRODUCT_STATUSES.includes(value as ProductStatus);

export const isProductVersionStatus = (value: unknown): value is ProductVersionStatus =>
  typeof value === 'string' && PRODUCT_VERSION_STATUSES.includes(value as ProductVersionStatus);

export const isServiceStatus = (value: unknown): value is ServiceStatus =>
  typeof value === 'string' && SERVICE_STATUSES.includes(value as ServiceStatus);

export const isEnvironmentType = (value: unknown): value is EnvironmentType =>
  typeof value === 'string' && ENVIRONMENT_TYPES.includes(value as EnvironmentType);

export type OperationsMetadataValue = string | number | boolean | null;
export type OperationsMetadata = Readonly<Record<string, OperationsMetadataValue>>;

export const createOperationsMetadata = (metadata: OperationsMetadata = Object.freeze({})): OperationsMetadata =>
  Object.freeze({ ...metadata });

export const isOperationsMetadata = (value: unknown): value is OperationsMetadata => {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  return Object.entries(value as Readonly<Record<string, unknown>>).every(([key, nested]) =>
    key.trim().length > 0 &&
    (nested === null ||
      typeof nested === 'string' ||
      typeof nested === 'boolean' ||
      (typeof nested === 'number' && Number.isFinite(nested))),
  );
};

export type ArchitectureProjectRef = Readonly<{
  projectId: string;
  blueprintId?: string;
}>;

export type EngineeringProjectRef = Readonly<{
  projectId: string;
  recentRunIds: readonly string[];
}>;

export type ReleaseRef = Readonly<{
  releaseId: string;
  version: string;
  deployedAt: string;
  environment: EnvironmentType;
}>;

export type Product = Readonly<{
  schemaVersion: typeof PRODUCT_OPERATIONS_SCHEMA_VERSION;
  productId: string;
  name: string;
  description: string;
  status: ProductStatus;
  version: number;
  createdAt: string;
  updatedAt: string;
  metadata: OperationsMetadata;
}>;

export type ProductVersion = Readonly<{
  schemaVersion: typeof PRODUCT_OPERATIONS_SCHEMA_VERSION;
  versionId: string;
  productId: string;
  semver: string;
  status: ProductVersionStatus;
  releaseRefs: readonly ReleaseRef[];
  architectureProjectRefs: readonly ArchitectureProjectRef[];
  engineeringProjectRefs: readonly EngineeringProjectRef[];
  changelogSummary: string;
  createdAt: string;
  updatedAt: string;
  releasedAt?: string;
  metadata: OperationsMetadata;
}>;

export type Service = Readonly<{
  schemaVersion: typeof PRODUCT_OPERATIONS_SCHEMA_VERSION;
  serviceId: string;
  productId: string;
  name: string;
  description: string;
  status: ServiceStatus;
  version: number;
  environment: EnvironmentType;
  ownerTeam: string;
  dependencies: readonly string[];
  releaseRefs: readonly ReleaseRef[];
  createdAt: string;
  updatedAt: string;
  metadata: OperationsMetadata;
}>;

export type Environment = Readonly<{
  schemaVersion: typeof PRODUCT_OPERATIONS_SCHEMA_VERSION;
  environmentId: string;
  name: string;
  type: EnvironmentType;
  serviceIds: readonly string[];
  tenantScope: string;
  isProduction: boolean;
  createdAt: string;
  metadata: OperationsMetadata;
}>;

export type OperationalContext = Readonly<{
  productId: string;
  serviceId?: string;
  environmentId?: string;
  tenantScope: string;
  timestamp: string;
  metadata: OperationsMetadata;
}>;

export type ProductOperationsError = Readonly<{
  code: string;
  message: string;
  retryable: boolean;
  severity: 'error' | 'critical';
  metadata: OperationsMetadata;
}>;

export type ProductOperationsWarning = Readonly<{
  code: string;
  message: string;
  severity: 'info' | 'warning';
  metadata: OperationsMetadata;
}>;

export type ProductOperationsResult<TValue = Product> = Readonly<{
  ok: boolean;
  value?: TValue;
  values: readonly TValue[];
  warnings: readonly ProductOperationsWarning[];
  errors: readonly ProductOperationsError[];
  metadata: OperationsMetadata;
}>;

export const createProductOperationsError = (
  code: string,
  message: string,
  metadata: OperationsMetadata = Object.freeze({}),
  retryable = false,
): ProductOperationsError => Object.freeze({
  code,
  message,
  retryable,
  severity: 'error',
  metadata: createOperationsMetadata(metadata),
});

export const createProductOperationsWarning = (
  code: string,
  message: string,
  metadata: OperationsMetadata = Object.freeze({}),
): ProductOperationsWarning => Object.freeze({
  code,
  message,
  severity: 'warning',
  metadata: createOperationsMetadata(metadata),
});

const sanitizeSegment = (value: string): string => {
  const normalized = value.trim().toLowerCase().replace(/[^a-z0-9]+/gu, '.').replace(/^\.+|\.+$/gu, '');
  return normalized.length > 0 ? normalized : 'ref';
};

export const createProductId = (name: string): string =>
  `product.${sanitizeSegment(name)}`;

export const createServiceId = (productId: string, name: string): string =>
  `service.${sanitizeSegment(productId)}.${sanitizeSegment(name)}`;

export const createVersionId = (productId: string, semver: string): string =>
  `version.${sanitizeSegment(productId)}.${sanitizeSegment(semver)}`;

export const createEnvironmentId = (name: string): string =>
  `environment.${sanitizeSegment(name)}`;
