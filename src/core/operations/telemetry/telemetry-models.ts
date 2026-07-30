export const TELEMETRY_SCHEMA_VERSION = '1.0';

export type TelemetryType = 'metric' | 'log' | 'trace' | 'event' | 'health' | 'deployment' | 'security' | 'cost' | 'usage' | 'feedback';
export type TelemetrySourceStatus = 'active' | 'degraded' | 'unreachable' | 'quarantined';
export type TelemetryQuality = 'high' | 'medium' | 'low' | 'untrusted';

export const TELEMETRY_TYPES = Object.freeze([
  'metric', 'log', 'trace', 'event', 'health', 'deployment', 'security', 'cost', 'usage', 'feedback',
] as const satisfies readonly TelemetryType[]);

export type TelemetryMetadataValue = string | number | boolean | null;
export type TelemetryMetadata = Readonly<Record<string, TelemetryMetadataValue>>;

export type TelemetrySource = Readonly<{
  sourceId: string;
  name: string;
  sourceType: TelemetryType;
  status: TelemetrySourceStatus;
  capability: readonly string[];
  serviceId?: string;
  environmentId?: string;
  lastSeenAt: string;
  metadata: TelemetryMetadata;
}>;

export type TelemetryRecord = Readonly<{
  schemaVersion: typeof TELEMETRY_SCHEMA_VERSION;
  recordId: string;
  sourceId: string;
  type: TelemetryType;
  normalizedTimestamp: string;
  serviceId?: string;
  environmentId?: string;
  tenantScope: string;
  releaseId?: string;
  correlationId?: string;
  samplingRate?: number;
  quality: TelemetryQuality;
  freshness: string;
  body: TelemetryMetadata;
  metadata: TelemetryMetadata;
}>;

export type TelemetryAdapterPort = Readonly<{
  sourceId: string;
  poll(): Promise<readonly TelemetryRecord[]>;
  health(): TelemetrySourceStatus;
}>;

export type TelemetryError = Readonly<{
  code: string;
  message: string;
  metadata: TelemetryMetadata;
}>;

export type TelemetryResult<TValue = TelemetryRecord> = Readonly<{
  ok: boolean;
  value?: TValue;
  values: readonly TValue[];
  errors: readonly TelemetryError[];
  metadata: TelemetryMetadata;
}>;

export const createTelemetryError = (code: string, message: string): TelemetryError =>
  Object.freeze({ code, message, metadata: Object.freeze({}) });

export const createTelemetrySourceId = (name: string): string => {
  const normalized = name.trim().toLowerCase().replace(/[^a-z0-9]+/gu, '.');
  return `telemetry.source.${normalized}`;
};

export const createTelemetryRecordId = (sourceId: string, seq: number): string =>
  `${sourceId}.${seq.toString().padStart(8, '0')}`;
