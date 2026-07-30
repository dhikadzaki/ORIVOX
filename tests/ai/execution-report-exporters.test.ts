import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import * as ai from '../../src/ai/index.js';
import {
  ExecutionReportExportError,
  OBSERVABILITY_EVENT_NAMES,
  createDiagnosticsService,
  createExecutionReportExportService,
  createDefaultExecutionReportExporterRegistry,
  createExecutionReportExporterRegistry,
  createExecutionReportService,
  createJsonExecutionReportExporter,
  createMarkdownExecutionReportExporter,
  createMetricsService,
  createTimelineService,
  executionReportExportQuery,
  exportExecutionReport,
  exportExecutionReportJson,
  exportExecutionReportMarkdown,
  exportExecutionReportText,
  resolveExecutionReportExportFormat,
  type EventPayload,
  type ExecutionReportExporter,
  type ExecutionReportExportOptions,
  type ExecutionReportExportSnapshot,
  type ExecutionReportSnapshot,
  type ObservabilityEvent,
  type ObservabilityEventCategory,
  type ObservabilityEventName,
} from '../../src/ai/index.js';

const createdAt = '2026-07-29T13:00:00.000Z';
const clock = Object.freeze({ now: () => new Date(createdAt) });

const timestamp = (sequence: number): string => new Date(Date.UTC(2026, 6, 29, 13, 0, sequence)).toISOString();

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === 'object' && value !== null;

const categoryForName = (name: ObservabilityEventName): ObservabilityEventCategory => {
  if (name.includes('.execution.')) return name.endsWith('fallback_activated') ? 'fallback' : 'execution';
  if (name.includes('.stage.')) return 'stage';
  if (name.includes('.provider.')) return 'provider';
  if (name.includes('.parser.')) return 'parser';
  if (name.includes('.safety.')) return 'safety';
  if (name.includes('.enrichment.')) return 'enrichment';
  if (name.includes('.confidence.')) return 'confidence';
  return 'system';
};

const event = (details: {
  readonly name: ObservabilityEventName;
  readonly sequence: number;
  readonly executionId?: string;
  readonly payload?: EventPayload;
  readonly severity?: ObservabilityEvent['severity'];
  readonly metadata?: EventPayload;
}): ObservabilityEvent => Object.freeze({
  id: `evt_${details.executionId ?? 'exec'}_${details.sequence}`,
  name: details.name,
  version: '1.0',
  category: categoryForName(details.name),
  executionId: details.executionId ?? 'exec',
  sequence: details.sequence,
  timestamp: timestamp(details.sequence),
  source: 'execution-report-exporter-test',
  severity: details.severity ?? (details.name.endsWith('.failed') || details.name.endsWith('.rejected') ? 'error' : 'info'),
  payload: Object.freeze(details.payload ?? {}),
  metadata: Object.freeze(details.metadata ?? { traceLabel: 'safe-trace' }),
});

const stage = (name: ObservabilityEventName, sequence: number, stageId: string, payload: EventPayload = {}, executionId = 'exec'): ObservabilityEvent =>
  event({ name, sequence, executionId, payload: { stage: stageId, ...payload } });

const completeEvents = (executionId = 'export-exec'): readonly ObservabilityEvent[] => Object.freeze([
  event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_STARTED, sequence: 0, executionId, payload: { mode: 'ai-enabled' } }),
  stage(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, 1, 'validate-input', {}, executionId),
  stage(OBSERVABILITY_EVENT_NAMES.STAGE_COMPLETED, 2, 'validate-input', { status: 'completed', durationMs: 1000, warningCount: 0 }, executionId),
  stage(OBSERVABILITY_EVENT_NAMES.STAGE_STARTED, 3, 'execute-provider', {}, executionId),
  event({ name: OBSERVABILITY_EVENT_NAMES.PROVIDER_RESOLVED, sequence: 4, executionId, payload: { providerId: 'test-ai' } }),
  event({ name: OBSERVABILITY_EVENT_NAMES.PROVIDER_COMPLETED, sequence: 5, executionId, payload: { providerId: 'test-ai', modelId: 'fake-model', durationMs: 3000, inputTokens: 5, outputTokens: 7, totalTokens: 12, retryCount: 0, success: true, rawResponse: 'hidden provider body' } }),
  stage(OBSERVABILITY_EVENT_NAMES.STAGE_COMPLETED, 6, 'execute-provider', { status: 'completed', durationMs: 3000, warningCount: 0 }, executionId),
  event({ name: OBSERVABILITY_EVENT_NAMES.SAFETY_POSTFLIGHT_COMPLETED, sequence: 7, executionId, payload: { stage: 'postflight', disposition: 'allow', passed: true, score: 1, threatCount: 0 } }),
  event({ name: OBSERVABILITY_EVENT_NAMES.CONFIDENCE_COMPLETED, sequence: 8, executionId, payload: { overallScore: 0.86, overallLabel: 'high', scoredSuggestions: 2, factorCount: 4, overrideCount: 0, capApplied: false, explanationAvailable: true } }),
  event({ name: OBSERVABILITY_EVENT_NAMES.EXECUTION_COMPLETED, sequence: 9, executionId, payload: { status: 'completed', durationMs: 9000, warningCount: 0, issueCount: 0 } }),
]);

