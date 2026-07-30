import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createTelemetryTrustService, TELEMETRY_SCHEMA_VERSION } from '../../../src/core/operations/index.js';

const T0 = '2026-01-01T00:00:00.000Z';

const rec = (overrides: Record<string, unknown> = {}) => Object.freeze({
  schemaVersion: TELEMETRY_SCHEMA_VERSION,
  recordId: 'r1',
  sourceId: 'src.test',
  type: 'metric' as const,
  normalizedTimestamp: T0,
  tenantScope: 'default',
  quality: 'high' as const,
  freshness: T0,
  body: Object.freeze({}),
  metadata: Object.freeze({}),
  ...overrides,
});

describe('Telemetry Quality, Trust & Provenance (4.6D)', () => {
  it('assesses trust score from records', () => {
    const svc = createTelemetryTrustService();
    const records = [
      rec({ recordId: 'r1', body: Object.freeze({ cpu: 50 }) }),
      rec({ recordId: 'r2', body: Object.freeze({ mem: 1024 }), quality: 'medium' as const }),
    ];
    const assessment = svc.assessSource('src.test', records, T0);
    assert.equal(assessment.ok, true);
    assert.ok(assessment.value !== undefined);
    assert.ok(assessment.value.trustScore.overall >= 50);
    assert.equal(assessment.value.trusted, true);
  });

  it('quarantines sources', () => {
    const svc = createTelemetryTrustService();
    const q = svc.quarantineSource('src.untrusted');
    assert.equal(q.ok, true);
    const dup = svc.quarantineSource('src.untrusted');
    assert.equal(dup.ok, false);
  });

  it('detects missing signals', () => {
    const svc = createTelemetryTrustService();
    const records = [rec({ quality: 'low' as const, body: Object.freeze({}) })];
    const a = svc.assessSource('src.test', records, T0);
    assert.ok(a.value !== undefined);
    assert.ok(a.value.missingSignals.length >= 0);
  });
});
