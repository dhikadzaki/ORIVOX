import type { ErrorBudget, HealthAssessment, HealthState, SLIDefinition, SLOTarget } from './health-models.js';

export type HealthResult<T = HealthAssessment> = Readonly<{
  ok: boolean;
  value?: T;
  values: readonly T[];
  errors: readonly { code: string; message: string }[];
}>;

const ok = <T>(value: T): HealthResult<T> => Object.freeze({
  ok: true, value: structuredClone(value) as T,
  values: Object.freeze([]), errors: Object.freeze([]),
});

const okList = <T>(values: readonly T[]): HealthResult<T> => Object.freeze({
  ok: true, values: Object.freeze(values.map((v) => structuredClone(v) as T)),
  errors: Object.freeze([]),
});

export type HealthService = Readonly<{
  defineSLI(sli: SLIDefinition): HealthResult<SLIDefinition>;
  defineSLO(slo: SLOTarget): HealthResult<SLOTarget>;
  assessHealth(serviceId: string, timestamp: string): HealthResult<HealthAssessment>;
  getErrorBudget(sloId: string): HealthResult<ErrorBudget>;
  listSLIs(serviceId: string): HealthResult<SLIDefinition>;
}>;

export const createHealthService = (): HealthService => {
  let slis = Object.freeze([] as SLIDefinition[]);
  let slos = Object.freeze([] as SLOTarget[]);

  const assess = (serviceId: string, timestamp: string): HealthAssessment => {
    const serviceSLIs = slis.filter((s) => s.serviceId === serviceId);
    const serviceSLOs = slos.filter((slo) => serviceSLIs.some((sli) => sli.sliId === slo.sliId));
    const violations = serviceSLOs.filter((slo) => slo.status === 'breached' || slo.status === 'warning').map((s) => s.sloId);
    const missing = serviceSLIs.filter((sli) => !slos.some((s) => s.sliId === sli.sliId)).map((s) => s.sliId);
    const state: HealthState = violations.length > 0 ? 'unhealthy' : missing.length > 0 ? 'degraded' : 'healthy';
    return Object.freeze({
      assessmentId: `health.${serviceId}.${Date.now()}`,
      serviceId, state,
      sloViolations: Object.freeze(violations),
      missingSLIs: Object.freeze(missing),
      evaluatedAt: timestamp,
      summary: violations.length > 0 ? 'SLO violations detected' : missing.length > 0 ? 'Missing SLI definitions' : 'All healthy',
      metadata: Object.freeze({}),
    });
  };

  const service: HealthService = Object.freeze({
    defineSLI: (sli): HealthResult<SLIDefinition> => {
      slis = Object.freeze([...slis, structuredClone(sli) as SLIDefinition]);
      return ok(sli);
    },
    defineSLO: (slo): HealthResult<SLOTarget> => {
      slos = Object.freeze([...slos, structuredClone(slo) as SLOTarget]);
      return ok(slo);
    },
    assessHealth: (serviceId, timestamp): HealthResult<HealthAssessment> => ok(assess(serviceId, timestamp)),
    getErrorBudget: (sloId): HealthResult<ErrorBudget> => {
      const slo = slos.find((s) => s.sloId === sloId);
      if (slo === undefined) return okList([]);
      const budget: ErrorBudget = Object.freeze({
        budgetId: `budget.${sloId}`,
        sloId,
        totalBudget: 100,
        consumedBudget: slo.status === 'breached' ? 100 : slo.status === 'warning' ? 70 : 20,
        remainingBudget: slo.status === 'breached' ? 0 : slo.status === 'warning' ? 30 : 80,
        consumptionRate: slo.status === 'breached' ? 1 : slo.status === 'warning' ? 0.7 : 0.2,
        periodStart: '2026-01-01T00:00:00.000Z',
        periodEnd: '2026-02-01T00:00:00.000Z',
        metadata: Object.freeze({}),
      });
      return ok(budget);
    },
    listSLIs: (serviceId): HealthResult<SLIDefinition> => okList(slis.filter((s) => s.serviceId === serviceId)),
  });

  return service;
};
