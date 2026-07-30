import type { ExtensionContext, ExtensionInvocation, ExtensionManifest } from '../models/index.js';
import { validateExtensionManifest } from '../validation/index.js';
import { validateExtensionCapabilities } from '../capabilities/index.js';
import { validateExtensionContext } from '../context/index.js';
import { createExtensionValidationResult, type ExtensionValidationResult } from '../validation/index.js';
import { planExtensionInvocations } from './extension-invocation-planner.js';

export type ExtensionInvocationBoundaryResult = Readonly<{
  validation: ExtensionValidationResult;
  invocations: readonly ExtensionInvocation[];
}>;

export const validateExtensionInvocationBoundary = (
  manifests: readonly ExtensionManifest[],
  context: ExtensionContext,
): ExtensionInvocationBoundaryResult => {
  const manifestResults = manifests.flatMap((manifest) => [validateExtensionManifest(manifest), validateExtensionCapabilities(manifest)]);
  const contextResult = validateExtensionContext(context);
  const errors = Object.freeze([...manifestResults.flatMap((result) => result.errors), ...contextResult.errors]);
  const warnings = Object.freeze([...manifestResults.flatMap((result) => result.warnings), ...contextResult.warnings]);
  const validation = createExtensionValidationResult({ valid: errors.length === 0, warnings, errors });
  return Object.freeze({ validation, invocations: validation.valid ? planExtensionInvocations(manifests, context) : Object.freeze([]) });
};
