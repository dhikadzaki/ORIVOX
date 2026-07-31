import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createTelemetryIngestionService, TELEMETRY_SCHEMA_VERSION } from '../../../src/core/operations/index.js';

const T0 = '2026-01-01T00:00:00.000Z';

describe('Telemetry Ingestion & Normalization (4.6C)', () => {
  it('registers telemetry sources and ingests records', () => {
    const svc = createTelemetryIngestionService();

    const source = svc.registerSource('prometheus-metrics', 'metric', ['prometheus'], T0);
    assert.equal(source.ok, true);
    assert.equal(source.value?.sourceId.startsWith('telemetry.source.'), true);

    const dup = svc.registerSource('prometheus-metrics', 'metric', ['prometheus'], T0);
    assert.equal(dup.ok, false);

    const ingested = svc.ingest([{
      schemaVersion: TELEMETRY_SCHEMA_VERSION,
      recordId: 'placeholder',
      sourceId: source.value!.sourceId,
      type: 'metric',
      normalizedTimestamp: T0,
      tenantScope: 'default',
      quality: 'high',
      freshness: T0,
      body: { cpu_usage: 75 },
      metadata: {},
    }]);
    assert.equal(ingested.ok, true);

    const records = svc.getRecords(source.value!.sourceId);
    assert.equal(records.values.length, 1);

    const sources = svc.listSources('metric');
    assert.equal(sources.values.length, 1);
  });
});
