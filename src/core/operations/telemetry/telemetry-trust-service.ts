import { createTelemetryError, type TelemetryRecord, type TelemetryResult } from './telemetry-models.js';

export type TrustScore = {
  completeness: number;
  freshness: number;
  consistency: number;
  overall: number;
};

export type TrustAssessment = {
  sourceId: string;
  trustScore: TrustScore;
  missingSignals: readonly string[];
  duplicateSignals: readonly string[];
  timestampSkew: readonly string[];
  sourceOutages: readonly string[];
  highCardinality: readonly string[];
  schemaDrift: readonly string[];
  unitMismatch: readonly string[];
  suspiciousValues: readonly string[];
  trusted: boolean;
  assessedAt: string;
};

const okResult = <T>(value: T): TelemetryResult<T> => Object.freeze({
  ok: true, value: structuredClone(value) as T,
  values: Object.freeze([]), errors: Object.freeze([]),
  metadata: Object.freeze({}),
});

const failResult = <T>(code: string, msg: string): TelemetryResult<T> => Object.freeze({
  ok: false, values: Object.freeze([]),
  errors: Object.freeze([createTelemetryError(code, msg)]),
  metadata: Object.freeze({}),
});

export type TelemetryTrustService = Readonly<{
  assessSource(sourceId: string, records: readonly TelemetryRecord[], timestamp: string): TelemetryResult<TrustAssessment>;
  calculateTrustScore(records: readonly TelemetryRecord[]): TrustScore;
  detectAnomalies(records: readonly TelemetryRecord[]): TrustAssessment['missingSignals'];
  quarantineSource(sourceId: string): TelemetryResult<string>;
}>;

export const createTelemetryTrustService = (): TelemetryTrustService => {
  let quarantinedSources = Object.freeze([] as string[]);

  const calculateScore = (records: readonly TelemetryRecord[]): TrustScore => {
    if (records.length === 0) return { completeness: 0, freshness: 0, consistency: 0, overall: 0 };
    const withQuality = records.filter((r) => r.quality === 'high' || r.quality === 'medium');
    const completeness = Math.round((withQuality.length / records.length) * 100);
    const now = Date.now();
    const fresh = records.filter((r) => now - Date.parse(r.freshness) < 300_000);
    const freshness = Math.round((fresh.length / records.length) * 100);
    const consistent = records.filter((r) => {
      if (r.body === undefined) return false;
      const numericValues = Object.values(r.body).filter((v) => typeof v === 'number');
      if (numericValues.length === 0) return true;
      return numericValues.every((v) => Number.isFinite(v));
    });
    const consistency = Math.round((consistent.length / records.length) * 100);
    const overall = Math.round((completeness + freshness + consistency) / 3);
    return { completeness, freshness, consistency, overall };
  };

  const service: TelemetryTrustService = Object.freeze({
    assessSource: (sourceId, records, timestamp): TelemetryResult<TrustAssessment> => {
      if (sourceId.trim().length === 0) return failResult('TRUST_SOURCE_INVALID', 'Source ID is required.');
      const score = calculateScore(records);
      const missingSignals = records.filter((r) => r.body === undefined || Object.keys(r.body).length === 0).map((r) => r.recordId);
      const dupeIds = records.map((r) => r.recordId);
      const duplicateSignals = dupeIds.length !== new Set(dupeIds).size ? ['duplicate record IDs detected'] : [];
      const timestampSkew = records
        .filter((r) => Math.abs(Date.now() - Date.parse(r.normalizedTimestamp)) > 86_400_000)
        .map((r) => r.recordId);
      const suspiciousValues = records
        .filter((r) => {
          if (r.body === undefined) return false;
          return Object.values(r.body).some((v) => typeof v === 'number' && !Number.isFinite(v));
        })
        .map((r) => r.recordId);

      const assessment: TrustAssessment = Object.freeze({
        sourceId, trustScore: score,
        missingSignals: Object.freeze(missingSignals),
        duplicateSignals: Object.freeze(duplicateSignals),
        timestampSkew: Object.freeze(timestampSkew),
        sourceOutages: Object.freeze([]),
        highCardinality: Object.freeze([]),
        schemaDrift: Object.freeze([]),
        unitMismatch: Object.freeze([]),
        suspiciousValues: Object.freeze(suspiciousValues),
        trusted: score.overall >= 50 && missingSignals.length === 0,
        assessedAt: timestamp,
      });
      return okResult(assessment);
    },
    calculateTrustScore: calculateScore,
    detectAnomalies: (records): readonly string[] =>
      Object.freeze(records.filter((r) => r.quality === 'low' || r.quality === 'untrusted').map((r) => r.recordId)),
    quarantineSource: (sourceId): TelemetryResult<string> => {
      if (quarantinedSources.includes(sourceId)) return failResult('SOURCE_ALREADY_QUARANTINED', 'Source is already quarantined.');
      quarantinedSources = Object.freeze([...quarantinedSources, sourceId]);
      return okResult(sourceId);
    },
  });

  return service;
};
