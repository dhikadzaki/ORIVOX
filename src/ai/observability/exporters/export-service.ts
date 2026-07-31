import { ExecutionReportExportError, toExecutionReportExportError } from './export-errors.js';
import { createExecutionReportExportBuilder } from './export-builder.js';
import { createDefaultExecutionReportExporterRegistry } from './exporter-registry.js';
import type { ExecutionReportSnapshot } from '../reports/index.js';
import type { ExecutionReportExportBuilder, ExecutionReportExportContextInput, ExecutionReportExportOptions, ExecutionReportExportPolicy, ExecutionReportExportRequest, ExecutionReportExportResult, ExecutionReportExportService, ExecutionReportExportServiceDependencies, ExportResult, ExecutionReportExporterRegistry } from './export.types.js';

export class DefaultExecutionReportExportService implements ExecutionReportExportService {
  private readonly defaultPolicy: Partial<ExecutionReportExportPolicy>;
  private readonly defaultContext: ExecutionReportExportContextInput;
  private readonly registry: ExecutionReportExporterRegistry;
  private readonly builder: ExecutionReportExportBuilder;

  constructor(dependencies: ExecutionReportExportServiceDependencies = {}) {
    if (dependencies.registry !== undefined && (typeof dependencies.registry.resolve !== 'function' || typeof dependencies.registry.getSupportedFormats !== 'function')) {
      throw new ExecutionReportExportError({ code: 'EXPORT_CONFIGURATION_ERROR', message: 'ExportService requires a valid ExporterRegistry.' });
    }
    if (dependencies.builder !== undefined && typeof dependencies.builder.build !== 'function') {
      throw new ExecutionReportExportError({ code: 'EXPORT_CONFIGURATION_ERROR', message: 'ExportService requires a valid ExportBuilder.' });
    }
    this.defaultPolicy = Object.freeze({ ...(dependencies.defaultPolicy ?? {}) });
    this.defaultContext = Object.freeze({ ...(dependencies.defaultContext ?? {}) });
    this.registry = dependencies.registry ?? createDefaultExecutionReportExporterRegistry();
    this.builder = dependencies.builder ?? createExecutionReportExportBuilder(this.registry);
  }

  private withDefaults(request: ExecutionReportExportRequest): ExecutionReportExportRequest {
    return Object.freeze({
      ...request,
      policy: Object.freeze({ ...this.defaultPolicy, ...(request.policy ?? {}) }),
      context: Object.freeze({ ...this.defaultContext, ...(request.context ?? {}) }),
    });
  }

  export(request: ExecutionReportExportRequest): ExportResult {
    try {
      return Object.freeze({ ok: true, value: this.exportOrThrow(request) });
    } catch (error) {
      return Object.freeze({
        ok: false,
        error: toExecutionReportExportError(error, { code: 'EXPORT_BUILD_FAILED', message: 'Execution report export failed.' }),
      });
    }
  }

  exportOrThrow(request: ExecutionReportExportRequest): ExecutionReportExportResult {
    const resolved = this.withDefaults(request);
    return this.builder.build({
      report: resolved.report,
      format: resolved.format ?? resolved.policy?.format ?? 'json',
      policy: resolved.policy,
      context: resolved.context,
      registry: this.registry,
    }).snapshot;
  }

  exportReport(report: ExecutionReportSnapshot, options: ExecutionReportExportOptions = {}): ExecutionReportExportResult {
    return this.exportOrThrow({ report, format: options.format ?? options.policy?.format ?? 'json', policy: options.policy, context: options.context });
  }

  exportJson(report: ExecutionReportSnapshot, options: Omit<ExecutionReportExportOptions, 'format'> = {}): ExecutionReportExportResult {
    return this.exportOrThrow({ report, format: 'json', policy: options.policy, context: options.context });
  }

  exportMarkdown(report: ExecutionReportSnapshot, options: Omit<ExecutionReportExportOptions, 'format'> = {}): ExecutionReportExportResult {
    return this.exportOrThrow({ report, format: 'markdown', policy: options.policy, context: options.context });
  }

  exportText(report: ExecutionReportSnapshot, options: Omit<ExecutionReportExportOptions, 'format'> = {}): ExecutionReportExportResult {
    return this.exportOrThrow({ report, format: 'text', policy: options.policy, context: options.context });
  }
}

export const createExecutionReportExportService = (dependencies: ExecutionReportExportServiceDependencies = {}): ExecutionReportExportService => new DefaultExecutionReportExportService(dependencies);

export const exportExecutionReport = (requestOrReport: ExecutionReportExportRequest | ExecutionReportSnapshot, options: ExecutionReportExportOptions = {}): ExportResult | ExecutionReportExportResult => {
  if ('report' in requestOrReport) return createExecutionReportExportService().export(requestOrReport);
  return createExecutionReportExportService().exportReport(requestOrReport, options);
};

export const exportExecutionReportJson = (report: ExecutionReportSnapshot, options: Omit<ExecutionReportExportOptions, 'format'> = {}): ExecutionReportExportResult =>
  createExecutionReportExportService().exportJson(report, options);

export const exportExecutionReportMarkdown = (report: ExecutionReportSnapshot, options: Omit<ExecutionReportExportOptions, 'format'> = {}): ExecutionReportExportResult =>
  createExecutionReportExportService().exportMarkdown(report, options);

export const exportExecutionReportText = (report: ExecutionReportSnapshot, options: Omit<ExecutionReportExportOptions, 'format'> = {}): ExecutionReportExportResult =>
  createExecutionReportExportService().exportText(report, options);
