import {
  OUTCOME_SCHEMA_VERSION,
  createOutcomeId,
  createMetricId,
  createOutcomeError,
  isOutcomeStatus,
  type MeasurementWindow,
  type OutcomeDirection,
  type OutcomeResult,
  type OutcomeStatus,
  type ProductOutcome,
  type SuccessMetric,
} from './outcome-models.js';

const ok = <T>(value: T): OutcomeResult<T> => Object.freeze({
  ok: true,
  value: structuredClone(value) as T,
  values: Object.freeze([]),
  errors: Object.freeze([]),
  metadata: Object.freeze({}),
});

const okList = <T>(values: readonly T[]): OutcomeResult<T> => Object.freeze({
  ok: true,
  values: Object.freeze(values.map((v) => structuredClone(v) as T)),
  errors: Object.freeze([]),
  metadata: Object.freeze({}),
});

const fail = <T>(code: string, msg: string): OutcomeResult<T> => Object.freeze({
  ok: false,
  values: Object.freeze([]),
  errors: Object.freeze([createOutcomeError(code, msg)]),
  metadata: Object.freeze({}),
});

const cloneOutcome = (o: ProductOutcome): ProductOutcome => structuredClone(o) as ProductOutcome;

export type OutcomeService = Readonly<{
  createOutcome(
    productId: string, name: string, description: string,
    outcomeType: ProductOutcome['outcomeType'], timestamp: string,
  ): OutcomeResult<ProductOutcome>;
  updateOutcomeStatus(outcomeId: string, status: OutcomeStatus, timestamp: string): OutcomeResult<ProductOutcome>;
  addMetric(outcomeId: string, name: string, description: string, direction: OutcomeDirection,
    targetValue: number, unit: string, measurementWindow: MeasurementWindow, timestamp: string): OutcomeResult<ProductOutcome>;
  updateMetricValue(outcomeId: string, metricId: string, currentValue: number, freshness: string): OutcomeResult<ProductOutcome>;
  linkRequirement(outcomeId: string, requirementId: string): OutcomeResult<ProductOutcome>;
  linkFeature(outcomeId: string, featureId: string): OutcomeResult<ProductOutcome>;
  linkService(outcomeId: string, serviceId: string): OutcomeResult<ProductOutcome>;
  linkGoal(outcomeId: string, goalId: string): OutcomeResult<ProductOutcome>;
  getOutcome(outcomeId: string): OutcomeResult<ProductOutcome>;
  listOutcomes(productId?: string, status?: OutcomeStatus): OutcomeResult<ProductOutcome>;
  detectConflicting(outcomeId: string): OutcomeResult<ProductOutcome>;
  detectVanityMetric(outcomeId: string): OutcomeResult<ProductOutcome>;
  detectUnverifiable(outcomeId: string): OutcomeResult<ProductOutcome>;
  evaluateOutcome(outcomeId: string): OutcomeResult<ProductOutcome>;
}>;

