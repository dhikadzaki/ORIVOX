import {
  TELEMETRY_SCHEMA_VERSION,
  TELEMETRY_TYPES,
  createTelemetrySourceId,
  createTelemetryRecordId,
  createTelemetryError,
  type TelemetryRecord,
  type TelemetryResult,
  type TelemetrySource,
  type TelemetryType,
} from './telemetry-models.js';

const ok = <T>(value: T): TelemetryResult<T> => Object.freeze({
  ok: true, value: structuredClone(value) as T,
  values: Object.freeze([]), errors: Object.freeze([]),
  metadata: Object.freeze({}),
});

const okList = <T>(values: readonly T[]): TelemetryResult<T> => Object.freeze({
  ok: true, values: Object.freeze(values.map((v) => structuredClone(v) as T)),
  errors: Object.freeze([]), metadata: Object.freeze({}),
});

const fail = <T>(code: string, msg: string): TelemetryResult<T> => Object.freeze({
  ok: false, values: Object.freeze([]),
  errors: Object.freeze([createTelemetryError(code, msg)]),
  metadata: Object.freeze({}),
});

export type TelemetryIngestionService = Readonly<{
  registerSource(name: string, sourceType: TelemetryType, capability: readonly string[], timestamp: string): TelemetryResult<TelemetrySource>;
  ingest(records: readonly TelemetryRecord[]): TelemetryResult<TelemetryRecord>;
  getSource(sourceId: string): TelemetryResult<TelemetrySource>;
  listSources(type?: TelemetryType): TelemetryResult<TelemetrySource>;
  getRecords(sourceId?: string, since?: string): TelemetryResult<TelemetryRecord>;
}>;

export const createTelemetryIngestionService = (): TelemetryIngestionService => {
  let sources = Object.freeze([] as TelemetrySource[]);
  let records = Object.freeze([] as TelemetryRecord[]);
  let seq = 0;

  const readSource = (sourceId: string): TelemetrySource | undefined => sources.find((s) => s.sourceId === sourceId);

  const service: TelemetryIngestionService = Object.freeze({
    registerSource: (name, sourceType, capability, timestamp): TelemetryResult<TelemetrySource> => {
      const sourceId = createTelemetrySourceId(name);
      if (readSource(sourceId) !== undefined) return fail('TELEMETRY_SOURCE_DUPLICATE', 'Source already exists.');
      if (!TELEMETRY_TYPES.includes(sourceType)) return fail('TELEMETRY_TYPE_INVALID', 'Invalid telemetry type.');
      const source: TelemetrySource = Object.freeze({
        sourceId, name, sourceType, status: 'active',
        capability: Object.freeze([...capability]),
        lastSeenAt: timestamp,
        metadata: Object.freeze({}),
      });
      sources = Object.freeze([...sources, structuredClone(source) as TelemetrySource].sort((a, b) => a.sourceId.localeCompare(b.sourceId)));
      return ok(source);
    },
    ingest: (inputRecords): TelemetryResult<TelemetryRecord> => {
      const ingested: TelemetryRecord[] = [];
      for (const input of inputRecords) {
        seq += 1;
        const record: TelemetryRecord = Object.freeze({
          schemaVersion: TELEMETRY_SCHEMA_VERSION,
          recordId: createTelemetryRecordId(input.sourceId, seq),
          sourceId: input.sourceId,
          type: input.type,
          normalizedTimestamp: input.normalizedTimestamp,
          serviceId: input.serviceId,
          environmentId: input.environmentId,
          tenantScope: input.tenantScope ?? 'default',
          releaseId: input.releaseId,
          correlationId: input.correlationId,
          samplingRate: input.samplingRate,
          quality: input.quality ?? 'medium',
          freshness: input.freshness ?? input.normalizedTimestamp,
          body: Object.freeze({ ...input.body }),
          metadata: Object.freeze({ ...input.metadata }),
        });
        ingested.push(record);
      }
      records = Object.freeze([...records, ...ingested]);
      return okList(ingested);
    },
    getSource: (sourceId): TelemetryResult<TelemetrySource> => {
      const source = readSource(sourceId);
      if (source === undefined) return fail('TELEMETRY_SOURCE_NOT_FOUND', 'Source was not found.');
      return ok(source);
    },
    listSources: (type): TelemetryResult<TelemetrySource> => {
      const filtered = type === undefined ? sources : sources.filter((s) => s.sourceType === type);
      return okList(filtered);
    },
    getRecords: (sourceId, since): TelemetryResult<TelemetryRecord> => {
      let filtered = records;
      if (sourceId !== undefined) filtered = filtered.filter((r) => r.sourceId === sourceId);
      if (since !== undefined) filtered = filtered.filter((r) => r.normalizedTimestamp >= since);
      return okList(filtered);
    },
  });

  return service;
};