const buildReport = (executionId = 'export-exec'): ExecutionReportSnapshot => {
  const timeline = createTimelineService().build(completeEvents(executionId), { createdAt }).timeline;
  const metrics = createMetricsService().build(timeline, { events: completeEvents(executionId), createdAt }).metrics;
  const diagnostics = createDiagnosticsService({ clock }).build({ timeline, metrics, createdAt }).diagnostics;
  return createExecutionReportService({ clock }).build(timeline, metrics, diagnostics, {
    title: 'Execution report',
    executionLabel: 'export-safe-label',
    metadata: { correlationId: 'export-corr', rawPrompt: 'hidden prompt', safe: 'ok' },
  }).report;
};

const buildPartialReport = (executionId = 'partial-export'): ExecutionReportSnapshot => {
  const events = completeEvents(executionId);
  const timeline = createTimelineService().build(events, { createdAt }).timeline;
  const metrics = createMetricsService().build(timeline, { createdAt }).metrics;
  const diagnostics = createDiagnosticsService({ clock }).build({ timeline, metrics, createdAt }).diagnostics;
  return createExecutionReportService({ clock }).build(timeline, metrics, diagnostics, { title: 'Execution report' }).report;
};

const expectExportError = (fn: () => unknown, code: ExecutionReportExportError['code']): void => {
  assert.throws(fn, (error: unknown) => {
    assert(error instanceof ExecutionReportExportError);
    assert.equal(error.code, code);
    return true;
  });
};

const patchReportSections = (
  report: ExecutionReportSnapshot,
  patcher: (section: ExecutionReportSnapshot['sections'][number]) => ExecutionReportSnapshot['sections'][number]
): ExecutionReportSnapshot => Object.freeze({
  ...report,
  sections: Object.freeze(report.sections.map((section) => patcher(section))),
}) as ExecutionReportSnapshot;

const exportedSection = (snapshot: ExecutionReportExportSnapshot, sectionId: ExecutionReportSnapshot['sections'][number]['id']): Readonly<Record<string, unknown>> => {
  const sections = snapshot.document.report.sections;
  assert(Array.isArray(sections));
  const section = sections.find((item) => isRecord(item) && item.id === sectionId);
  assert(isRecord(section));
  return section;
};

const exportedSectionData = (snapshot: ExecutionReportExportSnapshot, sectionId: ExecutionReportSnapshot['sections'][number]['id']): Readonly<Record<string, unknown>> => {
  const data = exportedSection(snapshot, sectionId).data;
  assert(isRecord(data));
  return data;
};

