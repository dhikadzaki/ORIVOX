import type { GovernanceError, GovernanceEvidence, GovernanceMetadata, GovernanceWarning } from '../models/index.js';

export type GovernanceValidationResult = Readonly<{
  valid: boolean;
  warnings: readonly GovernanceWarning[];
  errors: readonly GovernanceError[];
}>;

export type GovernanceInputValidationResult = GovernanceValidationResult & Readonly<{
  safeMetadata: GovernanceMetadata;
}>;

export const validationEvidence = (ref: string, label: string, value?: string | number | boolean): GovernanceEvidence => Object.freeze({
  id: `ev.validator.${ref.replace(/[^a-z0-9]+/giu, '.').toLowerCase()}.001`,
  source: 'validator',
  ref,
  label,
  ...(value === undefined ? {} : { value }),
  safe: true,
});

export const validationWarning = (code: string, message: string, ref: string): GovernanceWarning => Object.freeze({
  code,
  category: 'policy',
  severity: 'medium',
  message,
  evidence: Object.freeze([validationEvidence(ref, code)]),
});

export const validationError = (code: string, message: string, ref: string): GovernanceError => Object.freeze({
  code,
  category: 'policy',
  severity: 'high',
  message,
  recoverable: true,
  evidence: Object.freeze([validationEvidence(ref, code)]),
});

export const createValidationResult = (
  warnings: readonly GovernanceWarning[],
  errors: readonly GovernanceError[],
): GovernanceValidationResult => Object.freeze({
  valid: errors.length === 0,
  warnings: Object.freeze([...warnings]),
  errors: Object.freeze([...errors]),
});
