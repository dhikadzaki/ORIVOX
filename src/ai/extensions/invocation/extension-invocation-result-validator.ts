import { EXTENSION_SCHEMA_VERSION, createExtensionError, isExtensionResultStatus, type ExtensionInvocation, type ExtensionResult, type ExtensionResultEnvelope } from '../models/index.js';
import { validateExtensionInput, createExtensionValidationResult, type ExtensionValidationResult } from '../validation/index.js';

export type ExtensionResultValidation = Readonly<{
  validation: ExtensionValidationResult;
  envelope?: ExtensionResultEnvelope;
}>;

export const validateExtensionResult = (invocation: ExtensionInvocation, result: ExtensionResult): ExtensionResultValidation => {
  const errors = [];
  if (!isExtensionResultStatus(result.status)) errors.push(createExtensionError('EXTENSION_RESULT_STATUS_INVALID', 'result', 'Result status is invalid.'));
  if (result.safeSummary.trim().length === 0) errors.push(createExtensionError('EXTENSION_RESULT_SUMMARY_REQUIRED', 'result', 'safeSummary is required.'));
  const input = validateExtensionInput(result);
  const validation = createExtensionValidationResult({ valid: errors.length === 0 && input.valid, errors: Object.freeze([...errors, ...input.errors]), warnings: input.warnings });
  if (!validation.valid) return Object.freeze({ validation });
  return Object.freeze({
    validation,
    envelope: Object.freeze({
      schemaVersion: EXTENSION_SCHEMA_VERSION,
      extensionId: invocation.extensionId,
      invocationId: invocation.invocationId,
      hookName: invocation.hookName,
      status: result.status,
      result: Object.freeze({
        ...result,
        annotations: Object.freeze([...result.annotations]),
        warnings: Object.freeze([...result.warnings]),
        errors: Object.freeze([...result.errors]),
        metadata: Object.freeze({ ...result.metadata }),
      }),
      warnings: Object.freeze([...result.warnings]),
      errors: Object.freeze([...result.errors]),
      metadata: Object.freeze({ ...result.metadata }),
    }),
  });
};
