import { deepFreeze } from '../../../core/deep-freeze.js';
import { ExecutionReportExportError, toExecutionReportExportError } from './export-errors.js';
import { getExecutionReportExportFormatDetails, normalizeExecutionReportExportFormat } from './export-format.js';
import { createDefaultExecutionReportExporterRegistry } from './exporter-registry.js';
import { resolveExecutionReportExportContext } from './export-context.js';
import { resolveExecutionReportExportPolicy } from './export-policy.js';
import { createExecutionReportExportWarning, deduplicateExecutionReportExportWarnings } from './export-warnings.js';
import { createExecutionReportExportValidation, assertExecutionReportExportInput, validateExecutionReportBeforeExport, validateExportedContent } from './export-validator.js';
import { stableExportHash, stableExportStringify } from './export-projection.js';
import type { ExecutionReportExportBuildResult, ExecutionReportExportBuilder, ExecutionReportExportBuilderInput, ExecutionReportExportContextInput, ExecutionReportExportDocument, ExecutionReportExportSnapshot, ExecutionReportExportValidationResult, ExecutionReportExportWarning, ExecutionReportExporterRegistry, ResolvedExecutionReportExportPolicy } from './export.types.js';

const lineCount = (content: string): number => content.length === 0 ? 0 : content.split(/\r\n|\n/u).length;

const renderJsonDocument = (document: ExecutionReportExportDocument, policy: ResolvedExecutionReportExportPolicy): string => {
  const serialized = JSON.stringify(document, null, policy.prettyPrint ? policy.indentation : 0).replace(/\n/gu, policy.lineSeparator);
  return policy.newlineAtEnd ? `${serialized}${policy.lineSeparator}` : serialized;
};

const mergeContextFromPolicy = (context: ExecutionReportExportContextInput | undefined, policy: ResolvedExecutionReportExportPolicy): ExecutionReportExportContextInput => {
  if (context?.lineSeparator !== undefined && context.lineSeparator !== policy.lineSeparator) {
    throw new ExecutionReportExportError({ code: 'EXPORT_POLICY_INVALID', message: 'Export context lineSeparator conflicts with resolved export policy.' });
  }
  if (context?.indentation !== undefined && context.indentation !== policy.indentation) {
    throw new ExecutionReportExportError({ code: 'EXPORT_POLICY_INVALID', message: 'Export context indentation conflicts with resolved export policy.' });
  }
  if (context?.maximumContentLength !== undefined && context.maximumContentLength !== policy.maximumContentLength) {
    throw new ExecutionReportExportError({ code: 'EXPORT_POLICY_INVALID', message: 'Export context maximumContentLength conflicts with resolved export policy.' });
  }
  if (context?.maximumLineLength !== undefined && context.maximumLineLength !== policy.maximumLineLength) {
    throw new ExecutionReportExportError({ code: 'EXPORT_POLICY_INVALID', message: 'Export context maximumLineLength conflicts with resolved export policy.' });
  }
  if (context?.newlineAtEnd !== undefined && context.newlineAtEnd !== policy.newlineAtEnd) {
    throw new ExecutionReportExportError({ code: 'EXPORT_POLICY_INVALID', message: 'Export context newlineAtEnd conflicts with resolved export policy.' });
  }
  return Object.freeze({
    ...(context ?? {}),
    lineSeparator: policy.lineSeparator,
    indentation: policy.indentation,
    maximumContentLength: policy.maximumContentLength,
    maximumLineLength: policy.maximumLineLength,
    newlineAtEnd: policy.newlineAtEnd,
  });
};

const policyInputWithContextDefaults = (input: ExecutionReportExportBuilderInput) => Object.freeze({
  ...(input.policy ?? {}),
  ...(input.context?.lineSeparator !== undefined && input.policy?.lineSeparator === undefined ? { lineSeparator: input.context.lineSeparator } : {}),
  ...(input.context?.indentation !== undefined && input.policy?.indentation === undefined ? { indentation: input.context.indentation } : {}),
  ...(input.context?.maximumContentLength !== undefined && input.policy?.maximumContentLength === undefined ? { maximumContentLength: input.context.maximumContentLength } : {}),
  ...(input.context?.maximumLineLength !== undefined && input.policy?.maximumLineLength === undefined ? { maximumLineLength: input.context.maximumLineLength } : {}),
  ...(input.context?.newlineAtEnd !== undefined && input.policy?.newlineAtEnd === undefined ? { newlineAtEnd: input.context.newlineAtEnd } : {}),
});