describe('AI observability execution report exporters', () => {
  it('exports deterministic immutable JSON without mutating the report snapshot', () => {
    const report = buildReport();
    const before = JSON.stringify(report);
    const first = exportExecutionReportJson(report);
    const second = exportExecutionReportJson(report);
    const parsed = JSON.parse(first.content) as { readonly exportSchemaVersion: string; readonly exporterVersion: string; readonly format: string; readonly reportId: string; readonly executionId: string; readonly report: { readonly executionId: string; readonly reportId: string }; readonly validation: { readonly exportedSections: readonly string[] } };

    assert.equal(first.format, 'json');
    assert.equal(first.contentType, 'application/json');
    assert.equal(first.fileExtension, 'json');
    assert.equal(first.content, second.content);
    assert.equal(parsed.exportSchemaVersion, first.exportSchemaVersion);
    assert.equal(parsed.exporterVersion, first.exporterVersion);
    assert.equal(parsed.format, 'json');
    assert.equal(parsed.reportId, report.reportId);
    assert.equal(parsed.executionId, report.executionId);
    assert.equal(parsed.report.executionId, report.executionId);
    assert.equal(parsed.report.reportId, report.reportId);
    assert.equal(parsed.validation.exportedSections.length, report.sections.length);
    assert.equal(JSON.stringify(report), before);
    assert.equal(first.content.includes('hidden prompt'), false);
    assert.equal(first.content.includes('hidden provider body'), false);
    assert.equal(Object.isFrozen(first), true);
    assert.equal(Object.isFrozen(first.document), true);
    assert.equal(first.contentLength, first.content.length);
    assert.equal(first.characterEncoding, 'utf-8');
    assert.throws(() => { (first.exportedSections as unknown as string[]).push('metadata'); }, TypeError);
  });

  it('renders Markdown and plain text from the report snapshot with policy omissions', () => {
    const report = buildReport('policy-export');
    const markdown = exportExecutionReportMarkdown(report, {
      policy: { excludeSections: ['timeline'], includeSectionData: false, includeWarnings: false, includeMetadata: false },
    });
    const text = exportExecutionReportText(report);
    const sections = markdown.document.report.sections;

    assert.equal(markdown.format, 'markdown');
    assert.equal(markdown.contentType, 'text/markdown');
    assert.equal(markdown.content.startsWith('# Execution report\n'), true);
    assert.equal(markdown.content.includes('## Timeline'), false);
    assert.equal(markdown.content.includes('orderedEntries'), false);
    assert.equal(markdown.omittedSections.includes('timeline'), true);
    assert.equal(markdown.warnings.some((warning) => warning.code === 'EXPORT_SECTION_DATA_OMITTED'), true);
    assert.equal(markdown.warnings.some((warning) => warning.code === 'EXPORT_WARNINGS_OMITTED'), true);
    assert.equal(markdown.warnings.some((warning) => warning.code === 'EXPORT_METADATA_OMITTED'), true);
    assert(Array.isArray(sections));
    for (const section of sections) {
      assert.equal(isRecord(section) && 'data' in section, false);
    }
    assert.equal(text.format, 'text');
    assert.equal(text.contentType, 'text/plain');
    assert.equal(text.content.includes('Execution ID: policy-export'), true);
    assert.equal(text.content.includes('LIFECYCLE'), true);
  });

  it('exposes a pure service and read-only query facade', () => {
    const report = buildReport('service-export');
    const service = createExecutionReportExportService({ defaultPolicy: { includeSectionData: false } });
    const direct = exportExecutionReport(report, { format: 'markdown', context: { clock } });
    const requested = exportExecutionReport({ report, format: 'markdown', context: { clock } });
    const wrapped = service.export({ report, format: 'txt' });

    assert.equal(isRecord(direct) && 'ok' in direct, false);
    assert.equal(isRecord(requested) && requested.ok, true);
    assert.equal(wrapped.ok, true);
    assert(wrapped.ok);
    const result = wrapped.value;

    assert.equal(executionReportExportQuery.isText(result), true);
    assert.equal(executionReportExportQuery.isJson(result), false);
    assert.equal(executionReportExportQuery.getFormat(result), 'text');
    assert.equal(executionReportExportQuery.getContent(result), result.content);
    assert.equal(executionReportExportQuery.getDocument(result), result.document);
    assert.equal(executionReportExportQuery.getContentType(result), result.contentType);
    assert.equal(executionReportExportQuery.getEncoding(result), 'utf-8');
    assert.equal(executionReportExportQuery.getReportId(result), report.reportId);
    assert.equal(executionReportExportQuery.getExecutionId(result), report.executionId);
    assert.equal(executionReportExportQuery.getMetadata(result), result.metadata);
    assert.equal(executionReportExportQuery.getContentLength(result), result.contentLength);
    assert.equal(executionReportExportQuery.getLineCount(result), result.lineCount);
    assert.equal(executionReportExportQuery.getWarnings(result), result.warnings);
    assert.equal(executionReportExportQuery.getExportedSections(result).length, report.sections.length);
    assert.equal(executionReportExportQuery.isValid(result), true);
    assert.equal(executionReportExportQuery.hasWarnings(result), true);
    assert.equal(result.warnings.some((warning) => warning.code === 'EXPORT_SECTION_DATA_OMITTED'), true);
    assert.equal(result.warnings.some((warning) => warning.code === 'EXPORT_FORMAT_ALIAS_USED'), true);
  });

  it('validates malformed inputs, unsupported formats, and invalid report policy', () => {
    const report = buildReport('invalid-export');
    const invalidReport = Object.freeze({
      ...report,
      validation: Object.freeze({ ...report.validation, valid: false }),
    }) as ExecutionReportSnapshot;
    const incompatibleReport = Object.freeze({
      ...report,
      schemaVersion: '999.0',
    }) as ExecutionReportSnapshot;
    const permissive = exportExecutionReportJson(invalidReport);

    expectExportError(() => resolveExecutionReportExportFormat('xml'), 'EXPORT_FORMAT_UNSUPPORTED');
    expectExportError(() => exportExecutionReportJson(undefined as unknown as ExecutionReportSnapshot), 'EXPORT_REPORT_REQUIRED');
    expectExportError(() => exportExecutionReportJson(Object.freeze({}) as ExecutionReportSnapshot), 'EXPORT_INPUT_INVALID');
    assert.equal(permissive.warnings.some((warning) => warning.code === 'EXPORT_REPORT_INVALID'), true);
    expectExportError(() => exportExecutionReportJson(invalidReport, { policy: { allowInvalidReport: false } }), 'EXPORT_VALIDATION_FAILED');
    expectExportError(() => exportExecutionReportJson(incompatibleReport), 'EXPORT_VALIDATION_FAILED');
    expectExportError(() => exportExecutionReportJson(report, { policy: { includeSections: [] } }), 'EXPORT_POLICY_INVALID');
    expectExportError(() => exportExecutionReportJson(report, { context: { lineSeparator: '\r' } } as unknown as Omit<ExecutionReportExportOptions, 'format'>), 'EXPORT_CONFIGURATION_ERROR');
    const failed = createExecutionReportExportService().export({ report, format: 'application/json' });
    assert.equal(failed.ok, false);
  });

  it('normalizes formats, resolves immutable registries, contexts, and content limits', () => {
    const report = buildReport('registry-export');
    const registry = createDefaultExecutionReportExporterRegistry();
    const service = createExecutionReportExportService({ registry, defaultContext: { clock } });
    const compact = service.exportOrThrow({ report, format: 'md', policy: { prettyPrint: false, maximumLineLength: 100 } });
    const limited = service.exportOrThrow({ report, format: 'text', policy: { maximumContentLength: 2_000, maximumLineLength: 80, includeTimeline: false } });

    assert.deepEqual(registry.getSupportedFormats(), ['json', 'markdown', 'text']);
    assert.equal(registry.resolve('json').format, 'json');
    assert.equal(compact.format, 'markdown');
    assert.equal(compact.createdAt, createdAt);
    assert.equal(compact.metadata.policyFingerprint.startsWith('export-policy-'), true);
    assert.equal(limited.content.length <= 2_000, true);
    assert.equal(limited.warnings.some((warning) => warning.code === 'EXPORT_SECTION_OMITTED'), true);
    assert.throws(() => createExecutionReportExporterRegistry([registry.resolve('json'), registry.resolve('json')]), ExecutionReportExportError);
  });

  it('validates context fields, line separators, sanitization, strict limits, and partial report policy', () => {
    const report = buildReport('safety-export');
    const partial = buildPartialReport();
    const unsafeData = Object.create(null) as Record<string, unknown>;
    Object.defineProperty(unsafeData, 'safe', { enumerable: true, value: 'ok' });
    Object.defineProperty(unsafeData, 'rawPrompt', { enumerable: true, get: () => { throw new Error('getter should not run'); } });
    Object.defineProperty(unsafeData, 'big', { enumerable: true, value: 10n });
    Object.defineProperty(unsafeData, 'badNumber', { enumerable: true, value: Number.NaN });
    const patched = Object.freeze({
      ...report,
      sections: Object.freeze(report.sections.map((section) => section.id === 'metadata' ? Object.freeze({ ...section, data: unsafeData }) : section)),
    }) as ExecutionReportSnapshot;
    const sanitized = exportExecutionReportJson(patched, { context: { clock, lineSeparator: '\r\n' } });
    const parsed = JSON.parse(sanitized.content) as { readonly report: { readonly sections: readonly { readonly id: string; readonly data?: Readonly<Record<string, unknown>> }[] } };
    const metadataSection = parsed.report.sections.find((section) => section.id === 'metadata');

    assert.equal(sanitized.content.includes('\r\n'), true);
    assert.equal(sanitized.content.includes('rawPrompt'), false);
    assert.equal(sanitized.content.includes('getter should not run'), false);
    assert.equal(metadataSection?.data?.safe, 'ok');
    assert.equal(metadataSection?.data?.big, '10');
    assert.equal('badNumber' in (metadataSection?.data ?? {}), false);
    assert.equal(sanitized.warnings.some((warning) => warning.code === 'EXPORT_UNSAFE_VALUE_REMOVED'), true);
    assert.equal(exportExecutionReportJson(partial).warnings.some((warning) => warning.code === 'EXPORT_REPORT_PARTIAL'), true);
    expectExportError(() => exportExecutionReportJson(partial, { policy: { allowPartialReport: false } }), 'EXPORT_VALIDATION_FAILED');
    expectExportError(() => exportExecutionReportJson(report, { context: { unsupported: true } } as unknown as Omit<ExecutionReportExportOptions, 'format'>), 'EXPORT_CONFIGURATION_ERROR');
    expectExportError(() => exportExecutionReportText(report, { policy: { maximumContentLength: 100, truncationBehavior: 'reject' } }), 'EXPORT_CONTENT_LIMIT_EXCEEDED');
  });

  it('keeps exporter public exports and dependency boundaries explicit', () => {
    const exported = ai as Readonly<Record<string, unknown>>;
    const exporterDir = join(process.cwd(), 'src/ai/observability/exporters');
    const exporterSource = readdirSync(exporterDir).filter((file) => file.endsWith('.ts')).map((file) => readFileSync(join(exporterDir, file), 'utf8')).join('\n');
    const previousDirs = ['events', 'timeline', 'metrics', 'diagnostics', 'reports'];
    const orchestratorDir = join(process.cwd(), 'src/ai/orchestrator');
    const orchestratorSource = readdirSync(orchestratorDir).filter((file) => file.endsWith('.ts')).map((file) => readFileSync(join(orchestratorDir, file), 'utf8')).join('\n');

    assert.equal(exported.createExecutionReportExportService !== undefined, true);
    assert.equal(exported.createExecutionReportExportBuilder !== undefined, true);
    assert.equal(exported.createDefaultExecutionReportExporterRegistry !== undefined, true);
    assert.equal(exported.resolveExecutionReportExportContext !== undefined, true);
    assert.equal(exported.resolveExecutionReportExportPolicy !== undefined, true);
    assert.equal(exported.exportExecutionReportJson !== undefined, true);
    assert.equal(exported.exportExecutionReportMarkdown !== undefined, true);
    assert.equal(exported.exportExecutionReportText !== undefined, true);
    assert.equal(exported.executionReportExportQuery !== undefined, true);
    assert.equal(exported.createExecutionReportExportResult, undefined);
    assert.equal(exported.stringifyExecutionReportExportJson, undefined);
    assert.equal(exported.toExecutionReportExportJsonValue, undefined);
    assert.equal(exported.projectExecutionReportForExport, undefined);
    assert.equal(/from ['"]node:fs|from ['"]fs|writeFile|appendFile|createWriteStream|fetch\(|EventBus|createTimelineService|createMetricsService|createDiagnosticsService|createExecutionReportService|OBSERVABILITY_EVENT_NAMES|from ['"]\.\.\/timeline|from ['"]\.\.\/metrics|from ['"]\.\.\/diagnostics/u.test(exporterSource), false);
    for (const dir of previousDirs) {
      const source = readdirSync(join(process.cwd(), 'src/ai/observability', dir))
        .filter((file) => file.endsWith('.ts'))
        .map((file) => readFileSync(join(process.cwd(), 'src/ai/observability', dir, file), 'utf8'))
        .join('\n');
      assert.equal(/from ['"].*exporters|exporters\//u.test(source), false);
    }
    assert.equal(/from ['"]\.\.\/observability\/index\.js/u.test(orchestratorSource), false);
    assert.equal(/from ['"].*exporters|exporters\//u.test(orchestratorSource), false);
  });

  it('rejects spoofed format inputs while preserving supported aliases', () => {
    const report = buildReport('format-hardening');
    const service = createExecutionReportExportService({ defaultContext: { clock } });

    assert.equal(resolveExecutionReportExportFormat(' Markdown '), 'markdown');
    assert.equal(resolveExecutionReportExportFormat('TXT'), 'text');
    for (const [input, code] of [
      ['', 'EXPORT_FORMAT_REQUIRED'],
      ['   ', 'EXPORT_FORMAT_REQUIRED'],
      ['report.json', 'EXPORT_FORMAT_UNSUPPORTED'],
      ['./report', 'EXPORT_FORMAT_UNSUPPORTED'],
      ['../json', 'EXPORT_FORMAT_UNSUPPORTED'],
      ['/tmp/report.md', 'EXPORT_FORMAT_UNSUPPORTED'],
      ['application/json', 'EXPORT_FORMAT_UNSUPPORTED'],
      ['text/plain', 'EXPORT_FORMAT_UNSUPPORTED'],
      ['json\u0000', 'EXPORT_FORMAT_UNSUPPORTED'],
    ] as const) {
      expectExportError(() => resolveExecutionReportExportFormat(input), code);
    }

    const alias = service.exportOrThrow({ report, format: 'plain' });
    const canonical = service.exportOrThrow({ report, format: 'TEXT' });

    assert.equal(alias.format, 'text');
    assert.equal(alias.warnings.some((warning) => warning.code === 'EXPORT_FORMAT_ALIAS_USED' && warning.message.includes('plain')), true);
    assert.equal(canonical.format, 'text');
    assert.equal(canonical.warnings.some((warning) => warning.code === 'EXPORT_FORMAT_ALIAS_USED'), false);
  });

  it('keeps JSON snapshot validation metrics consistent with serialized content', () => {
    const report = buildReport('json-invariant');
    const snapshot = exportExecutionReportJson(report, { context: { clock }, policy: { maximumTimelineEntries: 1, maximumLineLength: 120 } });
    const parsed = JSON.parse(snapshot.content) as {
      readonly validation: { readonly valid: boolean; readonly contentLength: number; readonly lineCount: number; readonly exportedSections: readonly string[] };
    };

    assert.equal(snapshot.validation.valid, true);
    assert.equal(snapshot.validation.contentLength, snapshot.contentLength);
    assert.equal(snapshot.validation.lineCount, snapshot.lineCount);
    assert.equal(snapshot.document.validation.contentLength, snapshot.contentLength);
    assert.equal(snapshot.document.validation.lineCount, snapshot.lineCount);
    assert.deepEqual(snapshot.document.validation, snapshot.validation);
    assert.equal(parsed.validation.valid, true);
    assert.equal(parsed.validation.contentLength, snapshot.contentLength);
    assert.equal(parsed.validation.lineCount, snapshot.lineCount);
    assert.deepEqual(parsed.validation.exportedSections, snapshot.exportedSections);
  });

  it('sanitizes recursive unsafe values, dangerous keys, cycles, and secret-like strings', () => {
    const report = buildReport('sanitize-hardening');
    let getterRuns = 0;
    const unsafeData = Object.create(null) as Record<string, unknown>;
    const nested = { constructor: 'prototype override', keep: 'nested-safe', password: 'hidden-password' } as Record<string, unknown>;
    unsafeData.safe = 'visible';
    unsafeData.note = 'authorization=Bearer-token';
    unsafeData.nested = nested;
    unsafeData.many = Object.freeze({ outer: Object.freeze({ alpha: 1, beta: 2, delta: 4, gamma: 3 }) });
    unsafeData.list = Object.freeze([{ ok: 'yes', rawResponse: 'hidden raw response' }]);
    unsafeData.when = new Date(createdAt);
    unsafeData.self = unsafeData;
    Object.defineProperty(unsafeData, '__proto__', { enumerable: true, value: { polluted: true } });
    Object.defineProperty(unsafeData, 'rawProviderResponse', { enumerable: true, get: () => {
      getterRuns += 1;
      throw new Error('getter should not run');
    } });
    const patched = patchReportSections(report, (section) => section.id === 'metadata'
      ? Object.freeze({ ...section, data: unsafeData })
      : section);

    const exported = exportExecutionReportJson(patched, { context: { clock }, policy: { maximumDepth: 4, maximumMetadataEntries: 2, maximumStringLength: 80 } });
    const metadata = exportedSectionData(exported, 'metadata');
    const exportedNested = metadata.nested;
    const exportedMany = metadata.many;
    const exportedList = metadata.list;

    assert.equal(getterRuns, 0);
    assert.equal(metadata.safe, 'visible');
    assert.equal(metadata.note, '[sanitized]');
    assert.equal(isRecord(exportedNested) && exportedNested.keep, 'nested-safe');
    assert.equal(isRecord(exportedNested) && Object.hasOwn(exportedNested, 'constructor'), false);
    assert.equal(isRecord(exportedNested) && Object.hasOwn(exportedNested, 'password'), false);
    assert.deepEqual(isRecord(exportedMany) && isRecord(exportedMany.outer) ? Object.keys(exportedMany.outer) : [], ['alpha', 'beta']);
    assert.equal(Array.isArray(exportedList), true);
    assert.equal(Array.isArray(exportedList) && isRecord(exportedList[0]) && exportedList[0].ok, 'yes');
    assert.equal(Array.isArray(exportedList) && isRecord(exportedList[0]) && Object.hasOwn(exportedList[0], 'rawResponse'), false);
    assert.equal(Object.hasOwn(metadata, '__proto__'), false);
    assert.equal(Object.hasOwn(metadata, 'rawProviderResponse'), false);
    assert.equal(Object.hasOwn(metadata, 'self'), false);
    assert.equal(Object.hasOwn(metadata, 'when'), false);
    assert.equal(exported.content.includes('hidden-password'), false);
    assert.equal(exported.content.includes('hidden raw response'), false);
    assert.equal(exported.content.includes('Bearer-token'), false);
    assert.equal(exported.validation.sanitized, true);
    assert.equal(executionReportExportQuery.wasSanitized(exported), true);
    assert.equal(exported.warnings.some((warning) => warning.code === 'EXPORT_VALUE_SANITIZED'), true);
    assert.equal(exported.warnings.some((warning) => warning.code === 'EXPORT_UNSAFE_VALUE_REMOVED'), true);
    assert.equal(exported.warnings.some((warning) => warning.code === 'EXPORT_METADATA_TRUNCATED'), true);
  });

  it('enforces nested detail limits with deterministic truncation warnings', () => {
    const report = buildReport('limit-hardening');
    const patched = patchReportSections(report, (section) => {
      if (section.id === 'timeline') {
        return Object.freeze({
          ...section,
          data: Object.freeze({
            ...section.data,
            orderedEntries: Object.freeze(Array.from({ length: 5 }, (_, sequence) => Object.freeze({ sequence, type: 'event', stage: `stage-${sequence}`, status: 'completed' }))),
          }),
        });
      }
      if (section.id === 'diagnostics') {
        return Object.freeze({
          ...section,
          data: Object.freeze({
            ...section.data,
            findings: Object.freeze([
              Object.freeze({ severity: 'info', title: 'info finding', category: 'system', ruleId: 'D0', evidence: Object.freeze([{ label: 'info', value: 'kept only if room' }]) }),
              Object.freeze({ severity: 'critical', title: 'critical finding', category: 'system', ruleId: 'D1', evidence: Object.freeze([{ label: 'first', value: 'kept' }, { label: 'second', value: 'dropped' }]) }),
              Object.freeze({ severity: 'error', title: 'error finding', category: 'system', ruleId: 'D2', evidence: Object.freeze([{ label: 'error', value: 'kept' }]) }),
              Object.freeze({ severity: 'warning', title: 'warning finding', category: 'system', ruleId: 'D3', evidence: Object.freeze([{ label: 'warning', value: 'dropped' }]) }),
            ]),
          }),
        });
      }
      if (section.id === 'stages') {
        return Object.freeze({
          ...section,
          data: Object.freeze({
            ...section.data,
            stageReports: Object.freeze(Array.from({ length: 4 }, (_, occurrence) => Object.freeze({ stageId: `stage-${occurrence}`, occurrence: occurrence + 1, status: 'completed', durationMs: 10, warningCount: 0, diagnosticsCount: 0, fallbackRelated: false }))),
          }),
        });
      }
      if (section.id === 'recommendations') {
        return Object.freeze({
          ...section,
          data: Object.freeze({
            ...section.data,
            recommendations: Object.freeze([
              Object.freeze({ priority: 'high', title: 'first recommendation', category: 'quality' }),
              Object.freeze({ priority: 'low', title: 'second recommendation', category: 'quality' }),
            ]),
          }),
        });
      }
      if (section.id === 'warnings') {
        return Object.freeze({
          ...section,
          data: Object.freeze({
            ...section.data,
            warnings: Object.freeze([
              Object.freeze({ code: 'W1', source: 'test', message: 'first warning' }),
              Object.freeze({ code: 'W2', source: 'test', message: 'second warning' }),
            ]),
          }),
        });
      }
      return section;
    });

    const exported = exportExecutionReportJson(patched, {
      context: { clock },
      policy: { maximumTimelineEntries: 2, maximumStageEntries: 2, maximumDiagnostics: 2, maximumEvidenceEntries: 1, maximumRecommendations: 1, maximumWarnings: 1 },
    });
    const timelineEntries = exportedSectionData(exported, 'timeline').orderedEntries;
    const stageReports = exportedSectionData(exported, 'stages').stageReports;
    const findings = exportedSectionData(exported, 'diagnostics').findings;
    const recommendations = exportedSectionData(exported, 'recommendations').recommendations;
    const reportWarnings = exportedSectionData(exported, 'warnings').warnings;

    assert.equal(Array.isArray(timelineEntries) && timelineEntries.length, 2);
    assert.equal(Array.isArray(stageReports) && stageReports.length, 2);
    assert.equal(Array.isArray(findings) && findings.length, 2);
    assert.deepEqual(Array.isArray(findings) ? findings.map((finding) => isRecord(finding) ? finding.severity : undefined) : [], ['critical', 'error']);
    assert.equal(Array.isArray(findings) && isRecord(findings[0]) && Array.isArray(findings[0].evidence) && findings[0].evidence.length, 1);
    assert.equal(Array.isArray(recommendations) && recommendations.length, 1);
    assert.equal(Array.isArray(reportWarnings) && reportWarnings.length, 1);
    assert.equal(exported.validation.truncated, true);
    for (const code of ['EXPORT_TIMELINE_TRUNCATED', 'EXPORT_STAGES_TRUNCATED', 'EXPORT_DIAGNOSTICS_TRUNCATED', 'EXPORT_EVIDENCE_TRUNCATED', 'EXPORT_RECOMMENDATIONS_TRUNCATED', 'EXPORT_WARNINGS_TRUNCATED']) {
      assert.equal(exported.warnings.some((warning) => warning.code === code), true, `missing ${code}`);
    }
  });

  it('preserves availability states and optional envelope omission semantics', () => {
    const availabilityStates = ['available', 'partial', 'unavailable', 'invalid', 'not-applicable', 'unknown'] as const;
    const report = patchReportSections(buildReport('availability-hardening'), (section) => {
      const index = section.order - 1;
      const state = availabilityStates[index];
      if (state === undefined) return section;
      const status = state === 'available' ? 'complete' : state;
      return Object.freeze({
        ...section,
        status: status as ExecutionReportSnapshot['sections'][number]['status'],
        availability: state as ExecutionReportSnapshot['sections'][number]['availability'],
        available: state === 'available',
        summary: `${state} state remains explicit`,
      });
    });
    const exported = exportExecutionReportJson(report, {
      context: { clock },
      policy: { maximumSections: 6, includeExportWarnings: false, includeSourceSummary: false, includeValidation: false },
    });
    const sections = exported.document.report.sections;

    assert(Array.isArray(sections));
    assert.deepEqual(sections.map((section) => isRecord(section) ? section.availability : undefined), [...availabilityStates]);
    assert.deepEqual(sections.map((section) => isRecord(section) ? section.available : undefined), [true, false, false, false, false, false]);
    assert.equal(Object.hasOwn(exported.document.report, 'sourceSummary'), false);
    assert.equal(Object.hasOwn(exported.document.report, 'validation'), false);
    assert.equal(exported.document.warnings.length, 0);
    assert.equal(exported.exportedSections.length, 6);
    assert.equal(exported.omittedSections.length > 0, true);
    assert.equal(exported.warnings.some((warning) => warning.code === 'EXPORT_SOURCE_SUMMARY_OMITTED'), true);
    assert.equal(exported.warnings.some((warning) => warning.code === 'EXPORT_VALIDATION_OMITTED'), true);
    assert.equal(exported.warnings.some((warning) => warning.code === 'EXPORT_SECTION_OMITTED'), true);
  });

  it('escapes Markdown syntax and honors plain-text newline and wrapping limits', () => {
    const report = patchReportSections(Object.freeze({
      ...buildReport('render-hardening'),
      title: 'Report [unsafe](javascript:alert(1)) <script>alert</script> #1',
    }) as ExecutionReportSnapshot, (section) => section.id === 'metadata'
      ? Object.freeze({ ...section, summary: 'wrapped value '.repeat(20), data: Object.freeze({ ...section.data, longValue: 'wrapped value '.repeat(20) }) })
      : section);
    const markdown = exportExecutionReportMarkdown(report, { context: { clock }, policy: { markdownHeadingLevel: 3, maximumLineLength: 120 } });
    const text = exportExecutionReportText(report, {
      context: { clock, newlineAtEnd: false },
      policy: { newlineAtEnd: false, maximumLineLength: 48, maximumWrappedLinesPerValue: 3 },
    });

    assert.equal(markdown.content.startsWith('### Report'), true);
    assert.equal(markdown.content.includes('<script'), false);
    assert.equal(/\]\(\s*(?:javascript|data):/iu.test(markdown.content), false);
    assert.equal(markdown.content.includes('&lt;script&gt;alert&lt;/script&gt;'), true);
    assert.equal(markdown.validation.valid, true);
    assert.equal(text.content.startsWith('EXECUTION REPORT\n'), true);
    assert.equal(text.content.endsWith('\n'), false);
    assert.equal(text.warnings.some((warning) => warning.code === 'EXPORT_LINE_WRAPPED' || warning.code === 'EXPORT_CONTENT_TRUNCATED'), true);
    assert.equal(text.validation.valid, true);
  });

  it('keeps registries immutable and isolates exporter and builder failures', () => {
    const report = buildReport('registry-hardening');
    const registry = createExecutionReportExporterRegistry([createJsonExecutionReportExporter()]);
    const extended = registry.withExporter(createMarkdownExecutionReportExporter());
    const validText = exportExecutionReportText(report, { context: { clock } });
    const malformedTextExporter: ExecutionReportExporter = Object.freeze({
      format: 'text',
      export: () => Object.freeze({
        format: 'text',
        content: 'missing identity\n',
        contentType: 'text/plain',
        fileExtension: 'txt',
        characterEncoding: 'utf-8',
        document: validText.document,
        warnings: Object.freeze([]),
        exportedSections: Object.freeze([]),
        omittedSections: Object.freeze([]),
        truncated: false,
        sanitized: false,
      }),
    });

    assert.deepEqual(registry.getSupportedFormats(), ['json']);
    assert.deepEqual(extended.getSupportedFormats(), ['json', 'markdown']);
    assert.equal(extended.has('markdown'), true);
    assert.equal(registry.has('markdown'), false);
    assert.equal(Object.isFrozen(registry.getSupportedFormats()), true);
    assert.throws(() => { (registry.getSupportedFormats() as string[]).push('text'); }, TypeError);

    const malformed = createExecutionReportExportService({ registry: createExecutionReportExporterRegistry([malformedTextExporter]) }).export({ report, format: 'text' });
    assert.equal(malformed.ok, false);
    assert.equal(!malformed.ok && malformed.error.code, 'EXPORT_VALIDATION_FAILED');

    const isolated = createExecutionReportExportService({
      builder: Object.freeze({ build: () => { throw new Error('api_key=abc123 /home/dhika/secret-file'); } }),
    }).export({ report, format: 'json' });
    assert.equal(isolated.ok, false);
    assert.equal(!isolated.ok && isolated.error.code, 'EXPORT_BUILD_FAILED');
    assert.equal(!isolated.ok && isolated.error.message.includes('abc123'), false);
    assert.equal(!isolated.ok && isolated.error.message.includes('/home/dhika'), false);
    assert.equal(!isolated.ok && isolated.error.message.includes('[REDACTED]'), true);
  });

  it('exports concurrently with deterministic content and independent frozen snapshots', async () => {
    const report = buildReport('concurrent-hardening');
    const before = JSON.stringify(report);
    const service = createExecutionReportExportService({ defaultContext: { clock }, defaultPolicy: { maximumLineLength: 120 } });
    const snapshots = await Promise.all(Array.from({ length: 12 }, () => Promise.resolve().then(() => service.exportOrThrow({ report, format: 'json' }))));

    assert.equal(new Set(snapshots.map((snapshot) => snapshot.content)).size, 1);
    assert.equal(new Set(snapshots.map((snapshot) => snapshot.exportId)).size, 1);
    assert.notEqual(snapshots[0], snapshots[1]);
    assert.equal(Object.isFrozen(snapshots[0]), true);
    assert.equal(Object.isFrozen(snapshots[0].document.report), true);
    assert.throws(() => { (snapshots[0].document.report.sections as unknown[]).pop(); }, TypeError);
    assert.equal(JSON.stringify(report), before);
  });
});
