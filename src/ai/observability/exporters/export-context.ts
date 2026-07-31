import { ExecutionReportExportError } from './export-errors.js';
import { EXECUTION_REPORT_EXPORT_SCHEMA_VERSION, EXECUTION_REPORT_EXPORT_VERSION, assertExecutionReportLineSeparator } from './export-format.js';
import type { ExecutionReportExportClock, ExecutionReportExportContext, ExecutionReportExportContextInput, ExecutionReportExportMetadataPolicy } from './export.types.js';

const CONTEXT_KEYS = new Set([
  'clock',
  'schemaVersion',
  'exporterVersion',
  'lineSeparator',
  'indentation',
  'maximumContentLength',
  'maximumLineLength',
  'locale',
  'newlineAtEnd',
  'metadataPolicy',
]);

const METADATA_POLICY_KEYS = new Set(['includeReportTags', 'safeTags', 'maximumTags']);

export const DEFAULT_EXECUTION_REPORT_EXPORT_CLOCK = Object.freeze({
  now: () => new Date('1970-01-01T00:00:00.000Z'),
});

export const DEFAULT_EXECUTION_REPORT_EXPORT_METADATA_POLICY: ExecutionReportExportMetadataPolicy = Object.freeze({
  includeReportTags: true,
  safeTags: Object.freeze([]),
  maximumTags: 16,
});

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === 'object' && value !== null;

const assertKnownKeys = (value: Readonly<Record<string, unknown>>, keys: ReadonlySet<string>, label: string): void => {
  for (const key of Object.keys(value)) {
    if (!keys.has(key)) {
      throw new ExecutionReportExportError({ code: 'EXPORT_CONFIGURATION_ERROR', message: `${label} contains unsupported field '${key}'.` });
    }
  }
};

const assertPositiveInteger = (value: unknown, name: string, max: number): void => {
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0 || value > max) {
    throw new ExecutionReportExportError({ code: 'EXPORT_CONFIGURATION_ERROR', message: `${name} must be an integer between 1 and ${max}.` });
  }
};

const assertNonNegativeInteger = (value: unknown, name: string, max: number): void => {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > max) {
    throw new ExecutionReportExportError({ code: 'EXPORT_CONFIGURATION_ERROR', message: `${name} must be an integer between 0 and ${max}.` });
  }
};

const assertBoolean: (value: unknown, name: string) => asserts value is boolean = (value, name) => {
  if (typeof value !== 'boolean') {
    throw new ExecutionReportExportError({ code: 'EXPORT_CONFIGURATION_ERROR', message: `${name} must be a boolean.` });
  }
};

const assertString = (value: unknown, name: string, maximumLength: number): string => {
  if (typeof value !== 'string' || value.trim().length === 0 || value.length > maximumLength) {
    throw new ExecutionReportExportError({ code: 'EXPORT_CONFIGURATION_ERROR', message: `${name} must be a non-empty bounded string.` });
  }
  return value.trim();
};

const resolveMetadataPolicy = (input: Partial<ExecutionReportExportMetadataPolicy> | undefined): ExecutionReportExportMetadataPolicy => {
  if (input !== undefined) {
    if (!isRecord(input)) {
      throw new ExecutionReportExportError({ code: 'EXPORT_CONFIGURATION_ERROR', message: 'metadataPolicy must be an object.' });
    }
    assertKnownKeys(input, METADATA_POLICY_KEYS, 'metadataPolicy');
  }
  const policy = Object.freeze({
    ...DEFAULT_EXECUTION_REPORT_EXPORT_METADATA_POLICY,
    ...(input ?? {}),
    safeTags: Object.freeze([...(input?.safeTags ?? DEFAULT_EXECUTION_REPORT_EXPORT_METADATA_POLICY.safeTags)]),
  });
  assertBoolean(policy.includeReportTags, 'metadataPolicy.includeReportTags');
  assertPositiveInteger(policy.maximumTags, 'metadataPolicy.maximumTags', 256);
  for (const tag of policy.safeTags) {
    if (typeof tag !== 'string' || tag.trim().length === 0 || tag.length > 64) {
      throw new ExecutionReportExportError({ code: 'EXPORT_CONFIGURATION_ERROR', message: 'metadataPolicy.safeTags must contain bounded non-empty strings.' });
    }
  }
  return policy;
};

export const resolveExecutionReportExportContext = (input: ExecutionReportExportContextInput = {}): ExecutionReportExportContext => {
  if (!isRecord(input)) {
    throw new ExecutionReportExportError({ code: 'EXPORT_CONFIGURATION_ERROR', message: 'Export context must be an object.' });
  }
  assertKnownKeys(input, CONTEXT_KEYS, 'Export context');
  const contextInput = input as ExecutionReportExportContextInput;
  const clock = contextInput.clock ?? DEFAULT_EXECUTION_REPORT_EXPORT_CLOCK;
  if (!isRecord(clock) || typeof clock.now !== 'function') {
    throw new ExecutionReportExportError({ code: 'EXPORT_CONFIGURATION_ERROR', message: 'Export context clock must expose now().' });
  }
  const resolvedClock = clock as ExecutionReportExportClock;
  const now = resolvedClock.now();
  if (!(now instanceof Date) || Number.isNaN(now.getTime())) {
    throw new ExecutionReportExportError({ code: 'EXPORT_CONFIGURATION_ERROR', message: 'Export context clock must return a valid Date.' });
  }
  const lineSeparator = contextInput.lineSeparator ?? '\n';
  assertExecutionReportLineSeparator(lineSeparator);
  const indentation = contextInput.indentation ?? 2;
  const maximumContentLength = contextInput.maximumContentLength ?? 1_000_000;
  const maximumLineLength = contextInput.maximumLineLength ?? 160;
  assertNonNegativeInteger(indentation, 'indentation', 8);
  assertPositiveInteger(maximumContentLength, 'maximumContentLength', 50_000_000);
  assertPositiveInteger(maximumLineLength, 'maximumLineLength', 10_000);
  const locale = contextInput.locale === undefined ? 'en-US' : assertString(contextInput.locale, 'locale', 32);
  const newlineAtEnd = contextInput.newlineAtEnd ?? true;
  assertBoolean(newlineAtEnd, 'newlineAtEnd');
  return Object.freeze({
    clock: resolvedClock,
    schemaVersion: contextInput.schemaVersion === undefined ? EXECUTION_REPORT_EXPORT_SCHEMA_VERSION : assertString(contextInput.schemaVersion, 'schemaVersion', 32),
    exporterVersion: contextInput.exporterVersion === undefined ? EXECUTION_REPORT_EXPORT_VERSION : assertString(contextInput.exporterVersion, 'exporterVersion', 32),
    createdAt: now.toISOString(),
    lineSeparator,
    indentation,
    maximumContentLength,
    maximumLineLength,
    locale,
    newlineAtEnd,
    metadataPolicy: resolveMetadataPolicy(contextInput.metadataPolicy),
  });
};
