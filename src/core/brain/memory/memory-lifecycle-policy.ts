import {
  createMemoryMetadata,
  type MemoryMetadata,
  type MemorySensitivity,
  type MemorySourceKind,
} from './memory-lifecycle-models.js';

export type MemoryLifecyclePolicy = Readonly<{
  policyId: string;
  minimumConfidenceForActive: number;
  allowedPersistenceSensitivities: readonly MemorySensitivity[];
  allowedSourceKinds: readonly MemorySourceKind[];
  maximumActiveRecords: number;
  defaultContextAllowedSensitivities: readonly MemorySensitivity[];
  metadata: MemoryMetadata;
}>;

export const DEFAULT_MEMORY_LIFECYCLE_POLICY: MemoryLifecyclePolicy = Object.freeze({
  policyId: 'memory.lifecycle.policy.default',
  minimumConfidenceForActive: 0.6,
  allowedPersistenceSensitivities: Object.freeze(['public', 'internal', 'sensitive'] as const satisfies readonly MemorySensitivity[]),
  allowedSourceKinds: Object.freeze(['user', 'system', 'model_candidate', 'session', 'durable_execution'] as const satisfies readonly MemorySourceKind[]),
  maximumActiveRecords: 1000,
  defaultContextAllowedSensitivities: Object.freeze(['public', 'internal'] as const satisfies readonly MemorySensitivity[]),
  metadata: createMemoryMetadata({ builtIn: true }),
});

const sensitivityOrder: Readonly<Record<MemorySensitivity, number>> = Object.freeze({
  public: 0,
  internal: 1,
  sensitive: 2,
  secret: 3,
});

export const memorySensitivityOrderOf = (sensitivity: MemorySensitivity): number => sensitivityOrder[sensitivity];

export const memorySensitivityAtMost = (value: MemorySensitivity, maximum: MemorySensitivity): boolean =>
  memorySensitivityOrderOf(value) <= memorySensitivityOrderOf(maximum);

export const createMemoryLifecyclePolicy = (overrides: Partial<MemoryLifecyclePolicy> = Object.freeze({})): MemoryLifecyclePolicy => Object.freeze({
  ...DEFAULT_MEMORY_LIFECYCLE_POLICY,
  ...overrides,
  allowedPersistenceSensitivities: Object.freeze([...(overrides.allowedPersistenceSensitivities ?? DEFAULT_MEMORY_LIFECYCLE_POLICY.allowedPersistenceSensitivities)]),
  allowedSourceKinds: Object.freeze([...(overrides.allowedSourceKinds ?? DEFAULT_MEMORY_LIFECYCLE_POLICY.allowedSourceKinds)]),
  defaultContextAllowedSensitivities: Object.freeze([...(overrides.defaultContextAllowedSensitivities ?? DEFAULT_MEMORY_LIFECYCLE_POLICY.defaultContextAllowedSensitivities)]),
  metadata: createMemoryMetadata(overrides.metadata ?? DEFAULT_MEMORY_LIFECYCLE_POLICY.metadata),
});