const contentLimitWarning = (input: ExecutionReportExportBuilderInput, policy: ResolvedExecutionReportExportPolicy, originalLength: number, retainedLength: number): ExecutionReportExportWarning => createExecutionReportExportWarning({
  code: 'EXPORT_CONTENT_TRUNCATED',
  source: 'export-builder',
  format: policy.format,
  reportId: input.report.reportId,
  executionId: input.report.executionId,
  message: 'Export content exceeded maximumContentLength and was truncated.',
  originalCount: originalLength,
  retainedCount: retainedLength,
});

const enforceContentLimit = (details: {
  readonly input: ExecutionReportExportBuilderInput;
  readonly content: string;
  readonly document: ExecutionReportExportDocument;
  readonly policy: ResolvedExecutionReportExportPolicy;
  readonly warnings: ExecutionReportExportWarning[];
}): { readonly content: string; readonly document: ExecutionReportExportDocument; readonly truncated: boolean } => {
  if (details.content.length <= details.policy.maximumContentLength) return Object.freeze({ content: details.content, document: details.document, truncated: false });
  if (details.policy.truncationBehavior === 'reject') {
    throw new ExecutionReportExportError({ code: 'EXPORT_CONTENT_LIMIT_EXCEEDED', message: 'Export content exceeds maximumContentLength.', format: details.policy.format, reportId: details.input.report.reportId, executionId: details.input.report.executionId });
  }
  const warning = contentLimitWarning(details.input, details.policy, details.content.length, details.policy.maximumContentLength);
  details.warnings.push(warning);
  if (details.policy.format === 'json') {
    const minimalDocument: ExecutionReportExportDocument = Object.freeze({
      ...details.document,
      report: Object.freeze({
        schemaVersion: details.input.report.schemaVersion,
        reportVersion: details.input.report.reportVersion,
        reportId: details.input.report.reportId,
        executionId: details.input.report.executionId,
        title: details.input.report.title,
        createdAt: details.input.report.createdAt,
        status: details.input.report.status,
        outcome: details.input.report.outcome,
        summary: Object.freeze({}),
        sections: Object.freeze([]),
      }),
      warnings: Object.freeze(details.warnings),
    });
    const content = renderJsonDocument(minimalDocument, details.policy);
    if (content.length > details.policy.maximumContentLength) {
      throw new ExecutionReportExportError({ code: 'EXPORT_CONTENT_LIMIT_EXCEEDED', message: 'Export content exceeds maximumContentLength even after safe minimal projection.', format: details.policy.format, reportId: details.input.report.reportId, executionId: details.input.report.executionId });
    }
    return Object.freeze({ content, document: minimalDocument, truncated: true });
  }
  const suffix = `${details.policy.lineSeparator}[export content truncated]${details.policy.newlineAtEnd ? details.policy.lineSeparator : ''}`;
  const retainedLength = Math.max(0, details.policy.maximumContentLength - suffix.length);
  const content = `${details.content.slice(0, retainedLength).trimEnd()}${suffix}`;
  return Object.freeze({ content, document: details.document, truncated: true });
};

const createExportId = (snapshotInput: {
  readonly reportId: string;
  readonly format: string;
  readonly exporterVersion: string;
  readonly exportSchemaVersion: string;
  readonly policyFingerprint: string;
}): string => `export_${stableExportHash(stableExportStringify(snapshotInput))}`;

