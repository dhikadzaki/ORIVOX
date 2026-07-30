import { deepFreeze } from '../../../core/deep-freeze.js';
import { getExecutionReportExportFormatDetails } from './export-format.js';
import { createEmptyExportValidation, createExecutionReportExportDocument, createExecutionReportExportMetadata, projectExecutionReportForExport } from './export-projection.js';
import type { ExecutionReportSnapshot } from '../reports/index.js';
import type { ExecutionReportExportContext, ExecutionReportExporter, ExecutionReportExporterResult, ResolvedExecutionReportExportPolicy } from './export.types.js';

const stringifyJsonContent = (value: unknown, policy: ResolvedExecutionReportExportPolicy, context: ExecutionReportExportContext): string => {
  const indentation = policy.prettyPrint ? policy.indentation : 0;
  const serialized = JSON.stringify(value, null, indentation).replace(/\n/gu, context.lineSeparator);
  return context.newlineAtEnd ? `${serialized}${context.lineSeparator}` : serialized;
};

export class JsonExecutionReportExporter implements ExecutionReportExporter {
  readonly format = 'json' as const;

  export(report: ExecutionReportSnapshot, policy: ResolvedExecutionReportExportPolicy, context: ExecutionReportExportContext): ExecutionReportExporterResult {
    const projection = projectExecutionReportForExport(report, policy, context);
    const metadata = createExecutionReportExportMetadata({ report, policy, context });
    const validation = createEmptyExportValidation({
      warnings: projection.warnings,
      exportedSections: projection.exportedSections,
      omittedSections: projection.omittedSections,
      truncated: projection.truncated,
      sanitized: projection.sanitized,
    });
    const document = createExecutionReportExportDocument({
      report,
      projectedReport: projection.report,
      metadata,
      policy,
      context,
      warnings: projection.warnings,
      validation,
    });
    const formatDetails = getExecutionReportExportFormatDetails(this.format);
    return deepFreeze({
      format: this.format,
      content: stringifyJsonContent(document, policy, context),
      contentType: formatDetails.contentType,
      fileExtension: formatDetails.fileExtension,
      characterEncoding: formatDetails.characterEncoding,
      document,
      warnings: projection.warnings,
      exportedSections: projection.exportedSections,
      omittedSections: projection.omittedSections,
      truncated: projection.truncated,
      sanitized: projection.sanitized,
    }) as ExecutionReportExporterResult;
  }
}

export const createJsonExecutionReportExporter = (): ExecutionReportExporter => new JsonExecutionReportExporter();
