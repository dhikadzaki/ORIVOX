import type { StreamErrorPayload, StreamWarningPayload } from '../models/index.js';

export type StreamingValidationResult = Readonly<{
  valid: boolean;
  warnings: readonly StreamWarningPayload[];
  errors: readonly StreamErrorPayload[];
}>;

export const streamingValidationWarning = (code: string, message: string): StreamWarningPayload => Object.freeze({
  code,
  category: 'validation',
  severity: 'medium',
  message,
  metadata: Object.freeze({}),
});

export const streamingValidationError = (code: string, message: string): StreamErrorPayload => Object.freeze({
  code,
  category: 'validation',
  severity: 'high',
  message,
  recoverable: true,
  metadata: Object.freeze({}),
});

export const createStreamingValidationResult = (
  warnings: readonly StreamWarningPayload[],
  errors: readonly StreamErrorPayload[],
): StreamingValidationResult => Object.freeze({
  valid: errors.length === 0,
  warnings: Object.freeze([...warnings]),
  errors: Object.freeze([...errors]),
});