const combineValidation = (left: ExecutionReportExportValidationResult, right: ExecutionReportExportValidationResult, warnings: readonly ExecutionReportExportWarning[]): ExecutionReportExportValidationResult => createExecutionReportExportValidation({
  errors: Object.freeze([...left.errors, ...right.errors]),
  warnings,
  formatValid: left.formatValid && right.formatValid,
  reportValid: left.reportValid && right.reportValid,
  policyValid: left.policyValid && right.policyValid,
  contentValid: left.contentValid && right.contentValid,
  serializationValid: left.serializationValid && right.serializationValid,
  lineSeparatorsValid: left.lineSeparatorsValid && right.lineSeparatorsValid,
  limitsValid: left.limitsValid && right.limitsValid,
  sanitizationValid: left.sanitizationValid && right.sanitizationValid,
  contentLength: right.contentLength,
  lineCount: right.lineCount,
  truncated: left.truncated || right.truncated,
  sanitized: left.sanitized || right.sanitized,
  checkedSections: right.checkedSections.length > 0 ? right.checkedSections : left.checkedSections,
  exportedSections: right.exportedSections.length > 0 ? right.exportedSections : left.exportedSections,
  omittedSections: right.omittedSections.length > 0 ? right.omittedSections : left.omittedSections,
  serializationSafe: left.serializationSafe && right.serializationSafe,
});

export class DefaultExecutionReportExportBuilder implements ExecutionReportExportBuilder {
  private readonly registry: ExecutionReportExporterRegistry;

  constructor(registry: ExecutionReportExporterRegistry = createDefaultExecutionReportExporterRegistry()) {
    this.registry = registry;
  }