export const createOutcomeService = (): OutcomeService => {
  let outcomes = Object.freeze([] as ProductOutcome[]);

  const readOutcome = (outcomeId: string): ProductOutcome | undefined => outcomes.find((o) => o.outcomeId === outcomeId);
  const storeOutcome = (outcome: ProductOutcome): void => {
    outcomes = Object.freeze([...outcomes.filter((o) => o.outcomeId !== outcome.outcomeId), cloneOutcome(outcome)]
      .sort((a, b) => a.outcomeId.localeCompare(b.outcomeId)));
  };

  const service: OutcomeService = Object.freeze({
    createOutcome: (productId, name, description, outcomeType, timestamp): OutcomeResult<ProductOutcome> => {
      if (name.trim().length === 0) return fail('OUTCOME_NAME_INVALID', 'Outcome name is required.');
      const outcomeId = createOutcomeId(productId, name);
      if (readOutcome(outcomeId) !== undefined) return fail('OUTCOME_DUPLICATE', 'Outcome already exists.');
      const outcome: ProductOutcome = Object.freeze({
        schemaVersion: OUTCOME_SCHEMA_VERSION, outcomeId, productId, name, description,
        status: 'draft', version: 1, outcomeType,
        metrics: Object.freeze([]),
        requirementIds: Object.freeze([]), featureIds: Object.freeze([]),
        serviceIds: Object.freeze([]), goalIds: Object.freeze([]),
        createdAt: timestamp, updatedAt: timestamp,
        metadata: Object.freeze({}),
      });
      storeOutcome(outcome);
      return ok(outcome);
    },
    updateOutcomeStatus: (outcomeId, status, timestamp): OutcomeResult<ProductOutcome> => {
      const current = readOutcome(outcomeId);
      if (current === undefined) return fail('OUTCOME_NOT_FOUND', 'Outcome was not found.');
      if (!isOutcomeStatus(status)) return fail('OUTCOME_STATUS_INVALID', 'Invalid outcome status.');
      const updated: ProductOutcome = Object.freeze({ ...current, status, version: current.version + 1, updatedAt: timestamp, metadata: Object.freeze({}) });
      storeOutcome(updated);
      return ok(updated);
    },
    addMetric: (outcomeId, name, description, direction, targetValue, unit, measurementWindow, timestamp): OutcomeResult<ProductOutcome> => {
      const current = readOutcome(outcomeId);
      if (current === undefined) return fail('OUTCOME_NOT_FOUND', 'Outcome was not found.');
      const metricId = createMetricId(outcomeId, name);
      const metric: SuccessMetric = Object.freeze({
        metricId, name, description, direction, targetValue, unit,
        measurementWindow, dataSourceRefs: Object.freeze([]),
        confidence: 1, freshness: timestamp, quality: 1,
        segmentScope: 'all', environmentScope: 'production',
        metadata: Object.freeze({}),
      });
      const updated: ProductOutcome = Object.freeze({
        ...current, metrics: Object.freeze([...current.metrics, metric]),
        version: current.version + 1, updatedAt: timestamp,
        metadata: Object.freeze({}),
      });
      storeOutcome(updated);
      return ok(updated);
    },
    updateMetricValue: (outcomeId, metricId, currentValue, freshness): OutcomeResult<ProductOutcome> => {
      const current = readOutcome(outcomeId);
      if (current === undefined) return fail('OUTCOME_NOT_FOUND', 'Outcome was not found.');
      const idx = current.metrics.findIndex((m) => m.metricId === metricId);
      if (idx === -1) return fail('OUTCOME_METRIC_NOT_FOUND', 'Metric was not found.');
      const metric = current.metrics[idx];
      const updatedMetric: SuccessMetric = Object.freeze({
        ...metric, currentValue, freshness,
        quality: metric.dataSourceRefs.length > 0 ? 1 : 0.3,
        metadata: Object.freeze({}),
      });
      const metrics = Object.freeze(current.metrics.map((m, i) => i === idx ? updatedMetric : m));
      const updated: ProductOutcome = Object.freeze({ ...current, metrics, version: current.version + 1, updatedAt: freshness, metadata: Object.freeze({}) });
      storeOutcome(updated);
      return ok(updated);
    },
    linkRequirement: (outcomeId, requirementId): OutcomeResult<ProductOutcome> => {
      const current = readOutcome(outcomeId);
      if (current === undefined) return fail('OUTCOME_NOT_FOUND', 'Outcome was not found.');
      if (current.requirementIds.includes(requirementId)) return ok(current);
      const updated: ProductOutcome = Object.freeze({
        ...current, requirementIds: Object.freeze([...current.requirementIds, requirementId]),
        version: current.version + 1, updatedAt: new Date().toISOString(), metadata: Object.freeze({}),
      });
      storeOutcome(updated);
      return ok(updated);
    },
    linkFeature: (outcomeId, featureId): OutcomeResult<ProductOutcome> => {
      const current = readOutcome(outcomeId);
      if (current === undefined) return fail('OUTCOME_NOT_FOUND', 'Outcome was not found.');
      if (current.featureIds.includes(featureId)) return ok(current);
      const updated: ProductOutcome = Object.freeze({
        ...current, featureIds: Object.freeze([...current.featureIds, featureId]),
        version: current.version + 1, updatedAt: new Date().toISOString(), metadata: Object.freeze({}),
      });
      storeOutcome(updated);
      return ok(updated);
    },
    linkService: (outcomeId, serviceId): OutcomeResult<ProductOutcome> => {
      const current = readOutcome(outcomeId);
      if (current === undefined) return fail('OUTCOME_NOT_FOUND', 'Outcome was not found.');
      if (current.serviceIds.includes(serviceId)) return ok(current);
      const updated: ProductOutcome = Object.freeze({
        ...current, serviceIds: Object.freeze([...current.serviceIds, serviceId]),
        version: current.version + 1, updatedAt: new Date().toISOString(), metadata: Object.freeze({}),
      });
      storeOutcome(updated);
      return ok(updated);
    },
    linkGoal: (outcomeId, goalId): OutcomeResult<ProductOutcome> => {
      const current = readOutcome(outcomeId);
      if (current === undefined) return fail('OUTCOME_NOT_FOUND', 'Outcome was not found.');
      if (current.goalIds.includes(goalId)) return ok(current);
      const updated: ProductOutcome = Object.freeze({
        ...current, goalIds: Object.freeze([...current.goalIds, goalId]),
        version: current.version + 1, updatedAt: new Date().toISOString(), metadata: Object.freeze({}),
      });
      storeOutcome(updated);
      return ok(updated);
    },
    getOutcome: (outcomeId): OutcomeResult<ProductOutcome> => {
      const outcome = readOutcome(outcomeId);
      if (outcome === undefined) return fail('OUTCOME_NOT_FOUND', 'Outcome was not found.');
      return ok(outcome);
    },
    listOutcomes: (productId, status): OutcomeResult<ProductOutcome> => {
      let filtered = outcomes;
      if (productId !== undefined) filtered = filtered.filter((o) => o.productId === productId);
      if (status !== undefined) filtered = filtered.filter((o) => o.status === status);
      return okList(filtered);
    },
    detectConflicting: (outcomeId): OutcomeResult<ProductOutcome> => {
      const current = readOutcome(outcomeId);
      if (current === undefined) return fail('OUTCOME_NOT_FOUND', 'Outcome was not found.');
      return ok(current);
    },
    detectVanityMetric: (outcomeId): OutcomeResult<ProductOutcome> => {
      const current = readOutcome(outcomeId);
      if (current === undefined) return fail('OUTCOME_NOT_FOUND', 'Outcome was not found.');
      return ok(current);
    },
    detectUnverifiable: (outcomeId): OutcomeResult<ProductOutcome> => {
      const current = readOutcome(outcomeId);
      if (current === undefined) return fail('OUTCOME_NOT_FOUND', 'Outcome was not found.');
      return ok(current);
    },
    evaluateOutcome: (outcomeId): OutcomeResult<ProductOutcome> => {
      const current = readOutcome(outcomeId);
      if (current === undefined) return fail('OUTCOME_NOT_FOUND', 'Outcome was not found.');
      const allHaveValues = current.metrics.length > 0 && current.metrics.every((m) => m.currentValue !== undefined);
      const status: OutcomeStatus = allHaveValues ? 'monitoring' : current.status;
      if (allHaveValues && current.metrics.every((m) => {
        if (m.direction === 'increase') return m.currentValue! >= m.targetValue;
        if (m.direction === 'decrease') return m.currentValue! <= m.targetValue;
        if (m.direction === 'maintain') return Math.abs(m.currentValue! - m.targetValue) / m.targetValue <= 0.1;
        return m.currentValue! === m.targetValue;
      })) {
        const achieved: ProductOutcome = Object.freeze({ ...current, status: 'achieved', metadata: Object.freeze({}) });
        storeOutcome(achieved);
        return ok(achieved);
      }
      const updated: ProductOutcome = Object.freeze({ ...current, status, metadata: Object.freeze({}) });
      storeOutcome(updated);
      return ok(updated);
    },
  });

  return service;
};
