import type { ExtensionContext } from '../models/index.js';
import { sanitizeExtensionContext, type ExtensionContextSanitizerInput } from './extension-context-sanitizer.js';
import { validateExtensionContext } from './extension-context-validator.js';
import type { ExtensionValidationResult } from '../validation/index.js';

export type ExtensionContextBuilderResult = Readonly<{
  context: ExtensionContext;
  validation: ExtensionValidationResult;
}>;

export const buildExtensionContext = (input: ExtensionContextSanitizerInput): ExtensionContextBuilderResult => {
  const context = sanitizeExtensionContext(input);
  return Object.freeze({ context, validation: validateExtensionContext(context) });
};