  build(input: ExecutionReportExportBuilderInput): ExecutionReportExportBuildResult {
    try {
      assertExecutionReportExportInput(input.report);
      const normalized = normalizeExecutionReportExportFormat(input.format);
      const policy = resolveExecutionReportExportPolicy(policyInputWithContextDefaults(input), normalized.format);
      const context = resolveExecutionReportExportContext(mergeContextFromPolicy(input.context, policy));
      const registry = input.registry ?? this.registry;
      const exporter = registry.resolve(policy.format);
      const preValidation = validateExecutionReportBeforeExport(input.report, policy);
      if (!preValidation.valid) {
        throw new ExecutionReportExportError({ code: 'EXPORT_VALIDATION_FAILED', message: 'Execution report export request validation failed.', format: policy.format, reportId: input.report.reportId, executionId: input.report.executionId, metadata: { errorCount: preValidation.errors.length } });
      }
      const exporterResult = exporter.export(input.report, policy, context);
      const warnings = deduplicateExecutionReportExportWarnings([
        ...preValidation.warnings,
        ...exporterResult.warnings,
        ...(normalized.aliasUsed ? [createExecutionReportExportWarning({ code: 'EXPORT_FORMAT_ALIAS_USED', source: 'export-policy', format: policy.format, reportId: input.report.reportId, executionId: input.report.executionId, message: `Export format alias '${normalized.input}' resolved to '${policy.format}'.` })] : []),
      ]);
      const warningAccumulator = [...warnings];
      const limited = enforceContentLimit({ input, content: exporterResult.content, document: exporterResult.document, policy, warnings: warningAccumulator });
      const deduplicatedWarnings = deduplicateExecutionReportExportWarnings(warningAccumulator);
      const contentValidation = validateExportedContent({
        content: limited.content,
        format: policy.format,
        report: input.report,
        policy,
        context,
        warnings: deduplicatedWarnings,
        exportedSections: exporterResult.exportedSections,
        omittedSections: exporterResult.omittedSections,
        truncated: exporterResult.truncated || limited.truncated,
        sanitized: exporterResult.sanitized,
      });
      const validation = combineValidation(preValidation, contentValidation, deduplicatedWarnings);
      if (!validation.valid) {
        throw new ExecutionReportExportError({ code: 'EXPORT_VALIDATION_FAILED', message: 'Execution report export validation failed.', format: policy.format, reportId: input.report.reportId, executionId: input.report.executionId, metadata: { errorCount: validation.errors.length } });
      }
      let finalDocument: ExecutionReportExportDocument = Object.freeze({
        ...limited.document,
        warnings: policy.includeExportWarnings ? deduplicatedWarnings : Object.freeze([]),
        validation,
      });
      let finalContent = policy.format === 'json' ? renderJsonDocument(finalDocument, policy) : limited.content;
      let finalValidation = validateExportedContent({
        content: finalContent,
        format: policy.format,
        report: input.report,
        policy,
        context,
        warnings: deduplicatedWarnings,
        exportedSections: exporterResult.exportedSections,
        omittedSections: exporterResult.omittedSections,
        truncated: validation.truncated,
        sanitized: validation.sanitized,
      });
      if (!finalValidation.valid) {
        throw new ExecutionReportExportError({ code: 'EXPORT_VALIDATION_FAILED', message: 'Final export snapshot validation failed.', format: policy.format, reportId: input.report.reportId, executionId: input.report.executionId, metadata: { errorCount: finalValidation.errors.length } });
      }
      if (policy.format === 'json') {
        let stable = false;
        for (let attempt = 0; attempt < 6; attempt += 1) {
          finalDocument = Object.freeze({ ...finalDocument, validation: finalValidation });
          finalContent = renderJsonDocument(finalDocument, policy);
          const nextValidation = validateExportedContent({
            content: finalContent,
            format: policy.format,
            report: input.report,
            policy,
            context,
            warnings: deduplicatedWarnings,
            exportedSections: exporterResult.exportedSections,
            omittedSections: exporterResult.omittedSections,
            truncated: validation.truncated,
            sanitized: validation.sanitized,
          });
          if (!nextValidation.valid) {
            throw new ExecutionReportExportError({ code: 'EXPORT_VALIDATION_FAILED', message: 'Final JSON export snapshot validation failed.', format: policy.format, reportId: input.report.reportId, executionId: input.report.executionId, metadata: { errorCount: nextValidation.errors.length } });
          }
          stable = nextValidation.contentLength === finalValidation.contentLength && nextValidation.lineCount === finalValidation.lineCount;
          finalValidation = nextValidation;
          if (stable) break;
        }
        if (!stable || finalDocument.validation.contentLength !== finalContent.length || finalDocument.validation.lineCount !== lineCount(finalContent)) {
          throw new ExecutionReportExportError({ code: 'EXPORT_INTERNAL_INVARIANT_FAILED', message: 'Final JSON export validation metrics did not stabilize.', format: policy.format, reportId: input.report.reportId, executionId: input.report.executionId });
        }
      } else {
        finalDocument = Object.freeze({ ...finalDocument, validation: finalValidation });
      }
      const details = getExecutionReportExportFormatDetails(policy.format);
      const snapshot: ExecutionReportExportSnapshot = {
        exportSchemaVersion: context.schemaVersion,
        exporterVersion: context.exporterVersion,
        exportId: createExportId({ reportId: input.report.reportId, format: policy.format, exporterVersion: context.exporterVersion, exportSchemaVersion: context.schemaVersion, policyFingerprint: finalDocument.exportMetadata.policyFingerprint }),
        format: policy.format,
        content: finalContent,
        contentType: details.contentType,
        mediaType: details.mediaType,
        fileExtension: details.fileExtension,
        characterEncoding: details.characterEncoding,
        createdAt: context.createdAt,
        reportId: input.report.reportId,
        executionId: input.report.executionId,
        reportSchemaVersion: input.report.schemaVersion,
        reportVersion: input.report.reportVersion,
        contentLength: finalContent.length,
        lineCount: lineCount(finalContent),
        metadata: finalDocument.exportMetadata,
        warnings: deduplicatedWarnings,
        validation: finalValidation,
        exportedSections: exporterResult.exportedSections,
        omittedSections: exporterResult.omittedSections,
        document: finalDocument,
      };
      const buildResult: ExecutionReportExportBuildResult = {
        snapshot: policy.freezeOutput ? deepFreeze(snapshot) as ExecutionReportExportSnapshot : Object.freeze(snapshot),
        policy,
        context,
        validation: finalValidation,
        warnings: deduplicatedWarnings,
        reportId: input.report.reportId,
        executionId: input.report.executionId,
        createdAt: context.createdAt,
      };
      return policy.freezeOutput ? deepFreeze(buildResult) as ExecutionReportExportBuildResult : Object.freeze(buildResult);
    } catch (error) {
      throw toExecutionReportExportError(error, { code: 'EXPORT_BUILD_FAILED', message: 'Execution report export build failed.', reportId: input.report?.reportId, executionId: input.report?.executionId });
    }
  }
}

export const createExecutionReportExportBuilder = (registry?: ExecutionReportExporterRegistry): ExecutionReportExportBuilder => new DefaultExecutionReportExportBuilder(registry);
