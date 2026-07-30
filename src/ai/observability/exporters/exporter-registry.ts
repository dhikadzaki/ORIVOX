import { ExecutionReportExportError } from './export-errors.js';
import { isExecutionReportExportFormat } from './export-format.js';
import { createJsonExecutionReportExporter } from './json-exporter.js';
import { createMarkdownExecutionReportExporter } from './markdown-exporter.js';
import { createTextExecutionReportExporter } from './text-exporter.js';
import type { ExecutionReportExportFormat, ExecutionReportExporter, ExecutionReportExporterRegistry } from './export.types.js';

export class DefaultExecutionReportExporterRegistry implements ExecutionReportExporterRegistry {
  private readonly exporters: ReadonlyMap<ExecutionReportExportFormat, ExecutionReportExporter>;
  private readonly formats: readonly ExecutionReportExportFormat[];

  constructor(exporters: readonly ExecutionReportExporter[]) {
    const byFormat = new Map<ExecutionReportExportFormat, ExecutionReportExporter>();
    const formats: ExecutionReportExportFormat[] = [];
    for (const exporter of exporters) {
      if (!isExecutionReportExportFormat(exporter.format) || typeof exporter.export !== 'function') {
        throw new ExecutionReportExportError({ code: 'EXPORT_CONFIGURATION_ERROR', message: 'Exporter registry requires stateless exporters with a supported format.' });
      }
      if (byFormat.has(exporter.format)) {
        throw new ExecutionReportExportError({ code: 'EXPORT_POLICY_INVALID', message: `Duplicate exporter registered for format '${exporter.format}'.`, format: exporter.format });
      }
      byFormat.set(exporter.format, exporter);
      formats.push(exporter.format);
    }
    this.exporters = byFormat;
    this.formats = Object.freeze([...formats]);
    Object.freeze(this);
  }

  resolve(format: ExecutionReportExportFormat): ExecutionReportExporter {
    const exporter = this.exporters.get(format);
    if (exporter === undefined) {
      throw new ExecutionReportExportError({ code: 'EXPORT_EXPORTER_NOT_FOUND', message: `No execution report exporter registered for format '${format}'.`, format });
    }
    return exporter;
  }

  getSupportedFormats(): readonly ExecutionReportExportFormat[] {
    return this.formats;
  }

  has(format: ExecutionReportExportFormat): boolean {
    return this.exporters.has(format);
  }

  withExporter(exporter: ExecutionReportExporter): ExecutionReportExporterRegistry {
    return new DefaultExecutionReportExporterRegistry([...this.exporters.values(), exporter]);
  }
}

export const createExecutionReportExporterRegistry = (exporters: readonly ExecutionReportExporter[]): ExecutionReportExporterRegistry => new DefaultExecutionReportExporterRegistry(exporters);

export const createDefaultExecutionReportExporterRegistry = (): ExecutionReportExporterRegistry => createExecutionReportExporterRegistry([
  createJsonExecutionReportExporter(),
  createMarkdownExecutionReportExporter(),
  createTextExecutionReportExporter(),
]);
