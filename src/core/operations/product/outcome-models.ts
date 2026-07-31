import type { OperationsMetadata } from './product-models.js';

export const OUTCOME_SCHEMA_VERSION = '1.0';

export type OutcomeDirection = 'increase' | 'decrease' | 'maintain' | 'achieve';
export type OutcomeStatus = 'draft' | 'active' | 'monitoring' | 'achieved' | 'missed' | 'abandoned';
export type MeasurementWindow = 'daily' | 'weekly' | 'monthly' | 'quarterly';

export const OUTCOME_DIRECTIONS = Object.freeze([
  'increase', 'decrease', 'maintain', 'achieve',
] as const satisfies readonly OutcomeDirection[]);

export const OUTCOME_STATUSES = Object.freeze([
  'draft', 'active', 'monitoring', 'achieved', 'missed', 'abandoned',
] as const satisfies readonly OutcomeStatus[]);

export const MEASUREMENT_WINDOWS = Object.freeze([
  'daily', 'weekly', 'monthly', 'quarterly',
] as const satisfies readonly MeasurementWindow[]);

export const isOutcomeStatus = (value: unknown): value is OutcomeStatus =>
  typeof value === 'string' && OUTCOME_STATUSES.includes(value as OutcomeStatus);

export const isMeasurementWindow = (value: unknown): value is MeasurementWindow =>
  typeof value === 'string' && MEASUREMENT_WINDOWS.includes(value as MeasurementWindow);

export type DataSourceRef = Readonly<{
  sourceType: 'telemetry' | 'feedback' | 'manual' | 'external';
  sourceId: string;
}>;

export type SuccessMetric = Readonly<{
  metricId: string;
  name: string;
  description: string;
  direction: OutcomeDirection;
  targetValue: number;
  baselineValue?: number;
  currentValue?: number;
  unit: string;
  measurementWindow: MeasurementWindow;
  dataSourceRefs: readonly DataSourceRef[];
  confidence: number;
  freshness: string;
  quality: number;
  segmentScope: string;
  environmentScope: string;
  metadata: OperationsMetadata;
}>;

export type ProductOutcome = Readonly<{
  schemaVersion: typeof OUTCOME_SCHEMA_VERSION;
  outcomeId: string;
  productId: string;
  name: string;
  description: string;
  status: OutcomeStatus;
  version: number;
  outcomeType: 'business' | 'product' | 'technical' | 'user_experience';
  metrics: readonly SuccessMetric[];
  requirementIds: readonly string[];
  featureIds: readonly string[];
  serviceIds: readonly string[];
  goalIds: readonly string[];
  versionId?: string;
  createdAt: string;
  updatedAt: string;
  metadata: OperationsMetadata;
}>;

export type OutcomeConflictingDetection = Readonly<{
  outcomeA: string;
  outcomeB: string;
  conflictingMetricIds: readonly string[];
  reason: string;
}>;

export type OutcomeError = Readonly<{
  code: string;
  message: string;
  metadata: OperationsMetadata;
}>;

export type OutcomeResult<TValue = ProductOutcome> = Readonly<{
  ok: boolean;
  value?: TValue;
  values: readonly TValue[];
  errors: readonly OutcomeError[];
  metadata: OperationsMetadata;
}>;

export const createOutcomeError = (
  code: string,
  message: string,
): OutcomeError => Object.freeze({ code, message, metadata: Object.freeze({}) });

const sanitizeSegment = (value: string): string => {
  const normalized = value.trim().toLowerCase().replace(/[^a-z0-9]+/gu, '.').replace(/^\.+|\.+$/gu, '');
  return normalized.length > 0 ? normalized : 'outcome';
};

export const createOutcomeId = (productId: string, name: string): string =>
  `outcome.${sanitizeSegment(productId)}.${sanitizeSegment(name)}`;

export const createMetricId = (outcomeId: string, name: string): string =>
  `metric.${sanitizeSegment(outcomeId)}.${sanitizeSegment(name)}`;
