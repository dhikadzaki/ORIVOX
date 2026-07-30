import { validateStreamEvent } from '../events/index.js';
import type { StreamControllerResult } from '../controller/index.js';
import { validateStreamingSecurity } from './streaming-security-validator.js';
import { validateStreamingSerialization } from './streaming-serialization-validator.js';
import { createStreamingValidationResult, streamingValidationError, type StreamingValidationResult } from './streaming-validation-result.js';
import type { StreamErrorPayload, StreamWarningPayload } from '../models/index.js';

export const validateStreamingOutput = (result: StreamControllerResult): StreamingValidationResult => {
  const warnings: StreamWarningPayload[] = [];
  const errors: StreamErrorPayload[] = [];
  for (const event of result.emittedEvents) {
    const validation = validateStreamEvent(event);
    validation.errors.forEach((message) => errors.push(streamingValidationError('STREAM_OUTPUT_EVENT_INVALID', message)));
  }
  for (const event of result.bufferedEvents) {
    const validation = validateStreamEvent(event);
    validation.errors.forEach((message) => errors.push(streamingValidationError('STREAM_OUTPUT_BUFFERED_EVENT_INVALID', message)));
  }
  const security = validateStreamingSecurity(result);
  const serialization = validateStreamingSerialization(result);
  return createStreamingValidationResult(
    Object.freeze([...warnings, ...security.warnings, ...serialization.warnings]),
    Object.freeze([...errors, ...result.errors, ...security.errors, ...serialization.errors]),
  );
};
