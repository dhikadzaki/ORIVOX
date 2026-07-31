import {
  createCompatibilityError,
  createCompatibilityMetadata,
  type CompatibilityError,
  type CompatibilityMetadata,
  type CompatibilityResult,
  type MigrationStep,
} from './compatibility-models.js';
import { DEFAULT_MIGRATION_STEPS } from './compatibility-policy.js';
import { validateMigrationStep } from './compatibility-validation.js';

export type CompatibilityMigrationRegistry = Readonly<{
  register(step: MigrationStep): CompatibilityResult<MigrationStep>;
  get(migrationId: string): MigrationStep | undefined;
  list(): readonly MigrationStep[];
  findPath(domain: MigrationStep['domain'], fromVersion: string, toVersion: string, maxSteps?: number): readonly MigrationStep[];
}>;

const cloneStep = (step: MigrationStep): MigrationStep => structuredClone(step) as MigrationStep;

const result = <TValue>(details: Partial<CompatibilityResult<TValue>> = Object.freeze({})): CompatibilityResult<TValue> => Object.freeze({
  ok: details.ok ?? (details.errors === undefined || details.errors.length === 0),
  ...(details.value === undefined ? {} : { value: details.value }),
  values: Object.freeze([...(details.values ?? [])]),
  warnings: Object.freeze([...(details.warnings ?? [])]),
  errors: Object.freeze([...(details.errors ?? [])]),
  auditEvents: Object.freeze([...(details.auditEvents ?? [])]),
  metadata: createCompatibilityMetadata(details.metadata),
});

const sortSteps = (steps: readonly MigrationStep[]): readonly MigrationStep[] =>
  Object.freeze([...steps].sort((left, right) => left.domain.localeCompare(right.domain) || left.fromVersion.localeCompare(right.fromVersion) || left.toVersion.localeCompare(right.toVersion) || left.migrationId.localeCompare(right.migrationId)));

const duplicateErrors = (steps: readonly MigrationStep[], step: MigrationStep): readonly CompatibilityError[] => {
  if (steps.some((existing) => existing.migrationId === step.migrationId)) return Object.freeze([createCompatibilityError('MIGRATION_DUPLICATE_ID', 'Migration step id already exists.')]);
  if (steps.some((existing) => existing.domain === step.domain && existing.fromVersion === step.fromVersion && existing.toVersion === step.toVersion)) return Object.freeze([createCompatibilityError('MIGRATION_DUPLICATE_EDGE', 'Migration edge already exists for this domain and version pair.')]);
  return Object.freeze([]);
};

export const createCompatibilityMigrationRegistry = (
  initialSteps: readonly MigrationStep[] = DEFAULT_MIGRATION_STEPS,
): CompatibilityMigrationRegistry => {
  let steps = sortSteps(initialSteps.map(cloneStep));
  return Object.freeze({
    register: (step): CompatibilityResult<MigrationStep> => {
      const validation = validateMigrationStep(step);
      if (!validation.valid) return result({ ok: false, values: steps.map(cloneStep), errors: validation.errors });
      const errors = duplicateErrors(steps, step);
      if (errors.length > 0) return result({ ok: false, values: steps.map(cloneStep), errors });
      steps = sortSteps([...steps, cloneStep(step)]);
      return result({ value: cloneStep(step), values: steps.map(cloneStep) });
    },
    get: (migrationId): MigrationStep | undefined => {
      const step = steps.find((candidate) => candidate.migrationId === migrationId);
      return step === undefined ? undefined : cloneStep(step);
    },
    list: (): readonly MigrationStep[] => Object.freeze(steps.map(cloneStep)),
    findPath: (domain, fromVersion, toVersion, maxSteps = 8): readonly MigrationStep[] => {
      if (fromVersion === toVersion) return Object.freeze([]);
      const domainSteps = steps.filter((step) => step.domain === domain);
      const queue: Array<{ version: string; path: readonly MigrationStep[] }> = [{ version: fromVersion, path: Object.freeze([]) }];
      const visited = new Set<string>([fromVersion]);
      while (queue.length > 0) {
        const current = queue.shift();
        if (current === undefined || current.path.length >= maxSteps) continue;
        for (const step of domainSteps.filter((candidate) => candidate.fromVersion === current.version)) {
          const nextPath = Object.freeze([...current.path, step]);
          if (step.toVersion === toVersion) return Object.freeze(nextPath.map(cloneStep));
          if (!visited.has(step.toVersion)) {
            visited.add(step.toVersion);
            queue.push({ version: step.toVersion, path: nextPath });
          }
        }
      }
      return Object.freeze([]);
    },
  });
};

export type CompatibilityMigrationRegistrySnapshot = Readonly<{
  steps: readonly MigrationStep[];
  metadata: CompatibilityMetadata;
}>;

export const snapshotCompatibilityMigrationRegistry = (registry: CompatibilityMigrationRegistry): CompatibilityMigrationRegistrySnapshot => Object.freeze({
  steps: registry.list(),
  metadata: createCompatibilityMetadata({ stepCount: registry.list().length }),
});
