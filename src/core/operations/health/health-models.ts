export const HEALTH_SCHEMA_VERSION = '1.0';

export type SLIDimension = 'availability' | 'latency' | 'correctness' | 'freshness' | 'durability' | 'throughput';
export type SLOStatus = 'compliant' | 'warning' | 'breached' | 'insufficient_data';

export type SLIDefinition = Readonly<{
  sliId: string;
  serviceId: string;
  dimension: SLIDimension;
  name: string;
  measurementWindow: string;
  numerator: string;
  denominator: string;
  metadata: Record<string, string | number | boolean | null>;
}>;

export type SLOTarget = Readonly<{
  sloId: string;
  sliId: string;
  targetValue: number;
  window: string;
  burnRate?: number;
  status: SLOStatus;
  metadata: Record<string, string | number | boolean | null>;
}>;

export type ErrorBudget = Readonly<{
  budgetId: string;
  sloId: string;
  totalBudget: number;
  consumedBudget: number;
  remainingBudget: number;
  consumptionRate: number;
  periodStart: string;
  periodEnd: string;
  metadata: Record<string, string | number | boolean | null>;
}>;

export type HealthState = 'healthy' | 'degraded' | 'unhealthy' | 'unknown';

export type HealthAssessment = Readonly<{
  assessmentId: string;
  serviceId: string;
  state: HealthState;
  sloViolations: readonly string[];
  missingSLIs: readonly string[];
  evaluatedAt: string;
  summary: string;
  metadata: Record<string, string | number | boolean | null>;
}>;
