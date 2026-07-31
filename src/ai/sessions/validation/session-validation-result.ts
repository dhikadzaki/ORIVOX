import type { SessionError, SessionWarning } from '../models/index.js';

export type SessionValidationResult = Readonly<{
  valid: boolean;
  warnings: readonly SessionWarning[];
  errors: readonly SessionError[];
}>;

export const createSessionValidationResult = (
  details: Partial<SessionValidationResult> = {},
): SessionValidationResult => Object.freeze({
  valid: details.valid ?? (details.errors ?? []).length === 0,
  warnings: Object.freeze([...(details.warnings ?? [])]),
  errors: Object.freeze([...(details.errors ?? [])]),
});
